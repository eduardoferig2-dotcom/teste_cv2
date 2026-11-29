// Endereço público do site, com o subcaminho quando houver (ex.: https://usuario.github.io/portifolIA).
// Sem SITE_URL, cai no localhost do painel.
export function siteUrl(): URL {
  return new URL(process.env.SITE_URL || "http://localhost:3000");
}

// Endereço absoluto de uma página do site: mantém o subcaminho (new URL("/en", base) o perderia).
export function absolute(path: string): string {
  return siteUrl().toString().replace(/\/$/, "") + path;
}
