#!/usr/bin/env bash
#
# Preflight — porte de vérification DÉTERMINISTE de fin de session.
# Objectif : détecter (et auto-corriger ce qui peut l'être) tout problème avant
# un push, SANS coûter de tokens LLM. Le modèle n'intervient que si ce script
# signale une erreur qu'il faut corriger à la main.
#
#   Usage : npm run preflight
#   Sortie : bilan compact ✓/✗ ; exit 1 si un contrôle dur échoue.
#
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

fail=0
tmp="${TMPDIR:-/tmp}"
step() { printf "\n\033[1m→ %s\033[0m\n" "$1"; }
ok()   { printf "  \033[32m✓ %s\033[0m\n" "$1"; }
ko()   { printf "  \033[31m✗ %s\033[0m\n" "$1"; fail=1; }
warn() { printf "  \033[33m● %s\033[0m\n" "$1"; }

# ── 1. Secrets (échec dur) ──────────────────────────────────────────────────
step "Secrets"
SECRET_RE='sk-ant-api03-[A-Za-z0-9_-]{20,}|sk_live_[0-9A-Za-z]{20,}|whsec_[0-9A-Za-z]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----'
if git grep -nEI "$SECRET_RE" -- ':!*.example' ':!scripts/**' >"$tmp/pf_secret.log" 2>/dev/null; then
  cat "$tmp/pf_secret.log"; ko "secret potentiel dans un fichier suivi"
else
  ok "aucun secret détecté"
fi

# ── 2. ESLint (auto-fix du mécanique) ───────────────────────────────────────
step "ESLint (--fix)"
if npx --no-install eslint --fix >"$tmp/pf_lint.log" 2>&1; then
  ok "lint propre"
else
  tail -20 "$tmp/pf_lint.log"; ko "erreurs de lint (non auto-corrigeables)"
fi

# ── 3. Types (tsc --noEmit) ─────────────────────────────────────────────────
step "TypeScript"
if npx --no-install tsc --noEmit >"$tmp/pf_tsc.log" 2>&1; then
  ok "types OK"
else
  tail -25 "$tmp/pf_tsc.log"; ko "erreurs de type"
fi

# ── 4. Tests ────────────────────────────────────────────────────────────────
step "Tests"
if npm run --silent test >"$tmp/pf_test.log" 2>&1; then
  ok "$(grep -Eo '[0-9]+ passed' "$tmp/pf_test.log" | tail -1 || echo 'verts')"
else
  tail -30 "$tmp/pf_test.log"; ko "tests en échec"
fi

# ── 5. État Git (informationnel) ────────────────────────────────────────────
step "Git"
branch=$(git rev-parse --abbrev-ref HEAD)
if [ -n "$(git status --porcelain)" ]; then
  warn "modifications non committées"
else
  ok "arbre propre"
fi
if git rev-parse --abbrev-ref '@{u}' >/dev/null 2>&1; then
  ahead=$(git rev-list --count '@{u}..HEAD')
  [ "$ahead" != "0" ] && warn "$ahead commit(s) non poussé(s)"
else
  warn "branche sans upstream (jamais poussée)"
fi

echo
if [ "$fail" = "0" ]; then
  printf "\033[32m✓ Preflight OK\033[0m — branche \033[1m%s\033[0m\n" "$branch"
else
  printf "\033[31m✗ Preflight ÉCHOUÉ\033[0m — corrige les points ✗ avant de pousser.\n"
  exit 1
fi
