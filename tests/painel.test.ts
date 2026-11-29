// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { tempContent } from "./helpers/content";

const tmp = tempContent();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
let actions: typeof import("@/app/(admin)/admin/actions");
let db: typeof import("@/lib/db").db;

beforeAll(async () => {
  actions = await import("@/app/(admin)/admin/actions");
  db = (await import("@/lib/db")).db;
});
afterAll(() => tmp.cleanup());
afterEach(() => vi.unstubAllEnvs());

const form = (f: Record<string, string>) => {
  const d = new FormData();
  for (const [k, v] of Object.entries(f)) d.set(k, v);
  return d;
};

describe("painel só funciona com npm run painel (PAINEL=1)", () => {
  it("desligado: salvar devolve unauthorized e não grava; as outras actions lançam", async () => {
    vi.stubEnv("PAINEL", "");
    const r = await actions.saveItem("skill", form({ id: "", name: "Rust", group: "Linguagens" }));
    expect(r).toEqual({ unauthorized: true });
    expect(await db.skill.count({ where: { name: "Rust" } })).toBe(0);
    await expect(actions.toggleVisible("skill", 1)).rejects.toThrow("Painel desligado");
  });

  it("ligado: grava no arquivo", async () => {
    vi.stubEnv("PAINEL", "1");
    const r = await actions.saveItem("skill", form({ id: "", name: "Rust", group: "Linguagens" }));
    expect(r).toEqual({ ok: true });
    expect(await db.skill.count({ where: { name: "Rust" } })).toBe(1);
  });
});
