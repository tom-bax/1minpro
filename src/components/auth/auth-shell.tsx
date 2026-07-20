import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, Camera, Mic, SlidersHorizontal } from "lucide-react";
import { Logo } from "@/components/marketing/logo";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

const BENEFITS = [
  { icon: Camera, label: "Photo ou voix", text: "Capture les travaux pendant qu’ils sont devant toi." },
  { icon: SlidersHorizontal, label: "Tes prix", text: "Ton catalogue reste la base du chiffrage." },
  { icon: BadgeCheck, label: "Validation avant envoi", text: "Tu relis et ajustes toujours le document final." },
];

export function AuthShell({ eyebrow, title, description, children }: AuthShellProps) {
  return (
    <div className="lp-light min-h-screen bg-background text-foreground">
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(28rem,0.82fr)]">
        <main className="flex min-h-screen flex-col px-4 py-5 sm:px-8 lg:px-12 lg:py-8">
          <div className="flex items-center justify-between">
            <Link href="/" aria-label="Retour à l’accueil 1minpro">
              <Logo />
            </Link>
            <Link
              href="/"
              aria-label="Retour au site 1minpro"
              className="inline-flex items-center gap-2 border border-[#172b3d] px-3 py-2 text-sm font-semibold text-[#5c6b78] transition-colors hover:bg-[#e8e8e4] hover:text-[#172b3d]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Retour au site</span>
            </Link>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10 sm:py-14">
            <p className="lp-eyebrow">ACCÈS · {eyebrow}</p>
            <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-[#172b3d] sm:text-4xl">
              {title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5c6b78] sm:text-base">{description}</p>
            <div className="mt-8 border-2 border-[#172b3d] bg-[#fffefb] p-5 shadow-[6px_6px_0_rgba(23,43,61,0.16)] sm:p-7">
              {children}
            </div>
          </div>
        </main>

        <aside className="relative hidden overflow-hidden bg-[#172b3d] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(142,175,176,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(142,175,176,0.06)_1px,transparent_1px)] bg-[size:32px_32px]" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8eafb0]">Compagnon de chantier</p>
            <h2 className="mt-5 max-w-lg font-heading text-4xl font-extrabold leading-tight tracking-tight text-white xl:text-5xl">
              Ton devis commence sur le chantier.
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/62">
              Un espace simple pour transformer ce que tu vois et ce que tu dictes en document prêt à relire.
            </p>
          </div>

          <div className="relative mt-12 space-y-3">
            {BENEFITS.map((benefit) => (
              <div key={benefit.label} className="flex items-start gap-4 border-t border-white/20 py-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center border border-[#b9562f] text-[#b9562f]">
                  <benefit.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-heading font-bold text-white">{benefit.label}</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/56">{benefit.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="relative mt-10 flex items-center gap-2 text-xs font-semibold text-white/45">
            <Mic className="h-4 w-4 text-[#8eafb0]" />
            Pensé pour être utilisé debout, d’une seule main.
          </div>
        </aside>
      </div>
    </div>
  );
}
