// @vitest-environment node
// Repositórios de verdade numa pasta temporária: um "remoto" (bare) e o clone onde o painel roda.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { classifyPushError, pendingChanges, publish, saveDraftBranch, siteInfo, unpushedCommits } from "@/lib/git";

const ID = ["-c", "user.name=Teste", "-c", "user.email=teste@exemplo.com"];
let root: string, remote: string, work: string;
const git = (cwd: string, ...args: string[]) => execFileSync("git", [...ID, ...args], { cwd, encoding: "utf8" }).trim();
const write = (rel: string, text: string) => {
  mkdirSync(join(work, rel, ".."), { recursive: true });
  writeFileSync(join(work, rel), text);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portifolia-git-"));
  remote = join(root, "remote.git");
  work = join(root, "work");
  git(root, "init", "-q", "--bare", "-b", "main", remote);
  git(root, "clone", "-q", remote, work);
  git(work, "config", "user.name", "Teste");
  git(work, "config", "user.email", "teste@exemplo.com");
  write("conteudo/conteudo.json", "{}\n");
  write("README.md", "x\n");
  git(work, "add", "-A");
  git(work, "commit", "-qm", "inicio");
  git(work, "push", "-q", "origin", "main");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("publicar", () => {
  it("sem mudanças não cria commit", async () => {
    const head = git(work, "rev-parse", "HEAD");
    expect(await pendingChanges(work)).toEqual([]);
    expect(await publish("Atualiza", work)).toEqual({ ok: false, reason: "nothing" });
    expect(git(work, "rev-parse", "HEAD")).toBe(head);
  });

  it("leva só conteudo/ e public/uploads/, e o remoto recebe", async () => {
    write("conteudo/conteudo.json", '{"a":1}\n');
    write("public/uploads/0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png", "png");
    write("README.md", "mexido\n");
    expect((await pendingChanges(work)).sort()).toEqual(["conteudo/conteudo.json", "public/uploads/0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png"]);
    expect(await publish("Atualiza", work)).toEqual({ ok: true, files: 2 });
    expect(git(remote, "show", "main:conteudo/conteudo.json")).toBe('{"a":1}');
    expect(git(work, "show", "--name-only", "--format=", "HEAD").split("\n").sort()).toEqual([
      "conteudo/conteudo.json",
      "public/uploads/0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png",
    ]);
    expect(git(work, "status", "--porcelain")).toBe("M README.md");
  });

  it("GitHub à frente (outro arquivo mudou lá): traz as mudanças e publica sozinho", async () => {
    const other = join(root, "other");
    git(root, "clone", "-q", remote, other);
    writeFileSync(join(other, "README.md"), "outro\n");
    git(other, "commit", "-qam", "outro");
    git(other, "push", "-q", "origin", "main");
    write("conteudo/conteudo.json", '{"b":2}\n');
    expect(await publish("Atualiza", work)).toMatchObject({ ok: true });
    expect(git(remote, "show", "main:README.md")).toBe("outro");
    expect(git(remote, "show", "main:conteudo/conteudo.json")).toBe('{"b":2}');
  });

  it("conflito de verdade (a mesma linha mudou nos dois lados): avisa, mantém o commit e não deixa nada pela metade", async () => {
    const other = join(root, "other2");
    git(root, "clone", "-q", remote, other);
    writeFileSync(join(other, "conteudo/conteudo.json"), '{"lado":"github"}\n');
    git(other, "commit", "-qam", "lá");
    git(other, "push", "-q", "origin", "main");
    write("conteudo/conteudo.json", '{"lado":"painel"}\n');
    const r = await publish("Atualiza", work);
    expect(r).toMatchObject({ ok: false, reason: "behind" });
    expect(git(work, "log", "-1", "--format=%s")).toBe("Atualiza");
    expect(git(work, "status", "--porcelain")).toBe(""); // nada de rebase pela metade
    // Conteúdo igual (no Windows o git pode devolver o arquivo com \r\n).
    expect(JSON.parse(readFileSync(join(work, "conteudo/conteudo.json"), "utf8"))).toEqual({ lado: "painel" });
  });

  it("push que falhou depois do commit: a mudança continua contando e o próximo Publicar envia", async () => {
    write("conteudo/conteudo.json", '{"d":4}\n');
    git(work, "remote", "set-url", "origin", join(root, "nao-existe.git"));
    expect((await publish("Atualiza", work)).ok).toBe(false);
    expect(await pendingChanges(work)).toEqual([]);
    git(work, "remote", "set-url", "origin", remote);
    expect(await unpushedCommits(work)).toBe(1);
    expect(await publish("Atualiza", work)).toEqual({ ok: true, files: 1 });
    expect(git(remote, "show", "main:conteudo/conteudo.json")).toBe('{"d":4}');
    expect(await unpushedCommits(work)).toBe(0);
  });

  it("fora da main não publica (o site só sai da main) e não cria commit", async () => {
    git(work, "checkout", "-q", "-b", "outra");
    write("conteudo/conteudo.json", '{"e":5}\n');
    const head = git(work, "rev-parse", "HEAD");
    expect(await publish("Atualiza", work)).toMatchObject({ ok: false, reason: "notmain", detail: "outra" });
    git(work, "checkout", "-q", "--detach");
    expect(await publish("Atualiza", work)).toMatchObject({ ok: false, reason: "notmain" });
    expect(git(work, "rev-parse", "HEAD")).toBe(head);
  });

  it("classifica os erros de push", () => {
    expect(classifyPushError("fatal: Authentication failed for 'https://github.com/a/b.git/'")).toBe("auth");
    expect(classifyPushError("fatal: could not read Username for 'https://github.com': terminal prompts disabled")).toBe("auth");
    expect(classifyPushError("remote: Permission to a/b.git denied to c.\nfatal: unable to access ... 403")).toBe("forbidden");
    expect(classifyPushError(" ! [rejected]        main -> main (fetch first)")).toBe("behind");
    expect(classifyPushError(" ! [rejected] main -> main (non-fast-forward)")).toBe("behind");
    expect(classifyPushError("fatal: 'origin' does not appear to be a git repository")).toBe("noremote");
    expect(classifyPushError("fatal: No configured push destination.")).toBe("noremote");
    expect(classifyPushError("algo estranho")).toBe("error");
  });
});

describe("endereço do site", () => {
  it("usuario.github.io fica na raiz; outro nome fica no subcaminho", async () => {
    git(work, "remote", "set-url", "origin", "https://github.com/ana/ana.github.io.git");
    expect(await siteInfo(work)).toEqual({
      repo: "ana/ana.github.io",
      siteUrl: "https://ana.github.io/",
      actionsUrl: "https://github.com/ana/ana.github.io/actions",
    });
    git(work, "remote", "set-url", "origin", "git@github.com:Brian/Portfolio.git");
    expect((await siteInfo(work)).siteUrl).toBe("https://brian.github.io/Portfolio/");
    git(work, "remote", "set-url", "origin", "https://exemplo.com/x.git");
    expect(await siteInfo(work)).toEqual({ repo: null, siteUrl: null, actionsUrl: null });
  });
});

describe("cópia de segurança na branch rascunho", () => {
  it("guarda o que mudou sem mexer na branch, no índice nem nos arquivos", async () => {
    write("conteudo/conteudo.json", '{"c":3}\n');
    git(work, "add", "README.md");
    const before = [git(work, "rev-parse", "HEAD"), git(work, "branch", "--show-current"), git(work, "status", "--porcelain")];
    expect(await saveDraftBranch(work)).toBe("saved");
    expect([git(work, "rev-parse", "HEAD"), git(work, "branch", "--show-current"), git(work, "status", "--porcelain")]).toEqual(before);
    expect(git(remote, "show", "rascunho:conteudo/conteudo.json")).toBe('{"c":3}');
    // segunda cópia empilha sobre a primeira
    write("conteudo/conteudo.json", '{"c":4}\n');
    expect(await saveDraftBranch(work)).toBe("saved");
    expect(git(remote, "rev-list", "--count", "rascunho")).toBe("3");
  });

  it("commit não enviado também entra na cópia de segurança", async () => {
    write("conteudo/conteudo.json", '{"f":6}\n');
    git(work, "commit", "-qam", "local");
    expect(await saveDraftBranch(work)).toBe("saved");
    expect(git(remote, "show", "rascunho:conteudo/conteudo.json")).toBe('{"f":6}');
  });

  it("sem mudanças não envia nada", async () => {
    expect(await saveDraftBranch(work)).toBe("nothing");
  });
});
