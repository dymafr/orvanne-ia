-- Le système d’information d’Orvanne : adhérents, contrats, garanties, remboursements.
-- Base de démonstration : toutes les données sont fictives.

CREATE TABLE formules (
  code text PRIMARY KEY,
  nom text NOT NULL,
  cotisation_mensuelle numeric(6, 2) NOT NULL
);

-- Les actes de soins remboursés. La base de remboursement est celle de la
-- Sécurité sociale ; un acte remboursé au forfait n’en a pas.
CREATE TABLE actes (
  code text PRIMARY KEY,
  libelle text NOT NULL,
  categorie text NOT NULL,
  base_remboursement numeric(8, 2),
  taux_secu integer NOT NULL
);

-- Ce que chaque formule rembourse : un pourcentage de la base (Sécurité
-- sociale comprise), ou un forfait en euros.
CREATE TABLE garanties (
  formule text NOT NULL REFERENCES formules (code),
  acte text NOT NULL REFERENCES actes (code),
  taux_base integer,
  forfait numeric(8, 2),
  PRIMARY KEY (formule, acte),
  CHECK ((taux_base IS NULL) <> (forfait IS NULL))
);

CREATE TABLE adherents (
  numero integer PRIMARY KEY,
  civilite text NOT NULL,
  prenom text NOT NULL,
  nom text NOT NULL,
  date_naissance date NOT NULL,
  code_postal text NOT NULL,
  ville text NOT NULL,
  date_adhesion date NOT NULL
);

CREATE TABLE contrats (
  numero text PRIMARY KEY,
  adherent integer NOT NULL UNIQUE REFERENCES adherents (numero),
  formule text NOT NULL REFERENCES formules (code),
  date_effet date NOT NULL,
  statut text NOT NULL CHECK (statut IN ('actif', 'résilié'))
);

CREATE TABLE remboursements (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  adherent integer NOT NULL REFERENCES adherents (numero),
  acte text NOT NULL REFERENCES actes (code),
  date_soins date NOT NULL,
  montant_depense numeric(8, 2) NOT NULL,
  part_secu numeric(8, 2) NOT NULL,
  part_orvanne numeric(8, 2) NOT NULL,
  statut text NOT NULL CHECK (statut IN ('payé', 'en cours'))
);

CREATE INDEX adherents_par_nom ON adherents (lower(nom));
CREATE INDEX remboursements_par_adherent ON remboursements (adherent, date_soins DESC);
