import Image from "next/image";

/**
 * Logo 1minpro — marque officielle (public/brand/logo-primary.png) + wordmark.
 * Ratio réel du PNG : 380×350.
 */
export function Logo({ priority = false }: { priority?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/brand/logo-primary.png"
        alt="1minpro"
        width={39}
        height={36}
        priority={priority}
        className="h-9 w-auto"
      />
      <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
        1minpro
      </span>
    </span>
  );
}
