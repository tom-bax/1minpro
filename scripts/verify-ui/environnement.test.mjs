import { describe, it, expect } from "vitest";
import { decideEnvironnementMesure, SOCLE_ABSENT } from "./environnement.mjs";

const PLACEHOLDER = {
  NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "placeholder-service-key",
};
const LOCAL = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54621",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-local",
  SUPABASE_SERVICE_ROLE_KEY: "service-local",
};
const DISTANTE = {
  NEXT_PUBLIC_SUPABASE_URL: "https://irzihylsnarurafaqrwx.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-reelle",
  SUPABASE_SERVICE_ROLE_KEY: "service-reelle",
};

describe("decideEnvironnementMesure", () => {
  it("laisse l'environnement de l'appelant quand aucune session n'est exigée", () => {
    // Les pages publiques se mesurent très bien avec des valeurs de remplacement.
    const env = decideEnvironnementMesure({
      exigerSession: false,
      heritees: PLACEHOLDER,
      locaux: LOCAL,
    });
    expect(env).toEqual(PLACEHOLDER);
  });

  it("impose le socle local dès qu'une session est exigée", () => {
    // Le défaut corrigé : l'appelant devait exporter trois variables à la main,
    // et sans elles la suite accusait le socle au lieu de l'environnement.
    const env = decideEnvironnementMesure({
      exigerSession: true,
      heritees: PLACEHOLDER,
      locaux: LOCAL,
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe(LOCAL.NEXT_PUBLIC_SUPABASE_URL);
  });

  it("préfère le socle local à une base DISTANTE correctement configurée", () => {
    // Ce n'est pas un effet de bord, c'est le garde-fou : ouvrir une session
    // sur une base réelle ferait des mesures sur de vraies données d'artisans.
    const env = decideEnvironnementMesure({
      exigerSession: true,
      heritees: DISTANTE,
      locaux: LOCAL,
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe(LOCAL.NEXT_PUBLIC_SUPABASE_URL);
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBe(LOCAL.SUPABASE_SERVICE_ROLE_KEY);
  });

  it("refuse de mesurer plutôt que de mesurer à côté, quand le socle est éteint", () => {
    expect(() =>
      decideEnvironnementMesure({ exigerSession: true, heritees: PLACEHOLDER, locaux: null })
    ).toThrow(/socle local ne repond pas/);
  });

  it("dit comment démarrer le socle, pas seulement qu'il manque", () => {
    // Un diagnostic sans geste renvoie à la même perte de temps.
    expect(SOCLE_ABSENT).toMatch(/supabase start/);
    expect(SOCLE_ABSENT).toMatch(/db-local\.mjs --reinitialiser/);
  });

  it("explique POURQUOI une base distante ne convient pas", () => {
    expect(SOCLE_ABSENT).toMatch(/vraies donnees/);
  });
});
