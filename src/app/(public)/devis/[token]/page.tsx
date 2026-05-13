export default function DevisPublicPage({
  params,
}: {
  params: { token: string };
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-900">Devis</h1>
        <p className="mt-2 text-slate-500">Référence : {params.token}</p>
        <p className="mt-4 text-sm text-slate-400">
          Cette page sera disponible en semaine 2.
        </p>
      </div>
    </div>
  );
}
