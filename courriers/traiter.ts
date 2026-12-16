// Traite les courriers reçus, un par un : lire le document, demander la fiche, la contrôler,
// puis écrire la fiche et l’état du courrier dans la base.
import { base } from "./base.ts";
import { type Doute, controler } from "./controle.ts";
import { lireDocument } from "./document.ts";
import { FormatInconnu, PdfTropLong } from "./documents.ts";
import { expliquer } from "./erreurs.ts";
import { FicheInvalide } from "./fiche.ts";
import { nomErreur } from "./journal.ts";
import { lireFiche } from "./lecture.ts";
import { fermer } from "./ocr.ts";

/** Un document que le programme refuse avant tout appel au modèle. */
const refuse = (e: unknown) => e instanceof PdfTropLong || e instanceof FormatInconnu || (e instanceof Error && e.name === "PasswordException");

const { rows: courriers } = await base.query<{ id: string; fichier: string }>(
  "SELECT id, fichier FROM courriers WHERE etat = 'recu' ORDER BY id",
);

try {
  for (const { id, fichier } of courriers) {
    const debut = performance.now();
    let etat: string;
    try {
      const document = await lireDocument(fichier);
      const { fiche } = await lireFiche(document.courrier);
      // Sans texte témoin (une photo), rien à vérifier : la fiche part en relecture.
      const doutes: Doute[] = document.temoin === null ? [{ sur: "temoin", message: "" }] : controler(fiche, document.temoin);
      if (doutes.length) fiche.confiance = "basse";
      etat = doutes.length ? "a_relire" : "lu";
      await base.query(
        "UPDATE courriers SET etat = $2, fiche = $3, categorie = $4, confiance = $5, lu_le = now() WHERE id = $1",
        [id, etat, fiche, fiche.categorie, fiche.confiance],
      );
    } catch (erreur) {
      // Fiche invalide ou document refusé : le courrier est marqué, avec le nom de l’erreur, et on passe au suivant.
      if (!(erreur instanceof FicheInvalide) && !refuse(erreur)) throw erreur;
      etat = erreur instanceof FicheInvalide ? "a_relire" : "erreur";
      await base.query("UPDATE courriers SET etat = $2, erreur = $3, lu_le = now() WHERE id = $1", [id, etat, nomErreur(erreur)]);
    }
    const secondes = ((performance.now() - debut) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    console.log(`courrier ${id} : ${etat} (${secondes} s)`);
  }
  console.log(`${courriers.length} courriers traités.`);
} catch (erreur) {
  // Serveur injoignable, délai dépassé : inutile de continuer. Le courrier en cours reste « recu ».
  console.error(expliquer(erreur));
  process.exitCode = 1;
} finally {
  await fermer();
  await base.end();
}
