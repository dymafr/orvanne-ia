// Le traitement d’un courrier inscrit en base : lire le document, demander la fiche, la contrôler,
// puis écrire la fiche et l’état du courrier. Idempotent : rejoué, il réécrit la même ligne (UPDATE … WHERE id),
// il n’en ajoute jamais une.
import { base } from "./base.ts";
import { type Doute, controler } from "./controle.ts";
import { lireDocument } from "./document.ts";
import { FormatInconnu, PdfTropLong } from "./documents.ts";
import { FicheInvalide } from "./fiche.ts";
import { nomErreur } from "./journal.ts";
import { lireFiche } from "./lecture.ts";
import { motifsDeRelecture } from "./relecture.ts";

export type EtatFinal = "lu" | "a_relire" | "erreur";

/** Un document que le programme refuse avant tout appel au modèle. */
const refuse = (e: unknown) => e instanceof PdfTropLong || e instanceof FormatInconnu || (e instanceof Error && e.name === "PasswordException");

/** Traite le courrier `id` ; `signal` interrompt la lecture. Rend l’identifiant et l’état, rien du courrier. */
export async function traiterCourrier(id: string, signal?: AbortSignal): Promise<{ courrier: string; etat: EtatFinal }> {
  const { rows } = await base.query<{ fichier: string }>("UPDATE courriers SET pris_le = now() WHERE id = $1 RETURNING fichier", [id]);
  let etat: EtatFinal;
  try {
    const document = await lireDocument(rows[0].fichier);
    const { fiche } = await lireFiche(document.courrier, { signal });
    // Sans texte témoin (une photo), rien à vérifier : la fiche part en relecture.
    const doutes: Doute[] = document.temoin === null ? [{ sur: "temoin", message: "" }] : controler(fiche, document.temoin);
    if (doutes.length) fiche.confiance = "basse";
    // La règle de passage : un motif au moins, et la fiche attend un gestionnaire.
    const motifs = motifsDeRelecture(fiche, doutes);
    etat = motifs.length ? "a_relire" : "lu";
    // Les messages des doutes restent avec la fiche, pour l’écran du gestionnaire ; jamais dans un journal.
    await base.query(
      `UPDATE courriers SET etat = $2, fiche = $3, categorie = $4, confiance = $5, motifs = $6, doutes = $7,
         lu_le = now(), erreur = NULL WHERE id = $1`,
      [id, etat, fiche, fiche.categorie, fiche.confiance, motifs, JSON.stringify(doutes)],
    );
  } catch (erreur) {
    if (erreur instanceof FicheInvalide || refuse(erreur)) {
      // Une fiche toujours invalide : pas de fiche, le gestionnaire la remplit à partir du document.
      const invalide = erreur instanceof FicheInvalide;
      etat = invalide ? "a_relire" : "erreur";
      const motifs = invalide ? ["fiche-invalide"] : [];
      await base.query("UPDATE courriers SET etat = $2, erreur = $3, motifs = $4, lu_le = now() WHERE id = $1", [id, etat, nomErreur(erreur), motifs]);
    } else {
      // Serveur injoignable, délai dépassé : une erreur technique. Le courrier reste en file, avec le code de l’erreur ;
      // la tâche échoue, et la file réessaiera. pg-boss garde l’erreur 7 jours : son nom seulement, rien du courrier.
      await base.query("UPDATE courriers SET erreur = $2 WHERE id = $1", [id, nomErreur(erreur)]);
      throw new Error(nomErreur(erreur));
    }
  }
  return { courrier: id, etat };
}
