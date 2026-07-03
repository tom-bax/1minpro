# 🔁 Workflow de fin de session (token-cheap)

Objectif : à chaque fin de bilan de session, **vérifier que tout est sain, puis
committer/pousser** — sans dépenser de tokens LLM pour la partie mécanique.

## Principe

> La vérification est **déterministe** (un script shell), pas un raisonnement LLM.
> Le modèle n'intervient QUE si le script détecte une erreur à corriger.

Un « wrap » de session propre coûte donc **~1 appel d'outil**, pas une boucle
d'analyse. C'est là qu'est l'économie de tokens.

## Commandes

```bash
npm run preflight              # vérifie seulement (ne touche à rien)
npm run wrap                   # vérifie + pousse les commits en avance
npm run wrap -- -m "feat: …"   # vérifie + commit tout + pousse
```

## Ce que `preflight` contrôle (dans l'ordre, échec = stop)

| # | Contrôle | Auto-corrige ? |
|---|----------|----------------|
| 1 | **Secrets** dans les fichiers suivis (clés Anthropic/Stripe, clés privées) | non — bloque |
| 2 | **ESLint** | oui (`--fix` du mécanique) |
| 3 | **Types** (`tsc --noEmit`) | non |
| 4 | **Tests** (Vitest) | non |
| 5 | **Git** : modifications non committées / commits non poussés | informatif |

Les logs détaillés vont dans `$TMPDIR` ; la console n'affiche qu'un bilan compact
(et le tail des erreurs en cas d'échec) — pour que, si un agent lit la sortie,
elle tienne en quelques lignes.

## Garde-fous (choix « senior »)

- **Jamais de commit silencieux** : `wrap` ne committe que si tu passes `-m`.
  Un message = une intention explicite (pas de « wip » fourre-tout généré).
- **Jamais de push direct sur `master`/`main`** : `wrap` refuse et te renvoie sur
  une branche dédiée.
- **Le build complet reste dans la CI** (`.github/workflows/ci.yml`) : `preflight`
  fait `tsc --noEmit` (rapide) plutôt qu'un `next build` (lent) pour rester
  utilisable à chaque itération. La CI est le filet final avant merge.

## Option : lancer preflight automatiquement (hook Claude Code)

Si tu veux qu'il tourne à la fin de chaque session **sans y penser**, ajoute un
hook `Stop` dans `.claude/settings.json` du projet :

```json
{
  "hooks": {
    "Stop": [
      { "command": "bash scripts/preflight.sh", "description": "Vérif de fin de session" }
    ]
  }
}
```

> Compromis : le hook `Stop` se déclenche à chaque fin de tour de l'agent, donc
> il relance tests + types à chaque fois (quelques secondes). Si c'est trop
> fréquent à ton goût, garde l'appel **manuel** `npm run wrap` en fin de session —
> c'est le plus économe et le plus contrôlé.
