// @vitest-environment node
// Pontos de acabamento: cliques repetidos, gravações juntas e variações reais de arquivos.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { tempContent } from "./helpers/content";

const tmp = tempContent();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
let db: typeof import("@/lib/db");
beforeAll(async () => {
  db = await import("@/lib/db");
});
afterAll(() => tmp.cleanup());
const disk = () => JSON.parse(readFileSync(tmp.file, "utf8"));

describe("itens novos e ordem", () => {
  it("dois 'Duplicar' ao mesmo tempo criam dois itens (o número do item sai dentro da fila)", async () => {
    vi.stubEnv("PAINEL", "1");
    const actions = await import("@/app/(admin)/admin/actions");
    const before = disk().skills.length;
    await Promise.all([actions.duplicateItem("skill", 1), actions.duplicateItem("skill", 1)]);
    const skills = disk().skills;
    expect(skills.length).toBe(before + 2);
    expect(new Set(skills.map((s: { id: number }) => s.id)).size).toBe(skills.length);
    vi.unstubAllEnvs();
  });

  it("create sem id nem ordem vai para o fim, com o próximo número", async () => {
    const rows = disk().education;
    const made = await db.db.education.create({ data: { course: "C", school: "S", period: "2020" } });
    expect(made.id).toBe(Math.max(...rows.map((r: { id: number }) => r.id)) + 1);
    expect(made.order).toBe(Math.max(...rows.map((r: { order: number }) => r.order)) + 1);
  });

  it("reordenar grava todas as posições numa gravação só", async () => {
    const ids = disk().projects.map((p: { id: number }) => p.id).reverse();
    await db.db.project.reorder(ids);
    const after = disk().projects.sort((a: { order: number }, b: { order: number }) => a.order - b.order).map((p: { id: number }) => p.id);
    expect(after).toEqual(ids);
    await expect(db.db.project.reorder([...ids, 999])).rejects.toThrow();
  });
});

describe("git", () => {
  const ID = ["-c", "user.name=T", "-c", "user.email=t@e.com"];
  let root: string, work: string;
  const git = (cwd: string, ...a: string[]) => execFileSync("git", [...ID, ...a], { cwd, encoding: "utf8" }).trim();
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "portifolia-acab-"));
    work = join(root, "w");
    git(root, "init", "-q", "--bare", "-b", "main", join(root, "r.git"));
    git(root, "clone", "-q", join(root, "r.git"), work);
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("cópia de segurança funciona num repositório ainda sem commits", async () => {
    const { saveDraftBranch } = await import("@/lib/git");
    execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: work });
    execFileSync("git", ["config", "user.name", "T"], { cwd: work });
    const { mkdirSync } = await import("node:fs");
    mkdirSync(join(work, "conteudo"));
    writeFileSync(join(work, "conteudo/c.json"), "{}");
    expect(await saveDraftBranch(work)).toBe("saved");
    expect(git(join(root, "r.git"), "show", "rascunho:conteudo/c.json")).toBe("{}");
  });

  it("mesclagem em andamento é explicada", async () => {
    const { classifyCommitError } = await import("@/lib/git");
    expect(classifyCommitError("fatal: cannot do a partial commit during a merge.")).toBe("merging");
    expect(classifyCommitError("error: you need to resolve your current index first")).toBe("merging");
    expect(classifyCommitError("outra coisa")).toBe("error");
  });

  it("dois Publicar ao mesmo tempo: um espera o outro (sem 'index.lock')", async () => {
    const { serialGit } = await import("@/lib/git");
    let running = 0;
    let max = 0;
    const slow = () =>
      serialGit(async () => {
        running++;
        max = Math.max(max, running);
        await new Promise((r) => setTimeout(r, 30));
        running--;
      });
    await Promise.all([slow(), slow(), slow()]);
    expect(max).toBe(1);
  });
});

describe("importação: variações reais", () => {
  it("meses em português, com ou sem ponto e 'de'", async () => {
    const { monthYear, period } = await import("@/lib/importers/types");
    expect(monthYear("mar. de 2023")).toBe("mar 2023");
    expect(monthYear("Março 2023")).toBe("mar 2023");
    expect(monthYear("set 2021")).toBe("set 2021");
    expect(monthYear("Sep 2021")).toBe("set 2021");
    expect(period("fev. de 2022", "")).toBe("fev 2022 – atual");
  });

  it("JSON Resume sem datas não marca o cargo como atual", async () => {
    const { fromJsonResume } = await import("@/lib/importers/jsonResume");
    const r = fromJsonResume({ work: [{ name: "Firma", position: "Dev" }] });
    expect(r.experiences[0]).toMatchObject({ current: false, period: "" });
  });
});

describe("robots.txt", () => {
  it("só libera o site (o painel nunca é publicado)", async () => {
    const robots = (await import("@/app/robots")).default();
    const rule = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules;
    expect(rule.allow).toBe("/");
    expect(rule.disallow).toBeUndefined();
  });
});
