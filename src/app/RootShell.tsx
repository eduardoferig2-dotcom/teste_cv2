import localFont from "next/font/local";
import { getTheme } from "@/lib/db";
import { THEME_SCRIPT } from "@/lib/theme";
import { themeCss } from "@/lib/themes";
import "./globals.css";

// Partes comuns aos layouts raiz, (pt)/layout.tsx, (en)/layout.tsx e o do painel.
// São layouts raiz separados porque cada idioma precisa do seu próprio <html lang>.

// Fontes dos três pares de Aparência (lib/themes), guardadas no repositório (src/fonts/site, licença OFL de cada uma
// ao lado): o build não depende do Google Fonts, cuja instabilidade derrubava a publicação.
// Só o par padrão é pré-carregado; as outras (preload: false) o navegador só baixa se o tema usar.
const geistSans = localFont({ src: "../fonts/site/geist-latin-wght-normal.woff2", weight: "100 900", variable: "--font-geist-sans" });
const geistMono = localFont({ src: "../fonts/site/geist-mono-latin-wght-normal.woff2", weight: "100 900", variable: "--font-geist-mono" });
const unbounded = localFont({ src: "../fonts/site/unbounded-latin-wght-normal.woff2", weight: "200 900", variable: "--font-unbounded" });
const sourceSans = localFont({ src: "../fonts/site/source-sans-3-latin-wght-normal.woff2", weight: "200 900", variable: "--font-source-sans", preload: false });
const fraunces = localFont({ src: "../fonts/site/fraunces-latin-wght-normal.woff2", weight: "100 900", variable: "--font-fraunces", preload: false });
const plex = localFont({
  src: [
    { path: "../fonts/site/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/site/ibm-plex-sans-latin-500-normal.woff2", weight: "500" },
    { path: "../fonts/site/ibm-plex-sans-latin-600-normal.woff2", weight: "600" },
    { path: "../fonts/site/ibm-plex-sans-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-plex",
  preload: false,
});
const spaceGrotesk = localFont({ src: "../fonts/site/space-grotesk-latin-wght-normal.woff2", weight: "300 700", variable: "--font-space-grotesk", preload: false });

const fontVars = [geistSans, geistMono, unbounded, sourceSans, fraunces, plex, spaceGrotesk].map((f) => f.variable).join(" ");

export default async function RootShell({ lang, children }: { lang: string; children: React.ReactNode }) {
  // Cor e fontes escolhidas no painel (Aparência), lidas do conteudo.json.
  const theme = await getTheme();
  return (
    // suppressHydrationWarning: o THEME_SCRIPT muda data-theme antes do React carregar.
    // As variáveis das fontes ficam no <html> porque o @theme as usa a partir do :root.
    <html lang={lang} suppressHydrationWarning className={fontVars}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* Só valores da lista fixa de lib/themes: nada digitado chega aqui. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss(theme) }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
