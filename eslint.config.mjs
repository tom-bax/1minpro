import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Convention : un identifiant préfixé par « _ » est volontairement inutilisé
  // (argument d'API conservé pour la signature, variable de déstructuration ignorée…).
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Build isolé de `verify:ui` (NEXT_DIST_DIR=.next-verify, cf. next.config.ts) :
    // du code généré, jamais à relire. Son absence ici faisait sortir `npm run lint`
    // en 1 sous 26 000 diagnostics dès que `verify:ui` avait tourné une fois. La CI,
    // elle, n'était pas touchée : `.next-verify` est ignoré par git, donc absent
    // d'un checkout neuf.
    ".next-verify/**",
    "coverage/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Worktrees d'agents : ils contiennent leurs propres sources et artefacts
    // de build, qui ne doivent jamais être lintés depuis le worktree courant.
    ".claude/worktrees/**",
  ]),
]);

export default eslintConfig;
