// Arquivos enviados pelo painel (foto, imagens dos projetos): ficam em public/uploads, dentro do repositório,
// e vão para o site junto com o resto no "Publicar". Só servidor (usa o disco).
import { readdir, stat, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isStoredKey } from "@/lib/uploads";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

export const uploadsDir = () => resolve(process.env.UPLOADS_DIR ?? "public/uploads");
// Só chaves no nosso formato (UUID + extensão): nunca um caminho que saia da pasta.
export function pathOf(key: string): string {
  if (!isStoredKey(key)) throw new Error("Chave inválida");
  return join(uploadsDir(), key);
}
export const typeOf = (key: string) => TYPES[key.split(".").pop() ?? ""] ?? "";

// O navegador envia o arquivo para a rota do painel, que confere tudo antes de gravar.
export async function presignPut(key: string): Promise<string> {
  pathOf(key);
  return `/painel-api/upload/${key}`;
}

// Tamanho e tipo do arquivo guardado, ou null se ele não existe.
export async function headObject(key: string): Promise<{ size: number; contentType: string } | null> {
  try {
    const s = await stat(pathOf(key));
    return { size: s.size, contentType: typeOf(key) };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

// Apaga o arquivo. Já não existir não é erro.
export async function deleteObject(key: string): Promise<void> {
  try {
    await unlink(pathOf(key));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
}

export type StoredObject = { key: string; size: number; lastModified: Date };

// Os arquivos da pasta no nosso formato (o resto, como .gitkeep, é ignorado).
export async function listObjects(): Promise<StoredObject[]> {
  let names: string[];
  try {
    names = await readdir(uploadsDir());
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const keys = names.filter(isStoredKey);
  return Promise.all(keys.map(async (key) => {
    const s = await stat(pathOf(key));
    return { key, size: s.size, lastModified: s.mtime };
  }));
}
