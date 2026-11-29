// O painel conversa com o git do repositório para publicar. Só servidor.
// Sempre execFile com argumentos fixos: nada digitado pela pessoa vira comando.
import { execFile } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Só isto entra nos commits do painel: o conteúdo e as imagens. O resto do repositório fica de fora.
const PATHS = ["conteudo", "public/uploads"];

// Caminhos que o git aceita agora: o git recusa o comando inteiro se um deles não existe e nunca existiu
// (ex.: public/uploads antes da primeira imagem). Pasta apagada mas conhecida do git continua valendo.
async function specs(cwd: string): Promise<string[]> {
  const out: string[] = [];
  for (const p of PATHS) {
    if (existsSync(join(cwd, p))) out.push(p);
    else if ((await git(cwd, ["ls-files", "--", p])).stdout.trim()) out.push(p);
  }
  return out;
}

type Run = { stdout: string; stderr: string };
function git(cwd: string, args: string[], env: Record<string, string> = {}): Promise<Run> {
  return new Promise((resolve, reject) => {
    // GIT_TERMINAL_PROMPT=0: sem login, o git falha na hora em vez de esperar uma senha que ninguém vai digitar.
    execFile("git", args, { cwd, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...env }, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(Object.assign(err, { stdout, stderr }));
      else resolve({ stdout, stderr });
    });
  });
}

// Um comando de publicação por vez (Publicar em duas abas, ou Publicar junto com a cópia de segurança):
// dois git ao mesmo tempo no mesmo repositório esbarram no index.lock.
let gitQueue: Promise<unknown> = Promise.resolve();
export function serialGit<T>(fn: () => Promise<T>): Promise<T> {
  const run = gitQueue.then(fn);
  gitQueue = run.catch(() => undefined);
  return run;
}

// Commit recusado porque há uma mesclagem (merge) ou um rebase pela metade.
export function classifyCommitError(text: string): "merging" | "error" {
  return /during a merge|resolve your current index|unmerged|rebase in progress|you have not concluded your merge/i.test(text) ? "merging" : "error";
}

// Quem ainda não configurou nome e e-mail no git consegue publicar mesmo assim.
async function identity(cwd: string): Promise<string[]> {
  const has = await git(cwd, ["config", "user.email"]).then((r) => r.stdout.trim() !== "", () => false);
  return has ? [] : ["-c", "user.name=portifolIA", "-c", "user.email=portifolia@users.noreply.github.com"];
}

// Arquivos de conteúdo e imagens que mudaram desde o último commit.
export async function pendingChanges(cwd = process.cwd()): Promise<string[]> {
  const paths = await specs(cwd);
  if (!paths.length) return [];
  const { stdout } = await git(cwd, ["status", "--porcelain", "-z", "--untracked-files=all", "--", ...paths]);
  const entries = stdout.split("\0").filter(Boolean);
  const files: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    files.push(e.slice(3));
    if ("RC".includes(e[0]) || "RC".includes(e[1])) i++; // renomeado/copiado: o nome antigo vem na entrada seguinte
  }
  return files;
}

export type PushFailure = "auth" | "forbidden" | "behind" | "noremote" | "error";

export function classifyPushError(text: string): PushFailure {
  if (/does not appear to be a git repository|no configured push destination/i.test(text)) return "noremote";
  if (/\[rejected\]|non-fast-forward|fetch first/i.test(text)) return "behind";
  if (/permission to .* denied|\b403\b|denied to/i.test(text)) return "forbidden";
  if (/authentication failed|could not read username|terminal prompts disabled|invalid username or password|\b401\b/i.test(text)) return "auth";
  return "error";
}

// Commits locais que ainda não chegaram ao GitHub (ex.: o push anterior falhou depois do commit).
// Sem isso o botão zeraria e a cópia de segurança pararia, com o trabalho só no codespace.
export async function unpushedCommits(cwd = process.cwd()): Promise<number> {
  const branch = await currentBranch(cwd);
  if (!branch) return 0;
  for (const base of ["@{u}", `refs/remotes/origin/${branch}`]) {
    const n = await git(cwd, ["rev-list", "--count", `${base}..HEAD`]).then((r) => Number(r.stdout.trim()), () => null);
    if (n !== null) return n;
  }
  return 0;
}

const currentBranch = (cwd: string) =>
  git(cwd, ["symbolic-ref", "--short", "-q", "HEAD"]).then((r) => r.stdout.trim() || null, () => null);

// O workflow só publica o site a partir desta branch.
const DEPLOY_BRANCH = "main";

export type PublishResult =
  | { ok: true; files: number }
  | { ok: false; reason: "nothing" | "notmain" | "merging" | PushFailure; detail?: string };

// Um commit só com conteúdo e imagens, enviado para a main no GitHub (que publica o site).
export async function publish(message: string, cwd = process.cwd()): Promise<PublishResult> {
  const files = await pendingChanges(cwd);
  const ahead = await unpushedCommits(cwd);
  if (!files.length && !ahead) return { ok: false, reason: "nothing" };
  // Fora da main o "Publicado!" seria mentira: o site não muda. Recusa antes de criar commit.
  const branch = await currentBranch(cwd);
  if (branch !== DEPLOY_BRANCH) return { ok: false, reason: "notmain", detail: branch ?? "" };
  if (files.length) {
    try {
      const paths = await specs(cwd);
      await git(cwd, ["add", "-A", "--", ...paths]);
      // Commit com caminhos: leva só estes, mesmo que haja outra coisa preparada no índice.
      await git(cwd, [...(await identity(cwd)), "commit", "-q", "-m", message, "--", ...paths]);
    } catch (e) {
      const detail = String((e as { stderr?: string }).stderr || e);
      return { ok: false, reason: classifyCommitError(detail), detail };
    }
  }
  const push = () => git(cwd, ["push", "-q", "origin", `HEAD:refs/heads/${DEPLOY_BRANCH}`]);
  try {
    try {
      await push();
    } catch (e) {
      if (classifyPushError(String((e as { stderr?: string }).stderr || e)) !== "behind") throw e;
      // O GitHub tem mudanças que não estão aqui (editou em outro lugar): traz e publica de novo, sem pedir
      // nada à pessoa. Conflito de verdade (a mesma linha nos dois lados) desfaz a tentativa e avisa.
      const synced = await git(cwd, [...(await identity(cwd)), "-c", "rebase.autoStash=true", "pull", "-q", "--rebase", "origin", DEPLOY_BRANCH]).then(
        () => true,
        async () => {
          await git(cwd, ["rebase", "--abort"]).catch(() => undefined);
          return false;
        },
      );
      if (!synced) throw e;
      await push();
    }
    return { ok: true, files: files.length + ahead };
  } catch (e) {
    const detail = String((e as { stderr?: string }).stderr || e);
    return { ok: false, reason: classifyPushError(detail), detail };
  }
}

// Endereços do repositório, do site e da página de andamento, a partir do remoto "origin".
export async function siteInfo(cwd = process.cwd()): Promise<{ repo: string | null; siteUrl: string | null; actionsUrl: string | null }> {
  const url = await git(cwd, ["remote", "get-url", "origin"]).then((r) => r.stdout.trim(), () => "");
  const m = url.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
  if (!m) return { repo: null, siteUrl: null, actionsUrl: null };
  const [, owner, name] = m;
  const userSite = name.toLowerCase() === `${owner.toLowerCase()}.github.io`;
  return {
    repo: `${owner}/${name}`,
    siteUrl: userSite ? `https://${owner.toLowerCase()}.github.io/` : `https://${owner.toLowerCase()}.github.io/${name}/`,
    actionsUrl: `https://github.com/${owner}/${name}/actions`,
  };
}

// Cópia de segurança das mudanças ainda não publicadas na branch "rascunho" do GitHub.
// Monta o commit num índice temporário: a branch atual, o índice e os arquivos da pessoa não mudam.
export async function saveDraftBranch(cwd = process.cwd()): Promise<"saved" | "nothing" | "error"> {
  if (!(await pendingChanges(cwd)).length && !(await unpushedCommits(cwd))) return "nothing";
  const index = join(tmpdir(), `portifolia-index-${process.pid}-${Date.now()}`);
  const env = { GIT_INDEX_FILE: index };
  try {
    // Busca para uma ref própria (e não FETCH_HEAD, que o autofetch do VS Code reescreve ao mesmo tempo).
    const remote = await git(cwd, ["fetch", "-q", "origin", "+refs/heads/rascunho:refs/remotes/origin/rascunho"]).then(
      () => git(cwd, ["rev-parse", "refs/remotes/origin/rascunho"]).then((r) => r.stdout.trim()),
      () => null, // ainda não existe
    );
    // Primeira cópia: parte do que já está no GitHub (@{u}), para incluir também commits que não subiram.
    const parent =
      remote ??
      (await git(cwd, ["rev-parse", "@{u}"]).then((r) => r.stdout.trim(), () => null)) ??
      (await git(cwd, ["rev-parse", "--verify", "-q", "HEAD"]).then((r) => r.stdout.trim() || null, () => null));
    // Repositório ainda sem commit: começa de um índice vazio.
    const hasHead = await git(cwd, ["rev-parse", "--verify", "-q", "HEAD"]).then(() => true, () => false);
    await git(cwd, hasHead ? ["read-tree", "HEAD"] : ["read-tree", "--empty"], env);
    await git(cwd, ["add", "-A", "--", ...(await specs(cwd))], env);
    const tree = (await git(cwd, ["write-tree"], env)).stdout.trim();
    const parentTree = parent ? (await git(cwd, ["rev-parse", `${parent}^{tree}`])).stdout.trim() : null;
    if (tree === parentTree) return "nothing";
    const msg = `Cópia de segurança do painel (${new Date().toISOString().slice(0, 16).replace("T", " ")})`;
    const commit = (await git(cwd, [...(await identity(cwd)), "commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", msg])).stdout.trim();
    await git(cwd, ["push", "-q", "origin", `${commit}:refs/heads/rascunho`]);
    return "saved";
  } catch {
    return "error";
  } finally {
    rmSync(index, { force: true });
  }
}
