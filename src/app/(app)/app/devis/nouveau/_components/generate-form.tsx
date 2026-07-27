"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Sparkles, RotateCcw, Save, Pencil, ImagePlus, X, Mic } from "lucide-react";
import { useSpeech } from "./use-speech";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { generateDevis } from "@/app/(app)/app/devis/_actions/generate";
import { MAX_DEVIS_IMAGES, type DevisImage } from "@/lib/ai/config";
import { saveDevis } from "@/app/(app)/app/devis/_actions/save";
import { DevisContenu, LigneDevis, UNITES, TVA_RATES } from "@/types/devis";
import { cn } from "@/lib/utils";
import { trackConversion } from "@/lib/analytics";
import {
  encodeDraft,
  decodeDraft,
  draftAgeLabel,
  DRAFT_STORAGE_KEY,
} from "@/lib/devis/draft";

const EXEMPLES = [
  "Pose carrelage 20m² salle de bain avec dépose ancien carrelage",
  "Peinture intérieure salon séjour 45m², deux couches, préparation des murs",
  "Remplacement chaudière gaz condensation + robinets thermostatiques 8 radiateurs",
  "Installation électrique complète appartement T3, tableau neuf, 15 points lumineux",
];

type Step = "form" | "preview";

/** Dimension max d'une photo avant envoi (réduit le coût vision et le poids). */
const MAX_IMG_DIM = 1280;

type PhotoDevis = DevisImage & { preview: string };

/** Redimensionne une photo côté client et renvoie son base64 JPEG + un aperçu. */
async function fileToPhoto(file: File): Promise<PhotoDevis> {
  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Lecture du fichier échouée"));
    reader.readAsDataURL(file);
  });
  const img: HTMLImageElement = await new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Image invalide"));
    image.src = dataUrl;
  });
  let { width, height } = img;
  if (width > MAX_IMG_DIM || height > MAX_IMG_DIM) {
    const ratio = Math.min(MAX_IMG_DIM / width, MAX_IMG_DIM / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(img, 0, 0, width, height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.72);
  return { mediaType: "image/jpeg", data: jpeg.split(",")[1] ?? "", preview: jpeg };
}

interface Props {
  metier?: string | null;
}

export function GenerateForm({ metier }: Props) {
  const [step, setStep] = useState<Step>("form");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<PhotoDevis[]>([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);

  // Dictée vocale : chaque phrase finale est ajoutée à la description.
  const { supported: micSupported, listening, start: startMic, stop: stopMic } = useSpeech(
    (text, isFinal) => {
      if (isFinal && text) {
        setDescription((d) => (d.trim() ? d.trim() + " " : "") + text);
      }
    }
  );
  const [devis, setDevis] = useState<DevisContenu | null>(null);
  const [editedDevis, setEditedDevis] = useState<DevisContenu | null>(null);
  const [isGenerating, startGenerating] = useTransition();
  const [isSaving, startSaving] = useTransition();

  // ── Brouillon : survivre à un onglet déchargé ───────────────────────────────
  // Entre la génération et l'enregistrement, le devis n'existe que dans l'état
  // React. Sur un chantier, l'artisan bascule d'appli pour répondre à un appel ;
  // iOS décharge l'onglet, la page se recharge, tout est perdu — et une
  // génération de son quota est partie pour rien.
  const [recovered, setRecovered] = useState<string | null>(null);
  const restored = useRef(false);

  function clearDraft() {
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Stockage indisponible (mode privé strict) : le brouillon n'est qu'un
      // filet de sécurité, son absence ne doit jamais gêner le devis en cours.
    }
  }

  // Relecture au montage, une seule fois.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const draft = decodeDraft(window.sessionStorage.getItem(DRAFT_STORAGE_KEY), Date.now());
      if (!draft) return;
      /* eslint-disable react-hooks/set-state-in-effect --
         Réhydratation depuis un système externe (sessionStorage), impossible au
         rendu : le serveur n'a pas de stockage, et le faire à l'initialisation
         provoquerait un écart d'hydratation. Même cas que use-speech.ts et
         demo-app.tsx. */
      setDevis(draft.proposition);
      setEditedDevis(draft.edited);
      setStep("preview");
      setRecovered(draftAgeLabel(draft.savedAt, Date.now()));
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // idem : un stockage inaccessible ne casse pas la page.
    }
  }, []);

  // Écriture à chaque modification du devis relu.
  useEffect(() => {
    if (!editedDevis) return;
    try {
      window.sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        encodeDraft(editedDevis, devis, Date.now())
      );
    } catch {
      // Quota dépassé ou stockage refusé : on continue sans filet.
    }
  }, [editedDevis, devis]);

  // ── Génération ──────────────────────────────────────────────────────────────
  async function handleAddPhotos(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_DEVIS_IMAGES - photos.length;
    if (room <= 0) {
      toast.error(`Maximum ${MAX_DEVIS_IMAGES} photos`);
      return;
    }
    setProcessingPhotos(true);
    try {
      const processed = await Promise.all(Array.from(files).slice(0, room).map(fileToPhoto));
      setPhotos((prev) => [...prev, ...processed]);
    } catch {
      toast.error("Une photo n'a pas pu être traitée");
    } finally {
      setProcessingPhotos(false);
    }
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  function handleGenerate() {
    if (!description.trim() && photos.length === 0) {
      toast.error("Décris les travaux ou ajoute une photo");
      return;
    }
    startGenerating(async () => {
      const result = await generateDevis({
        description: description.trim(),
        images: photos.length
          ? photos.map(({ mediaType, data }): DevisImage => ({ mediaType, data }))
          : undefined,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setDevis(result.devis);
      setEditedDevis(structuredClone(result.devis));
      setStep("preview");
      setRecovered(null);
      trackConversion("devis_generated", {
        from_photo: photos.length > 0,
        lignes: result.devis.lignes.length,
      });
      toast.success("Devis généré !");
    });
  }

  // ── Édition des lignes ──────────────────────────────────────────────────────
  function updateLigne(index: number, field: keyof LigneDevis, value: string | number) {
    if (!editedDevis) return;
    const lignes = [...editedDevis.lignes];
    lignes[index] = { ...lignes[index], [field]: value } as LigneDevis;

    // Recalcul total_ht de la ligne + totaux globaux
    lignes[index].total_ht =
      Math.round(lignes[index].quantite * lignes[index].prix_unitaire_ht * 100) / 100;

    const total_ht = Math.round(lignes.reduce((s, l) => s + l.total_ht, 0) * 100) / 100;
    const total_tva =
      Math.round(lignes.reduce((s, l) => s + l.total_ht * (l.tva / 100), 0) * 100) / 100;
    const total_ttc = Math.round((total_ht + total_tva) * 100) / 100;

    setEditedDevis({ ...editedDevis, lignes, total_ht, total_tva, total_ttc });
  }

  function updateField<K extends keyof DevisContenu>(field: K, value: DevisContenu[K]) {
    if (!editedDevis) return;
    setEditedDevis({ ...editedDevis, [field]: value });
  }

  // ── Sauvegarde ──────────────────────────────────────────────────────────────
  function handleSave() {
    if (!editedDevis) return;
    startSaving(async () => {
      // Le brouillon est retiré AVANT l'enregistrement : `saveDevis` redirige en
      // cas de succès, ce composant ne reprend jamais la main pour nettoyer, et
      // un devis déjà enregistré ressusciterait à la visite suivante.
      clearDraft();
      // On passe la proposition IA d'origine (`devis`) pour mesurer l'écart avec les
      // prix validés par l'artisan — carburant du calibrage « TES prix ».
      const result = await saveDevis(editedDevis, undefined, { propositionIA: devis });
      if (result && !result.success) {
        // Échec : on remet le filet, sinon un rechargement perdrait le devis.
        try {
          window.sessionStorage.setItem(
            DRAFT_STORAGE_KEY,
            encodeDraft(editedDevis, devis, Date.now())
          );
        } catch {
          // sans stockage, le devis reste de toute façon à l'écran
        }
        toast.error(result.error);
      }
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  if (step === "form") {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Nouveau devis</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Décris les travaux — ou prends une photo du chantier — l&apos;IA génère le devis complet.
            {metier && (
              <span className="ml-1 font-medium text-primary">{metier}</span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="description">Description des travaux</Label>
              {micSupported && (
                <button
                  type="button"
                  onClick={() => (listening ? stopMic() : startMic())}
                  disabled={isGenerating}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                    listening
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                  aria-pressed={listening}
                >
                  {listening ? (
                    <>
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                      </span>
                      À l&apos;écoute…
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Dicter
                    </>
                  )}
                </button>
              )}
            </div>
            <Textarea
              id="description"
              placeholder="Ex : pose carrelage 20m² salle de bain avec dépose ancien carrelage..."
              className="min-h-[140px] resize-none"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isGenerating}
              autoFocus
            />
            <p className="text-xs text-muted-foreground text-right">{description.length} caractères</p>
          </div>

          {/* Photo → devis : la vision de Claude analyse les photos du chantier. */}
          <div className="space-y-2">
            <Label>Photos du chantier (optionnel)</Label>
            <div className="flex flex-wrap gap-2">
              {photos.map((photo, i) => (
                <div key={i} className="relative h-20 w-20 overflow-hidden rounded-lg border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.preview} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-background/80 text-foreground hover:bg-destructive hover:text-white"
                    aria-label="Retirer la photo"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {photos.length < MAX_DEVIS_IMAGES && (
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                  {processingPhotos ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <ImagePlus className="h-5 w-5" />
                      <span className="text-[10px]">Ajouter</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={isGenerating || processingPhotos}
                    onChange={(e) => {
                      handleAddPhotos(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Jusqu&apos;à {MAX_DEVIS_IMAGES} photos — l&apos;IA estime surfaces et travaux à partir des images.
            </p>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={isGenerating || processingPhotos || (!description.trim() && photos.length === 0)}
            className="w-full gap-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Génération en cours…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Générer le devis avec l&apos;IA
              </>
            )}
          </Button>
        </div>

        {/* Exemples */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Exemples rapides
          </p>
          <div className="flex flex-wrap gap-2">
            {EXEMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => setDescription(ex)}
                className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Étape preview ──────────────────────────────────────────────────────────
  if (!editedDevis) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Devis retrouvé après un rechargement : le dire, pour que l'artisan
          sache d'où sort ce qu'il a sous les yeux. */}
      {recovered && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            <span className="font-medium text-foreground">Ton devis a été retrouvé.</span>{" "}
            Tu l’avais généré {recovered} — reprends où tu en étais, ou clique sur
            « Régénérer » pour repartir de zéro.
          </p>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <Input
            value={editedDevis.titre}
            onChange={(e) => updateField("titre", e.target.value)}
            className="text-xl font-bold border-0 border-b rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary bg-transparent"
          />
          <p className="mt-1 text-sm text-muted-foreground flex items-center gap-1">
            <Pencil className="h-3 w-3" />
            Clique sur un champ pour le modifier
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              // Abandon volontaire : le brouillon n'a plus lieu d'être.
              clearDraft();
              setStep("form");
              setDevis(null);
              setEditedDevis(null);
              setRecovered(null);
            }}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Régénérer
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Sauvegarder
          </Button>
        </div>
      </div>

      {/* Description travaux */}
      <div className="rounded-xl border border-border bg-card p-4">
        <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-2 block">
          Description des travaux
        </Label>
        <Textarea
          value={editedDevis.description_travaux}
          onChange={(e) => updateField("description_travaux", e.target.value)}
          className="resize-none border-0 p-0 focus-visible:ring-0 text-sm"
          rows={2}
        />
      </div>

      {/* Lignes.
          Les 6 colonnes réclament 420 px de largeurs fixes : sur un téléphone
          (375 px), « PU HT », « TVA » et « Total HT » sortaient de l'écran et le
          conteneur `overflow-hidden` les rendait inatteignables. C'est justement
          l'écran où l'artisan CORRIGE ses prix — le cœur de la promesse.
          En dessous de `sm`, chaque poste s'empile avec ses libellés ; à partir de
          `sm`, `sm:contents` dissout les enveloppes et restitue la grille d'origine
          à l'identique. */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* En-têtes — masqués sur téléphone, où chaque champ porte son libellé. */}
        <div className="hidden gap-2 px-4 py-2 bg-card border-b border-border text-xs font-medium text-muted-foreground uppercase tracking-wide sm:grid sm:grid-cols-[1fr_80px_80px_100px_70px_90px]">
          <span>Description</span>
          <span className="text-right">Qté</span>
          <span>Unité</span>
          <span className="text-right">PU HT</span>
          <span className="text-right">TVA</span>
          <span className="text-right">Total HT</span>
        </div>

        {/* Lignes éditables */}
        {editedDevis.lignes.map((ligne, i) => (
          <div
            key={i}
            className={cn(
              "grid grid-cols-2 gap-1 px-4 py-2.5 items-center sm:grid-cols-[1fr_80px_80px_100px_70px_90px] sm:gap-2 sm:py-2",
              i % 2 === 0 ? "bg-card" : "bg-card/50",
              "border-b border-border last:border-0"
            )}
          >
            {/* Description */}
            <input
              value={ligne.description}
              onChange={(e) => updateLigne(i, "description", e.target.value)}
              aria-label={`Poste ${i + 1} — description`}
              className="col-span-2 w-full text-sm text-foreground bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-ring focus:rounded px-1 sm:col-span-1"
            />
            {/* Quantité */}
            <label className="flex items-center gap-1.5 sm:contents">
              <span className="text-xs text-muted-foreground sm:hidden">Qté</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={ligne.quantite}
                onChange={(e) => updateLigne(i, "quantite", parseFloat(e.target.value) || 0)}
                aria-label={`Poste ${i + 1} — quantité`}
                className="w-full text-sm text-foreground bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-ring focus:rounded px-1 sm:text-right"
              />
            </label>
            {/* Unité */}
            <label className="flex items-center gap-1.5 sm:contents">
              <span className="text-xs text-muted-foreground sm:hidden">Unité</span>
              <select
                value={ligne.unite}
                onChange={(e) => updateLigne(i, "unite", e.target.value)}
                aria-label={`Poste ${i + 1} — unité`}
                className="text-sm text-foreground bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-ring focus:rounded cursor-pointer"
              >
                {UNITES.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </label>
            {/* Prix unitaire */}
            <label className="flex items-center gap-1.5 sm:contents">
              <span className="text-xs text-muted-foreground sm:hidden">PU HT</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={ligne.prix_unitaire_ht}
                onChange={(e) =>
                  updateLigne(i, "prix_unitaire_ht", parseFloat(e.target.value) || 0)
                }
                aria-label={`Poste ${i + 1} — prix unitaire HT`}
                className="w-full text-sm text-foreground bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-ring focus:rounded px-1 sm:text-right"
              />
            </label>
            {/* TVA */}
            <label className="flex items-center gap-1.5 sm:contents">
              <span className="text-xs text-muted-foreground sm:hidden">TVA</span>
              <select
                value={ligne.tva}
                onChange={(e) => updateLigne(i, "tva", parseFloat(e.target.value) as LigneDevis["tva"])}
                aria-label={`Poste ${i + 1} — taux de TVA`}
                className="text-sm text-foreground bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-ring focus:rounded cursor-pointer"
              >
                {TVA_RATES.map((t) => (
                  <option key={t} value={t}>{t}%</option>
                ))}
              </select>
            </label>
            {/* Total HT — calculé, jamais saisi. */}
            <span className="text-sm text-right font-medium text-foreground">
              {ligne.total_ht.toLocaleString("fr-FR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })} €
            </span>
          </div>
        ))}
      </div>

      {/* Totaux */}
      <div className="flex justify-end">
        <div className="w-64 rounded-xl border border-border bg-card p-4 space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Total HT</span>
            <span className="font-medium">{editedDevis.total_ht.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>TVA</span>
            <span className="font-medium">{editedDevis.total_tva.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
          <Separator />
          <div className="flex justify-between text-base font-bold text-foreground">
            <span>Total TTC</span>
            <span>{editedDevis.total_ttc.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
          </div>
        </div>
      </div>

      {/* Conditions + métadonnées */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">
            Délai de réalisation
          </Label>
          <input
            value={editedDevis.delai_realisation ?? ""}
            onChange={(e) => updateField("delai_realisation", e.target.value)}
            placeholder="Ex: 3 jours"
            className="w-full text-sm text-foreground bg-transparent border-0 focus:outline-none"
          />
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">
            Validité (jours)
          </Label>
          <input
            type="number"
            min="1"
            value={editedDevis.validite_jours}
            onChange={(e) => updateField("validite_jours", parseInt(e.target.value) || 30)}
            className="w-full text-sm text-foreground bg-transparent border-0 focus:outline-none"
          />
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 sm:col-span-1">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">
            Statut
          </Label>
          <Badge variant="secondary" className="text-xs">Brouillon</Badge>
        </div>
      </div>

      {editedDevis.conditions && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">
            Conditions particulières
          </Label>
          <Textarea
            value={editedDevis.conditions}
            onChange={(e) => updateField("conditions", e.target.value)}
            className="resize-none border-0 p-0 focus-visible:ring-0 text-sm"
            rows={2}
          />
        </div>
      )}

      {/* Tokens info (debug discret) */}
      {devis && (
        <p className="text-xs text-muted-foreground text-right">
          Généré avec claude-sonnet-4-6
        </p>
      )}
    </div>
  );
}
