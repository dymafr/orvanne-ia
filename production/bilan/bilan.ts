// Ce que coûte l’IA d’Orvanne sur un an, hors taxes. Les chiffres sont dans hypotheses.json, le calcul est ici.
//   npm run bilan
import { readFileSync } from "node:fs";

const ORIGINES = ["mesuré", "prix lu", "supposé", "Orvanne", "à demander"];
const TVA = 1.2;

export type Hypothese = { valeur: number | null; unite?: string; origine: string; date: string; source: string };
export type Hypotheses = Record<string, Hypothese>;
type Ligne = { nom: string; montants: (number | string | null)[]; origines: string };

/** Ce qui ne va pas dans le fichier : une valeur sans date, sans source, ou un prix sans HT ni TTC. */
export function verifier(h: Hypotheses): string[] {
  const erreurs: string[] = [];
  for (const [nom, x] of Object.entries(h)) {
    if (!ORIGINES.includes(x.origine)) erreurs.push(`${nom} : origine inconnue, « ${x.origine ?? ""} »`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date ?? "")) erreurs.push(`${nom} : date manquante`);
    if (!x.source?.trim()) erreurs.push(`${nom} : source manquante`);
    if ((x.valeur === null) !== (x.origine === "à demander")) erreurs.push(`${nom} : une valeur vide se marque « à demander »`);
    if (x.unite && !["€ HT", "€ TTC"].includes(x.unite)) erreurs.push(`${nom} : préciser HT ou TTC`);
  }
  return erreurs;
}

/** Les quatre colonnes, ligne par ligne : loué 24 Go, loué 2 × 80 Go, acheté, en ligne. */
export function calculer(h: Hypotheses) {
  // La valeur, ramenée hors taxes. Un prix à demander ne vaut pas zéro : le lire ici est une erreur.
  const v = (nom: string): number => {
    const x = h[nom];
    if (typeof x?.valeur !== "number") throw new Error(`${nom} : aucune valeur`);
    return x.unite === "€ TTC" ? x.valeur / TVA : x.valeur;
  };
  const origines = (...noms: string[]) => [...new Set(noms.map((n) => h[n].origine))].join(", ");

  const courriers = v("courriersParNuit") * v("nuitsParAn");
  const questions = v("questionsParJour") * v("joursOuvres");
  const messages = v("messagesParJour") * v("joursOuvres");

  // Au jeton : ce qu’un usage coûte en ligne, sur un an.
  const jetons = (nombre: number, usage: string, tarif: string) =>
    (nombre * (v(`${usage}Lus`) * v(`${tarif}Lus`) + v(`${usage}Ecrits`) * v(`${tarif}Ecrits`)) * v("adresseEuropeenne")) / 1e6;
  const support = (loyer: number) => 12 * Math.max(loyer * v("supportTaux"), v("supportMinimum"));
  const secours = h.secours.valeur === null ? null : 12 * v("secours");
  const serveur = h.serveurDeLaCarte.valeur === null ? null : v("serveurDeLaCarte") / v("anneesAmortissement");

  const petit = v("loyer24Go"), grand = v("loyer2x80Go");
  const lignes: Ligne[] = [
    { nom: "Loyer, ou carte amortie", montants: [12 * petit, 12 * grand, v("carte96Go") / v("anneesAmortissement"), 0], origines: origines("loyer24Go", "anneesAmortissement") },
    { nom: "Support", montants: [support(petit), support(grand), 0, 0], origines: origines("supportTaux") },
    { nom: "Serveur autour", montants: ["compris", "compris", serveur, 0], origines: origines("serveurDeLaCarte") },
    { nom: "Électricité", montants: ["comprise", "comprise", v("kilowatts") * 8760 * v("kilowattheure"), 0], origines: origines("kilowattheure", "kilowatts") },
    { nom: "Machine de secours", montants: [secours, secours, secours, 0], origines: origines("secours") },
    { nom: "Jetons : courriers", montants: [0, 0, 0, jetons(courriers, "courrier", "enLigne")], origines: origines("courrierLus", "enLigneLus") },
    { nom: "Jetons : assistant", montants: [0, 0, 0, jetons(questions, "question", "enLigne")], origines: origines("questionLus", "enLigneLus", "questionsParJour") },
    { nom: "Jetons : chat", montants: [0, 0, 0, jetons(messages, "message", "enLigne")], origines: origines("messageLus", "enLigneLus", "messagesParJour") },
  ];
  const somme = (i: number) => lignes.reduce((s, l) => s + (typeof l.montants[i] === "number" ? l.montants[i] : 0), 0);
  const totaux = [0, 1, 2, 3].map(somme);
  return {
    lignes,
    totaux,
    incomplets: [0, 1, 2, 3].map((i) => lignes.some((l) => l.montants[i] === null)),
    parSalarie: totaux.map((t) => t / v("salaries")),
    // En local, les courriers portent tout le serveur ; en ligne, leurs seuls jetons.
    parCourrier: [...totaux.slice(0, 3), lignes[5].montants[3] as number].map((t) => (100 * t) / courriers),
    minutesParNuit: (v("courriersParNuit") * v("courrierSecondes")) / 60,
    plusGrand: jetons(courriers, "courrier", "plusGrand") + jetons(questions, "question", "plusGrand") + jetons(messages, "message", "plusGrand"),
  };
}

const nombre = (n: number, decimales = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).replace(/[\u00a0\u202f]/g, " ");
const euros = (n: number, decimales = 0) => `${nombre(n, decimales)} €`;

export function afficher(h: Hypotheses): string {
  const b = calculer(h);
  const rang = (nom: string, cases: string[], fin = "") => `${nom.padEnd(23)}${cases.map((c) => c.padStart(13)).join("")}   ${fin}`.trimEnd();
  const montant = (m: number | string | null) => (m === null ? "à demander" : typeof m === "string" ? m : m === 0 ? "-" : euros(m));
  const trait = "-".repeat(102);
  const compte = (o: string) => Object.values(h).filter((x) => x.origine === o).length;
  return [
    `${compte("mesuré")} valeurs mesurées, ${compte("prix lu")} prix lus, ${compte("supposé")} suppositions, ${compte("à demander")} prix à demander.`,
    "",
    rang("Un an, hors taxes", ["Loué", "Loué", "Acheté", "En ligne"], "D’où vient le chiffre"),
    rang("", ["24 Go", "2 × 80 Go", "96 Go", "même modèle"]),
    trait,
    ...b.lignes.map((l) => rang(l.nom, l.montants.map(montant), l.origines)),
    trait,
    rang("Total", b.totaux.map((t, i) => `${b.incomplets[i] ? "≥ " : ""}${euros(t)}`), "≥ : il manque un prix"),
    rang("Par salarié et par an", b.parSalarie.map((x, i) => `${b.incomplets[i] ? "≥ " : ""}${euros(x, 2)}`)),
    rang("Par courrier, centimes", b.parCourrier.map((x, i) => `${b.incomplets[i] ? "≥ " : ""}${nombre(x, 3)}`), "en local, serveur entier"),
    "",
    `La nuit occupe la carte de 24 Go ${nombre(b.minutesParNuit)} minutes, soit ${nombre((100 * b.minutesParNuit) / 1440, 1)} % de la journée.`,
    `En ligne, avec Mistral Small 4 : ${euros(b.plusGrand)}.`,
  ].join("\n");
}

if (import.meta.main) {
  const h: Hypotheses = JSON.parse(readFileSync(new URL("hypotheses.json", import.meta.url), "utf8"));
  const erreurs = verifier(h);
  if (erreurs.length) {
    console.error(`hypotheses.json à corriger :\n${erreurs.map((e) => `  ${e}`).join("\n")}`);
    process.exit(1);
  }
  console.log(afficher(h));
}
