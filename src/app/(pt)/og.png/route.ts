import { shareImage } from "@/lib/shareImage";

// Cartão de compartilhamento como arquivo .png (no GitHub Pages, arquivo sem extensão sai com o tipo errado).
export const dynamic = "force-static";

export function GET() {
  return shareImage("pt");
}
