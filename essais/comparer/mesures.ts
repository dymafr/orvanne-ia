// Latence et mémoire : médiane, centile, et ce que disent Ollama et la carte graphique.
import { execFileSync } from "node:child_process";

/** La médiane : la moitié des valeurs en dessous, la moitié au-dessus. */
export function mediane(valeurs: number[]): number {
  return centile(valeurs, 50);
}

/** Le centile p (méthode du rang le plus proche) : 90 donne la valeur sous laquelle tombent 90 % des mesures. */
export function centile(valeurs: number[], p: number): number {
  const tries = [...valeurs].sort((a, b) => a - b);
  if (!tries.length) return Number.NaN;
  return tries[Math.max(0, Math.ceil((p / 100) * tries.length) - 1)];
}

/** La mémoire de la carte, en Mio, d’après nvidia-smi ; null sans carte NVIDIA. */
export function carte(): { utilisee: number; totale: number } | null {
  try {
    const sortie = execFileSync("nvidia-smi", ["--query-gpu=memory.used,memory.total", "--format=csv,noheader,nounits"], {
      encoding: "utf8",
    });
    const [utilisee, totale] = sortie.trim().split("\n")[0].split(",").map(Number);
    return { utilisee, totale };
  } catch {
    return null;
  }
}

export type Charge = { nom: string; taille: number; surLaCarte: number; contexte: number | null };

/** Les modèles chargés, d’après l’API d’Ollama (/api/ps) ; null si le serveur n’est pas Ollama. */
export async function modelesCharges(baseURL: string): Promise<Charge[] | null> {
  try {
    const reponse = await fetch(`${baseURL.replace(/\/v1\/?$/, "")}/api/ps`);
    if (!reponse.ok) return null;
    const { models } = (await reponse.json()) as {
      models: { name: string; size: number; size_vram: number; context_length?: number }[];
    };
    return models.map((m) => ({ nom: m.name, taille: m.size, surLaCarte: m.size_vram, contexte: m.context_length ?? null }));
  } catch {
    return null;
  }
}
