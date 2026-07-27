import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { selectDevisToRelance, RELANCE_MAX } from "@/lib/devis/relance";
import { STATUT } from "@/lib/devis/statuts";
import { sendDevisRelanceEmail } from "@/lib/email";
import { buildShareUrl } from "@/lib/devis/share";
import { getSiteOrigin } from "@/lib/url";
import { verifyCronAuth } from "@/lib/cron-auth";

// Envoi d'emails + service_role → runtime Node, pas l'edge.
export const runtime = "nodejs";
export const maxDuration = 60;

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

  // Filtre grossier en SQL ; la décision fine est faite par selectDevisToRelance.
  const { data: devisList, error } = await admin
    .from("devis")
    .select(
      "id, numero, total_ttc, share_token, share_expires_at, statut, envoye_le, relances_count, derniere_relance_le, artisan_id, client_id"
    )
    .eq("statut", STATUT.ENVOYE)
    .not("envoye_le", "is", null)
    .not("share_token", "is", null)
    .lt("relances_count", RELANCE_MAX)
    .limit(500);

  if (error) {
    return Response.json({ error: "Lecture des devis échouée", detail: error.message }, { status: 500 });
  }

  const candidates = selectDevisToRelance(devisList ?? [], now);
  const origin = await getSiteOrigin();

  let relaunched = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const d of candidates) {
    if (!d.client_id || !d.share_token) {
      skipped++;
      continue;
    }

    const { data: client } = await admin
      .from("clients")
      .select("nom, email")
      .eq("id", d.client_id)
      .single();

    if (!client?.email) {
      skipped++;
      continue;
    }

    const { data: artisan } = await admin
      .from("profiles")
      .select("raison_sociale")
      .eq("id", d.artisan_id)
      .single();

    const relanceNum = (d.relances_count ?? 0) + 1;

    const res = await sendDevisRelanceEmail({
      to: client.email,
      clientNom: client.nom ?? "Client",
      artisanNom: artisan?.raison_sociale ?? "Votre artisan",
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

  return Response.json({
    scanned: (devisList ?? []).length,
    candidates: candidates.length,
    relaunched,
    skipped,
    errors,
  });
}
