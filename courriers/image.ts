// Une image pour le modèle : le fichier, lu et écrit en base64 dans la requête.
import fs from "node:fs/promises";
import path from "node:path";

import type OpenAI from "openai";

import { FormatInconnu } from "./documents.ts";

/** Les formats qu’Ollama accepte ; un GIF ou un PDF est refusé par le serveur. */
const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export type PartieImage = OpenAI.ChatCompletionContentPartImage;

/** Des octets d’image, en partie de message : une adresse data: en base64, jamais une adresse web. */
export function enPartie(octets: Uint8Array, type: string): PartieImage {
  const base64 = Buffer.from(octets).toString("base64");
  return { type: "image_url", image_url: { url: `data:${type};base64,${base64}` } };
}

/** L’image d’un fichier PNG, JPEG ou WebP, prête à joindre au message. */
export async function partieImage(chemin: string): Promise<PartieImage> {
  const extension = path.extname(chemin).toLowerCase();
  const type = TYPES[extension];
  if (!type) throw new FormatInconnu(extension || "sans extension");
  return enPartie(await fs.readFile(chemin), type);
}
