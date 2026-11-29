// @vitest-environment node
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isAllowedRequest, isLocalHost } from "@/lib/painel";
import { PUT } from "@/app/painel-api/upload/[key]/route.painel";

// Pasta temporária: se a checagem falhar, o arquivo não cai no public/uploads do repositório.
process.env.UPLOADS_DIR = mkdtempSync(join(tmpdir(), "portifolia-host-"));
afterEach(() => vi.unstubAllEnvs());

describe("painel só atende no próprio computador", () => {
  it("aceita localhost e 127.0.0.1 com qualquer porta; recusa IP da rede e outros domínios", () => {
    for (const h of ["localhost:3000", "127.0.0.1:3100", "[::1]:3000", "localhost"]) expect(isLocalHost(h), h).toBe(true);
    for (const h of ["192.168.0.10:3000", "evil.com", "localhost.evil.com:3000", "", null]) expect(isLocalHost(h), String(h)).toBe(false);
  });

  it("no Codespaces aceita o endereço encaminhado do próprio codespace, e só ele", () => {
    expect(isLocalHost("ana-abc123-3000.app.github.dev")).toBe(false);
    vi.stubEnv("CODESPACE_NAME", "ana-abc123");
    vi.stubEnv("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN", "app.github.dev");
    expect(isLocalHost("ana-abc123-3000.app.github.dev")).toBe(true);
    expect(isLocalHost("ana-abc123-3100.app.github.dev")).toBe(true);
    for (const h of ["evil.app.github.dev", "ana-abc123-3000.app.github.dev.evil.com", "outro-3000.app.github.dev", "ana-abc123-x.app.github.dev"]) {
      expect(isLocalHost(h), h).toBe(false);
    }
  });

  it("o envio de arquivo recusa pedido que não vem de localhost (rede local, DNS rebinding)", async () => {
    vi.stubEnv("PAINEL", "1");
    const req = new Request("http://192.168.0.10:3000/painel-api/upload/x", {
      method: "PUT",
      body: new Uint8Array(1),
      headers: { "content-type": "image/png", host: "192.168.0.10:3000" },
    });
    const res = await PUT(req, { params: Promise.resolve({ key: "0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png" }) });
    expect(res.status).toBe(403);
  });

  it("recusa pedido vindo de outro site (o proxy do Codespaces reescreve a origem, mas o navegador marca sec-fetch-site)", () => {
    expect(isAllowedRequest("localhost:3000", "same-origin")).toBe(true);
    expect(isAllowedRequest("localhost:3000", null)).toBe(true); // navegador antigo ou chamada sem navegador
    expect(isAllowedRequest("localhost:3000", "cross-site")).toBe(false);
    expect(isAllowedRequest("localhost:3000", "same-site")).toBe(false);
    expect(isAllowedRequest("192.168.0.2:3000", "same-origin")).toBe(false);
  });

  it("npm run painel escuta só em 127.0.0.1", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("scripts/painel.mjs", "utf8")).toMatch(/"-H",\s*"127\.0\.0\.1"/);
  });
});
