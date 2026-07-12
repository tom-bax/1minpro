import type { ReactNode } from "react";
import { Cormorant, Bricolage_Grotesque, Lora } from "next/font/google";

// Polices des 3 directions visuelles (maquette comparative A/B/C).
const cormorant = Cormorant({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});
const lora = Lora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-lora",
  display: "swap",
});

export default function DemoLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${cormorant.variable} ${bricolage.variable} ${lora.variable}`}>
      {children}
    </div>
  );
}
