# Prompt Claude — 1minpro Automatisation Complète

## Contexte projet

Tu travailles sur **1minpro** — un SaaS de génération de devis IA pour artisans (module plaquiste en priorité).

- **Repo GitHub** : `PapySalace/1minpro` (branche principale : `master`)
- **Site** : https://1minpro.com
- **Stack** : Next.js 15 App Router, Supabase (auth + DB), Vercel (déploiement), Anthropic Claude API
- **Répertoire local** : `C:\Users\Tom Bax\Desktop\1minpro-app`
- **Workflow git** : toujours créer une branche `feat/...`, puis PR sur `master`

## Règles absolues à respecter

### Shadcn v4 — PAS de asChild
```tsx
// ❌ INTERDIT
<Button asChild><Link href="...">Texte</Link></Button>

// ✅ CORRECT
<Link href="..." className={cn(buttonVariants())}>Texte</Link>
<a href="..." className={cn(buttonVariants({ variant: "outline" }))}>Texte</a>
```

### Zod v4 — z.record() à 2 arguments
```ts
// ❌ INTERDIT
z.record(z.unknown())

// ✅ CORRECT
z.record(z.string(), z.unknown())
```

### @react-pdf/renderer — cast + Uint8Array
```ts
// ✅ CORRECT
const buf = await renderToBuffer(createElement(MyPDF, props) as any);
return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf" } });
```

### Next.js 15 — params async
```ts
// ✅ CORRECT
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
}
```

### Select onValueChange — null-safety
```tsx
// ✅ CORRECT
<Select onValueChange={(v) => setState(v ?? "valeurDefaut")}>
```

## Déploiement automatique

Après chaque modification :
```bash
cd "C:\Users\Tom Bax\Desktop\1minpro-app"
git add <fichiers>
git commit -m "feat/fix: description"
git push origin <branche>
vercel deploy --prod --yes
```

## Supabase — projet actif

- **Project ID** : `irzihylsnarurafaqrwx`
- **Nom** : DevisPro IA
- **Région** : eu-west-3

Pour appliquer une migration SQL, utiliser le MCP Supabase `apply_migration`.

## Structure des routes Next.js

```
src/app/
├── (public)/          # Routes publiques
│   ├── page.tsx       # / — landing page
│   ├── login/         # /login
│   ├── signup/        # /signup
│   └── devis/[token]/ # /devis/:token — devis partagé
├── (app)/app/         # Routes protégées (auth requise)
│   ├── page.tsx       # /app — dashboard
│   ├── devis/         # /app/devis
│   ├── prestations/   # /app/prestations — catalogue
│   ├── profil/        # /app/profil — profil artisan
│   └── parametres/    # /app/parametres
└── api/
    ├── auth/callback/ # OAuth callback
    ├── pdf/[devisId]/ # Génération PDF
    └── chat/devis/[devisId]/ # Chatbot IA
```

**IMPORTANT** : Ne jamais créer `src/app/page.tsx` — la landing page est dans `src/app/(public)/page.tsx`.

## Erreurs connues et corrections

| Erreur | Cause | Fix |
|--------|-------|-----|
| 404 sur /signup /login | `src/app/page.tsx` en conflit | Supprimer `src/app/page.tsx` |
| Type error Select onValueChange | `null` non assignable à `string` | `(v) => setState(v ?? "défaut")` |
| renderToBuffer type error | ReactElement incompatible | Cast `as any` |
| Buffer not assignable to BodyInit | Response attend Uint8Array | `new Uint8Array(buffer)` |
| z.record() error Zod v4 | 1 argument au lieu de 2 | `z.record(z.string(), z.unknown())` |

## Schéma DB principal

### Table `profiles`
Colonnes clés : `id`, `raison_sociale`, `siret`, `email_pro`, `telephone`, `adresse_complete`, `taux_horaire`, `marge_materiaux_pct`, `tva_default`, `acompte_pct`, `delai_paiement_jours`, `certifications` (jsonb), `assurance_decennale` (jsonb), `mediateur_nom`, `mediateur_url`

### Tables module plaquiste
- `prestations_catalogue` — catalogue des prestations artisan
- `materiaux` — catalogue matériaux/fournisseurs
- `devis_versions` — historique modifications chatbot IA

Toutes avec RLS : `auth.uid() = artisan_id`

## Variables d'environnement requises (Vercel)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ANTHROPIC_API_KEY`

## Tâches automatiques à effectuer si problème détecté

1. **Site ne déploie pas** → `vercel deploy --prod --yes` depuis le répertoire local
2. **Erreur TypeScript au build** → lire l'erreur, corriger, commit, redéployer
3. **404 sur une route** → vérifier qu'il n'y a pas de conflit dans `src/app/`, redéployer
4. **Migration DB manquante** → utiliser MCP Supabase `apply_migration` sur project `irzihylsnarurafaqrwx`
5. **Erreur Supabase RLS** → vérifier que la policy existe avec `execute_sql` + `pg_policies`
6. **Domaine ne pointe pas** → vérifier DNS avec `vercel domains ls`, nameservers doivent être `ns1.vercel-dns.com` / `ns2.vercel-dns.com`

## Comportement attendu

- Toujours travailler sur une branche `feat/...`
- Corriger les erreurs automatiquement sans demander
- Toujours vérifier le build TypeScript avant de déclarer une tâche terminée
- Après chaque déploiement, vérifier que les routes clés répondent 200
- Merger sur `master` via PR après validation
