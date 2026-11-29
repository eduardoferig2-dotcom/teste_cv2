// O que uma importação traz, já no formato do conteudo.json (sem id, ordem e visibilidade, que o painel define).
// Só os campos em português: o inglês fica vazio e o site mostra o português até a pessoa traduzir.
export type ImportedProfile = Partial<{
  name: string;
  fullName: string;
  role: string;
  summary: string;
  email: string;
  location: string;
  githubUrl: string;
  linkedinUrl: string;
}>;

export type ImportResult = {
  profile: ImportedProfile;
  experiences: { role: string; company: string; location: string; period: string; current: boolean; bullets: string[] }[];
  education: { course: string; school: string; period: string; note: string | null }[];
  skills: { name: string; group: string; level: "learning" | "intermediate" | null }[];
  languages: { name: string; level: string; proficiency: number }[];
  projects: { title: string; description: string; stack: string[]; url: string | null; metric: null }[];
};

export const DEFAULT_GROUP = "Competências";

const MONTHS: Record<string, string> = {
  jan: "jan", feb: "fev", mar: "mar", apr: "abr", may: "mai", jun: "jun",
  jul: "jul", aug: "ago", sep: "set", oct: "out", nov: "nov", dec: "dez",
};
const PT_MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// "Mar 2023", "2023-03-01", "2023-03" ou "2023" -> "mar 2023" / "2023".
export function monthYear(raw: string | undefined | null): string {
  const s = (raw ?? "").trim();
  const iso = s.match(/^(\d{4})(?:-(\d{2}))?/);
  if (iso) return iso[2] ? `${PT_MONTHS[Number(iso[2]) - 1] ?? ""} ${iso[1]}`.trim() : iso[1];
  // "Mar 2023", "Sep 2021", "mar. de 2023", "Março 2023", "set 2021" (exportações em inglês ou português).
  // Também com o dia na frente ("13 Dec 2025", "13 de mar. de 2023"): o dia é descartado.
  const named = s.match(/^(?:\d{1,2}\s+(?:de\s+)?)?([A-Za-zÀ-ú]{3})[A-Za-zÀ-ú]*\.?\s+(?:de\s+)?(\d{4})$/);
  if (named) {
    const m = named[1].toLowerCase();
    return `${MONTHS[m] ?? (PT_MONTHS.includes(m) ? m : m)} ${named[2]}`;
  }
  return s;
}

export function period(start: string | undefined | null, end: string | undefined | null): string {
  const a = monthYear(start);
  const b = monthYear(end);
  if (!a) return b;
  return `${a} – ${b || "atual"}`;
}

export const httpUrl = (s: string | undefined | null): string | null => {
  const v = (s ?? "").trim();
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : null;
};

// Texto com um item por linha (com ou sem marcador) -> lista limpa.
export const lines = (s: string | undefined | null): string[] =>
  (s ?? "").split(/\r?\n/).map((l) => l.replace(/^\s*[•\-*–·]\s*/, "").trim()).filter(Boolean);

// Só os campos com valor: o que veio vazio não apaga o que a pessoa já tinha no perfil.
export function compact<T extends Record<string, string | undefined | null>>(o: T): Partial<Record<keyof T, string>> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "string" && v.trim() !== "").map(([k, v]) => [k, (v as string).trim()])) as Partial<Record<keyof T, string>>;
}
