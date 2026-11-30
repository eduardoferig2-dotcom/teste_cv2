import { readFileSync } from "node:fs";
import type { Locale } from "@/i18n/locales";
import { toPortfolio, type PortfolioRows } from "@/lib/portfolio";
import type { Portfolio } from "@/lib/types";

// O conteúdo de exemplo congelado (tests/fixtures/conteudo-exemplo.json) como a página o recebe, sem passar pelo arquivo temporário.
const raw = JSON.parse(readFileSync("tests/fixtures/conteudo-exemplo.json", "utf8"));
const asText = (rows: Record<string, unknown>[]) =>
  rows
    .filter((r) => r.visible !== false)
    .sort((a, b) => (a.order as number) - (b.order as number) || (a.id as number) - (b.id as number))
    .map((r) => {
      const out = { ...r };
      for (const f of ["stack", "stackEn", "bullets", "bulletsEn"]) if (Array.isArray(out[f])) out[f] = JSON.stringify(out[f]);
      return out;
    });

export function getFixturePortfolio(locale: Locale): Portfolio {
  const rows = {
    profile: raw.profile,
    projects: asText(raw.projects),
    experiences: asText(raw.experiences),
    skills: asText(raw.skills),
    education: asText(raw.education),
  } as unknown as PortfolioRows;
  return toPortfolio(locale, rows);
}

export const fixturePortfolio = getFixturePortfolio("pt");
