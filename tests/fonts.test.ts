// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// O build não pode depender do Google Fonts: uma falha de rede lá derrubava a publicação de quem usa o modelo.
describe("fontes do site", () => {
  const shell = readFileSync("src/app/RootShell.tsx", "utf8");

  it("vêm do próprio repositório (next/font/local), nunca do Google Fonts", () => {
    expect(shell).not.toMatch(/next\/font\/google/);
    expect(shell).toMatch(/next\/font\/local/);
  });

  it("todo arquivo citado existe, com a licença junto", () => {
    const files = [...shell.matchAll(/"\.\.\/fonts\/site\/([^"]+\.woff2)"/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThanOrEqual(10);
    for (const f of files) expect(existsSync(`src/fonts/site/${f}`), f).toBe(true);
    for (const f of ["geist", "geist-mono", "unbounded", "source-sans-3", "fraunces", "ibm-plex-sans", "space-grotesk"]) {
      expect(existsSync(`src/fonts/site/LICENSE-${f}`), f).toBe(true);
    }
  });
});
