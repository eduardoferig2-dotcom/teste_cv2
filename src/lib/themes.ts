// Temas que a pessoa escolhe no painel (Aparência): uma cor de destaque e um par de fontes.
// Cada cor já vem com as versões para o tema escuro e o claro e um tom escuro para a lateral do PDF,
// todas conferidas por contraste (tests/themes.test.ts). Sem cor livre: nada digitado vira CSS.

export type Accent = "azul" | "verde" | "roxo" | "laranja" | "rosa" | "grafite";
export type FontPair = "moderna" | "classica" | "tecnica";
export type Theme = { accent: Accent; font: FontPair };

type Shade = { accent: string; strong: string; deep: string };
export const ACCENTS: Record<Accent, { label: string; dark: Shade; light: Shade; ink: string }> = {
  azul: { label: "Azul", dark: { accent: "#3d7bfd", strong: "#2f6bf0", deep: "#1f3a8a" }, light: { accent: "#1f4fd1", strong: "#1f4fd1", deep: "#c9d6f5" }, ink: "#13213f" },
  verde: { label: "Verde", dark: { accent: "#34c38f", strong: "#15803d", deep: "#14532d" }, light: { accent: "#15803d", strong: "#15803d", deep: "#c7ecd7" }, ink: "#0f2a22" },
  roxo: { label: "Roxo", dark: { accent: "#a78bfa", strong: "#7c3aed", deep: "#4c1d95" }, light: { accent: "#6d28d9", strong: "#6d28d9", deep: "#e4dafc" }, ink: "#221a3d" },
  laranja: { label: "Laranja", dark: { accent: "#fb923c", strong: "#c2410c", deep: "#7c2d12" }, light: { accent: "#c2410c", strong: "#c2410c", deep: "#fde2cc" }, ink: "#33200f" },
  rosa: { label: "Rosa", dark: { accent: "#f472b6", strong: "#be185d", deep: "#831843" }, light: { accent: "#be185d", strong: "#be185d", deep: "#fbd5e6" }, ink: "#3a1426" },
  grafite: { label: "Grafite", dark: { accent: "#cbd5e1", strong: "#475569", deep: "#334155" }, light: { accent: "#334155", strong: "#334155", deep: "#dbe1e8" }, ink: "#1e1e1e" },
};

// Variáveis CSS das fontes carregadas em RootShell (next/font).
export const FONTS: Record<FontPair, { label: string; sample: string; body: string; title: string }> = {
  moderna: { label: "Moderna", sample: "Geist + Unbounded", body: "--font-geist-sans", title: "--font-unbounded" },
  classica: { label: "Clássica", sample: "Source Sans + Fraunces", body: "--font-source-sans", title: "--font-fraunces" },
  tecnica: { label: "Técnica", sample: "IBM Plex + Space Grotesk", body: "--font-plex", title: "--font-space-grotesk" },
};

export const DEFAULT_THEME: Theme = { accent: "azul", font: "moderna" };

export const isAccent = (v: unknown): v is Accent => typeof v === "string" && Object.hasOwn(ACCENTS, v);
export const isFont = (v: unknown): v is FontPair => typeof v === "string" && Object.hasOwn(FONTS, v);

// CSS que troca as variáveis do tema. "html:root" ganha da folha de estilos padrão (globals.css).
export function themeCss(t: Theme): string {
  const a = ACCENTS[isAccent(t.accent) ? t.accent : DEFAULT_THEME.accent];
  const f = FONTS[isFont(t.font) ? t.font : DEFAULT_THEME.font];
  const shade = (s: Shade) => `--accent:${s.accent};--accent-strong:${s.strong};--accent-deep:${s.deep}`;
  return (
    `html:root{${shade(a.dark)};--font-body:var(${f.body});--font-title:var(${f.title})}` +
    `html:root[data-theme="light"]{${shade(a.light)}}`
  );
}
