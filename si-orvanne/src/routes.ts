// Les routes de l’API du SI : lecture seule, réponses en JSON.
import { base } from "./base.ts";
import { courriersDe } from "./courriers.ts";

export type Reponse = { statut: number; corps: unknown };

const ROUTES = [
  "GET /sante",
  "GET /formules",
  "GET /adherents?nom=Laurent",
  "GET /adherents/18204",
  "GET /adherents/18204/remboursements",
  "GET /adherents/1721/courriers",
];

const introuvable = (message: string): Reponse => ({ statut: 404, corps: { erreur: message } });

export async function repondre(url: URL): Promise<Reponse> {
  const chemin = url.pathname.replace(/\/+$/, "") || "/";

  if (chemin === "/") {
    return { statut: 200, corps: { service: "SI d’Orvanne", donnees: "fictives", routes: ROUTES } };
  }

  if (chemin === "/sante") {
    const { rows } = await base.query<{ n: number }>("SELECT count(*)::int AS n FROM adherents");
    return { statut: 200, corps: { statut: "ok", adherents: rows[0]?.n ?? 0 } };
  }

  if (chemin === "/formules") {
    const { rows } = await base.query(`
      SELECT f.code, f.nom, f.cotisation_mensuelle::float8 AS "cotisationMensuelle",
        json_agg(json_build_object(
          'acte', a.code, 'libelle', a.libelle, 'categorie', a.categorie,
          'tauxBase', g.taux_base, 'forfait', g.forfait::float8
        ) ORDER BY a.categorie, a.code) AS garanties
      FROM formules AS f
      JOIN garanties AS g ON g.formule = f.code
      JOIN actes AS a ON a.code = g.acte
      GROUP BY f.code
      ORDER BY f.cotisation_mensuelle`);
    return { statut: 200, corps: rows };
  }

  if (chemin === "/adherents") {
    const nom = url.searchParams.get("nom")?.trim();
    if (!nom) return { statut: 400, corps: { erreur: "Précisez un nom : /adherents?nom=Laurent" } };
    const { rows } = await base.query(
      `SELECT numero, civilite, prenom, nom, ville FROM adherents
       WHERE lower(nom) = lower($1) ORDER BY numero LIMIT 20`,
      [nom],
    );
    return { statut: 200, corps: rows };
  }

  const dossier = /^\/adherents\/(\d{1,9})(\/remboursements|\/courriers)?$/.exec(chemin);
  if (dossier) {
    const numero = Number(dossier[1]);
    if (dossier[2] === "/courriers") return { statut: 200, corps: await courriersDe(numero) };
    if (dossier[2]) {
      const { rows } = await base.query(
        `SELECT r.date_soins AS "dateSoins", a.libelle AS acte, a.categorie,
           r.montant_depense::float8 AS depense, r.part_secu::float8 AS "partSecu",
           r.part_orvanne::float8 AS "partOrvanne", r.statut
         FROM remboursements AS r JOIN actes AS a ON a.code = r.acte
         WHERE r.adherent = $1 ORDER BY r.date_soins DESC, r.id DESC LIMIT 50`,
        [numero],
      );
      return { statut: 200, corps: rows };
    }
    const { rows } = await base.query(
      `SELECT a.numero, a.civilite, a.prenom, a.nom, a.date_naissance AS "dateNaissance",
         a.code_postal AS "codePostal", a.ville, a.date_adhesion AS "adherentDepuis",
         json_build_object('numero', c.numero, 'formule', f.nom, 'statut', c.statut, 'dateEffet', c.date_effet) AS contrat
       FROM adherents AS a
       JOIN contrats AS c ON c.adherent = a.numero
       JOIN formules AS f ON f.code = c.formule
       WHERE a.numero = $1`,
      [numero],
    );
    return rows[0] ? { statut: 200, corps: rows[0] } : introuvable(`Aucun adhérent n° ${numero}`);
  }

  return introuvable(`Route inconnue : ${chemin}`);
}
