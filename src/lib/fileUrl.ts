// Formato das chaves que nós mesmos geramos: UUID + extensão permitida. Nada mais vai para *Path.
export const STORED_KEY = /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf)$/;

// Endereço de um arquivo guardado em public/uploads. Roda no servidor e no navegador.
// NEXT_PUBLIC_BASE_PATH é o subcaminho do site (ex.: /portifolIA quando o repositório não é usuario.github.io).
export function fileUrl(key: string | null | undefined): string | null {
  if (!key || !STORED_KEY.test(key)) return null;
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/uploads/${key}`;
}
