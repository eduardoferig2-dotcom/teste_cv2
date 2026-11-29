"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/locales";
import { ACCENTS, FONTS, themeCss, type Accent, type FontPair, type Theme } from "@/lib/themes";

// Faixa da demo pública: chama para criar o próprio portfólio e deixa testar os temas ao vivo.
// Só aparece quando o build tem NEXT_PUBLIC_DEMO=1 (o workflow liga isso apenas no repositório modelo).
const TEXT = {
  pt: { label: "Este é um exemplo do portifolIA", color: "Cor", font: "Fonte", cta: "Crie o seu, grátis →" },
  en: { label: "This is a portifolIA example", color: "Color", font: "Font", cta: "Create yours, free →" },
};

export default function DemoBar({ locale, theme: initial }: { locale: Locale; theme: Theme }) {
  const [theme, setTheme] = useState(initial);
  if (process.env.NEXT_PUBLIC_DEMO !== "1") return null;
  const t = TEXT[locale];
  // /generate abre direto a tela de criar a cópia do modelo.
  const url = `${process.env.NEXT_PUBLIC_TEMPLATE_URL || "https://github.com/eduardoerig/portifolIA"}/generate`;

  // Um <style> por cima do tema da página: troca cores e fontes sem recarregar.
  function apply(next: typeof theme) {
    setTheme(next);
    let el = document.getElementById("demo-theme");
    if (!el) {
      el = document.createElement("style");
      el.id = "demo-theme";
      document.head.appendChild(el);
    }
    el.textContent = themeCss(next);
  }

  const select = "rounded-md border border-[var(--control-border)] bg-[var(--surface)] px-2 py-1 text-xs";
  return (
    <aside
      aria-label={t.label}
      className="fixed inset-x-2 bottom-3 z-50 mx-auto flex max-w-max flex-wrap items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 text-xs shadow-lg backdrop-blur sm:rounded-full"
    >
      <span className="font-mono text-[var(--muted)]">{t.label}</span>
      <label className="flex items-center gap-1">
        <span className="sr-only">{t.color}</span>
        <select aria-label={t.color} className={select} value={theme.accent} onChange={(e) => apply({ ...theme, accent: e.target.value as Accent })}>
          {(Object.keys(ACCENTS) as Accent[]).map((a) => <option key={a} value={a}>{ACCENTS[a].label}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-1">
        <span className="sr-only">{t.font}</span>
        <select aria-label={t.font} className={select} value={theme.font} onChange={(e) => apply({ ...theme, font: e.target.value as FontPair })}>
          {(Object.keys(FONTS) as FontPair[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}
        </select>
      </label>
      <a href={url} className="btn btn-primary !px-3 !py-1 text-xs">{t.cta}</a>
    </aside>
  );
}
