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
    expect(svg).toContain('data-brand-concept="stopwatch-one"');
    expect(svg).not.toMatch(/<text|font-family=/i);
  });

  it("defines the professional chantier palette", () => {
    const css = read("src/app/brand.css");

    for (const declaration of [
      "--brand-ink: #102a43",
      "--brand-paper: #fbfaf7",
      "--brand-concrete: #e8e4dc",
      "--brand-action: #0f6b78",
      "--brand-signal: #f47a2a",
      "--brand-line: #cbd2d6",
    ]) {
      expect(css).toContain(declaration);
    }

    expect(css).not.toContain("--1minpro-gradient-speed");
    expect(css).not.toContain("--brand-plaster");
  });

  it("uses the stopwatch mark in the interactive demo header", () => {
    const demoApp = read("src/app/demo/_components/demo-app.tsx");

    expect(demoApp).toContain('/brand/mark.svg');
    expect(demoApp).not.toMatch(/>\s*1m\s*</);
  });
});
