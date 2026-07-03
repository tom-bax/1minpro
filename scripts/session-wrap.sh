#!/usr/bin/env bash
#
# Session-wrap — clôture propre de fin de session.
#   1. lance preflight (bloque si un contrôle dur échoue) ;
#   2. commit SI un message est fourni (jamais de commit silencieux à l'aveugle) ;
#   3. push les commits en avance.
#
#   Usage :
#     npm run wrap                      # vérifie + pousse (n'auto-commit pas)
#     npm run wrap -- -m "feat: …"      # vérifie + commit + pousse
#
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

msg=""
[ "${1:-}" = "-m" ] && msg="${2:-}"

# 1. Porte de vérification
bash scripts/preflight.sh || {
  printf "\n\033[31mClôture annulée : corrige les erreurs ci-dessus.\033[0m\n"
  exit 1
}

branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" = "master" ] || [ "$branch" = "main" ]; then
  printf "\n\033[33m⚠ Tu es sur %s — travaille sur une branche dédiée, pas de push direct.\033[0m\n" "$branch"
  exit 1
fi

# 2. Commit (uniquement si message fourni)
if [ -n "$(git status --porcelain)" ]; then
  if [ -n "$msg" ]; then
    git add -A && git commit -q -m "$msg" && printf "\033[32m✓ commit créé\033[0m : %s\n" "$msg"
  else
    printf "\n\033[33m● Modifications non committées.\033[0m Relance avec un message :\n"
    printf "   npm run wrap -- -m \"type: description\"\n\n"
    git status --short
    exit 0
  fi
fi

# 3. Push des commits en avance
if git rev-parse --abbrev-ref '@{u}' >/dev/null 2>&1; then
  ahead=$(git rev-list --count '@{u}..HEAD')
  if [ "$ahead" != "0" ]; then
    git push && printf "\033[32m✓ %s commit(s) poussé(s)\033[0m sur %s\n" "$ahead" "$branch"
  else
    printf "\033[32m✓ déjà à jour — rien à pousser\033[0m\n"
  fi
else
  git push -u origin "$branch" && printf "\033[32m✓ branche %s poussée (upstream créé)\033[0m\n" "$branch"
fi
