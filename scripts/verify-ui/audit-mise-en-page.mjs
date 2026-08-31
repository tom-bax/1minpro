import { contexteMobile, preparerPage, titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * Mise en page sur téléphone : rien ne doit sortir de l'écran, rien ne doit
 * être rogné sans recours, et ce qu'on doit toucher doit être touchable.
 *
 * CE QUI FAIT ÉCHOUER (défauts réels, déjà rencontrés) :
 *   • un débordement horizontal du document ;
 *   • un élément qui sort du viewport sans conteneur défilable — c'est le
 *     défaut qui rendait « Total HT » invisible ET inatteignable sur /demo ;
 *   • un bloc `overflow: hidden` dont le contenu est plus large, sans ellipse ;
 *   • une cible tactile sous 24 px qui ne bénéficie PAS de l'exception
 *     d'espacement de WCAG 2.2 (critère 2.5.8, niveau AA).
 *
 * CE QUI EST SEULEMENT SIGNALÉ : les cibles entre 24 et 44 px. Conformes, mais
 * en dessous de la recommandation d'Apple — utile à savoir, pas bloquant.
 */

const AUDIT = () => {
  const vw = window.innerWidth;
  const out = {
    vw,
    docScrollWidth: document.documentElement.scrollWidth,
    horsEcran: [],
    rognes: [],
    cibles: [],
    /** Cibles ecartees et POURQUOI — affichees, jamais tues. */
    exemptes: [],
  };

  const label = (el) => {
    const cls =
      typeof el.className === "string" && el.className
        ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".")
        : "";
    const txt = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${el.tagName.toLowerCase()}${cls}${txt ? ` « ${txt} »` : ""}`;
  };

  const SELECTEUR_INTERACTIF =
    'a[href], button, [role="button"], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;

    // 1. Sortie du viewport, sauf à l'intérieur d'un conteneur défilable.
    if (r.right > vw + 1 || r.left < -1) {
      let defilable = false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === "auto" || ox === "scroll") {
          defilable = true;
          break;
        }
      }
      if (!defilable) {
        out.horsEcran.push({ el: label(el), droite: Math.round(r.right) });
      }
    }

    // 2. Contenu rogné sans recours.
    if (
      (cs.overflowX === "hidden" || cs.overflow === "hidden") &&
      el.scrollWidth > el.clientWidth + 1 &&
      el.clientWidth > 0 &&
      cs.textOverflow !== "ellipsis"
    ) {
      out.rognes.push({
        el: label(el),
        contenu: el.scrollWidth,
        visible: el.clientWidth,
      });
    }

    // 3. Cibles tactiles.
    if (el.matches(SELECTEUR_INTERACTIF) && r.width > 0 && r.height > 0) {
      // EXEMPTION — champ d'integration de formulaire, pas une cible.
      //
      // Les bibliotheques de composants (ici base-ui) doublent chaque
      // interrupteur, case et select d'un `<input>` natif de 1x1 px
      // (`clip-path: inset(50%)`), pour que la valeur parte avec le formulaire.
      // Il porte `aria-hidden="true"` ET `tabindex="-1"` : retire de l'arbre
      // d'accessibilite ET du parcours clavier. Personne ne peut le viser — la
      // vraie cible est le controle visible juste a cote.
      //
      // Sans cette exemption, /app/prestations rapportait six « cibles de 1x1 px »
      // parfaitement conformes. Une suite qui crie au loup sur du non-defaut
      // finit par etre ignoree le jour ou elle a raison.
      if (el.getAttribute("aria-hidden") === "true" && el.tabIndex === -1) {
        out.exemptes.push(label(el));
        continue;
      }
      out.cibles.push({
        el: label(el),
        w: Math.round(r.width),
        h: Math.round(r.height),
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2 + window.scrollY,
      });
    }
  }

  // Dédoublonnage des conteneurs signalant le même débordement.
  const vus = new Set();
  out.horsEcran = out.horsEcran.filter((o) => !vus.has(o.el) && vus.add(o.el));
  return out;
};

/**
 * Exception d'espacement de WCAG 2.5.8 : une cible sous 24 px reste conforme si
 * un cercle de 24 px centré sur elle n'en croise aucun autre. Sans ce calcul,
 * on signalerait à tort tous les liens de pied de page — conformes parce que
 * suffisamment espacés.
 */
function ciblesNonConformes(cibles) {
  const petites = cibles.filter((c) => c.w < 24 || c.h < 24);
  return petites.filter((c) =>
    cibles.some((autre) => {
      if (autre === c) return false;
      const d = Math.hypot(autre.cx - c.cx, autre.cy - c.cy);
      return d < 24; // deux cercles de rayon 12 se croisent
    })
  );
}

export async function auditMiseEnPage(browser, base, chemins, viewports, options = {}) {
  titre(options.titre ?? "Mise en page sur téléphone");
  let echecs = 0;

  for (const vp of viewports) {
    const ctx = await contexteMobile(browser, vp, options.session ? { storageState: options.session } : {});
    for (const chemin of chemins) {
      const page = await ctx.newPage();
      try {
        await preparerPage(page, base + chemin);
        const r = await page.evaluate(AUDIT);

        const scrollHorizontal = r.docScrollWidth > r.vw + 1;
        const nonConformes = ciblesNonConformes(r.cibles);
        const petitesTolerees = r.cibles.filter(
          (c) => (c.h < 44 || c.w < 44) && !nonConformes.includes(c)
        );

        const probleme =
          scrollHorizontal || r.horsEcran.length > 0 || r.rognes.length > 0 || nonConformes.length > 0;

        if (probleme) {
          echecs++;
          ko(`${vp.nom} ${vp.largeur}px — ${chemin}`);
          if (scrollHorizontal)
            detail(`scroll horizontal : document ${r.docScrollWidth}px pour ${r.vw}px`);
          r.horsEcran.slice(0, 6).forEach((o) =>
            detail(`hors écran (bord droit ${o.droite}px) : ${o.el}`)
          );
          r.rognes.slice(0, 6).forEach((o) =>
            detail(`rogné sans recours (${o.contenu}px dans ${o.visible}px) : ${o.el}`)
          );
          nonConformes.slice(0, 6).forEach((c) =>
            detail(`cible ${c.w}×${c.h}px, trop petite ET trop proche d'une autre : ${c.el}`)
          );
        } else {
          const notes = [];
          if (petitesTolerees.length) {
            notes.push(`${petitesTolerees.length} cible${petitesTolerees.length > 1 ? "s" : ""} sous 44px, conformes`);
          }
          if (r.exemptes.length) {
            notes.push(`${r.exemptes.length} champ${r.exemptes.length > 1 ? "s" : ""} d'intégration exempté${r.exemptes.length > 1 ? "s" : ""}`);
          }
          ok(`${vp.nom} ${vp.largeur}px — ${chemin}` + (notes.length ? `  (${notes.join(" · ")})` : ""));
        }
      } catch (e) {
        echecs++;
        ko(`${vp.nom} ${vp.largeur}px — ${chemin} : ${e.message.split("\n")[0]}`);
      }
      await page.close();
    }
    await ctx.close();
  }

  if (echecs === 0) info("aucun débordement, aucun contenu rogné, aucune cible non conforme");
  return echecs;
}
