// @vitest-environment node
import { afterAll, describe, expect, it, vi } from "vitest";
import { ACCENTS, FONTS, DEFAULT_THEME, themeCss, type Accent } from "@/lib/themes";
import { tempContent } from "./helpers/content";

// Contraste WCAG entre duas cores #rrggbb.
function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe("cores dos temas: todas legíveis", () => {
  for (const [name, t] of Object.entries(ACCENTS)) {
    it(`${name}: texto de destaque e botões passam de 4.5:1; lateral do PDF passa de 7:1`, () => {
      expect(contrast(t.dark.accent, "#0c1424"), "destaque no cartão escuro").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.dark.strong, "#ffffff"), "botão no escuro").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.light.accent, "#ffffff"), "destaque no cartão claro").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.light.accent, "#f3f5f9"), "destaque no fundo claro").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.ink, "#ffffff"), "texto branco na lateral do PDF").toBeGreaterThanOrEqual(7);
    });
  }
});

describe("CSS do tema", () => {
  it("o padrão é o visual de sempre (azul, fontes modernas)", () => {
    expect(DEFAULT_THEME).toEqual({ accent: "azul", font: "moderna" });
    expect(themeCss(DEFAULT_THEME)).toContain("--accent:#3d7bfd");
  });

  it("troca as cores dos dois modos e as fontes", () => {
    const css = themeCss({ accent: "verde", font: "classica" });
    expect(css).toContain(`html:root{--accent:${ACCENTS.verde.dark.accent}`);
    expect(css).toContain(`html:root[data-theme="light"]{--accent:${ACCENTS.verde.light.accent}`);
    expect(css).toContain(`--font-body:var(${FONTS.classica.body})`);
    expect(css).toContain(`--font-title:var(${FONTS.classica.title})`);
  });

  it("valor desconhecido cai no padrão (nunca injeta texto livre no CSS)", () => {
    const css = themeCss({ accent: "}</style><script>" as Accent, font: "x" as "moderna" });
    expect(css).toBe(themeCss(DEFAULT_THEME));
  });
});

describe("tema no conteudo.json", () => {
  const tmp = tempContent();
  afterAll(() => tmp.cleanup());

  it("arquivo sem tema usa o padrão; salvar grava e valida", async () => {
    process.env.CONTENT_FILE = tmp.file;
    vi.resetModules();
    const db = await import("@/lib/db");
    expect(await db.getTheme()).toEqual(DEFAULT_THEME);
    await db.setTheme({ accent: "roxo", font: "tecnica" });
    expect(await db.getTheme()).toEqual({ accent: "roxo", font: "tecnica" });
    await expect(db.setTheme({ accent: "neon" as Accent, font: "moderna" })).rejects.toThrow();
    expect(await db.getTheme()).toEqual({ accent: "roxo", font: "tecnica" });
  });
});

describe("tema com erro de digitação no arquivo", () => {
  const tmp3 = tempContent();
  afterAll(() => tmp3.cleanup());

  it("valor desconhecido cai no padrão em vez de derrubar o site", async () => {
    const { readFileSync, writeFileSync } = await import("node:fs");
    const c = JSON.parse(readFileSync(tmp3.file, "utf8"));
    c.theme = { accent: "blue", font: "serif" };
    writeFileSync(tmp3.file, JSON.stringify(c));
    process.env.CONTENT_FILE = tmp3.file; // cada describe tem seu arquivo; o último criado ganharia
    vi.resetModules();
    const db = await import("@/lib/db");
    expect(await db.getTheme()).toEqual(DEFAULT_THEME);
  });
});

describe("ação de salvar a aparência", () => {
  const tmp2 = tempContent();
  afterAll(() => tmp2.cleanup());

  it("grava com o painel ligado e recusa valor fora da lista", async () => {
    process.env.CONTENT_FILE = tmp2.file;
    vi.resetModules();
    vi.doMock("next/cache", () => ({ revalidatePath: vi.fn() }));
    vi.stubEnv("PAINEL", "1");
    const actions = await import("@/app/(admin)/admin/actions");
    const db = await import("@/lib/db");
    expect(await actions.saveTheme({ accent: "laranja", font: "classica" })).toEqual({ ok: true });
    expect(await db.getTheme()).toEqual({ accent: "laranja", font: "classica" });
    expect(await actions.saveTheme({ accent: "x" as Accent, font: "classica" })).toEqual({ ok: false });
    vi.unstubAllEnvs();
  });
});
