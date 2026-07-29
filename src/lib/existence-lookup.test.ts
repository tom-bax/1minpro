import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Garde-fou : les lectures qui décident « ça existe ou pas » doivent utiliser
 * `maybeSingle()`, jamais `single()`.
 *
 * `single()` renvoie une ERREUR quand il n'y a aucune ligne. Impossible alors de
 * distinguer « ce devis n'existe pas » de « la base n'a pas répondu » — et les
 * deux se retrouvent affichés comme « Devis introuvable ». Sur /devis/[token],
 * c'est le CLIENT de l'artisan qui lit ça, au moment où il devrait signer.
 *
 * `maybeSingle()` rend `data: null, error: null` quand il n'y a rien, et ne
 * remonte une erreur que pour un vrai échec.
 *
 * Vérifié sur la source : ces chemins dépendent d'un contexte authentifié ou
 * d'un jeton de partage, hors de portée d'un test de rendu.
 */

const LECTURES_D_EXISTENCE = [
  // Page publique lue par le client de l'artisan — la plus exposée.
  "src/app/(public)/devis/[token]/page.tsx",
  // Devis de l'artisan : un échec affichait un 404 sur son propre devis.
  "src/app/(app)/app/devis/[id]/page.tsx",
  // Envoi au client.
  "src/app/(app)/app/devis/[id]/_actions/share.ts",
  // Facturation : « introuvable » au moment d'encaisser.
  "src/app/(app)/app/factures/_actions/emit.ts",
  // Réponse du client : « lien invalide » au moment de la SIGNATURE.
  "src/app/(public)/devis/[token]/_actions/respond.ts",
  // Chat de modification : l'IA écrit dans un devis déjà enregistré.
  "src/app/api/chat/devis/[devisId]/route.ts",
];

function source(rel: string): string {
  return readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("lectures d'existence — une panne n'est pas une absence", () => {
  // Note : `.single()` subsiste légitimement dans ces fichiers, pour des lignes
  // GARANTIES (relecture après insertion) ou dont l'absence dégrade proprement
  // (profil, client, lus en `?.`). Seules les lectures qui décident de
  // l'existence sont concernées ici.
  it.each(LECTURES_D_EXISTENCE)("distingue l'échec de l'absence dans %s", (rel) => {
    const src = source(rel);
    expect(src).toContain("maybeSingle()");
    // Une erreur de lecture doit être signalée, pas avalée.
    expect(src).toContain("reportLoadError");
  });

  it("ne présente jamais « introuvable » au client sur un échec de lecture", () => {
    const src = source("src/app/(public)/devis/[token]/page.tsx");

    // La branche d'erreur passe AVANT la branche « absent », et ne parle pas
    // d'un devis qui n'existerait plus.
    const iErreur = src.indexOf("if (error)");
    const iAbsent = src.indexOf("if (!devis)");
    expect(iErreur).toBeGreaterThan(-1);
    expect(iAbsent).toBeGreaterThan(iErreur);

    expect(src).toContain("Devis momentanément indisponible");
    expect(src).toContain("le lien reste valable");
  });
});
