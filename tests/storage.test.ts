// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { fileUrl } from "@/lib/fileUrl";
import { deleteObject, headObject, listObjects, presignPut } from "@/lib/storage";
import { PUT } from "@/app/painel-api/upload/[key]/route.painel";

const KEY = "0b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.png";
const dir = mkdtempSync(join(tmpdir(), "portifolia-up-"));
process.env.UPLOADS_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));
afterEach(() => vi.unstubAllEnvs());

const put = (key: string, body: Uint8Array<ArrayBuffer>, type: string) =>
  PUT(new Request(`http://localhost/painel-api/upload/${key}`, { method: "PUT", body, headers: { "content-type": type, host: "localhost:3000" } }), {
    params: Promise.resolve({ key }),
  });

describe("fileUrl", () => {
  it("aponta para a pasta de uploads do site, com o prefixo do endereço", () => {
    expect(fileUrl(KEY)).toBe(`/uploads/${KEY}`);
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/portifolIA");
    expect(fileUrl(KEY)).toBe(`/portifolIA/uploads/${KEY}`);
  });

  it("caminho antigo ou vazio vira null", () => {
    expect(fileUrl("/files/x.png")).toBeNull();
    expect(fileUrl("")).toBeNull();
    expect(fileUrl(null)).toBeNull();
  });
});

describe("envio para a pasta", () => {
  it("presignPut aponta para a rota do painel", async () => {
    expect(await presignPut(KEY)).toBe(`/painel-api/upload/${KEY}`);
  });

  it("grava o arquivo válido; head, list e delete enxergam a pasta", async () => {
    const res = await put(KEY, new Uint8Array(10), "image/png");
    expect(res.status).toBe(200);
    expect(await headObject(KEY)).toEqual({ size: 10, contentType: "image/png" });
    expect((await listObjects()).map((o) => o.key)).toContain(KEY);
    await deleteObject(KEY);
    expect(await headObject(KEY)).toBeNull();
    await expect(deleteObject(KEY)).resolves.toBeUndefined(); // já não existir não é erro
  });

  it("recusa chave forjada sem gravar nada fora da pasta", async () => {
    for (const key of ["../../x.png", "..%2F..%2Fx.png", "foto.png", `${KEY}.exe`]) {
      expect((await put(key, new Uint8Array(1), "image/png")).status).toBe(400);
    }
    expect(existsSync(join(dir, "..", "x.png"))).toBe(false);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("recusa tipo que não bate com a extensão e arquivo acima do limite", async () => {
    expect((await put(KEY, new Uint8Array(1), "image/jpeg")).status).toBe(400);
    expect((await put(KEY, new Uint8Array(3 * 1024 * 1024 + 1), "image/png")).status).toBe(400);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("não sobrescreve um arquivo que já existe", async () => {
    expect((await put(KEY, new Uint8Array(4), "image/png")).status).toBe(200);
    expect((await put(KEY, new Uint8Array(8), "image/png")).status).toBe(409);
    expect((await headObject(KEY))?.size).toBe(4);
    await deleteObject(KEY);
  });

  it("listObjects traz a data de modificação (a limpeza só apaga o que passou de 24 h)", async () => {
    const old = "1b1e7f5c-1d2a-4c3b-9e8f-7a6b5c4d3e2f.jpg";
    writeFileSync(join(dir, old), "x");
    const past = new Date(Date.now() - 48 * 3600_000);
    utimesSync(join(dir, old), past, past);
    const [o] = await listObjects();
    expect(o.key).toBe(old);
    expect(o.lastModified.getTime()).toBeLessThan(Date.now() - 24 * 3600_000);
  });
});
