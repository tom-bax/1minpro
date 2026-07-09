import Image from "next/image";

/**
 * Logo 1minpro — icône de marque officielle (fichier d'origine, non modifié).
 */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/brand/app-icon-teal.png"
        alt="1minpro"
        width={32}
        height={32}
        className="h-8 w-8 rounded-lg"
      />
      <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
        1minpro
      </span>
    </span>
  );
}
