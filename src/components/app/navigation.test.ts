import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_NAV_ITEMS, CREATE_QUOTE_ACTION, MOBILE_NAV_ITEMS } from "./navigation";

const ROOT = process.cwd();

function pageForHref(href: string): string {
  const suffix = href === "/app" ? "" : href.replace(/^\/app\/?/, "");
  return join(ROOT, "src/app/(app)/app", suffix, "page.tsx");
}

describe("authenticated product navigation", () => {
  it("contains only real destinations", () => {
    for (const item of APP_NAV_ITEMS) {
      expect(existsSync(pageForHref(item.href)), item.href).toBe(true);
    }
  });

  it("keeps one explicit quote creation action", () => {
    expect(CREATE_QUOTE_ACTION).toEqual({
      href: "/app/devis/nouveau",
      label: "Nouveau devis",
    });
    expect(existsSync(pageForHref(CREATE_QUOTE_ACTION.href))).toBe(true);
  });

  it("uses a focused French mobile navigation without dead links", () => {
    expect(MOBILE_NAV_ITEMS.map((item) => item.href)).toEqual([
      "/app",
      "/app/devis",
      "/app/factures",
      "/app/prestations",
      "/app/profil",
    ]);
    expect(APP_NAV_ITEMS.map((item) => item.href)).not.toContain("/app/parametres");
    expect(APP_NAV_ITEMS.map((item) => item.href)).not.toContain("/app/clients");
    expect(APP_NAV_ITEMS[0]?.label).toBe("Vue d’ensemble");
  });
});
