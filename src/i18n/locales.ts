// Idiomas do site. Português é o padrão e fica na raiz; inglês fica em /en.
export type Locale = "pt" | "en";

export const LOCALES: Locale[] = ["pt", "en"];

// Com o subcaminho do site (ex.: /portifolIA): a troca de idioma é um carregamento completo, fora do roteador.
export function localePath(locale: Locale): string {
  return (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + (locale === "pt" ? "/" : "/en/");
}
