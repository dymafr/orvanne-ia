// Le reclassement : le reranker (llama-server, service assistant-reranker) lit la question avec chaque passage,
// note chaque paire, et rend les passages du mieux noté au moins bien noté.
import type { Resultat } from "./recherche.ts";

type Note = { index: number; relevance_score: number };

/** Les `garder` passages les mieux notés pour la question, du meilleur au moins bon ; score = la note. */
export async function reclasser(question: string, passages: Resultat[], garder: number, signal?: AbortSignal): Promise<Resultat[]> {
  // Lues ici, pas au chargement : la recherche sans reclassement n'en a pas besoin.
  const adresse = process.env.RERANKER_URL;
  const cle = process.env.LLAMA_API_KEY;
  if (!adresse || !cle) throw new Error("Variables RERANKER_URL et LLAMA_API_KEY absentes : voir .env.example");
  if (passages.length === 0) return [];

  // Chaque passage est lu avec son contexte : le document, la formule, l'article.
  const documents = passages.map((p) => `${p.contexte}\n${p.texte}`);
  let reponse: Response;
  try {
    reponse = await fetch(`${adresse}/v1/rerank`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle}` },
      body: JSON.stringify({ query: question, documents, top_n: garder }),
      signal,
    });
  } catch (erreur) {
    const aide = "docker compose up -d assistant-reranker";
    throw new Error(`Le reranker ne répond pas à ${adresse} : ${aide}`, { cause: erreur });
  }
  if (!reponse.ok) throw new Error(`Le reranker a répondu ${reponse.status} : ${await reponse.text()}`);

  // index : la place du passage dans la liste envoyée ; relevance_score : sa note, entre 0 et 1.
  const { results } = (await reponse.json()) as { results: Note[] };
  return results.map(({ index, relevance_score }) => ({ ...passages[index], score: relevance_score }));
}
