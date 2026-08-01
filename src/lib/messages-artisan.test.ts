import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  SESSION_EXPIREE,
  IA_INDISPONIBLE,
  PAIEMENT_INDISPONIBLE,
} from "@/lib/messages-artisan";

/**
 * Garde structurelle : **zéro jargon technique à l'écran**.
 *
 * La règle est ancienne dans ce produit, mais rien ne la faisait respecter. On y
 * lisait « Non authentifié » à douze endroits — une phrase qui ne dit ni ce qui
 * s'est passé, ni le geste qui répare — et « Import IA indisponible (clé
 * Anthropic non configurée) », qui nomme à l'artisan un fournisseur et une
 * variable d'hébergement sur lesquels il n'a aucune prise.
 *
 * Ce test lit les messages RÉELLEMENT écrits dans le code, pas une liste tenue à
 * la main : c'est la seule façon qu'il reste vrai.
 */

/** Termes qui n'ont rien à faire sous les yeux d'un artisan. */
const JARGON = [
  "Anthropic",
  "Supabase",
  "PostgREST",
  "Stripe",
  "Resend",
  "Sentry",
  "webhook",
  "RLS",
  "SDK",
  "API",
  "timeout",
  "undefined",
  "JSON",
  "Non authentifié",
];

/**
 * Fichiers dont les messages ne sont JAMAIS lus par un artisan.
 *
 * Un webhook parle à Stripe, un cron à la plateforme : y interdire le nom du
 * fournisseur rendrait les journaux illisibles sans rien gagner pour personne.
 */
const HORS_PORTEE = [
  join("api", "stripe"),
  join("api", "cron"),
  join("api", "public"), // destinataire = le client final, couvert par ses propres pages
];

function fichiersSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dir, e.name);
    if (e.isDirectory()) return fichiersSources(chemin);
    if (!/\.tsx?$/.test(e.name) || e.name.includes(".test.")) return [];
    return [chemin];
  });
}

/** Messages destinés à l'artisan : `error: "…"` et `toast.xxx("…")`. */
function messagesUtilisateur(src: string): string[] {
  const trouves: string[] = [];
  for (const m of src.matchAll(/\berror:\s*"([^"\n]{8,})"/g)) trouves.push(m[1]);
  for (const m of src.matchAll(/\btoast\.\w+\(\s*"([^"\n]{8,})"/g)) trouves.push(m[1]);
  return trouves;
}

const FICHIERS = fichiersSources(join(process.cwd(), "src", "app")).filter(
  (f) => !HORS_PORTEE.some((exclu) => f.includes(exclu))
);

describe("messages destinés à l'artisan", () => {
  it("trouve bien des messages à contrôler", () => {
    const total = FICHIERS.reduce(
      (n, f) => n + messagesUtilisateur(readFileSync(f, "utf8")).length,
      0
    );
    // Si l'extraction cesse de trouver quoi que ce soit, le test passerait à
    // vide en donnant l'illusion d'une garantie.
    expect(total).toBeGreaterThan(15);
  });

  it("n'emploie aucun terme technique", () => {
    const fautes: string[] = [];
    for (const f of FICHIERS) {
      for (const msg of messagesUtilisateur(readFileSync(f, "utf8"))) {
        for (const terme of JARGON) {
          if (msg.toLowerCase().includes(terme.toLowerCase())) {
            fautes.push(`${f.replace(process.cwd(), "")} → « ${msg} » (${terme})`);
          }
        }
      }
    }
    expect(fautes).toEqual([]);
  });

  it("ne nomme aucune variable d'environnement", () => {
    // `ANTHROPIC_API_KEY`, `RESEND_API_KEY`… : l'artisan ne peut rien en faire,
    // et les citer expose la configuration de l'hébergement.
    const fautes: string[] = [];
    for (const f of FICHIERS) {
      for (const msg of messagesUtilisateur(readFileSync(f, "utf8"))) {
        if (/\b[A-Z][A-Z0-9]*(_[A-Z0-9]+)+\b/.test(msg)) {
          fautes.push(`${f.replace(process.cwd(), "")} → « ${msg} »`);
        }
      }
    }
    expect(fautes).toEqual([]);
  });
});

describe("formulations partagées", () => {
  it.each([
    ["session expirée", SESSION_EXPIREE],
    ["IA indisponible", IA_INDISPONIBLE],
    ["paiement indisponible", PAIEMENT_INDISPONIBLE],
  ])("« %s » dit quoi faire, pas ce qui a cassé", (_nom, message) => {
    // Un message d'erreur qui n'indique aucun geste laisse l'artisan sur place.
    expect(message).toMatch(/reconnecte|réessaie|plus tard/i);
    for (const terme of JARGON) {
      expect(message.toLowerCase()).not.toContain(terme.toLowerCase());
    }
  });

  it("rassure sur ce qui n'est pas perdu", () => {
    // Sur un chantier, la crainte n'est pas la panne : c'est de refaire le devis.
    expect(SESSION_EXPIREE).toMatch(/rien n'est perdu/i);
    expect(IA_INDISPONIBLE).toMatch(/conservé/i);
  });
});
