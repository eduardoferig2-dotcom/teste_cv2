"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveTheme } from "@/app/(admin)/admin/actions";
import { ACCENTS, FONTS, type Accent, type FontPair, type Theme } from "@/lib/themes";
import { useAdminStatus } from "./AdminStatus";

// Aparência: escolher já salva (como o resto do painel). O site, o PDF e o cartão de compartilhamento
// mudam juntos; o próprio painel também, para a pessoa ver o resultado na hora.
export default function AppearancePanel({ theme }: { theme: Theme }) {
  const router = useRouter();
  const { notify } = useAdminStatus();
  const [current, setCurrent] = useState(theme);
  const [busy, setBusy] = useState(false);

  async function choose(next: Theme) {
    const before = current;
    setCurrent(next);
    setBusy(true);
    const r = await saveTheme(next).catch(() => ({ ok: false }));
    setBusy(false);
    if (!r.ok) {
      setCurrent(before);
      notify("Não deu para salvar a aparência. Tente de novo.");
      return;
    }
    notify("Aparência salva. O site e o currículo já usam a nova escolha.");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="card card-static flex flex-col gap-3" disabled={busy}>
        <legend className="sr-only">Cor de destaque</legend>
        <h2 className="font-semibold" aria-hidden="true">Cor de destaque</h2>
        <p className="text-sm text-[var(--muted)]">Aparece em botões, links, títulos e na lateral do currículo em PDF.</p>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(ACCENTS) as Accent[]).map((a) => (
            <label key={a} className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm has-[:checked]:border-[var(--accent)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)]">
              <input type="radio" name="accent" className="sr-only" checked={current.accent === a} onChange={() => void choose({ ...current, accent: a })} />
              <span aria-hidden="true" className="h-5 w-5 rounded-full" style={{ background: `linear-gradient(135deg, ${ACCENTS[a].dark.accent} 50%, ${ACCENTS[a].ink} 50%)` }} />
              {ACCENTS[a].label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="card card-static flex flex-col gap-3" disabled={busy}>
        <legend className="sr-only">Fontes</legend>
        <h2 className="font-semibold" aria-hidden="true">Fontes</h2>
        <p className="text-sm text-[var(--muted)]">Uma para os títulos e o nome, outra para o texto.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(FONTS) as FontPair[]).map((f) => (
            <label key={f} className="flex cursor-pointer flex-col gap-1 rounded-lg border border-[var(--border)] p-3 has-[:checked]:border-[var(--accent)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)]">
              <input type="radio" name="font" className="sr-only" checked={current.font === f} onChange={() => void choose({ ...current, font: f })} />
              <span className="text-xl font-bold" style={{ fontFamily: `var(${FONTS[f].title})` }}>{FONTS[f].label}</span>
              <span className="text-sm text-[var(--muted)]" style={{ fontFamily: `var(${FONTS[f].body})` }}>{FONTS[f].sample}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="text-sm text-[var(--muted)]">
        Veja o resultado em{" "}
        <a href="/" target="_blank" rel="noopener" className="underline">Prévia do site ↗</a> e no{" "}
        <a href="/curriculo.pdf" target="_blank" rel="noopener" className="underline">currículo em PDF ↗</a>.
      </p>
    </div>
  );
}
