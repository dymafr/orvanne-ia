// Une question, du dossier ouvert à la réponse : chaque étape devient un évènement, envoyé dès qu’elle est faite.
import { type AppelFait, PHRASES, repondreAvecOutils } from "./agent.ts";
import { modeleReponse } from "./client.ts";
import { consigneAssistant } from "./consigne.ts";
import { garderEchange } from "./echanges.ts";
import { CATEGORIES, type Contexte, lireOutils } from "./outils/index.ts";
import { citations, source } from "./repondre.ts";
import { alerte } from "./securite.ts";

/** Ce que lit le conseiller quand une donnée est consultée : écrit par le code, jamais par le modèle. */
const LIBELLES: Record<string, string> = {
  dossier_adherent: "Dossier consulté",
  remboursements_adherent: "Remboursements consultés",
  courriers_adherent: "Courriers consultés",
  chercher_garanties: "Recherche dans les garanties",
};

/** Un appel, pour l’écran. Refusé par le code ou déjà fait, il n’a rien lu : il part sans libellé. */
function etapeOutil({ nom, arguments: args, statut }: AppelFait) {
  const lu = statut === "ok" || statut === "panne";
  if (!lu) return { nom, ok: false };
  // Les arguments viennent du modèle : seule une catégorie connue sort de l’API.
  const { categorie } = JSON.parse(args) as { categorie?: string };
  return { nom, libelle: LIBELLES[nom], ok: statut === "ok", ...(CATEGORIES.includes(categorie ?? "") && { categorie }) };
}

/** Pour le journal : les appels, au fil des étapes ; puis les jetons, comptés quand la question va à son terme. */
export type Suivi = { outils: string[]; invite?: number; ecrits?: number };

/** Le serveur MCP ne donne pas ses outils : l’assistant ne peut pas travailler. */
export class OutilsInjoignables extends Error {}

type Demande = {
  conseiller: string;
  adherent: number;
  question: string;
  envoyer: (type: string, donnees: object) => Promise<void>;
  signal: AbortSignal; // déclenché quand le client s’en va
  suivi: Suivi;
};

/** Répond à la question, étape par étape. Rend la raison de la fin. */
export async function repondreParEtapes({ conseiller, adherent, question, envoyer, signal, suivi }: Demande) {
  const contexte: Contexte = { dossierOuvert: adherent, passages: [], signes: [] };
  const outils = await lireOutils().catch((cause) => { throw new OutilsInjoignables("", { cause }); });
  const { texte, arret, tours } = await repondreAvecOutils(
    [{ role: "system", content: consigneAssistant(adherent, new Date()) }, { role: "user", content: question }],
    contexte,
    {
      outils,
      client: signal,
      ecrire: (morceau) => envoyer("texte", { morceau }),
      suivre: async (appel) => {
        suivi.outils.push(`${appel.nom} ${appel.statut}`);
        await envoyer("outil", etapeOutil(appel));
      },
    },
  );
  suivi.invite = Math.max(0, ...tours.map((t) => t.invite)); // la plus longue
  suivi.ecrits = tours.reduce((somme, t) => somme + t.reponse, 0);

  // Le modèle écrit des numéros entre crochets, le code les vérifie.
  const { cites, inconnus } = citations(texte, contexte.passages.length);
  const sources = cites.map((n) => ({ numero: n, source: source(contexte.passages[n - 1]) }));
  await envoyer("sources", { sources, inconnus });
  if (contexte.signes.length) await envoyer("signalement", { message: alerte(contexte.signes) });

  // L’échange se garde avant `fin`, qui porte son identifiant. Base en panne : la réponse reste valable, sans avis possible.
  const echange = await garderEchange({ conseiller, adherent, question, reponse: texte, sources, outils: suivi.outils, modele: modeleReponse, issue: arret })
    .catch(() => console.error("assistant : échange non gardé"));
  await envoyer("fin", { raison: arret, ...(arret !== "reponse" && { message: PHRASES[arret] }), ...(echange && { echange }) });
  return arret;
}
