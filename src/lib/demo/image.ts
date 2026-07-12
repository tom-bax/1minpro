// Redimensionnement d'image côté client avant envoi au serveur (photo → devis).
// Réduit la photo (souvent 3-5 Mo depuis un smartphone) à un JPEG léger pour
// rester sous la limite de payload des Server Actions et accélérer l'analyse.

export interface DemoImage {
  /** Données base64 SANS le préfixe data: (pour l'API Anthropic). */
  base64: string;
  /** Type MIME (image/jpeg après redimensionnement). */
  mediaType: string;
  /** Data URL complète pour l'aperçu <img>. */
  dataUrl: string;
}

const MAX_DIM = 1280;
const QUALITY = 0.72;

export function fileToDemoImage(file: File): Promise<DemoImage> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Le fichier n'est pas une image."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image illisible."));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas indisponible."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
        const base64 = dataUrl.split(",")[1] ?? "";
        resolve({ base64, mediaType: "image/jpeg", dataUrl });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
