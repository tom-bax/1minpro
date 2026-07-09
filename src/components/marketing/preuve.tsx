const STATS = [
  { valeur: "1 min", label: "pour un devis complet" },
  { valeur: "≈2 h", label: "économisées par devis" },
  { valeur: "5,5→20 %", label: "TVA légales gérées" },
  { valeur: "2026", label: "facture électronique prête" },
];

export function Preuve() {
  return (
    <section aria-label="Chiffres clés" className="border-y border-border bg-card/40">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-12 sm:px-6 md:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="text-center">
            <p className="font-heading text-3xl font-extrabold text-primary sm:text-4xl">{s.valeur}</p>
            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
