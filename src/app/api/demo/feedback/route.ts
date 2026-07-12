// Collecte des retours de démo.
//  - EMAIL (principal) : chaque avis est envoyé à Tom via Resend si RESEND_API_KEY
//    est configuré. C'est ce qui centralise les retours des 5 artisans.
//  - Supabase (optionnel) : insertion dans `demo_feedback` si configuré.
// Best-effort : ne casse jamais le parcours (le client garde aussi en localStorage).
// AUTONOME : n'importe pas env.ts.

import { NextResponse } from "next/server";
import { FEEDBACK_QUESTIONS } from "@/lib/demo/feedback";

export const runtime = "nodejs";

const NOTIFY_EMAIL = "tom.bax974@gmail.com";
// Expéditeur Resend par défaut (fonctionne sans domaine vérifié, vers l'email du compte).
const FROM = "1minpro Démo <onboarding@resend.dev>";

interface Payload {
  metier?: string;
  metierLabel?: string;
  prenomArtisan?: string;
  entreprise?: string;
  chantier?: string;
  montantTtc?: number;
  source?: string;
  answers?: Record<string, unknown>;
}

// Libellé lisible d'une réponse (mappe les codes via les questions).
function labelFor(id: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const q = FEEDBACK_QUESTIONS.find((x) => x.id === id);
  if (id === "credibilite") return `${value} / 5`;
  if (q?.choices) {
    const c = q.choices.find((ch) => ch.value === value);
    return c ? c.label : String(value);
  }
  return String(value);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildEmailHtml(body: Payload): string {
  const a = (body.answers ?? {}) as Record<string, unknown>;
  const rows: Array<[string, string]> = [
    ["Métier", body.metierLabel ?? body.metier ?? "—"],
    ["Artisan", body.prenomArtisan || "—"],
    ["Entreprise", body.entreprise || "—"],
    ["Devis testé", body.chantier || "—"],
    ["Montant", body.montantTtc != null ? `${body.montantTtc} € TTC` : "—"],
    ["Généré par", body.source === "ai" ? "IA (Claude)" : "moteur démo"],
    ["", ""],
    ["Crédibilité", labelFor("credibilite", a.credibilite)],
    ["Justesse des prix", labelFor("justessePrix", a.justessePrix)],
    ["Temps actuel / devis", labelFor("tempsActuel", a.tempsActuel)],
    ["Prix /mois acceptable", labelFor("prixAbo", a.prixAbo)],
    ["Recommanderait", labelFor("recommande", a.recommande)],
    ["Ce qui manque", a.manque ? String(a.manque) : "—"],
  ];

  const trs = rows
    .map(([k, v]) =>
      k === ""
        ? `<tr><td colspan="2" style="height:8px"></td></tr>`
        : `<tr>
             <td style="padding:6px 12px;color:#78716c;font-size:13px;white-space:nowrap;vertical-align:top">${escapeHtml(k)}</td>
             <td style="padding:6px 12px;color:#292524;font-size:14px;font-weight:600">${escapeHtml(v)}</td>
           </tr>`
    )
    .join("");

  return `<!doctype html><html><body style="margin:0;background:#faf6f0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
    <div style="max-width:560px;margin:0 auto;padding:24px">
      <div style="background:#292524;border-radius:16px 16px 0 0;padding:18px 22px">
        <div style="color:#fff;font-size:18px;font-weight:800">1minpro · nouvel avis artisan</div>
        <div style="color:#d6c3a8;font-size:13px;margin-top:2px">Reçu depuis la démo /demo</div>
      </div>
      <div style="background:#fff;border:1px solid #e7e0d6;border-top:none;border-radius:0 0 16px 16px;padding:8px 10px">
        <table style="width:100%;border-collapse:collapse">${trs}</table>
      </div>
      <div style="color:#a8a29e;font-size:11px;text-align:center;margin-top:14px">1minpro — démo de validation artisans</div>
    </div>
  </body></html>`;
}

async function sendEmail(body: Payload): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(key);
    const who = [body.prenomArtisan, body.metierLabel].filter(Boolean).join(" · ");
    const { error } = await resend.emails.send({
      from: FROM,
      to: NOTIFY_EMAIL,
      subject: `Avis démo${who ? ` — ${who}` : ""}`,
      html: buildEmailHtml(body),
    });
    if (error) {
      console.error("[demo/feedback] resend error:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[demo/feedback] resend unexpected:", err);
    return false;
  }
}

async function storeSupabase(body: Payload): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || !url.startsWith("https://")) return false;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { error } = await supabase.from("demo_feedback").insert({
      metier: body.metier ?? null,
      metier_label: body.metierLabel ?? null,
      prenom_artisan: body.prenomArtisan ?? null,
      entreprise: body.entreprise ?? null,
      chantier: body.chantier ?? null,
      montant_ttc: body.montantTtc ?? null,
      source: body.source ?? null,
      answers: body.answers ?? {},
    });
    if (error) {
      console.error("[demo/feedback] supabase insert error:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[demo/feedback] supabase unexpected:", err);
    return false;
  }
}

export async function POST(req: Request) {
  let body: Payload;
  try {
    body = (await req.json()) as Payload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const [emailed, stored] = await Promise.all([sendEmail(body), storeSupabase(body)]);

  return NextResponse.json({ ok: true, emailed, stored });
}
