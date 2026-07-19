import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Sentry production setup", () => {
  it("captures root React rendering errors", () => {
    const globalError = readFileSync(join(ROOT, "src/app/global-error.tsx"), "utf8");

    expect(globalError).toContain("Sentry.captureException(error)");
    expect(globalError).toContain("reset()");
  });

  it("uses the current debug-log treeshaking option", () => {
    const nextConfig = readFileSync(join(ROOT, "next.config.ts"), "utf8");

    expect(nextConfig).toContain("removeDebugLogging: true");
    expect(nextConfig).not.toContain("disableLogger:");
  });
});
