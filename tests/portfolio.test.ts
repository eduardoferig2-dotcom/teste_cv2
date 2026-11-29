// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tempContent } from "./helpers/content";

// Cópia temporária do conteúdo de exemplo (nunca toca no conteudo.json do repositório).
const tmp = tempContent();

type Db = typeof import("@/lib/db").db;
type GetPortfolio = typeof import("@/lib/portfolio").getPortfolio;
let db: Db;
let getPortfolio: GetPortfolio;

beforeAll(async () => {
  db = (await import("@/lib/db")).db;
  getPortfolio = (await import("@/lib/portfolio")).getPortfolio;
});

afterAll(() => tmp.cleanup());

describe("getPortfolio", () => {
  it("devolve os projetos na ordem do exemplo", async () => {
    const { projects } = await getPortfolio("pt");
    expect(projects.map((p) => p.title)).toEqual(["Agenda de consultas", "Painel de vendas", "Bot de pedidos"]);
    expect(projects[0].stack).toEqual(["TypeScript", "React", "Node.js", "PostgreSQL"]);
  });

  it("chave guardada vira URL da pasta de uploads; caminho antigo vira null", async () => {
    await db.profile.update({ where: { id: 1 }, data: { photoPath: "0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png" } });
    const { profile } = await getPortfolio("pt");
    expect(profile.photoPath).toBe("/uploads/0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png");
    await db.profile.update({ where: { id: 1 }, data: { photoPath: "/files/antigo.png" } });
    expect((await getPortfolio("pt")).profile.photoPath).toBeNull();
    await db.profile.update({ where: { id: 1 }, data: { photoPath: null } });
  });

  it("esconde itens com visible = false", async () => {
    await db.project.update({ where: { id: 2 }, data: { visible: false } });
    expect((await getPortfolio("pt")).projects).toHaveLength(2);
    await db.project.update({ where: { id: 2 }, data: { visible: true } });
  });

  it("níveis das competências", async () => {
    const { skills } = await getPortfolio("pt");
    expect(skills.filter((s) => s.level === "learning").map((s) => s.name)).toEqual(["Docker"]);
    expect(skills.filter((s) => s.level === "intermediate").map((s) => s.name)).toEqual(["Python", "PostgreSQL"]);
  });

  it("em inglês usa o grupo em inglês e cai no português sem groupEn", async () => {
    const group = async () => (await getPortfolio("en")).skills.find((s) => s.id === 8)?.group;
    expect(await group()).toBe("Tools");
    await db.skill.update({ where: { id: 8 }, data: { groupEn: null } });
    expect(await group()).toBe("Ferramentas");
    await db.skill.update({ where: { id: 8 }, data: { groupEn: "Tools" } });
  });

  it("em inglês usa a stack em inglês e cai no português sem stackEn", async () => {
    const stack = async () => (await getPortfolio("en")).projects.find((p) => p.id === 3)?.stack;
    expect(await stack()).toEqual(["Python", "FastAPI", "Redis"]);
    await db.project.update({ where: { id: 3 }, data: { stackEn: '["Python","FastAPI","Redis (cache)"]' } });
    expect(await stack()).toEqual(["Python", "FastAPI", "Redis (cache)"]);
    await db.project.update({ where: { id: 3 }, data: { stackEn: null } });
  });

  it("em inglês usa os campos En e cai no português quando summaryEn é null", async () => {
    const pt = await getPortfolio("pt");
    const en = await getPortfolio("en");
    expect(en.profile.summary).not.toBe(pt.profile.summary);
    expect(en.experiences[0].bullets[0]).toMatch(/^Built/);
    await db.profile.update({ where: { id: 1 }, data: { summaryEn: null } });
    expect((await getPortfolio("en")).profile.summary).toBe(pt.profile.summary);
  });
});
