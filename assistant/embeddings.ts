// Les embeddings d’Orvanne : le modèle du .env, par la route compatible OpenAI d’Ollama.
import { client, modeleEmbedding } from "./client.ts";

/** La dimension des vecteurs du modèle. */
export const DIMENSION = 768;
/** Le nombre de textes envoyés dans une requête. */
export const TAILLE_DU_LOT = 32;

// Les préfixes de la fiche du modèle : chaque texte dit son rôle.
/** Une question de conseiller ou d’adhérent. */
export const pourQuestion = (question: string) => `task: search result | query: ${question}`;
/** Une fiche de garantie, avec son titre. */
export const pourFiche = (fiche: { titre: string; texte: string }) => `title: ${fiche.titre} | text: ${fiche.texte}`;
/** Un passage de document : son contexte (document, formule, article) comme titre, puis le passage seul. */
export const pourPassage = (passage: { contexte: string; texte: string }) => `title: ${passage.contexte} | text: ${passage.texte}`;

/** Les vecteurs des textes, déjà préfixés, dans l’ordre des textes ; une requête par lot. */
export async function vectoriser(textes: string[]): Promise<number[][]> {
  const vecteurs: number[][] = [];
  for (let debut = 0; debut < textes.length; debut += TAILLE_DU_LOT) {
    const lot = textes.slice(debut, debut + TAILLE_DU_LOT);
    const reponse = await client.embeddings.create({ model: modeleEmbedding, input: lot });
    for (const { index, embedding } of reponse.data) {
      // Un autre modèle dans le .env donnerait d’autres vecteurs : on s’arrête tout de suite.
      if (embedding.length !== DIMENSION) throw new Error(`${embedding.length} valeurs reçues, ${DIMENSION} attendues`);
      vecteurs[debut + index] = embedding;
    }
  }
  return vecteurs;
}
