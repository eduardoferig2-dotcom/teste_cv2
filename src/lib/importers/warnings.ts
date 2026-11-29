import { allFields, type FieldDef } from "@/lib/formModel";
import type { EditorKind } from "@/lib/adminDraft";
import type { ImportResult } from "./types";

// O que veio da importação e vai esbarrar nas regras dos formulários (limite de tamanho, obrigatório vazio).
// A importação grava assim mesmo; a lista diz à pessoa o que ajustar antes de salvar o item de novo.
const SECTIONS: [keyof ImportResult, EditorKind, string, string][] = [
  ["profile", "profile", "Perfil", "name"],
  ["experiences", "experience", "Experiências", "role"],
  ["education", "education", "Formação", "course"],
  ["skills", "skill", "Competências", "name"],
  ["languages", "language", "Idiomas", "name"],
  ["projects", "project", "Projetos", "title"],
];

const textual = (f: FieldDef) => !["tags", "lines", "select", "switch", "image"].includes(f.type);

export function importWarnings(data: ImportResult): string[] {
  const out: string[] = [];
  for (const [key, kind, label, titleKey] of SECTIONS) {
    const rows = (key === "profile" ? [data.profile] : data[key]) as Record<string, unknown>[];
    const fields = allFields(kind).filter(textual);
    for (const row of rows) {
      const name = key === "profile" ? "" : `“${String(row[titleKey] ?? "").trim() || "sem nome"}”: `;
      for (const f of fields) {
        if (!(f.name in row) && key === "profile") continue; // no perfil, campo que não veio não muda
        const v = String(row[f.name] ?? "").trim();
        if (f.required && !v) out.push(`${label}: ${name}${f.label} está vazio.`);
        else if (f.max && v.length > f.max) out.push(`${label}: ${name}${f.label} tem ${v.length} caracteres (limite ${f.max}).`);
      }
    }
  }
  return out;
}
