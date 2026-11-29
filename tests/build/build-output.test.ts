// @vitest-environment node
// Roda o build de verdade (npm run test:build): o site publicado num subcaminho, como no GitHub Pages
// de um repositório que não se chama usuario.github.io.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const BASE = "/portifolIA";
const SITE = "https://brian-exemplo.github.io/portifolIA";
const read = (p: string) => readFileSync(`out/${p}`, "utf8");

beforeAll(() => {
  execSync("npx next build", {
    stdio: "pipe",
    env: { ...process.env, PAINEL: "", NEXT_PUBLIC_BASE_PATH: BASE, SITE_URL: SITE },
  });
}, 600_000);

describe("site estático em out/", () => {
  it("gera as páginas, os quatro currículos, sitemap e robots", () => {
    for (const f of ["index.html", "en/index.html", "curriculo.pdf", "curriculo-simples.pdf", "en/resume.pdf", "en/resume-simple.pdf", "sitemap.xml", "robots.txt"]) {
      expect(existsSync(`out/${f}`), f).toBe(true);
    }
    for (const f of ["curriculo.pdf", "curriculo-simples.pdf", "en/resume.pdf", "en/resume-simple.pdf"]) {
      expect(readFileSync(`out/${f}`).subarray(0, 4).toString(), f).toBe("%PDF");
    }
  });

  it("gera a imagem de compartilhamento nas duas línguas, como .png, e as páginas apontam para ela", () => {
    for (const f of ["og.png", "en/og.png"]) expect(readFileSync(`out/${f}`).subarray(1, 4).toString(), f).toBe("PNG");
    expect(read("index.html")).toContain(`content="${SITE}/og.png"`);
    expect(read("en/index.html")).toContain(`content="${SITE}/en/og.png"`);
  });

  it("não leva nada do painel", () => {
    expect(existsSync("out/admin")).toBe(false);
    expect(existsSync("out/admin.html")).toBe(false);
    expect(existsSync("out/painel-api")).toBe(false);
  });

  it("tudo aponta para o subcaminho", () => {
    const html = read("index.html");
    expect(html).toContain(`${BASE}/_next/`);
    expect(html).toContain(`${BASE}/uploads/`);
    expect(html).toContain(`href="${BASE}/curriculo.pdf"`);
    expect(html).not.toMatch(/(src|href)="\/(uploads|_next|curriculo)/);
    expect(read("en/index.html")).toContain(`href="${BASE}/en/resume.pdf"`);
    expect(read("index.html")).toContain("html:root{--accent:"); // tema do conteudo.json aplicado
    // Só as fontes do tema padrão são pré-carregadas: as outras só baixam se o tema usar.
    expect((read("index.html").match(/rel="preload"[^>]*as="font"/g) ?? []).length).toBeLessThanOrEqual(4);
    expect(read("sitemap.xml")).toContain(`${SITE}/en/`);
    expect(read("robots.txt")).toContain(`${SITE}/sitemap.xml`);
  });
});
