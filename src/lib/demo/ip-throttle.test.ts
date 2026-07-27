import { describe, it, expect, beforeEach } from "vitest";
import {
  consumeDemoIpQuota,
  __resetDemoIpQuota,
  DEMO_IP_LIMIT,
  DEMO_IP_WINDOW_MS,
} from "./ip-throttle";

const T0 = 1_800_000_000_000;

beforeEach(() => __resetDemoIpQuota());

describe("consumeDemoIpQuota — protection du budget IA sur endpoint public", () => {
  it("autorise les premiers appels et décompte le restant", () => {
    const first = consumeDemoIpQuota("1.2.3.4", T0);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(DEMO_IP_LIMIT - 1);
  });

  it("bloque au-delà de la limite pour une même IP", () => {
    for (let i = 0; i < DEMO_IP_LIMIT; i++) {
      expect(consumeDemoIpQuota("1.2.3.4", T0).allowed).toBe(true);
    }
    const over = consumeDemoIpQuota("1.2.3.4", T0);
    expect(over).toEqual({ allowed: false, remaining: 0 });
  });

  it("isole les IP entre elles (un visiteur n'en bloque pas un autre)", () => {
    for (let i = 0; i < DEMO_IP_LIMIT; i++) consumeDemoIpQuota("1.2.3.4", T0);
    expect(consumeDemoIpQuota("5.6.7.8", T0).allowed).toBe(true);
  });

  it("libère le quota une fois la fenêtre écoulée", () => {
    for (let i = 0; i < DEMO_IP_LIMIT; i++) consumeDemoIpQuota("1.2.3.4", T0);
    expect(consumeDemoIpQuota("1.2.3.4", T0).allowed).toBe(false);

    const apres = T0 + DEMO_IP_WINDOW_MS + 1;
    expect(consumeDemoIpQuota("1.2.3.4", apres).allowed).toBe(true);
  });

  it("fenêtre GLISSANTE : les appels anciens sortent un à un", () => {
    // Un appel à T0, le reste juste après.
    consumeDemoIpQuota("1.2.3.4", T0);
    for (let i = 1; i < DEMO_IP_LIMIT; i++) {
      consumeDemoIpQuota("1.2.3.4", T0 + 1000);
    }
    expect(consumeDemoIpQuota("1.2.3.4", T0 + 2000).allowed).toBe(false);

    // Juste après l'expiration du PREMIER appel, une place se libère.
    const t = T0 + DEMO_IP_WINDOW_MS + 1;
    expect(consumeDemoIpQuota("1.2.3.4", t).allowed).toBe(true);
  });

  it.each([null, undefined, "", "   "])(
    "traite une IP absente (%o) comme un appelant unique, sans laisser passer sans limite",
    (ip) => {
      for (let i = 0; i < DEMO_IP_LIMIT; i++) {
        consumeDemoIpQuota(ip as string | null, T0);
      }
      expect(consumeDemoIpQuota(ip as string | null, T0).allowed).toBe(false);
    }
  );

  it("ne consomme pas de quota supplémentaire quand il est déjà épuisé", () => {
    for (let i = 0; i < DEMO_IP_LIMIT; i++) consumeDemoIpQuota("9.9.9.9", T0);
    consumeDemoIpQuota("9.9.9.9", T0);
    consumeDemoIpQuota("9.9.9.9", T0);
    // Après la fenêtre, le quota complet est de nouveau disponible : les appels
    // refusés ne doivent pas s'être accumulés dans la fenêtre.
    const apres = T0 + DEMO_IP_WINDOW_MS + 1;
    expect(consumeDemoIpQuota("9.9.9.9", apres).remaining).toBe(DEMO_IP_LIMIT - 1);
  });
});
