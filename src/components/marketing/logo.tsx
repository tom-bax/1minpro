import Image from "next/image";

/**
 * Signature compacte « Temps maîtrisé » — chronomètre canonique + nom lisible.
 */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image
        src="/brand/mark.svg"
        alt=""
        width={32}
        height={32}
        className="h-8 w-8"
      />
      <span className="font-heading text-xl font-extrabold tracking-[-0.045em] text-foreground">
        1minpro
      </span>
    </span>
  );
}
