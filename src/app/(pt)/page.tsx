import PortfolioPage from "@/components/PortfolioPage";
import { getTheme } from "@/lib/db";
import { getPortfolio } from "@/lib/portfolio";
import { getDictionary } from "@/i18n/dictionary";

// Gerado uma vez no build, a partir do conteudo.json (no painel, a cada visita).
export const dynamic = "force-static";

export default async function HomePt() {
  return <PortfolioPage portfolio={await getPortfolio("pt")} dict={getDictionary("pt")} locale="pt" theme={await getTheme()} />;
}
