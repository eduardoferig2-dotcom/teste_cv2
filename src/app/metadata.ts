import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import type { Locale } from "@/i18n/locales";
import { getPortfolio } from "@/lib/portfolio";
import { SHARE_SIZE } from "@/lib/shareImage";
import { absolute, siteUrl } from "@/lib/site";

// Título e descrição (do conteúdo), cartão de compartilhamento e os links hreflang entre as versões.
export async function buildMetadata(locale: Locale): Promise<Metadata> {
  const { meta } = getDictionary(locale);
  const { profile } = await getPortfolio(locale);
  return {
    metadataBase: siteUrl(),
    title: `${profile.name} · ${profile.role}`,
    description: meta.description.replace("{name}", profile.name),
    // Endereços absolutos: com subcaminho (GitHub Pages), "/en" relativo perderia o /<repositório>.
    alternates: { languages: { "pt-BR": absolute("/"), en: absolute("/en/") } },
    openGraph: { images: [{ url: absolute(locale === "pt" ? "/og.png" : "/en/og.png"), ...SHARE_SIZE }] },
  };
}
