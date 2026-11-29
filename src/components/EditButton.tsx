// Só no modo painel (npm run painel / Codespaces): o Codespaces abre o site primeiro, então um atalho leva ao painel.
// No site publicado (build estático, sem PAINEL=1) não aparece nada.
export default function EditButton() {
  if (process.env.PAINEL !== "1") return null;
  return (
    <a href="/admin" className="btn btn-primary fixed bottom-4 right-4 z-50 shadow-lg">
      ✎ Editar no painel
    </a>
  );
}
