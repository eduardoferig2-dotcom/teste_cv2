// JSON Resume (jsonresume.org): formato aberto de currículo, usado por várias ferramentas.
import { compact, DEFAULT_GROUP, httpUrl, lines, period, type ImportResult } from "./types";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

const FLUENCY: [RegExp, string, number][] = [
  [/nativ|bilingu/i, "Nativo", 5],
  [/fluent|fluente/i, "Fluente", 5],
  [/advanced|avançad|full professional/i, "Avançado", 4],
  [/professional|intermediate|intermedi/i, "Intermediário", 3],
  [/elementary|basic|básic|beginner|limited/i, "Básico", 1],
];

const skillLevel = (v: unknown): "learning" | "intermediate" | null =>
  /beginner|novice|learning|aprendendo/i.test(str(v)) ? "learning" : /intermediate|intermedi/i.test(str(v)) ? "intermediate" : null;

export function fromJsonResume(input: unknown): ImportResult {
  const r = obj(input);
  if (!["basics", "work", "education", "skills"].some((k) => k in r)) {
    throw new Error("Este arquivo não parece um JSON Resume: faltam basics, work, education e skills.");
  }
  const b = obj(r.basics);
  const loc = obj(b.location);
  const profiles = arr(b.profiles);
  const profileUrl = (re: RegExp) => httpUrl(str(profiles.find((x) => re.test(str(x.network)) || re.test(str(x.url)))?.url)) ?? undefined;

  return {
    profile: compact({
      name: str(b.name),
      fullName: str(b.name),
      role: str(b.label),
      summary: str(b.summary),
      email: str(b.email),
      location: [str(loc.city), str(loc.region)].filter(Boolean).join(", "),
      githubUrl: profileUrl(/github/i),
      linkedinUrl: profileUrl(/linkedin/i),
    }),
    experiences: arr(r.work).map((w) => ({
      role: str(w.position),
      company: str(w.name) || str(w.company),
      location: str(w.location),
      period: period(str(w.startDate), str(w.endDate)),
      // Sem data nenhuma não dá para saber se é o emprego atual.
      current: Boolean(str(w.startDate)) && !str(w.endDate),
      bullets: strs(w.highlights).length ? strs(w.highlights) : lines(str(w.summary)),
    })),
    education: arr(r.education).map((e) => {
      const area = str(e.area);
      const type = str(e.studyType);
      return {
        course: type && area ? `${type} em ${area}` : area || type || str(e.institution),
        school: str(e.institution),
        period: period(str(e.startDate), str(e.endDate)),
        note: null,
      };
    }),
    skills: arr(r.skills).flatMap((s) => {
      const words = strs(s.keywords);
      if (words.length) return words.map((name) => ({ name, group: str(s.name) || DEFAULT_GROUP, level: skillLevel(s.level) }));
      return str(s.name) ? [{ name: str(s.name), group: DEFAULT_GROUP, level: skillLevel(s.level) }] : [];
    }),
    languages: arr(r.languages).filter((l) => str(l.language)).map((l) => {
      const hit = FLUENCY.find(([re]) => re.test(str(l.fluency)));
      return { name: str(l.language), level: hit?.[1] ?? (str(l.fluency) || "Intermediário"), proficiency: hit?.[2] ?? 3 };
    }),
    projects: arr(r.projects).filter((p) => str(p.name)).map((p) => ({
      title: str(p.name),
      description: str(p.description),
      stack: strs(p.keywords),
      url: httpUrl(str(p.url)),
      metric: null,
    })),
  };
}

// Conteúdo do painel (formato do conteudo.json) -> JSON Resume, num idioma. Só o que está visível.
type Content = { profile: Obj; projects: Obj[]; experiences: Obj[]; skills: Obj[]; education: Obj[]; languages: Obj[] };

export function toJsonResume(content: Content, locale: "pt" | "en") {
  const t = (o: Obj, k: string) => (locale === "en" && str(o[`${k}En`])) || str(o[k]);
  const list = (o: Obj, k: string) => (locale === "en" && strs(o[`${k}En`]).length ? strs(o[`${k}En`]) : strs(o[k]));
  const shown = (rows: Obj[]) =>
    rows.filter((r) => r.visible !== false).sort((a, b) => Number(a.order) - Number(b.order) || Number(a.id) - Number(b.id));
  const p = content.profile;

  const groups = new Map<string, string[]>();
  for (const s of shown(content.skills)) {
    const g = t(s, "group") || DEFAULT_GROUP;
    groups.set(g, [...(groups.get(g) ?? []), t(s, "name")]);
  }

  return {
    $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics: {
      name: str(p.name),
      label: t(p, "role"),
      email: str(p.email),
      summary: t(p, "summary"),
      location: { city: t(p, "location") },
      profiles: [
        ...(str(p.githubUrl) ? [{ network: "GitHub", url: str(p.githubUrl) }] : []),
        ...(str(p.linkedinUrl) ? [{ network: "LinkedIn", url: str(p.linkedinUrl) }] : []),
      ],
    },
    work: shown(content.experiences).map((e) => ({ name: str(e.company), position: t(e, "role"), location: t(e, "location"), highlights: list(e, "bullets") })),
    education: shown(content.education).map((e) => ({ institution: str(e.school), area: t(e, "course") })),
    skills: [...groups].map(([name, keywords]) => ({ name, keywords })),
    languages: shown(content.languages).map((l) => ({ language: t(l, "name"), fluency: t(l, "level") })),
    projects: shown(content.projects).map((pr) => ({
      name: t(pr, "title"),
      description: t(pr, "description"),
      ...(str(pr.url) ? { url: str(pr.url) } : {}),
      keywords: list(pr, "stack"),
    })),
  };
}
