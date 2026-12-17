// Le rapport du matin : ce que la nuit a fait, en nombres et en identifiants, jamais une donnée du courrier.
// Il tire aussi l’échantillon contrôlé : des fiches acceptées, au hasard, envoyées en relecture.
import fs from "node:fs/promises";
import path from "node:path";

import { base } from "./base.ts";
import { modele } from "./client.ts";
import { FILE_ERREURS, boss } from "./file.ts";

/** Les rapports, un fichier par matin, dans un volume du conteneur. */
const DOSSIER = path.join(import.meta.dirname, "rapports");
/** Une fiche acceptée sur cent part en relecture, au moins une. */
const PART_ECHANTILLON = 0.01;
/** Rapports et journal se gardent un an, puis s’effacent (la CNIL conseille de six mois à un an). */
const CONSERVATION_JOURS = 365;

const nombre = (n: number) => n.toLocaleString("fr-FR");

export async function ecrireRapport(): Promise<string> {
  // La nuit : les courriers lus depuis vingt-quatre heures (le jour, la file est en pause).
  const nuit = "lu_le >= now() - interval '24 hours'";
  const { rows: etats } = await base.query<{ etat: string; n: number }>(
    `SELECT etat, count(*)::int AS n FROM courriers WHERE ${nuit} GROUP BY etat`);
  const compte = (etat: string) => etats.find((e) => e.etat === etat)?.n ?? 0;
  const { rows: motifs } = await base.query<{ motif: string; n: number }>(
    `SELECT unnest(motifs) AS motif, count(*)::int AS n FROM courriers WHERE etat = 'a_relire' AND ${nuit} GROUP BY 1 ORDER BY 2 DESC, 1`);
  const { rows: [temps] } = await base.query<{ secondes: number | null }>(
    `SELECT extract(epoch FROM max(lu_le) - min(pris_le))::int AS secondes FROM courriers WHERE ${nuit}`);
  const { rows: [restants] } = await base.query<{ n: number }>("SELECT count(*)::int AS n FROM courriers WHERE etat = 'en_file'");
  // findJobs rend 1 000 tâches au plus par défaut : la limite haute, pour compter toute la file.
  const enErreur = (await boss.findJobs(FILE_ERREURS, { queued: true, limit: 100_000 })).length;

  // L’échantillon contrôlé : des fiches acceptées cette nuit, tirées au hasard, relues comme les autres.
  const taille = Math.ceil(compte("lu") * PART_ECHANTILLON);
  const { rows: echantillon } = await base.query<{ id: string }>(
    `UPDATE courriers SET etat = 'a_relire', motifs = array_append(motifs, 'echantillon')
     WHERE id IN (SELECT id FROM courriers WHERE etat = 'lu' AND ${nuit} ORDER BY random() LIMIT $1)
     RETURNING id`, [taille]);
  // Ce que les gestionnaires ont trouvé dans les échantillons des trente derniers jours.
  const { rows: [controle] } = await base.query<{ relus: number; corriges: number }>(
    `SELECT count(*)::int AS relus, count(*) FILTER (WHERE etat = 'corrige')::int AS corriges
     FROM courriers WHERE 'echantillon' = ANY(motifs) AND relu_le >= now() - interval '30 days'`);

  const traites = compte("lu") + compte("a_relire") + compte("erreur");
  const secondes = temps.secondes ?? 0;
  const parMinute = secondes ? nombre(Math.round((traites * 60) / secondes)) : "0";
  const jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); // AAAA-MM-JJ
  const lignes = [
    `# Rapport du matin, ${jour}`,
    "",
    `- Modèle : ${modele}`,
    `- Courriers traités : ${nombre(traites)}, en ${Math.floor(secondes / 60)} min ${secondes % 60} s (${parMinute} par minute)`,
    `- Acceptés : ${nombre(compte("lu"))}`,
    `- À relire : ${nombre(compte("a_relire"))} (${motifs.map((m) => `${m.motif} ${m.n}`).join(", ") || "aucun"})`,
    `- En erreur : ${nombre(compte("erreur"))} ; file des courriers en erreur : ${nombre(enErreur)}`,
    `- Restants à 7 h : ${nombre(restants.n)}`,
    `- Échantillon contrôlé : ${echantillon.length} fiche(s) acceptée(s) mise(s) en relecture (${echantillon.map((e) => e.id).join(", ") || "aucune"})`,
    `- Échantillons relus en 30 jours : ${nombre(controle.relus)}, dont ${nombre(controle.corriges)} corrigé(s)`,
    "",
  ];
  await fs.mkdir(DOSSIER, { recursive: true });
  const fichier = path.join(DOSSIER, `${jour}.md`);
  await fs.writeFile(fichier, lignes.join("\n"));
  await purger();
  return path.relative(import.meta.dirname, fichier);
}

/** Efface les rapports et les fichiers du journal de plus d’un an : un fichier par jour, effacé entier. */
async function purger(): Promise<void> {
  const limite = Date.now() - CONSERVATION_JOURS * 86_400_000;
  for (const dossier of [DOSSIER, path.join(import.meta.dirname, "journal")]) {
    for (const f of await fs.readdir(dossier).catch(() => [])) {
      const chemin = path.join(dossier, f);
      if ((await fs.stat(chemin)).mtimeMs < limite) await fs.rm(chemin);
    }
  }
}
