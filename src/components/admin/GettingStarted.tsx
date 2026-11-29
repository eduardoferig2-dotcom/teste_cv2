import Link from "next/link";

// Aparece no topo do painel enquanto o conteúdo ainda é o de exemplo: o caminho mais curto até o site no ar.
export default function GettingStarted() {
  const steps: [string, string, string][] = [
    ["/admin/importar", "Traga seu currículo", "do LinkedIn (o arquivo chega por e-mail) ou de um JSON Resume. Enquanto espera, dá para preencher à mão."],
    ["/admin", "Revise o perfil", "nome, cargo, resumo e foto (aqui embaixo)."],
    ["/admin/aparencia", "Escolha cor e fontes", "do seu jeito."],
  ];
  return (
    <section aria-labelledby="comece" className="card card-static flex flex-col gap-3 border-[var(--accent)]">
      <h2 id="comece" className="font-semibold">Comece por aqui</h2>
      <p className="text-sm text-[var(--muted)]">O painel ainda está com o conteúdo de exemplo do Brian. Em três passos fica com a sua cara:</p>
      <ol className="flex flex-col gap-2 text-sm">
        {steps.map(([href, title, text], i) => (
          <li key={href} className="flex gap-2">
            <span aria-hidden="true" className="font-mono text-[var(--accent)]">{i + 1}.</span>
            <span>
              <Link href={href} className="font-medium underline">{title}</Link> {text}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-[var(--muted)]">
        Quando gostar do resultado, clique em <strong className="text-[var(--fg)]">Publicar</strong>, no topo. Em um ou dois minutos o site está no ar.
      </p>
    </section>
  );
}
