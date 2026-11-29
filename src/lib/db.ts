import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import type { ImportResult } from "@/lib/importers/types";
import { ACCENTS, DEFAULT_THEME, FONTS, isAccent, isFont, type Accent, type FontPair, type Theme } from "@/lib/themes";

// O conteúdo do site mora em conteudo/conteudo.json, dentro do repositório: o painel grava aqui e o build lê
// daqui. A forma imita o pedaço do cliente de banco que o código usa (findMany, update...), para o resto
// do código não precisar saber que é um arquivo.

const text = z.string();
const optText = z.string().nullable().default(null);
const list = z.array(z.string());
const optList = z.array(z.string()).nullable().default(null);
const base = { id: z.number().int(), order: z.number().int(), visible: z.boolean().default(true) };

const theme = z
  .object({
    // .catch: valor desconhecido (ex.: "blue" digitado à mão) usa o padrão em vez de derrubar o site.
    accent: z.enum(Object.keys(ACCENTS) as [Accent, ...Accent[]]).catch(DEFAULT_THEME.accent),
    font: z.enum(Object.keys(FONTS) as [FontPair, ...FontPair[]]).catch(DEFAULT_THEME.font),
  })
  .default(DEFAULT_THEME);

const schema = z.object({
  version: z.literal(1),
  // Aparência escolhida no painel. Arquivos antigos, sem o campo, usam o padrão.
  theme,
  profile: z.object({
    id: z.literal(1),
    name: text,
    role: text,
    roleEn: optText,
    summary: text,
    summaryEn: optText,
    openToWork: z.boolean().default(true),
    email: text,
    githubUrl: text,
    linkedinUrl: text,
    photoPath: optText,
    fullName: optText,
    location: optText,
    locationEn: optText,
    phone: optText,
    cvClosing: optText,
    cvClosingEn: optText,
  }),
  projects: z.array(z.object({
    ...base, title: text, titleEn: optText, description: text, descriptionEn: optText,
    stack: list, stackEn: optList, url: optText, imagePath: optText, metric: optText, metricEn: optText,
  })),
  experiences: z.array(z.object({
    ...base, role: text, roleEn: optText, company: text, location: text, locationEn: optText,
    period: text, periodEn: optText, bullets: list, bulletsEn: optList, current: z.boolean().default(false),
  })),
  skills: z.array(z.object({
    ...base, name: text, nameEn: optText, group: text, groupEn: optText,
    level: z.enum(["learning", "intermediate"]).nullable().default(null),
  })),
  education: z.array(z.object({
    ...base, course: text, courseEn: optText, school: text, period: text, periodEn: optText, note: optText, noteEn: optText,
  })),
  languages: z.array(z.object({
    ...base, name: text, nameEn: optText, level: text, levelEn: optText, proficiency: z.number().int().min(1).max(5),
  })),
});

type Content = z.output<typeof schema>;

// No arquivo, listas são arrays (fácil de ler e editar à mão). Para o resto do código continuam texto JSON,
// como eram no banco: a conversão fica só aqui.
const LIST_FIELDS = ["stack", "stackEn", "bullets", "bulletsEn"] as const;
type Listed<T> = { [K in keyof T]: K extends (typeof LIST_FIELDS)[number] ? (null extends T[K] ? string | null : string) : T[K] };

export type ProfileRow = Content["profile"];
export type ProjectRow = Listed<Content["projects"][number]>;
export type ExperienceRow = Listed<Content["experiences"][number]>;
export type SkillRow = Content["skills"][number];
export type EducationRow = Content["education"][number];
export type LanguageRow = Content["languages"][number];

const file = () => resolve(process.env.CONTENT_FILE ?? "conteudo/conteudo.json");

function read(): Content {
  const path = file();
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new Error(`${path}: não deu para ler o JSON (${(e as Error).message})`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`${path}: ${issue.path.join(".")}: ${issue.message}`);
  }
  return parsed.data;
}

// Grava inteiro num arquivo temporário e troca de nome: quem lê nunca vê um arquivo pela metade.
// No Windows, antivírus e indexador às vezes seguram o arquivo por um instante (EPERM/EBUSY): tenta de novo.
const BUSY = new Set(["EPERM", "EBUSY", "EACCES"]);
async function write(content: Content) {
  const path = file();
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(content, null, 2) + "\n");
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(tmp, path);
      return;
    } catch (e) {
      if (!BUSY.has((e as NodeJS.ErrnoException).code ?? "") || attempt >= 8) {
        rmSync(tmp, { force: true });
        throw e;
      }
      await new Promise((r) => setTimeout(r, 25 * attempt));
    }
  }
}

// Uma gravação por vez (salvar sozinho + mover na lista podem chegar juntos): cada uma lê o que a anterior gravou.
let queue: Promise<unknown> = Promise.resolve();
// Toda gravação que não é a própria importação encerra o Desfazer da importação: voltar à cópia de antes
// apagaria, sem aviso, o que a pessoa editou depois.
function mutate<T>(change: (c: Content) => T, keepImportBackup = false): Promise<T> {
  const run = queue.then(async () => {
    const c = read();
    const result = change(c);
    await write(c);
    if (!keepImportBackup) rmSync(importBackup(), { force: true });
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}
const query = <T>(fn: (c: Content) => T): Promise<T> => queue.then(() => fn(read()));

// Espera as gravações em andamento terminarem (o Publicar não leva um arquivo pela metade).
export const whenIdle = (): Promise<void> => queue.then(() => undefined);

type Rec = Record<string, unknown>;
const toOut = (row: Rec): Rec => {
  const out = { ...row };
  for (const f of LIST_FIELDS) if (f in out) out[f] = out[f] === null ? null : JSON.stringify(out[f]);
  return out;
};
const toIn = (data: Rec): Rec => {
  const out = { ...data };
  for (const f of LIST_FIELDS) {
    if (typeof out[f] === "string") out[f] = JSON.parse(out[f] as string);
  }
  return out;
};
const matches = (row: Rec, where?: Rec) => !where || Object.entries(where).every(([k, v]) => row[k] === v);
const pick = (row: Rec, select?: Record<string, boolean>) =>
  select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, row[k]])) : row;
const byOrder = (a: Rec, b: Rec) => (a.order as number) - (b.order as number) || (a.id as number) - (b.id as number);

type Args = { where?: Rec; orderBy?: unknown; select?: Record<string, boolean> };
type ListKey = "projects" | "experiences" | "skills" | "education" | "languages";

function collection<T>(key: ListKey) {
  const rows = (c: Content) => c[key] as unknown as Rec[];
  const find = (c: Content, id: number) => rows(c).findIndex((r) => r.id === id);
  // Valida o item como o arquivo exige (campo faltando ou tipo errado não entra).
  const check = (row: Rec) => {
    const item = (schema.shape[key] as unknown as z.ZodArray<z.ZodObject>).element.safeParse(row);
    if (!item.success) throw new Error(`${key}: ${item.error.issues[0].path.join(".")}: ${item.error.issues[0].message}`);
    return item.data as Rec;
  };
  return {
    findMany: (args: Args = {}) =>
      query((c) => rows(c).filter((r) => matches(r, args.where)).sort(byOrder).map((r) => pick(toOut(r), args.select)) as T[]),
    findUnique: (args: { where: { id: number } }) =>
      query((c) => {
        const r = rows(c).find((x) => x.id === args.where.id);
        return r ? (toOut(r) as T) : null;
      }),
    count: (args: { where?: Rec } = {}) => query((c) => rows(c).filter((r) => matches(r, args.where)).length),
    // Sem id/ordem, o item vai para o fim com o próximo número, calculado dentro da fila de gravação
    // (dois "Duplicar" seguidos não disputam o mesmo número).
    create: (args: { data: Rec }) =>
      mutate((c) => {
        const all = rows(c);
        const data = { ...args.data };
        if (data.id === undefined) data.id = Math.max(0, ...all.map((r) => r.id as number)) + 1;
        if (data.order === undefined) data.order = Math.max(-1, ...all.map((r) => r.order as number)) + 1;
        const row = check(toIn(data));
        if (find(c, row.id as number) >= 0) throw new Error(`${key}: id ${row.id} já existe`);
        rows(c).push(row);
        return toOut(row) as T;
      }),
    update: (args: { where: { id: number }; data: Rec }) =>
      mutate((c) => {
        const i = find(c, args.where.id);
        if (i < 0) throw new Error(`${key}: id ${args.where.id} não encontrado`);
        const row = check({ ...rows(c)[i], ...toIn(args.data), id: args.where.id });
        rows(c)[i] = row;
        return toOut(row) as T;
      }),
    // Nova ordem (lista com todos os ids), gravada de uma vez: ou tudo muda, ou nada.
    reorder: (ids: number[]) =>
      mutate((c) => {
        const all = rows(c);
        if (ids.length !== all.length || new Set(ids).size !== ids.length || ids.some((id) => find(c, id) < 0)) {
          throw new Error(`${key}: ordem inválida`);
        }
        ids.forEach((id, order) => (all[find(c, id)].order = order));
      }),
    delete: (args: { where: { id: number } }) =>
      mutate((c) => {
        const i = find(c, args.where.id);
        if (i < 0) throw new Error(`${key}: id ${args.where.id} não encontrado`);
        return toOut(rows(c).splice(i, 1)[0]) as T;
      }),
  };
}

const profile = {
  findUnique: (args: { where: { id: number }; select?: Record<string, boolean> }) =>
    query((c) => (c.profile.id === args.where.id ? (pick(c.profile, args.select) as ProfileRow) : null)),
  findUniqueOrThrow: (args: { where: { id: number } }) =>
    query((c) => {
      if (c.profile.id !== args.where.id) throw new Error("Perfil não encontrado");
      return c.profile;
    }),
  count: (args: { where?: Rec } = {}) => query((c) => (matches(c.profile, args.where) ? 1 : 0)),
  update: (args: { where: { id: number }; data: Rec }) =>
    mutate((c) => {
      const next = schema.shape.profile.safeParse({ ...c.profile, ...args.data, id: 1 });
      if (!next.success) throw new Error(`profile: ${next.error.issues[0].path.join(".")}: ${next.error.issues[0].message}`);
      c.profile = next.data;
      return c.profile;
    }),
};

export const db = {
  profile,
  project: collection<ProjectRow>("projects"),
  experience: collection<ExperienceRow>("experiences"),
  skill: collection<SkillRow>("skills"),
  education: collection<EducationRow>("education"),
  language: collection<LanguageRow>("languages"),
  $transaction: <T>(ops: Promise<T>[]) => Promise.all(ops),
  $disconnect: async () => {},
};


// ---------- Importação (LinkedIn, JSON Resume) ----------


export type ImportSection = "profile" | "experiences" | "education" | "skills" | "languages" | "projects";
export const IMPORT_SECTIONS: ImportSection[] = ["profile", "experiences", "education", "skills", "languages", "projects"];

// Cópia do conteúdo de antes da última importação, para o Desfazer. Fica fora do git (.gitignore).
const importBackup = () => resolve(dirname(file()), ".antes-da-importacao.json");

// Conteúdo inteiro, já validado (para exportar).
export const readContent = (): Promise<Content> => query((c) => c);

// Substitui as seções marcadas pelo que veio da importação. O perfil mistura: o que não veio continua.
// Valida tudo antes de gravar; se algo não passa, nada muda.
export function applyImport(data: ImportResult, sections: ImportSection[]): Promise<void> {
  return mutate((c) => {
    const next: Partial<Content> = {};
    const safe = (v: unknown) => (typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? v : null);
    for (const s of sections) {
      if (s === "profile") {
        // Os dados voltam do navegador: links passam de novo pela regra http(s).
        const incoming = { ...data.profile };
        for (const k of ["githubUrl", "linkedinUrl"] as const) if (k in incoming && !safe(incoming[k])) delete incoming[k];
        const parsed = schema.shape.profile.safeParse({ ...c.profile, ...incoming, id: 1 });
        if (!parsed.success) throw new Error(`profile: ${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`);
        next.profile = parsed.data;
        continue;
      }
      const element = (schema.shape[s] as unknown as z.ZodArray<z.ZodObject>).element;
      next[s] = (data[s] as Record<string, unknown>[]).map((row, i) => {
        const clean = "url" in row ? { ...row, url: safe(row.url) } : row;
        const parsed = element.safeParse({ ...clean, id: i + 1, order: i, visible: true });
        if (!parsed.success) throw new Error(`${s}.${i}: ${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`);
        return parsed.data;
      }) as never;
    }
    writeFileSync(importBackup(), JSON.stringify(c, null, 2) + "\n");
    Object.assign(c, next);
  }, true);
}

// Há uma importação que ainda dá para desfazer?
export const hasImportBackup = (): Promise<boolean> => query(() => existsSync(importBackup()));

// Volta o conteúdo de antes da última importação. false = não há o que desfazer.
// Cópia ilegível (editada à mão, disco cheio) dá erro com mensagem própria, e a cópia fica onde está.
export class CorruptBackupError extends Error {}
export function undoImport(): Promise<boolean> {
  return mutate((c) => {
    let text: string;
    try {
      text = readFileSync(importBackup(), "utf8");
    } catch {
      return false;
    }
    const parsed = (() => {
      try {
        return schema.safeParse(JSON.parse(text));
      } catch {
        return null;
      }
    })();
    if (!parsed?.success) throw new CorruptBackupError("cópia de antes da importação ilegível");
    Object.assign(c, parsed.data);
    rmSync(importBackup(), { force: true });
    return true;
  }, true);
}

// ---------- Aparência ----------

export const getTheme = (): Promise<Theme> => query((c) => c.theme);

export async function setTheme(t: Theme): Promise<void> {
  // Recusa valor fora da lista (o .catch do arquivo só protege a leitura).
  if (!isAccent(t?.accent) || !isFont(t?.font)) throw new Error("Tema inválido");
  const parsed = { accent: t.accent, font: t.font };
  await mutate((c) => {
    c.theme = parsed;
  });
}
