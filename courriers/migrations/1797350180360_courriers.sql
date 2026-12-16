-- Up Migration
-- Les courriers reçus : un par fichier, reconnu par son empreinte, avec son état et sa fiche.
CREATE TABLE courriers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fichier text NOT NULL,
  empreinte text NOT NULL UNIQUE,
  recu_le timestamptz NOT NULL DEFAULT now(),
  etat text NOT NULL DEFAULT 'recu' CHECK (etat IN ('recu', 'lu', 'a_relire', 'erreur')),
  fiche jsonb,
  categorie text,
  confiance text,
  lu_le timestamptz,
  erreur text
);

-- Down Migration
DROP TABLE courriers;
