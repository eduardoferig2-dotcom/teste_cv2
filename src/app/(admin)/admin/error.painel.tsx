"use client";

// Aparece quando algo lança durante a renderização do painel (ex.: conteudo.json com erro). `reset` tenta renderizar de novo.
export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 p-6">
      <h1 className="text-xl font-semibold">Algo deu errado</h1>
      <p className="text-sm text-[var(--muted)]">Confira se o <code>npm run painel</code> ainda está rodando e se o terminal mostra algum erro no conteudo.json.</p>
      <div className="flex gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">Tentar de novo</button>
      </div>
    </main>
  );
}
