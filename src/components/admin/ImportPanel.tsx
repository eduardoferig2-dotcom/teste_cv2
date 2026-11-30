"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { applyImportNow, exportJsonResume, previewImport, undoImportNow, type ImportPreview } from "@/app/(admin)/admin/actions";
import type { ImportSection } from "@/lib/db";
import { useAdminStatus } from "./AdminStatus";
import { CONTENT_CHANGED } from "./PublishButton";

const LABELS: [ImportSection, string][] = [
  ["profile", "Perfil"],
  ["experiences", "Experiências"],
  ["education", "Formação"],
  ["skills", "Competências"],
  ["languages", "Idiomas"],
  ["projects", "Projetos"],
];
const SOURCE = { linkedin: "Exportação do LinkedIn", jsonresume: "JSON Resume" };
type Ok = Extract<ImportPreview, { ok: true }>;

// Seções que a exportação não trouxe ("Formação, Idiomas e Projetos"): a exportação básica do LinkedIn
// costuma vir só com o perfil, e quem não sabe acha que a importação falhou.
function missingText(p: Ok): string {
  const names = LABELS.filter(([s]) => p.counts[s] === 0).map(([, label]) => label);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : (names[0] ?? "");
}

// Exemplos do que veio, para a pessoa reconhecer antes de importar.
function sample(p: Ok, s: ImportSection): string {
  const d = p.data;
  const names =
    s === "profile" ? [d.profile.name, d.profile.role]
    : s === "experiences" ? d.experiences.map((e) => `${e.role} · ${e.company}`)
    : s === "education" ? d.education.map((e) => e.course)
    : s === "skills" ? d.skills.map((x) => x.name)
    : s === "languages" ? d.languages.map((l) => l.name)
    : d.projects.map((x) => x.title);
  const list = names.filter(Boolean) as string[];
  return list.slice(0, 3).join(", ") + (list.length > 3 ? "…" : "");
}

// Trazer o currículo do LinkedIn ou de um JSON Resume: prévia por seção, importar e desfazer.
export default function ImportPanel({ canUndo = false }: { canUndo?: boolean }) {
  const router = useRouter();
  const { notify } = useAdminStatus();
  const inputId = useId();
  const [preview, setPreview] = useState<Ok | null>(null);
  const [chosen, setChosen] = useState<Set<ImportSection>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState(canUndo);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setPreview(null);
    const form = new FormData();
    form.set("arquivo", file);
    try {
      const r = await previewImport(form);
      if (!r.ok) setError(r.error);
      else {
        setPreview(r);
        setChosen(new Set(LABELS.map(([s]) => s).filter((s) => r.counts[s] > 0)));
      }
    } catch {
      setError("Não deu para ler o arquivo. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    const r = await applyImportNow(preview.data, [...chosen]).catch(() => ({ ok: false as const, error: "Não deu para importar. Tente de novo." }));
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setPreview(null);
    setImported(true);
    notify("Importado! Confira cada seção e traduza para o inglês quando puder.");
    window.dispatchEvent(new Event(CONTENT_CHANGED));
    router.refresh();
  }

  async function undo() {
    if (!confirm("Desfazer a importação? O conteúdo volta a ser o de antes de importar.")) return;
    setBusy(true);
    const done = await undoImportNow().catch(() => false);
    setBusy(false);
    if (done === "corrompido") {
      notify("A cópia de antes da importação está com erro e não dá para usar. O conteúdo atual continua como está.");
      return;
    }
    setImported(false);
    notify(done ? "Importação desfeita: o conteúdo voltou a ser o de antes." : "Não há importação para desfazer.");
    window.dispatchEvent(new Event(CONTENT_CHANGED));
    router.refresh();
  }

  async function download(locale: "pt" | "en") {
    const data = await exportJsonResume(locale).catch(() => null);
    if (!data) {
      notify("Não deu para gerar o arquivo agora. Tente de novo.");
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `resume-${locale}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const count = chosen.size;
  return (
    <div className="flex flex-col gap-4">
      <section className="card card-static flex flex-col gap-3">
        <h2 className="font-semibold">Trazer seu currículo</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="text-sm">
            <p className="font-medium">Do LinkedIn (.zip)</p>
            <ol className="mt-1 list-decimal pl-5 text-[var(--muted)]">
              <li>No LinkedIn: Configurações → Privacidade de dados → Obter uma cópia dos seus dados.</li>
              <li>Marque “Quer algo em particular?” e escolha Perfil, Cargos, Formação acadêmica, Competências, Idiomas e Projetos.</li>
              <li>O LinkedIn manda o link do .zip por e-mail, em minutos ou em algumas horas. Envie o arquivo aqui, sem descompactar. Enquanto isso, dá para preencher à mão.</li>
            </ol>
          </div>
          <div className="text-sm">
            <p className="font-medium">De um JSON Resume (.json)</p>
            <p className="mt-1 text-[var(--muted)]">O formato aberto de currículo usado por várias ferramentas (jsonresume.org).</p>
          </div>
        </div>
        {/* O input fica escondido: o contorno de foco aparece no botão visível. */}
        <div className="w-fit rounded-lg focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent)]">
          <label htmlFor={inputId} className="btn btn-primary cursor-pointer">{busy && !preview ? "Lendo…" : "Escolher arquivo"}</label>
          <input
            id={inputId}
            type="file"
            accept=".zip,.json,application/zip,application/json"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      </section>

      {preview && (
        <section className="card card-static flex flex-col gap-3">
          <h2 className="font-semibold">{SOURCE[preview.source]}: o que vai entrar</h2>
          <ul className="flex flex-col gap-2">
            {LABELS.map(([s, label]) => {
              const n = preview.counts[s];
              return (
                <li key={s}>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={chosen.has(s)}
                      disabled={n === 0}
                      onChange={(e) => {
                        const next = new Set(chosen);
                        if (e.target.checked) next.add(s);
                        else next.delete(s);
                        setChosen(next);
                      }}
                    />
                    <span>
                      {label} ({n})
                      {n > 0 && <span className="block text-[var(--muted)]">{sample(preview, s)}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {preview.source === "linkedin" && missingText(preview) && (
            <p className="text-sm">
              <b>Não vieram neste arquivo: {missingText(preview)}.</b> No LinkedIn, peça a cópia de novo em “Quer algo em particular?” marcando esses
              itens. Se o arquivo se chama “Basic”, o completo costuma chegar num segundo e-mail.
            </p>
          )}
          {preview.warnings?.length > 0 && (
            <div className="text-sm">
              <p className="font-medium">Depois de importar, ajuste no painel:</p>
              <ul className="mt-1 list-disc pl-5 text-[var(--muted)]">
                {preview.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          )}
          <p className="text-sm text-[var(--muted)]">
            As seções marcadas substituem o que está no painel hoje, inclusive o conteúdo de exemplo. No perfil, só os campos que vieram são trocados. As
            imagens dos projetos substituídos ficam de fora (dá para enviar de novo em cada projeto). Dá para desfazer logo depois.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy || count === 0} onClick={() => void apply()}>
              {busy ? "Importando…" : `Importar ${count} ${count === 1 ? "seção" : "seções"}`}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => setPreview(null)}>Cancelar</button>
          </div>
        </section>
      )}

      {imported && (
        <section className="card card-static flex flex-wrap items-center gap-3 text-sm">
          <p className="flex-1">Importação feita. O que veio está em português; o site usa esse texto nos dois idiomas até você traduzir.</p>
          <button type="button" className="btn" disabled={busy} onClick={() => void undo()}>Desfazer importação</button>
        </section>
      )}

      <section className="card card-static flex flex-col gap-2 text-sm">
        <h2 className="font-semibold">Levar para outras ferramentas</h2>
        <p className="text-[var(--muted)]">Baixe o seu conteúdo no formato JSON Resume.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => void download("pt")}>Baixar JSON Resume (PT)</button>
          <button type="button" className="btn" onClick={() => void download("en")}>Baixar JSON Resume (EN)</button>
        </div>
      </section>
    </div>
  );
}
