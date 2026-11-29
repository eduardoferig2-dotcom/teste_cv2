import type { MetadataRoute } from "next";
import { absolute } from "@/lib/site";

export const dynamic = "force-static";

// As duas versões do site, cada uma apontando para a outra (hreflang), para os buscadores.
export default function sitemap(): MetadataRoute.Sitemap {
  const pt = absolute("/");
  const en = absolute("/en/");
  const languages = { "pt-BR": pt, en };
  return [
    { url: pt, changeFrequency: "monthly", priority: 1, alternates: { languages } },
    { url: en, changeFrequency: "monthly", priority: 0.8, alternates: { languages } },
  ];
}
