import Image from "next/image";

/**
 * Logo 1minpro — icône de marque (visible sur fond clair) + wordmark.
 * Sur la landing claire, l'icône teal ressort mieux que le logo « fond sombre ».
 */
export function Logo({ priority = false }: { priority?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/brand/app-icon-teal.png"
        alt="1minpro"
        width={32}
        height={32}
        priority={priority}
        className="h-8 w-8 rounded-lg"
      />
      <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
        1minpro
      </span>
    </span>
  );
}
