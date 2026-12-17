// Le contrat d’un adhérent, lu dans l’API du SI (lecture seule) : sa formule filtre les fiches.
import type { Formule } from "./recherche.ts";

const SI_URL = process.env.SI_URL;
if (!SI_URL) throw new Error("Variable SI_URL absente : copiez .env.example en .env");

type Adherent = { prenom: string; nom: string; contrat: { numero: string; formule: string; statut: string } };

/** La formule du contrat de l’adhérent : son code, son nom, et le nom de l’adhérent. */
export async function formuleDe(numero: number): Promise<{ code: Formule; nom: string; adherent: string }> {
  const reponse = await fetch(`${SI_URL}/adherents/${numero}`);
  if (reponse.status === 404) throw new Error(`Aucun adhérent n° ${numero} dans le SI`);
  if (!reponse.ok) throw new Error(`Le SI a répondu ${reponse.status}`);
  const { prenom, nom, contrat } = (await reponse.json()) as Adherent;
  // Un contrat résilié ne donne plus droit aux garanties : rien à chercher pour lui.
  if (contrat.statut !== "actif") throw new Error(`Contrat ${contrat.numero} ${contrat.statut} : aucune garantie à chercher`);

  // Le contrat donne le nom de la formule (« Équilibre ») ; les fiches gardent son code (equilibre).
  const formules = (await (await fetch(`${SI_URL}/formules`)).json()) as { code: Formule; nom: string }[];
  const formule = formules.find((f) => f.nom === contrat.formule);
  if (!formule) throw new Error(`Formule inconnue du SI : ${contrat.formule}`);
  return { code: formule.code, nom: formule.nom, adherent: `${prenom} ${nom}` };
}
