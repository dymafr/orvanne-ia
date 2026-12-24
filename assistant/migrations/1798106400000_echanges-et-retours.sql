-- Up Migration
-- Les échanges terminés avec l’assistant : des données de santé, rangées ici, jamais écrites dans un journal.
CREATE TABLE echanges (
  id uuid PRIMARY KEY DEFAULT uuidv7(), -- un identifiant qui commence par la date : les lignes se rangent dans l’ordre
  cree_le timestamptz NOT NULL DEFAULT now(),
  conseiller text NOT NULL,
  adherent integer NOT NULL,
  question text NOT NULL,
  reponse text NOT NULL,
  sources jsonb NOT NULL, -- les sources citées, comme le conseiller les a lues
  outils text[] NOT NULL, -- chaque appel et son issue : « remboursements_adherent ok »
  modele text NOT NULL,
  issue text NOT NULL -- la raison de la fin : reponse, ou la limite atteinte
);
-- La purge cherche les échanges par leur date.
CREATE INDEX ON echanges (cree_le);

-- L’avis d’un conseiller sur un échange. L’échange supprimé, ses retours partent avec lui.
CREATE TABLE retours (
  echange uuid REFERENCES echanges ON DELETE CASCADE,
  conseiller text,
  avis text NOT NULL CHECK (avis IN ('utile', 'a-revoir')),
  motifs text[] NOT NULL CHECK (motifs <@ ARRAY['fausse', 'source', 'incomplete', 'hors-sujet', 'dossier']),
  commentaire text NOT NULL CHECK (char_length(commentaire) <= 300), -- vide s’il n’y en a pas
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (echange, conseiller) -- un seul avis par conseiller et par échange
);

-- Down Migration
DROP TABLE retours;
DROP TABLE echanges;
