-- Up Migration
-- L’extension pgvector s’appelle vector. Elle se crée une fois, dans chaque base qui l’emploie.
CREATE EXTENSION IF NOT EXISTS vector;

-- Les fiches de garanties et leurs vecteurs : une ligne par fiche.
CREATE TABLE passages (
  id text PRIMARY KEY, -- « equilibre/lunettes » : le dossier et le nom de la fiche
  formule text CHECK (formule IN ('essentielle', 'equilibre', 'confort')), -- NULL : fiche commune
  titre text NOT NULL,
  texte text NOT NULL,
  modele text NOT NULL, -- le modèle d’embedding qui a calculé le vecteur
  embedding vector(768) NOT NULL
);

-- Un index approché HNSW, pour la distance cosinus (l’opérateur <=>).
CREATE INDEX ON passages USING hnsw (embedding vector_cosine_ops);
-- Un index ordinaire sur la formule : on cherche souvent les fiches d’une seule formule.
CREATE INDEX ON passages (formule);

-- Down Migration
DROP TABLE passages;
DROP EXTENSION vector;
