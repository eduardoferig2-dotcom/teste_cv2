// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it, vi } from "vitest";
import { tempContent } from "./helpers/content";

// No Windows, antivírus ou indexador às vezes seguram o conteudo.json por um instante e a troca de nome falha
// com EPERM/EBUSY. O salvamento tenta de novo em vez de mostrar erro.
let fails = 2;
vi.mock("node:fs", async (orig) => {
  const fs = await orig<typeof import("node:fs")>();
  return {
    ...fs,
    renameSync: (a: string, b: string) => {
      if (fails-- > 0) throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" });
      return fs.renameSync(a, b);
    },
  };
});

const tmp = tempContent();
afterAll(() => tmp.cleanup());

describe("arquivo preso por um instante no Windows", () => {
  it("tenta de novo e grava", async () => {
    const { db } = await import("@/lib/db");
    await db.profile.update({ where: { id: 1 }, data: { name: "Nome Novo" } });
    expect(JSON.parse(readFileSync(tmp.file, "utf8")).profile.name).toBe("Nome Novo");
  });

  it("erro que não é de arquivo preso aparece na hora", async () => {
    const { db } = await import("@/lib/db");
    fails = 0;
    await expect(db.profile.update({ where: { id: 1 }, data: { name: 5 } })).rejects.toThrow(/profile/);
  });
});
