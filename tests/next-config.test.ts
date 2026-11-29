// @vitest-environment node
import { describe, expect, it } from "vitest";
import { nextConfigFor } from "../next.config";

describe("dois modos do Next", () => {
  it("público (build): site estático, sem as páginas do painel", () => {
    const c = nextConfigFor({});
    expect(c.output).toBe("export");
    expect(c.pageExtensions).toEqual(["tsx", "ts"]);
    expect(c.basePath).toBeUndefined();
  });

  it("público num subcaminho (repositório que não é usuario.github.io)", () => {
    expect(nextConfigFor({ NEXT_PUBLIC_BASE_PATH: "/portifolIA" }).basePath).toBe("/portifolIA");
  });

  it("painel (npm run painel): servidor de desenvolvimento com as páginas *.painel.tsx", () => {
    const c = nextConfigFor({ PAINEL: "1" });
    expect(c.output).toBeUndefined();
    expect(c.pageExtensions).toEqual(["painel.tsx", "painel.ts", "tsx", "ts"]);
    expect(c.experimental?.serverActions?.allowedOrigins).toBeUndefined();
    expect(c.experimental?.serverActions?.bodySizeLimit).toBe("20mb"); // exportação do LinkedIn passa de 1 MB
    expect(c.devIndicators).toBe(false); // sem o "N" de desenvolvimento no canto do painel
  });

  it("painel no Codespaces aceita as ações vindas do endereço encaminhado", () => {
    const c = nextConfigFor({ PAINEL: "1", CODESPACE_NAME: "ana-abc", GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: "app.github.dev" });
    expect(c.experimental?.serverActions?.allowedOrigins).toEqual(["ana-abc-3000.app.github.dev", "localhost:3000"]);
  });
});
