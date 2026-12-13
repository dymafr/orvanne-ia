// Passe le jeu d’essai sur un modèle : exactitude champ par champ, latence, mémoire.
//   node --env-file=../../courriers/.env comparer.ts            (les cinquante courriers)
//   node --env-file=../../courriers/.env comparer.ts 10         (les dix premiers)
// Le modèle est celui de COURRIERS_MODELE ; pour en essayer un autre sans toucher au .env :
//   COURRIERS_MODELE=qwen3.5:9b node --env-file=../../courriers/.env comparer.ts
import fs from "node:fs/promises";

import { chauffer, client, modele } from "../../courriers/client.ts";
import { expliquer } from "../../courriers/erreurs.ts";
import type { Fiche } from "../../courriers/fiche.ts";
import { lireFiche, type Mesure } from "../../courriers/lecture.ts";
import { chargerJeu } from "./jeu.ts";
import { carte, centile, mediane, modelesCharges } from "./mesures.ts";
import { CHAMPS, type Ecart, facultativesEcrites, noter } from "./noter.ts";

const ECHAUFFEMENT = 2; // deux vrais courriers avant de mesurer : les premières requêtes sont lentes

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

type Resultat = {
  nom: string;
  fiche: Fiche | null; // null : aucune fiche valide, même après la reprise
  ecarts: Ecart[];
  erreur?: string;
  mesures: Mesure[];
  facultatives: string[];
};

const fr = (n: number, chiffres = 1) => n.toLocaleString("fr-FR", { maximumFractionDigits: chiffres });
const secondes = (ms: number) => `${fr(ms / 1000)} s`;
const pourcent = (n: number, sur: number) => `${n}/${sur}  ${fr((100 * n) / sur, 0)} %`;

const jeu = await chargerJeu();
const choisis = jeu.slice(0, Number(process.argv[2] ?? jeu.length));

try {
  // La carte avant le chargement : l’écart, à la fin, est ce que le modèle y occupe.
  const dejaCharges = (await modelesCharges(client.baseURL)) ?? [];
  const carteAvant = carte();
  const chargement = await chauffer(annulation.signal);
  console.log(`Modèle ${modele}, prêt en ${secondes(chargement)} ; ${choisis.length} courriers.`);
  for (const exemple of jeu.slice(-ECHAUFFEMENT)) await lireFiche(exemple.texte, { signal: annulation.signal });
  console.log(`(${ECHAUFFEMENT} courriers d’échauffement, non comptés)\n`);

  const resultats: Resultat[] = [];
  for (const exemple of choisis) {
    let resultat: Resultat;
    try {
      const { fiche, mesures } = await lireFiche(exemple.texte, { signal: annulation.signal });
      resultat = { nom: exemple.nom, fiche, ecarts: noter(fiche, exemple), mesures, facultatives: facultativesEcrites(fiche, exemple) };
    } catch (erreur) {
      if (annulation.signal.aborted) throw erreur;
      // Pas de fiche valide : tous les champs comptent faux.
      const ecarts = CHAMPS.map((champ) => ({ champ, attendu: "une fiche valide", obtenu: "aucune" }));
      resultat = { nom: exemple.nom, fiche: null, ecarts, erreur: expliquer(erreur), mesures: [], facultatives: [] };
    }
    resultats.push(resultat);
    const duree = resultat.mesures.reduce((s, m) => s + m.duree, 0);
    const justes = CHAMPS.length - new Set(resultat.ecarts.map((e) => e.champ)).size;
    console.log(`${exemple.nom.padEnd(44)} ${justes}/${CHAMPS.length}  ${secondes(duree)}`);
  }

  const n = resultats.length;
  console.log(`\nExactitude, champ par champ (${n} courriers)`);
  for (const champ of CHAMPS) {
    const justes = resultats.filter((r) => !r.ecarts.some((e) => e.champ === champ)).length;
    console.log(`  ${champ.padEnd(15)}${pourcent(justes, n)}`);
  }
  const entieres = resultats.filter((r) => r.ecarts.length === 0).length;
  console.log(`  ${"fiche entière".padEnd(15)}${pourcent(entieres, n)}`);
  const invalides = resultats.filter((r) => r.fiche === null);
  if (invalides.length) console.log(`  ${"sans fiche".padEnd(15)}${invalides.length} : ${invalides.map((r) => r.nom).join(", ")}`);

  console.log("\nErreurs");
  for (const r of resultats) {
    for (const e of r.ecarts) {
      if (r.fiche) console.log(`  ${r.nom.slice(0, 2)} ${e.champ.padEnd(10)} ${e.obtenu}  (attendu : ${e.attendu})`);
    }
    if (!r.fiche) console.log(`  ${r.nom.slice(0, 2)} aucune fiche valide : ${r.erreur?.split("\n")[0]}`);
  }

  // La confiance annoncée par le modèle, face à ce que dit le jeu d’essai.
  const confiances = ["haute", "moyenne", "basse"].map((niveau) => {
    const lot = resultats.filter((r) => r.fiche?.confiance === niveau);
    return `${niveau} ${lot.length} (${lot.filter((r) => r.ecarts.length).length} fausses)`;
  });
  console.log(`\nConfiance annoncée : ${confiances.join(", ")}`);

  // Latence : la première requête de chaque courrier (une reprise compte à part).
  const premieres = resultats.flatMap((r) => r.mesures.slice(0, 1));
  const durees = resultats.filter((r) => r.mesures.length).map((r) => r.mesures.reduce((s, m) => s + m.duree, 0));
  const lectures = premieres.flatMap((m) => (m.premierJeton === null ? [] : [m.premierJeton]));
  const vitesses = premieres.flatMap((m) =>
    m.jetons && m.premierJeton !== null && m.duree > m.premierJeton ? [(m.jetons - 1) / ((m.duree - m.premierJeton) / 1000)] : [],
  );
  const jetons = premieres.flatMap((m) => (m.jetons === null ? [] : [m.jetons]));
  console.log(`\nLatence (après ${ECHAUFFEMENT} courriers d’échauffement)`);
  console.log(`  premier jeton  médiane ${secondes(mediane(lectures))}`);
  console.log(`  par fiche      médiane ${secondes(mediane(durees))}, 90e centile ${secondes(centile(durees, 90))}`);
  console.log(`  écriture       médiane ${fr(mediane(vitesses), 0)} jetons/s ; ${fr(mediane(jetons), 0)} jetons par fiche (au plus ${Math.max(...jetons)})`);
  const lentes = resultats.filter((r) => r.mesures.length && r.mesures.reduce((s, m) => s + m.duree, 0) > 3 * mediane(durees));
  if (lentes.length) console.log(`  plus de 3 fois la médiane : ${lentes.map((r) => r.nom.slice(0, 2)).join(", ")}`);
  const coupees = premieres.filter((m) => m.fin === "length").length;
  if (coupees) console.log(`  réponses coupées à la limite de jetons : ${coupees}`);

  // Mémoire : ce qu’Ollama dit avoir chargé, recoupé par la carte elle-même.
  const charges = await modelesCharges(client.baseURL);
  const charge = charges?.find((m) => m.nom === modele);
  const carteApres = carte();
  const go = (octets: number) => `${fr(octets / 1e9)} Go`;
  console.log("\nMémoire");
  if (charge) {
    const part = (100 * charge.surLaCarte) / charge.taille;
    console.log(`  Ollama (/api/ps)  ${go(charge.taille)}, dont ${go(charge.surLaCarte)} sur la carte (${fr(part, 0)} %), contexte ${charge.contexte}`);
  } else console.log("  /api/ps : pas de réponse (serveur autre qu’Ollama ?)");
  if (carteAvant && carteApres) {
    const prise = carteApres.utilisee - carteAvant.utilisee;
    console.log(`  nvidia-smi        ${fr(carteApres.utilisee, 0)} Mio sur ${fr(carteApres.totale, 0)}, dont ${fr(prise, 0)} pris par le modèle`);
    if (dejaCharges.length) console.log(`  (déjà chargés au départ : ${dejaCharges.map((m) => m.nom).join(", ")} : écart non fiable)`);
    if (charge && Math.abs(prise * 1048576 - charge.surLaCarte) > 0.15 * charge.surLaCarte) {
      console.log("  Les deux chiffres diffèrent de plus de 15 % : à recouper avec le journal du serveur.");
    }
  } else console.log("  nvidia-smi : absent");

  // Le détail, pour comparer les modèles entre eux et garder une trace du choix.
  await fs.mkdir(new URL("resultats/", import.meta.url), { recursive: true });
  const maintenant = new Date(); // heure locale du poste : 20261210-1442
  const deux = (n: number) => String(n).padStart(2, "0");
  const horodatage = `${maintenant.getFullYear()}${deux(maintenant.getMonth() + 1)}${deux(maintenant.getDate())}-${deux(maintenant.getHours())}${deux(maintenant.getMinutes())}`;
  const fichier = `resultats/${modele.replace(/[:/]/g, "_")}-${horodatage}.json`;
  const memoire = { ollama: charge ?? null, carteAvant, carteApres, dejaCharges };
  await fs.writeFile(new URL(fichier, import.meta.url), JSON.stringify({ modele, date: new Date().toISOString(), chargement, memoire, resultats }, null, 2));
  console.log(`\nDétail : ${fichier}`);
} catch (erreur) {
  if (annulation.signal.aborted) console.log("Comparaison annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
}
