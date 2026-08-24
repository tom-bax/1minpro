/**
 * Audit RLS — analyse PURE du SQL du dépôt. Aucune dépendance, aucun réseau.
 *
 * POURQUOI CE MODULE EXISTE. Une policy Postgres est un filtre de LIGNES, pas
 * une exigence sur l'appelant. Le dépôt a porté pendant des mois cette policy :
 *
 *   create policy "devis public read by token" on public.devis for select
 *     using (share_token is not null and (share_expires_at is null
 *            or share_expires_at > now()));
 *
 * dont le commentaire annonçait « restreinte au token non expiré ». Elle ne
 * compare aucun token : toute ligne PORTANT un token devenait lisible par
 * quiconque présente la clé `anon` — publique par conception. Et comme les
 * policies permissives se cumulent par OU, tout artisan authentifié lisait
 * aussi les devis partagés de tous les autres.
 *
 * Aucun test unitaire ne pouvait attraper ça : le SQL est valide, l'app
 * fonctionne, et le défaut ne se voit qu'en relisant le prédicat. Ce module
 * relit donc le prédicat à notre place, à chaque exécution de la suite.
 *
 * LA RÈGLE. Une policy est « contrainte » si son prédicat rattache la ligne à
 * l'appelant — `auth.uid()`, `auth.jwt()` ou `current_setting('request.jwt…')`.
 * Sinon elle est « ouverte » : elle décide de la visibilité sur le seul contenu
 * de la ligne, donc identiquement pour tout le monde.
 *
 * ÉCHAPPATOIRE ASSUMÉE. Une ouverture délibérée reste possible, mais elle doit
 * être écrite, juste au-dessus du `create policy` :
 *
 *   -- rls-audit: ouverture assumee — <raison>
 *
 * L'audit la relaie alors dans son rapport au lieu de la refuser. Une ouverture
 * silencieuse, elle, fait échouer la vérification.
 */

/** Marqueurs prouvant que le prédicat dépend de l'appelant, pas que de la ligne. */
const MARQUEURS_APPARTENANCE = ["auth.uid()", "auth.jwt()", "current_setting('request.jwt"];

/**
 * Retire les commentaires `--` jusqu'à la fin de ligne.
 *
 * Les corps de fonction (`$$ … $$`) en contiennent, mais ce module ne les
 * analyse pas : seules les instructions RLS sont recherchées, et aucune ne
 * contient de littéral où `--` serait signifiant.
 */
function sansCommentaires(sql) {
  return sql.replace(/--[^\n]*/g, "");
}

/**
 * Extrait le contenu parenthésé qui suit `motCle`, en comptant les parenthèses.
 *
 * Une expression régulière ne suffit pas : `using (exists (select … where …))`
 * est imbriquée, et un `[^)]*` s'arrêterait à la première fermante — donc sur
 * un prédicat tronqué, dont on conclurait n'importe quoi.
 */
function clause(corps, motCle) {
  const debut = corps.toLowerCase().indexOf(motCle);
  if (debut === -1) return null;
  let i = corps.indexOf("(", debut + motCle.length);
  if (i === -1) return null;
  let profondeur = 0;
  for (let j = i; j < corps.length; j++) {
    if (corps[j] === "(") profondeur++;
    else if (corps[j] === ")") {
      profondeur--;
      if (profondeur === 0) return corps.slice(i + 1, j);
    }
  }
  return null; // parenthèses non refermées : traité comme absent, donc non contraint
}

/** Le prédicat rattache-t-il la ligne à l'appelant ? */
export function predicatContraint(predicat) {
  if (!predicat) return false;
  const p = predicat.toLowerCase();
  return MARQUEURS_APPARTENANCE.some((m) => p.includes(m.toLowerCase()));
}

/** Noms de policies dont l'ouverture est explicitement assumée dans le SQL. */
function ouverturesAssumees(sqlBrut) {
  const noms = new Map();
  const re = /--\s*rls-audit:\s*ouverture assumee\s*(?:[—-]\s*)?([^\n]*)\n\s*create\s+policy\s+"([^"]+)"/gi;
  let m;
  while ((m = re.exec(sqlBrut)) !== null) noms.set(m[2], (m[1] || "").trim() || "sans raison ecrite");
  return noms;
}

/**
 * Rejoue les fichiers SQL DANS L'ORDRE et rend l'état FINAL.
 *
 * L'ordre est ce qui rend l'audit juste : une policy créée dans `schema.sql`,
 * recréée par une migration puis supprimée par une autre ne doit plus compter.
 * Un audit qui se contenterait de chercher `create policy` verrait des policies
 * qui n'existent plus, et raterait celles qui ont été redéfinies.
 *
 * @param fichiers  [{ nom, sql }] dans l'ordre d'application
 */
export function auditerSql(fichiers) {
  const tables = new Map(); // nom -> { rls: bool, policies: Map, definieDans: string }
  const assumees = new Map();

  const table = (nom) => {
    if (!tables.has(nom)) tables.set(nom, { nom, rls: false, policies: new Map(), definieDans: null });
    return tables.get(nom);
  };

  for (const f of fichiers) {
    for (const [nom, raison] of ouverturesAssumees(f.sql)) assumees.set(nom, raison);
    const sql = sansCommentaires(f.sql);

    // Un seul balayage ordonné : l'ordre relatif des instructions est le sens.
    // Regex LITTERALE et non `new RegExp("...")` : dans un litteral de chaine
    // JS, "\s" vaut "s" — la version chaine de cette regex ne matchait donc
    // rien du tout, et l'audit rendait un « 0/0 tables protegees » vert.
    // Un controle qui passe a vide est pire que pas de controle.
    const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)|alter\s+table\s+(?:public\.)?(\w+)\s+enable\s+row\s+level\s+security|drop\s+policy\s+(?:if\s+exists\s+)?"([^"]+)"\s+on\s+(?:public\.)?(\w+)|create\s+policy\s+"([^"]+)"\s+on\s+(?:public\.)?(\w+)([^;]*);/gis;

    let m;
    while ((m = re.exec(sql)) !== null) {
      const [, creee, rlsOn, dropNom, dropTable, polNom, polTable, corps] = m;
      if (creee) table(creee).definieDans ??= f.nom;
      else if (rlsOn) table(rlsOn).rls = true;
      else if (dropNom) table(dropTable).policies.delete(dropNom);
      else if (polNom) {
        const using = clause(corps ?? "", "using");
        const check = clause(corps ?? "", "with check");
        table(polTable).policies.set(polNom, {
          nom: polNom,
          table: polTable,
          fichier: f.nom,
          commande: (corps ?? "").match(/for\s+(all|select|insert|update|delete)/i)?.[1]?.toLowerCase() ?? "all",
          using,
          withCheck: check,
        });
      }
    }
  }

  const defauts = [];
  const ouvertes = [];

  for (const t of tables.values()) {
    if (!t.rls) {
      defauts.push({
        gravite: "critique",
        table: t.nom,
        motif: t.policies.size > 0
          // Une policy sur une table sans RLS est INERTE : Postgres l'ignore
          // en silence. L'intention est écrite, la protection n'existe pas.
          ? `RLS non activee alors que ${t.policies.size} policy(s) y sont declarees : Postgres les ignore`
          : "RLS non activee et aucune policy : table entierement exposee",
      });
      continue;
    }
    for (const p of t.policies.values()) {
      // Postgres : `with check` omis sur une policy `for all` reprend `using`.
      const contrainte = predicatContraint(p.using) || predicatContraint(p.withCheck);
      if (contrainte) continue;
      if (assumees.has(p.nom)) {
        ouvertes.push({ ...p, raison: assumees.get(p.nom) });
        continue;
      }
      defauts.push({
        gravite: "critique",
        table: t.nom,
        policy: p.nom,
        fichier: p.fichier,
        motif:
          "le predicat ne rattache la ligne a aucun appelant (ni auth.uid(), ni auth.jwt()) : " +
          "il decide sur le seul contenu de la ligne, donc identiquement pour tout le monde",
      });
    }
  }

  return {
    tables: [...tables.values()].sort((a, b) => a.nom.localeCompare(b.nom)),
    defauts,
    ouverturesAssumees: ouvertes,
    protegees: [...tables.values()].filter((t) => t.rls).length,
    total: tables.size,
  };
}
