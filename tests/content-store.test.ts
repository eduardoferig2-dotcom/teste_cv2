// @vitest-environment node
import { readFileSync, writeFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ORDER } from "@/lib/tables";
import { tempContent } from "./helpers/content";

const tmp = tempContent();
let db: typeof import("@/lib/db").db;
const onDisk = () => JSON.parse(readFileSync(tmp.file, "utf8"));

beforeAll(async () => {
  db = (await import("@/lib/db")).db;
});
afterAll(() => tmp.cleanup());

describe("conteúdo em arquivo", () => {
  it("o exemplo já está no formato que o painel grava (a primeira publicação não reescreve o arquivo todo)", async () => {
    const before = readFileSync(tmp.file, "utf8");
    const p = await db.profile.findUniqueOrThrow({ where: { id: 1 } });
    await db.profile.update({ where: { id: 1 }, data: { name: p.name } });
    expect(readFileSync(tmp.file, "utf8")).toBe(before);
  });

  it("findMany filtra por igualdade e ordena por order, depois id", async () => {
    const rows = await db.project.findMany({ where: { visible: true }, orderBy: ORDER });
    const all = onDisk().projects.filter((p: { visible: boolean }) => p.visible);
    expect(rows.map((r) => r.id)).toEqual(
      [...all].sort((a, b) => a.order - b.order || a.id - b.id).map((p: { id: number }) => p.id),
    );
  });

  it("listas ficam como array no arquivo e saem como texto JSON, como antes", async () => {
    const [p] = await db.project.findMany({ orderBy: ORDER });
    expect(typeof p.stack).toBe("string");
    expect(Array.isArray(JSON.parse(p.stack))).toBe(true);
    await db.project.update({ where: { id: p.id }, data: { stack: '["A","B"]', stackEn: null } });
    const saved = onDisk().projects.find((x: { id: number }) => x.id === p.id);
    expect(saved.stack).toEqual(["A", "B"]);
    expect(saved.stackEn).toBeNull();
  });

  it("gravação aparece para quem lê do disco de novo", async () => {
    await db.profile.update({ where: { id: 1 }, data: { name: "Nome Novo" } });
    expect(onDisk().profile.name).toBe("Nome Novo");
    vi.resetModules();
    const fresh = (await import("@/lib/db")).db;
    expect((await fresh.profile.findUniqueOrThrow({ where: { id: 1 } })).name).toBe("Nome Novo");
  });

  it("20 gravações ao mesmo tempo não perdem nenhuma", async () => {
    const before = (await db.skill.count()) as number;
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        db.skill.create({ data: { id: 1000 + i, name: `S${i}`, group: "G", order: 100 + i, visible: true } }),
      ),
    );
    expect(await db.skill.count()).toBe(before + 20);
    expect(onDisk().skills.length).toBe(before + 20);
  });

  it("select devolve só os campos pedidos; count aceita where", async () => {
    const rows = await db.project.findMany({ select: { title: true } });
    expect(Object.keys(rows[0])).toEqual(["title"]);
    expect(await db.profile.count({ where: { photoPath: "nao-existe.jpg" } })).toBe(0);
  });

  it("update e delete de id inexistente dão erro; delete remove", async () => {
    await expect(db.project.update({ where: { id: 9999 }, data: { title: "x" } })).rejects.toThrow();
    const [first] = await db.education.findMany({ orderBy: ORDER });
    await db.education.delete({ where: { id: first.id } });
    expect(await db.education.findUnique({ where: { id: first.id } })).toBeNull();
  });

  it("arquivo inválido dá erro dizendo o arquivo e o campo", async () => {
    const data = onDisk();
    delete data.profile.email;
    writeFileSync(tmp.file, JSON.stringify(data));
    vi.resetModules();
    const fresh = (await import("@/lib/db")).db;
    await expect(fresh.profile.findUnique({ where: { id: 1 } })).rejects.toThrow(/conteudo\.json[\s\S]*profile\.email/);
    writeFileSync(tmp.file, "{ quebrado");
    vi.resetModules();
    const broken = (await import("@/lib/db")).db;
    await expect(broken.project.count()).rejects.toThrow(/conteudo\.json/);
  });
});
