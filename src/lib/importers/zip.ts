// Leitor mínimo de .zip (a exportação do LinkedIn é um .zip de planilhas CSV). Só servidor.
import { inflateRawSync } from "node:zlib";

const MAX_TOTAL = 50 * 1024 * 1024; // um .zip que descompacta para mais que isso não é uma exportação de perfil

// Erros de leitura (offsets fora do arquivo, deflate corrompido) viram uma mensagem em português.
export function readZip(data: Uint8Array): Map<string, Uint8Array> {
  try {
    return unzip(data);
  } catch (e) {
    if (e instanceof Error && /^O (arquivo|\.zip)/.test(e.message)) throw e;
    throw new Error("O arquivo não é um arquivo .zip válido (parece corrompido).");
  }
}

function unzip(data: Uint8Array): Map<string, Uint8Array> {
  const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("O arquivo não é um arquivo .zip válido.");
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const files = new Map<string, Uint8Array>();
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("O arquivo não é um arquivo .zip válido.");
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    const body = method === 0 ? raw : method === 8 ? inflateRawSync(raw, { maxOutputLength: MAX_TOTAL }) : null;
    if (!body) continue; // compressão que não usamos: ignora o arquivo
    total += body.length;
    if (total > MAX_TOTAL) throw new Error("O .zip é grande demais para ser uma exportação de perfil.");
    files.set(name, new Uint8Array(body));
  }
  return files;
}
