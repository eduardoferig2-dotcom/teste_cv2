// CSV como o LinkedIn exporta: vírgula, aspas duplas, quebras de linha dentro do campo e BOM no começo.
function rows(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  // BOM fora e quebras de linha do Windows (CRLF) iguais às outras, inclusive dentro de campos entre aspas.
  const s = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      out.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    out.push(row);
  }
  return out.filter((r) => r.some((f) => f.trim() !== ""));
}

// Linhas viram objetos pelo cabeçalho. `required`: alguns arquivos do LinkedIn têm notas antes do cabeçalho.
export function parseCsv(text: string, required: string[] = []): Record<string, string>[] {
  const all = rows(text);
  const h = required.length ? all.findIndex((r) => required.every((c) => r.includes(c))) : 0;
  if (h < 0 || !all[h]) return [];
  const header = all[h].map((c) => c.trim());
  return all.slice(h + 1).map((r) => Object.fromEntries(header.map((c, i) => [c, (r[i] ?? "").trim()])));
}
