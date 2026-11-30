import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Cópia temporária do conteúdo de exemplo congelado (tests/fixtures): os testes gravam nela, nunca no conteudo.json,
// e não quebram quando a pessoa troca o conteúdo do site pelo dela.
// Chame antes de importar "@/lib/db" (o caminho é lido no primeiro uso).
export function tempContent(): { file: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "portifolia-"));
  const file = join(dir, "conteudo.json");
  copyFileSync("tests/fixtures/conteudo-exemplo.json", file);
  process.env.CONTENT_FILE = file;
  return { file, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
