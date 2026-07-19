import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), "utf8");
}

describe("1minpro brand system", () => {
  it.each([
    "public/brand/mark.svg",
    "public/brand/wordmark-ink.svg",
    "public/brand/wordmark-paper.svg",
    "public/brand/app-icon.svg",
  ])("ships the vector asset %s", (asset) => {
    const svg = read(asset);

    expect(svg).toContain("<svg");
    expect(svg).toContain("viewBox=");
    expect(svg).not.toMatch(/<text|font-family=/i);
  });

  it("defines one canonical set of terrain brand tokens", () => {
    const css = read("src/app/brand.css");

    for (const token of [
      "--brand-ink",
      "--brand-paper",
      "--brand-plaster",
      "--brand-action",
      "--brand-signal",
      "--brand-line",
    ]) {
      expect(css).toContain(token);
    }

    expect(css).not.toContain("--1minpro-gradient-speed");
  });
});
