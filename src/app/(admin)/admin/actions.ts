"use server";

import { revalidatePath } from "next/cache";
import type { EditorKind } from "@/lib/adminDraft";
import { applyImport, CorruptBackupError, db, IMPORT_SECTIONS, readContent, setTheme, undoImport, whenIdle, type ImportSection } from "@/lib/db";
import type { Theme } from "@/lib/themes";
import { resolveSkillIcon } from "@/lib/skillIcons";
import type { SkillIconData } from "@/lib/skillIconData";
import { fromJsonResume, toJsonResume } from "@/lib/importers/jsonResume";
import { fromLinkedIn } from "@/lib/importers/linkedin";
import type { ImportResult } from "@/lib/importers/types";
import { readZip } from "@/lib/importers/zip";
import { importWarnings } from "@/lib/importers/warnings";
import { pendingChanges, publish, saveDraftBranch, serialGit, siteInfo, unpushedCommits, type PublishResult } from "@/lib/git";
import { parseForm, schemaFor } from "@/lib/formSchema";
import { requirePainel } from "@/lib/painel";
import { TITLE_KEY } from "@/lib/itemTitle";
import { moveItem } from "@/lib/reorder";
import { assertKind, ORDER, table, type Kind } from "@/lib/tables";
import { deleteObject, headObject, listObjects, presignPut } from "@/lib/storage";
import { isStoredKey, newKey, validateUpload, type UploadKind } from "@/lib/uploads";

// Resultado dos formulários: erros por campo, em português, para mostrar ao lado do campo.
export type FormState = { ok?: boolean; errors?: Record<string, string>; unauthorized?: true };

// Gravar do editor: painel desligado volta como resposta (o painel avisa e guarda o texto) em vez de erro.
const authorized = async () => {
  try {
    await requirePainel();
    return true;
  } catch {
    return false;
  }
};

// ---------- Validação ----------
// Gerada do modelo dos formulários (lib/formModel): os mesmos campos e regras que a tela mostra.
const parse = (kind: EditorKind, form: FormData) => parseForm(schemaFor(kind), Object.fromEntries(form));

const refresh = () => {
  revalidatePath("/");
  revalidatePath("/en");
};

// ---------- Uploads ----------
// O navegador envia o arquivo direto ao armazenamento (URL pré-assinada) e o formulário traz só a chave
// em <campo>Key. Os campos *Path nunca vêm do formulário (o zod os descarta): só recebem uma chave que
// existe no armazenamento com tipo e tamanho permitidos.

type Slot = { field: string; column: string; kind: UploadKind; current: string | null };
type UploadResult = { errors: Record<string, string>; created: string[] } | { changes: Record<string, string | null>; created: string[] };

// Confere cada chave enviada. Marcar "remover" (remove_<campo>) limpa o campo.
async function readUploads(form: FormData, slots: Slot[]): Promise<UploadResult> {
  const errors: Record<string, string> = {};
  // Só o que foi recusado (tipo/tamanho) é apagado. Chave válida nunca: pode ser a imagem antiga que o Desfazer
  // reanexou; se o salvamento falhar, a limpeza de arquivos não usados apaga depois de 24 h.
  const created: string[] = [];
  const changes: Record<string, string | null> = {};
  for (const slot of slots) {
    const key = form.get(`${slot.field}Key`);
    if (key === null || key === "") continue; // nenhum arquivo novo
    if (!isStoredKey(key)) {
      errors[slot.field] = "Arquivo inválido";
      continue;
    }
    if (key === slot.current) continue; // o mesmo arquivo de antes: nada muda
    // Chave de um arquivo que já está em uso (outro campo ou item): nunca vira "novo", senão seria apagada.
    if (await isReferenced(key)) {
      errors[slot.field] = "Arquivo inválido";
      continue;
    }
    const stored = await headObject(key);
    if (!stored) {
      errors[slot.field] = "Arquivo não encontrado";
      continue;
    }
    // Mesmas regras de antes, agora sobre o que de fato está guardado.
    const check = validateUpload({ type: stored.contentType, size: stored.size, name: key }, slot.kind);
    if (check.ok) changes[slot.column] = key;
    else {
      errors[slot.field] = check.error;
      created.push(key);
    }
  }
  if (Object.keys(errors).length) return { errors, created };

  for (const slot of slots) {
    if (!(slot.column in changes) && form.get(`remove_${slot.field}`) === "on" && slot.current) changes[slot.column] = null;
  }
  return { changes, created };
}

async function isReferenced(key: string): Promise<boolean> {
  const [profiles, projects] = await Promise.all([
    db.profile.count({ where: { photoPath: key } }),
    db.project.count({ where: { imagePath: key } }),
  ]);
  return profiles + projects > 0;
}

// Só apaga o que é nosso; caminhos antigos (/files/...) não estão no armazenamento.
const removeStored = (keys: string[]) => Promise.all(keys.filter(isStoredKey).map(deleteObject));


// ---------- Actions (todas começam com requirePainel) ----------

// Pede uma URL de envio direto ao armazenamento. Tipo e tamanho seguem as mesmas regras de sempre.
export async function requestUpload(
  kind: UploadKind,
  contentType: string,
  size: number,
): Promise<{ ok: true; key: string; url: string } | { ok: false; error: string }> {
  await requirePainel();
  if (kind !== "image" && kind !== "pdf") return { ok: false, error: "Tipo de arquivo não permitido" };
  if (!Number.isInteger(size) || size <= 0) return { ok: false, error: "Arquivo inválido" };
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[contentType] ?? "x";
  const check = validateUpload({ type: contentType, size, name: `arquivo.${ext}` }, kind);
  if (!check.ok) return { ok: false, error: check.error };
  const key = newKey(kind, contentType);
  return { ok: true, key, url: await presignPut(key) };
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Apaga do armazenamento o que nenhum registro usa. Só mexe em arquivo com mais de 24 h:
// um envio recém-feito pode estar esperando o formulário ser salvo.
// apply=false só conta (o painel mostra antes o que vai sair); true apaga.
export async function cleanStorage(apply: boolean): Promise<{ removed: number; freedBytes: number; totalBytes: number }> {
  await requirePainel();
  const [objects, profile, projects] = await Promise.all([
    listObjects(),
    db.profile.findUnique({ where: { id: 1 }, select: { photoPath: true } }),
    db.project.findMany({ select: { imagePath: true } }),
  ]);
  const used = new Set([profile?.photoPath, ...projects.map((p) => p.imagePath)]);
  const cutoff = Date.now() - DAY_MS;
  const loose = objects.filter((o) => isStoredKey(o.key) && !used.has(o.key) && o.lastModified.getTime() < cutoff);
  if (apply === true) await removeStored(loose.map((o) => o.key));
  const freedBytes = loose.reduce((n, o) => n + o.size, 0);
  const totalBytes = objects.reduce((n, o) => n + o.size, 0) - freedBytes;
  return { removed: loose.length, freedBytes, totalBytes };
}

export async function updateProfile(form: FormData): Promise<FormState> {
  if (!(await authorized())) return { unauthorized: true };
  const parsed = parse("profile", form);
  const current = await db.profile.findUniqueOrThrow({ where: { id: 1 } });
  const up = await readUploads(form, [
    { field: "photo", column: "photoPath", kind: "image", current: current.photoPath },
  ]);
  // Erros do formulário e dos arquivos aparecem juntos.
  const errors = { ...("errors" in parsed ? parsed.errors : {}), ...("errors" in up ? up.errors : {}) };
  if ("errors" in parsed || "errors" in up) {
    await removeStored(up.created); // o formulário falhou: não deixa arquivo órfão
    return { errors };
  }
  await db.profile.update({ where: { id: 1 }, data: { ...parsed.data, ...up.changes } });
  refresh();
  return { ok: true };
}

export async function saveItem(kind: Kind, form: FormData): Promise<FormState> {
  if (!(await authorized())) return { unauthorized: true };
  assertKind(kind);
  const parsed = parse(kind, form);
  const id = Number(form.get("id"));
  const t = table(kind);

  // Só projetos têm imagem.
  const slots: Slot[] = [];
  if (kind === "project") {
    const current = id ? await db.project.findUnique({ where: { id } }) : null;
    slots.push({ field: "image", column: "imagePath", kind: "image", current: current?.imagePath ?? null });
  }
  const up = await readUploads(form, slots);
  const errors = { ...("errors" in parsed ? parsed.errors : {}), ...("errors" in up ? up.errors : {}) };
  if ("errors" in parsed || "errors" in up) {
    await removeStored(up.created);
    return { errors };
  }

  const data: Record<string, unknown> = { ...parsed.data, ...up.changes };
  if (id) {
    await t.update({ where: { id }, data });
  } else {
    // Sem id e ordem: o db dá o próximo número e põe no fim da lista, dentro da fila de gravação.
    await t.create({ data });
  }
  refresh();
  return { ok: true };
}

export async function deleteItem(kind: Kind, id: number): Promise<void> {
  await requirePainel();
  const project = kind === "project" ? await db.project.findUnique({ where: { id } }) : null;
  await table(kind).delete({ where: { id } });
  if (project?.imagePath) await removeStored([project.imagePath]); // não deixa a imagem órfã
  refresh();
}

export async function toggleVisible(kind: Kind, id: number): Promise<void> {
  await requirePainel();
  const t = table(kind);
  const row = await t.findUnique({ where: { id } });
  if (!row) return;
  await t.update({ where: { id }, data: { visible: !row.visible } });
  refresh();
}

// Cópia oculta no fim da lista, para cadastrar itens parecidos sem redigitar PT e EN.
// Sem a imagem: excluir um dos dois apagaria o arquivo que o outro usa.
export async function duplicateItem(kind: Kind, id: number): Promise<void> {
  await requirePainel();
  const t = table(kind);
  const row = await t.findUnique({ where: { id } });
  if (!row) throw new Error("Item não encontrado");
  const key = TITLE_KEY[kind];
  const { id: _id, order: _order, ...rest } = row;
  void _id;
  void _order;
  const data: Record<string, unknown> = { ...rest, [key]: `${String(row[key] ?? "")} (cópia)`, visible: false };
  if (kind === "project") data.imagePath = null;
  await t.create({ data });
  refresh();
}

// Cópia do conteúdo do painel, para guardar fora do repositório.
export async function exportContent() {
  await requirePainel();
  const [profile, projects, experiences, skills, education, languages] = await Promise.all([
    db.profile.findUnique({ where: { id: 1 } }),
    db.project.findMany({ orderBy: ORDER }),
    db.experience.findMany({ orderBy: ORDER }),
    db.skill.findMany({ orderBy: ORDER }),
    db.education.findMany({ orderBy: ORDER }),
    db.language.findMany({ orderBy: ORDER }),
  ]);
  return { version: 1 as const, exportedAt: new Date().toISOString(), profile, projects, experiences, skills, education, languages };
}

export type LinkCheck = { label: string; url: string; state: "ok" | "broken" | "unknown"; status: number | null };

// 401/403/429/999: o site recusa robôs (o LinkedIn sempre); não quer dizer que o link está quebrado.
const BLOCKED = new Set([401, 403, 429, 999]);

async function probe(url: string): Promise<Pick<LinkCheck, "state" | "status">> {
  try {
    const opts = { redirect: "follow" as const, signal: AbortSignal.timeout(8000) };
    let res = await fetch(url, { ...opts, method: "HEAD" });
    if (res.status === 405 || res.status === 501) res = await fetch(url, { ...opts, method: "GET" });
    if (BLOCKED.has(res.status)) return { state: "unknown", status: res.status };
    return { state: res.status < 400 ? "ok" : "broken", status: res.status };
  } catch {
    return { state: "broken", status: null }; // fora do ar, domínio inexistente ou demorou mais de 8 s
  }
}

// Confere os links que aparecem no site (projetos, GitHub, LinkedIn). Só endereços já validados como http(s).
export async function checkLinks(): Promise<LinkCheck[]> {
  await requirePainel();
  const [profile, projects] = await Promise.all([
    db.profile.findUnique({ where: { id: 1 }, select: { githubUrl: true, linkedinUrl: true } }),
    db.project.findMany({ orderBy: ORDER, select: { title: true, url: true } }),
  ]);
  const targets = [
    ...(profile ? [{ label: "GitHub", url: profile.githubUrl }, { label: "LinkedIn", url: profile.linkedinUrl }] : []),
    ...projects.flatMap((p) => (p.url ? [{ label: p.title, url: p.url }] : [])),
  ].filter((t, i, all) => all.findIndex((o) => o.url === t.url) === i);
  return Promise.all(targets.map(async (t) => ({ ...t, ...(await probe(t.url)) })));
}

export async function move(kind: Kind, id: number, dir: "up" | "down"): Promise<void> {
  await requirePainel();
  const t = table(kind);
  const reordered = moveItem(await t.findMany({ orderBy: ORDER }), id, dir);
  // Regrava a posição de todos (0, 1, 2...) numa gravação só; também conserta empates antigos.
  await t.reorder(reordered.map((row) => row.id));
  refresh();
}

// ---------- Publicar ----------

export type PublishInfo = { siteUrl: string | null; actionsUrl: string | null; codespace: boolean };
const publishInfo = async (): Promise<PublishInfo> => {
  const { siteUrl, actionsUrl } = await siteInfo();
  return { siteUrl, actionsUrl, codespace: process.env.CODESPACES === "true" };
};

// Quantas mudanças de conteúdo e imagens ainda não foram para o site.
export async function publishState(): Promise<{ pending: number } & PublishInfo> {
  await requirePainel();
  const [files, ahead, info] = await Promise.all([pendingChanges().then((f) => f.length, () => 0), unpushedCommits().catch(() => 0), publishInfo()]);
  return { pending: files + ahead, ...info };
}

// Um commit com o conteúdo e as imagens, enviado ao GitHub; o workflow publica o site.
export async function publishNow(): Promise<PublishResult & PublishInfo> {
  await requirePainel();
  await whenIdle();
  const when = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const result = await serialGit(() => publish(`Atualiza o portfólio (${when})`));
  return { ...result, ...(await publishInfo()) };
}

// Cópia de segurança na branch "rascunho" (o painel chama de tempos em tempos no Codespaces).
export async function backupDraft(): Promise<"saved" | "nothing" | "error"> {
  await requirePainel();
  await whenIdle();
  return serialGit(() => saveDraftBranch());
}

// ---------- Importar e exportar ----------

const MAX_IMPORT = 20 * 1024 * 1024;

export type ImportPreview =
  | { ok: true; source: "linkedin" | "jsonresume"; data: ImportResult; counts: Record<ImportSection, number>; warnings: string[] }
  | { ok: false; error: string };

// Lê o arquivo enviado (exportação do LinkedIn em .zip ou JSON Resume em .json) e devolve o que entraria.
export async function previewImport(form: FormData): Promise<ImportPreview> {
  await requirePainel();
  const f = form.get("arquivo");
  if (!(f instanceof File) || f.size === 0) return { ok: false, error: "Escolha o .zip do LinkedIn ou o .json do JSON Resume." };
  if (f.size > MAX_IMPORT) return { ok: false, error: "Arquivo maior que 20 MB." };
  const bytes = new Uint8Array(await f.arrayBuffer());
  try {
    const zip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK": todo .zip começa assim
    const data = zip ? fromLinkedIn(readZip(bytes)) : fromJsonResume(JSON.parse(new TextDecoder().decode(bytes)));
    const counts = Object.fromEntries(
      IMPORT_SECTIONS.map((s) => [s, s === "profile" ? Object.keys(data.profile).length : data[s].length]),
    ) as Record<ImportSection, number>;
    return { ok: true, source: zip ? "linkedin" : "jsonresume", data, counts, warnings: importWarnings(data) };
  } catch (e) {
    return { ok: false, error: e instanceof SyntaxError ? "O arquivo não é um .json válido." : (e as Error).message };
  }
}

// Grava as seções marcadas (o resto continua como está). Os dados são validados de novo ao gravar.
export async function applyImportNow(data: ImportResult, sections: ImportSection[]): Promise<{ ok: true } | { ok: false; error: string }> {
  await requirePainel();
  const chosen = IMPORT_SECTIONS.filter((s) => sections.includes(s));
  try {
    await applyImport(data, chosen);
  } catch (e) {
    return { ok: false, error: `Não deu para importar: ${(e as Error).message}` };
  }
  refresh();
  return { ok: true };
}

export async function undoImportNow(): Promise<boolean | "corrompido"> {
  await requirePainel();
  try {
    const done = await undoImport();
    if (done) refresh();
    return done;
  } catch (e) {
    if (e instanceof CorruptBackupError) return "corrompido";
    throw e;
  }
}

// O conteúdo no formato JSON Resume, para levar a outras ferramentas.
export async function exportJsonResume(locale: "pt" | "en") {
  await requirePainel();
  return toJsonResume(await readContent(), locale === "en" ? "en" : "pt");
}

// ---------- Aparência ----------

// Cor e fontes do site, do PDF e do cartão. Só valores da lista (o db recusa o resto).
export async function saveTheme(theme: Theme): Promise<{ ok: boolean }> {
  await requirePainel();
  try {
    await setTheme(theme);
  } catch {
    return { ok: false };
  }
  refresh();
  return { ok: true };
}

// ---------- Ícone da competência (prévia ao vivo) ----------

// O painel mostra na hora qual ícone a competência vai ter enquanto a pessoa digita o nome.
export async function skillIcon(name: string): Promise<SkillIconData> {
  await requirePainel();
  return resolveSkillIcon(String(name).slice(0, 80));
}
