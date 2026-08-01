import { NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { selectDevisToRelance, seuilRelanceIso, RELANCE_MAX } from "@/lib/devis/relance";
import { STATUT } from "@/lib/devis/statuts";
import { sendDevisRelanceEmail } from "@/lib/email";
import { buildShareUrl } from "@/lib/devis/share";
import { getSiteOrigin } from "@/lib/url";
import { verifyCronAuth } from "@/lib/cron-auth";
import { peutContinuer } from "@/lib/budget-temps";

// Envoi d'emails + service_role → runtime Node, pas l'edge.
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Fenêtre de lecture par exécution.
 *
 * Elle borne la LECTURE, pas le travail : le vrai plafond est le temps (cf.
 * `peutContinuer`). Elle reste nécessaire pour ne pas ramener toute la table —
 * et elle est sans danger UNIQUEMENT parce que la requête est triée : sans tri,
 * PostgREST rend les lignes dans l'ordre physique, et les mêmes devis
 * occuperaient la fenêtre à chaque exécution pendant que d'autres n'y
 * entreraient jamais.
 */
const FENETRE_LECTURE = 500;

/**
 * Cron quotidien de relance des devis « envoyé » sans réponse.
 *
 * Déclenché par Vercel Cron (cf. `vercel.json`). Vercel ajoute automatiquement
 * `Authorization: Bearer $CRON_SECRET` si la variable est définie — on refuse
 * tout appel non signé quand le secret est configuré.
 *
 * Idempotence : on n'incrémente `relances_count` / `derniere_relance_le` que
 * lorsqu'un email est réellement parti, et uniquement si le devis est toujours
 * « envoyé ». Un devis accepté/refusé entre-temps n'est jamais relancé.
 *
 * Équité : les devis sont traités du plus ancien envoi au plus récent, et le
 * reliquat est annoncé dans la réponse. Un devis ne peut donc pas rester
 * indéfiniment hors de portée du cron sans que ça se voie.
 */
export async function GET(req: NextRequest) {
  // Endpoint SORTANT (envoi d'emails aux clients) : sans secret configuré on
  // refuse d'exécuter, au lieu de laisser l'URL publiquement déclenchable.
  const auth = verifyCronAuth(req.headers.get("authorization"), process.env.CRON_SECRET);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const now = new Date();
  const debutMs = Date.now();

  // Pré-filtre SQL ; la décision fine reste à selectDevisToRelance (lien de
  // partage expiré, dates illisibles…).
  //
  // Le délai est appliqué DÈS le SQL, et non seulement en mémoire : sans lui,
  // un devis ancien relancé hier — donc non éligible — occuperait une place de
  // la fenêtre au détriment d'un devis réellement dû, et `count` compterait des
  // devis qui n'attendent rien.
  //
  // `count: "exact"` donne le nombre TOTAL de devis dus, au-delà de la fenêtre :
  // sans lui, une file de 1 800 et une file de 400 rendraient le même
  // « scanned: 500 » et le débordement resterait invisible.
  const seuil = seuilRelanceIso(now);
  const { data: devisList, error, count } = await admin
    .from("devis")
    .select(
      "id, numero, total_ttc, share_token, share_expires_at, statut, envoye_le, relances_count, derniere_relance_le, artisan_id, client_id",
      { count: "exact" }
    )
    .eq("statut", STATUT.ENVOYE)
    .not("envoye_le", "is", null)
    .not("share_token", "is", null)
    .lt("relances_count", RELANCE_MAX)
    .lte("envoye_le", seuil)
    .or(`derniere_relance_le.is.null,derniere_relance_le.lte.${seuil}`)
    .order("envoye_le", { ascending: true })
    .limit(FENETRE_LECTURE);

  if (error) {
    return Response.json({ error: "Lecture des devis échouée", detail: error.message }, { status: 500 });
  }

  const candidates = selectDevisToRelance(devisList ?? [], now);
  const origin = await getSiteOrigin();

  // Destinataires lus EN BLOC plutôt qu'un aller-retour par devis. Deux requêtes
  // au lieu de 2N : à budget de temps constant, c'est le nombre de relances
  // effectivement envoyées par exécution qui augmente — donc le reliquat qui
  // diminue.
  const clientIds = [...new Set(candidates.map((d) => d.client_id).filter(Boolean))] as string[];
  const artisanIds = [...new Set(candidates.map((d) => d.artisan_id).filter(Boolean))] as string[];

  const [clientsRes, artisansRes] = await Promise.all([
    clientIds.length
      ? admin.from("clients").select("id, nom, email").in("id", clientIds)
      : Promise.resolve({ data: [], error: null }),
    artisanIds.length
      ? admin.from("profiles").select("id, raison_sociale").in("id", artisanIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  // Une lecture en échec n'est pas une liste vide. Confondre les deux ferait
  // compter tous les devis comme « client sans email » : le cron rendrait un
  // rapport tout vert en n'ayant relancé personne.
  if (clientsRes.error || artisansRes.error) {
    const detail = clientsRes.error?.message ?? artisansRes.error?.message ?? "inconnue";
    Sentry.captureException(new Error(`cron relances — lecture destinataires: ${detail}`), {
      tags: { feature: "cron_relances", kind: "load" },
    });
    return Response.json({ error: "Lecture des destinataires échouée", detail }, { status: 500 });
  }

  const clients = new Map((clientsRes.data ?? []).map((c) => [c.id, c]));
  const artisans = new Map((artisansRes.data ?? []).map((a) => [a.id, a]));

  let relaunched = 0;
  let skipped = 0;
  let traites = 0;
  const errors: string[] = [];

  for (const d of candidates) {
    // On s'arrête AVANT la coupure de la plateforme. Coupé en plein vol entre
    // l'envoi et l'enregistrement, le client recevrait deux fois la même
    // relance ; le reliquat, lui, repasse demain en tête grâce au tri.
    if (!peutContinuer(debutMs, Date.now(), maxDuration)) break;
    traites++;

    if (!d.client_id || !d.share_token) {
      skipped++;
      continue;
    }

    const client = clients.get(d.client_id);
    if (!client?.email) {
      skipped++;
      continue;
    }

    const relanceNum = (d.relances_count ?? 0) + 1;

    const res = await sendDevisRelanceEmail({
      to: client.email,
      clientNom: client.nom ?? "Client",
      artisanNom: artisans.get(d.artisan_id)?.raison_sociale ?? "Votre artisan",
      numero: d.numero,
      totalTtc: Number(d.total_ttc ?? 0),
      shareUrl: buildShareUrl(origin, d.share_token),
      relanceNum,
    });

    if (res.sent) {
      // Garde d'idempotence : n'incrémente que si le devis est resté « envoyé ».
      const { error: upErr } = await admin
        .from("devis")
        .update({ relances_count: relanceNum, derniere_relance_le: now.toISOString() })
        .eq("id", d.id)
        .eq("statut", STATUT.ENVOYE);
      if (upErr) errors.push(`update ${d.id}: ${upErr.message}`);
      else relaunched++;
    } else if ("skipped" in res && res.skipped) {
      // RESEND non configuré (dev) — rien envoyé, on n'incrémente pas.
      skipped++;
    } else if ("error" in res) {
      errors.push(`send ${d.id}: ${res.error}`);
    }
  }

  const restants = candidates.length - traites;
  const horsFenetre = Math.max(0, (count ?? 0) - (devisList ?? []).length);

  // Un cron qui ne suit plus la charge doit se signaler tant que le retard est
  // rattrapable — pas le jour où un artisan constate que ses devis ne sont plus
  // relancés du tout.
  if (restants > 0 || horsFenetre > 0) {
    Sentry.captureMessage(
      `cron relances incomplet : ${restants} candidat(s) non traité(s), ${horsFenetre} devis hors fenêtre de lecture`,
      { level: "warning", tags: { feature: "cron_relances", kind: "debordement" } }
    );
  }

  return Response.json({
    enAttente: count ?? null,
    scanned: (devisList ?? []).length,
    horsFenetre,
    candidates: candidates.length,
    relaunched,
    skipped,
    restants,
    dureeMs: Date.now() - debutMs,
    errors,
  });
}
