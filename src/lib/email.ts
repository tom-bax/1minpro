import { Resend } from "resend";

/**
 * Couche d'envoi d'emails transactionnels (Resend).
 *
 * Suit le même pattern de résilience que `lib/ratelimit.ts` et `lib/airtable.ts` :
 * si `RESEND_API_KEY` est absent (dev local), l'envoi est *simulé* et l'app
 * continue de fonctionner — aucun crash, aucune dépendance dure.
 */

export type SendResult =
  | { sent: true }
  | { sent: false; skipped: true }
  | { sent: false; skipped?: false; error: string };

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

/** Adresse d'expéditeur — surchargée par `RESEND_FROM`, sinon défaut 1minpro. */
const FROM = process.env.RESEND_FROM ?? "1minpro <devis@1minpro.com>";

function eur(n: number): string {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ── Templates ────────────────────────────────────────────────────────────────

export interface DevisShareEmailParams {
  to: string;
  clientNom: string;
  artisanNom: string;
  numero: string;
  totalTtc: number;
  shareUrl: string;
  validiteJours: number;
  message?: string;
}

/** Rendu HTML de l'email de partage de devis (exporté pour les tests). */
export function renderDevisShareEmail(p: DevisShareEmailParams): string {
  const message = p.message?.trim()
    ? `<tr><td style="padding:16px 0 0;">
         <div style="background:#f8fafc;border-left:3px solid #00E5B8;border-radius:6px;padding:12px 16px;color:#334155;font-size:14px;line-height:1.5;">
           ${escapeHtml(p.message).replace(/\n/g, "<br>")}
         </div>
       </td></tr>`
    : "";

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08);">
        <tr><td style="background:#0A0F1C;padding:22px 28px;">
          <span style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:-.5px;">1minpro</span>
        </td></tr>
        <tr><td style="padding:28px 28px 8px;">
          <h1 style="margin:0 0 6px;font-size:19px;color:#0f172a;">Bonjour ${escapeHtml(p.clientNom)},</h1>
          <p style="margin:0;color:#475569;font-size:15px;line-height:1.55;">
            <strong>${escapeHtml(p.artisanNom)}</strong> vous a transmis le devis
            <strong>${escapeHtml(p.numero)}</strong>.
          </p>
        </td></tr>
        ${message}
        <tr><td style="padding:20px 28px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:10px;">
            <tr><td style="padding:16px 18px;">
              <div style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:.4px;">Montant total TTC</div>
              <div style="color:#0f172a;font-size:26px;font-weight:800;margin-top:2px;">${eur(p.totalTtc)}</div>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:22px 28px;" align="center">
          <a href="${p.shareUrl}" style="display:inline-block;background:#00E5B8;color:#0A0F1C;text-decoration:none;font-weight:700;font-size:15px;padding:13px 30px;border-radius:9px;">
            Consulter &amp; signer le devis
          </a>
          <p style="margin:14px 0 0;color:#94a3b8;font-size:12px;">
            Lien valable ${p.validiteJours} jours. Vous pourrez l'accepter ou le refuser en ligne.
          </p>
        </td></tr>
        <tr><td style="padding:16px 28px 26px;border-top:1px solid #f1f5f9;">
          <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.5;">
            Email envoyé via 1minpro pour le compte de ${escapeHtml(p.artisanNom)}.
            Si vous n'êtes pas concerné, ignorez ce message.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export interface DevisAcceptedEmailParams {
  to: string;
  artisanNom: string;
  clientNom: string;
  numero: string;
  totalTtc: number;
  accepte: boolean; // true = accepté, false = refusé
  dashboardUrl: string;
}

/** Rendu HTML de la notification artisan (accepté / refusé). Exporté pour tests. */
export function renderDevisDecisionEmail(p: DevisAcceptedEmailParams): string {
  const accent = p.accepte ? "#16a34a" : "#dc2626";
  const titre = p.accepte ? "Devis accepté 🎉" : "Devis refusé";
  const phrase = p.accepte
    ? `<strong>${escapeHtml(p.clientNom)}</strong> vient d'accepter et de signer le devis <strong>${escapeHtml(p.numero)}</strong>.`
    : `<strong>${escapeHtml(p.clientNom)}</strong> a refusé le devis <strong>${escapeHtml(p.numero)}</strong>.`;

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08);">
        <tr><td style="background:${accent};padding:20px 28px;">
          <span style="color:#ffffff;font-size:18px;font-weight:800;">${titre}</span>
        </td></tr>
        <tr><td style="padding:26px 28px 10px;">
          <p style="margin:0 0 6px;color:#475569;font-size:15px;line-height:1.55;">Bonjour ${escapeHtml(p.artisanNom)},</p>
          <p style="margin:0;color:#475569;font-size:15px;line-height:1.55;">${phrase}</p>
        </td></tr>
        <tr><td style="padding:8px 28px 0;">
          <div style="color:#64748b;font-size:13px;">Montant : <strong style="color:#0f172a;">${eur(p.totalTtc)}</strong></div>
        </td></tr>
        <tr><td style="padding:22px 28px 28px;">
          <a href="${p.dashboardUrl}" style="display:inline-block;background:#0A0F1C;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 24px;border-radius:9px;">
            Ouvrir le devis
          </a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export interface DevisRelanceEmailParams {
  to: string;
  clientNom: string;
  artisanNom: string;
  numero: string;
  totalTtc: number;
  shareUrl: string;
  relanceNum: number; // 1 = première relance, 2 = seconde, …
}

/** Rendu HTML de l'email de relance d'un devis sans réponse. Exporté pour tests. */
export function renderDevisRelanceEmail(p: DevisRelanceEmailParams): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08);">
        <tr><td style="background:#0A0F1C;padding:22px 28px;">
          <span style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:-.5px;">1minpro</span>
        </td></tr>
        <tr><td style="padding:28px 28px 8px;">
          <h1 style="margin:0 0 6px;font-size:19px;color:#0f172a;">Petit rappel, ${escapeHtml(p.clientNom)} 👋</h1>
          <p style="margin:0;color:#475569;font-size:15px;line-height:1.55;">
            Le devis <strong>${escapeHtml(p.numero)}</strong> de
            <strong>${escapeHtml(p.artisanNom)}</strong> est toujours disponible et
            attend votre réponse.
          </p>
        </td></tr>
        <tr><td style="padding:20px 28px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:10px;">
            <tr><td style="padding:16px 18px;">
              <div style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:.4px;">Montant total TTC</div>
              <div style="color:#0f172a;font-size:26px;font-weight:800;margin-top:2px;">${eur(p.totalTtc)}</div>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:22px 28px;" align="center">
          <a href="${p.shareUrl}" style="display:inline-block;background:#00E5B8;color:#0A0F1C;text-decoration:none;font-weight:700;font-size:15px;padding:13px 30px;border-radius:9px;">
            Consulter &amp; répondre
          </a>
          <p style="margin:14px 0 0;color:#94a3b8;font-size:12px;">
            Vous pouvez l'accepter ou le refuser en ligne en un clic.
          </p>
        </td></tr>
        <tr><td style="padding:16px 28px 26px;border-top:1px solid #f1f5f9;">
          <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.5;">
            Rappel envoyé via 1minpro pour le compte de ${escapeHtml(p.artisanNom)}.
            Si vous avez déjà répondu ou n'êtes pas concerné, ignorez ce message.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// ── Envoi ────────────────────────────────────────────────────────────────────

export async function sendDevisShareEmail(p: DevisShareEmailParams): Promise<SendResult> {
  const resend = getResend();
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY absent — envoi simulé pour ${p.to} (devis ${p.numero}).`);
    return { sent: false, skipped: true };
  }
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: p.to,
      subject: `Votre devis ${p.numero} — ${p.artisanNom}`,
      html: renderDevisShareEmail(p),
    });
    if (error) return { sent: false, error: error.message };
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function sendDevisRelanceEmail(p: DevisRelanceEmailParams): Promise<SendResult> {
  const resend = getResend();
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY absent — relance simulée pour ${p.to} (devis ${p.numero}).`);
    return { sent: false, skipped: true };
  }
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: p.to,
      subject: `Rappel — votre devis ${p.numero} de ${p.artisanNom}`,
      html: renderDevisRelanceEmail(p),
    });
    if (error) return { sent: false, error: error.message };
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function sendDevisDecisionEmail(p: DevisAcceptedEmailParams): Promise<SendResult> {
  const resend = getResend();
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY absent — notification décision simulée (devis ${p.numero}).`);
    return { sent: false, skipped: true };
  }
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: p.to,
      subject: p.accepte ? `✅ Devis ${p.numero} accepté` : `Devis ${p.numero} refusé`,
      html: renderDevisDecisionEmail(p),
    });
    if (error) return { sent: false, error: error.message };
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}
