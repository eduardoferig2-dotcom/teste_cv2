// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { tempContent } from "./helpers/content";

const tmp = tempContent();
afterAll(() => tmp.cleanup());
const run = () => {
  try {
    return { code: 0, out: execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/validar.ts"], { env: { ...process.env, CONTENT_FILE: tmp.file }, encoding: "utf8" }) };
  } catch (e) {
    const err = e as { status: number; stdout: string; stderr: string };
    return { code: err.status, out: err.stdout + err.stderr };
  }
};

describe("npm run validar", () => {
  it("conteúdo do exemplo: tudo certo", () => {
    const r = run();
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/tudo certo/i);
  }, 30_000);

  it("aponta campo obrigatório vazio, texto acima do limite e tema desconhecido, sem bloquear a publicação", () => {
    const c = JSON.parse(readFileSync(tmp.file, "utf8"));
    c.projects[0].title = "";
    c.profile.summary = "x".repeat(1300);
    c.theme = { accent: "blue", font: "moderna" };
    writeFileSync(tmp.file, JSON.stringify(c));
    const r = run();
    expect(r.code).toBe(0); // aviso: o painel mostra o mesmo ao editar; só arquivo quebrado bloqueia
    expect(r.out).toMatch(/Cor "blue" não existe/);
    expect(r.out).toMatch(/Resumo tem 1300 caracteres/);
    expect(r.out).toMatch(/Título está vazio/);
  }, 30_000);

  it("JSON quebrado: diz o arquivo e sai com erro", () => {
    writeFileSync(tmp.file, "{ quebrado");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/conteudo\.json/);
  }, 30_000);
});
