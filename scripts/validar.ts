// `npm run validar`: confere o conteudo/conteudo.json com as mesmas regras do painel.
// Arquivo quebrado (JSON inválido, campo com tipo errado) sai com erro e barra a publicação.
// O resto vira aviso: o painel mostra o mesmo ao editar, e o site funciona assim mesmo.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { readContent } from "../src/lib/db";
import { importWarnings } from "../src/lib/importers/warnings";
import type { ImportResult } from "../src/lib/importers/types";
import { ACCENTS, FONTS, isAccent, isFont } from "../src/lib/themes";

async function main() {
  let content;
  try {
    content = await readContent();
  } catch (e) {
    console.error(`✗ ${(e as Error).message}`);
    process.exit(1);
  }
  const problems = importWarnings(content as unknown as ImportResult);
  // O tema com erro de digitação é lido como o padrão; avisa para a pessoa saber por que a cor não mudou.
  const raw = JSON.parse(readFileSync(resolve(process.env.CONTENT_FILE ?? "conteudo/conteudo.json"), "utf8"));
  if (raw.theme?.accent !== undefined && !isAccent(raw.theme.accent)) {
    problems.push(`Cor "${raw.theme.accent}" não existe. Use: ${Object.keys(ACCENTS).join(", ")}.`);
  }
  if (raw.theme?.font !== undefined && !isFont(raw.theme.font)) {
    problems.push(`Fonte "${raw.theme.font}" não existe. Use: ${Object.keys(FONTS).join(", ")}.`);
  }
  if (problems.length) {
    console.log("⚠ O site funciona, mas vale ajustar:");
    for (const p of problems) console.log(`  - ${p}`);
    return;
  }
  console.log("✓ conteudo.json: tudo certo.");
}

void main();
