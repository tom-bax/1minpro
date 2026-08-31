"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles, Wand2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UNITES } from "@/types/devis";
import type { ParsedPrestation } from "@/lib/ai/import-prestations";
import { parsePrestations, saveParsedPrestations } from "../_actions/import";
import { trackConversion } from "@/lib/analytics";

/** Ligne en cours de revue : prestation parsée + prix en texte éditable + inclusion. */
type Row = ParsedPrestation & { include: boolean; prixStr: string };

function toRow(p: ParsedPrestation): Row {
  return {
    ...p,
    include: true,
    prixStr: p.prix_mo_unitaire_ht != null ? String(p.prix_mo_unitaire_ht) : "",
  };
}

/**
 * Exemple de grille tarifaire plaquiste (prix réalistes 2026) — inséré en un clic pour
 * tester/comprendre l'import. Formats volontairement variés (m²/ml/unité/forfait, virgule).
 */
const SAMPLE_GRILLE = `Cloison placo BA13 sur ossature 72/48 ....... 32 €/m²
Doublage placo + isolant (contre-cloison) ... 48 €/m²
Cloison hydrofuge (pièces humides) .......... 42 €/m²
Plafond placo sur ossature .................. 45 €/m²
Isolation laine de verre 100 mm ............. 12,50 €/m²
Jointoiement 3 passes (prêt à peindre) ...... 9 €/m²
Bande d'angle saillant ...................... 6,50 €/ml
Pose trappe de visite alu ................... 65 € l'unité
Forfait déplacement + protection chantier ... 60 €`;

export function ImportPrestations({ emphasize = false }: { emphasize?: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [pertes, setPertes] = useState<string | null>(null);
  const [parsing, startParse] = useTransition();
  const [saving, startSave] = useTransition();

  function analyser() {
    startParse(async () => {
      const res = await parsePrestations(text);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.prestations.length === 0) {
        toast.info("Aucune prestation détectée. Vérifie que des prix figurent dans le texte.");
        return;
      }
      setRows(res.prestations.map(toRow));
      // Ce qui n'a PAS été retenu reste affiché tant que la liste est là. Un
      // toast disparaît : l'artisan validerait un catalogue amputé sans jamais
      // savoir qu'il manquait des lignes — et l'IA chiffrerait ensuite les
      // postes manquants hors de ses prix.
      setPertes(res.pertes);
      toast.success(`${res.prestations.length} prestation(s) détectée(s) — vérifie puis ajoute.`);
    });
  }

  function patch(i: number, next: Partial<Row>) {
    setRows((prev) => (prev ? prev.map((r, idx) => (idx === i ? { ...r, ...next } : r)) : prev));
  }

  function ajouter() {
    if (!rows) return;
    const selected = rows.filter((r) => r.include);
    if (selected.length === 0) {
      toast.error("Sélectionne au moins une prestation.");
      return;
    }
    const payload: ParsedPrestation[] = selected.map((r) => {
      const prix = r.prixStr.trim() === "" ? null : Number(r.prixStr.replace(",", "."));
      return {
        nom: r.nom,
        categorie: r.categorie ?? null,
        unite: r.unite,
        prix_mo_unitaire_ht: prix != null && Number.isFinite(prix) && prix >= 0 ? prix : null,
        temps_minutes_par_unite: r.temps_minutes_par_unite ?? null,
      };
    });
    startSave(async () => {
      const res = await saveParsedPrestations(payload);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      trackConversion("prestations_imported", { count: res.count });
      toast.success(`${res.count} prestation(s) ajoutée(s) au catalogue.`);
      setRows(null);
      setPertes(null);
      setText("");
      router.refresh();
    });
  }

  const nbSelected = rows?.filter((r) => r.include).length ?? 0;

  return (
    <Card className={emphasize ? "border-primary/40 bg-primary/5" : "border-border"}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" />
          Import express — « TES prix »
        </CardTitle>
        <CardDescription>
          Colle ta <strong>grille tarifaire</strong> — la liste de tes prestations et leurs prix
          (depuis un Excel, un Word ou un ancien devis). L&apos;IA la range en catalogue : c&apos;est
          ce qui permet à 1minpro de chiffrer sur <strong>tes prix réels</strong>, pas des tarifs
          génériques. Pas de grille sous la main ? Clique « Coller un exemple ».
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows === null ? (
          <>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              placeholder={
                "Ex :\nPose placo BA13 1 face .......... 24,50 €/m²\nDoublage placo + isolant ....... 38 €/m²\nBande à joint ................... 6 €/ml\nPose faux plafond ............... 45 €/m²"
              }
              className="font-mono text-sm"
            />
            <div className="flex items-center justify-between gap-3">
              {text.trim().length === 0 ? (
                <button
                  type="button"
                  onClick={() => setText(SAMPLE_GRILLE)}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Coller un exemple
                </button>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Astuce : un copier-coller depuis Excel fonctionne très bien.
                </p>
              )}
              <Button onClick={analyser} disabled={parsing || text.trim().length < 10} className="gap-2">
                <Wand2 className="h-4 w-4" />
                {parsing ? "Analyse…" : "Analyser avec l'IA"}
              </Button>
            </div>
          </>
        ) : (
          <>
            {pertes && (
              <div className="mb-4 rounded-sm border border-[var(--brand-signal)]/45 bg-[var(--brand-signal)]/[0.06] px-4 py-3">
                <p className="text-sm font-semibold text-[var(--brand-signal-texte)]">
                  Ta grille n’a pas été reprise en entier
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{pertes}</p>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="w-8 py-2"></th>
                    <th className="py-2 pr-2 font-medium">Prestation</th>
                    <th className="py-2 pr-2 font-medium">Unité</th>
                    <th className="py-2 pr-2 font-medium text-right">Prix HT</th>
                    <th className="w-8 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b border-border/60 align-middle">
                      <td className="py-1.5">
                        <input
                          type="checkbox"
                          checked={r.include}
                          onChange={(e) => patch(i, { include: e.target.checked })}
                          className="h-4 w-4 accent-primary"
                          aria-label={`Inclure ${r.nom}`}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <Input
                          value={r.nom}
                          onChange={(e) => patch(i, { nom: e.target.value })}
                          className="h-8"
                        />
                        {r.categorie ? (
                          <span className="mt-0.5 block text-xs text-muted-foreground">{r.categorie}</span>
                        ) : null}
                      </td>
                      <td className="py-1.5 pr-2">
                        <Select value={r.unite} onValueChange={(v) => patch(i, { unite: v as Row["unite"] })}>
                          <SelectTrigger className="h-8 w-24">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {UNITES.map((u) => (
                              <SelectItem key={u} value={u}>{u}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <Input
                          value={r.prixStr}
                          onChange={(e) => patch(i, { prixStr: e.target.value })}
                          inputMode="decimal"
                          placeholder="—"
                          className="h-8 w-24 text-right"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev?.filter((_, idx) => idx !== i) ?? null)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Retirer ${r.nom}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Button variant="ghost" onClick={() => { setRows(null); setPertes(null); }} disabled={saving}>
                Annuler
              </Button>
              <Button onClick={ajouter} disabled={saving || nbSelected === 0} className="gap-2">
                {saving ? "Ajout…" : `Ajouter ${nbSelected} au catalogue`}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Vérifie les prix : ce sont eux que l&apos;IA utilisera pour tes futurs devis.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
