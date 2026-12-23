-- Up Migration
-- Le plein texte : les mots du contexte et du passage, réduits à leur racine par la configuration french.
-- La colonne est générée : PostgreSQL la calcule à chaque écriture, et pour les passages déjà rangés.
ALTER TABLE passages ADD COLUMN recherche tsvector
  GENERATED ALWAYS AS (to_tsvector('french', contexte || ' ' || texte)) STORED;

-- Un index GIN : pour chaque racine, la liste des passages qui la contiennent.
CREATE INDEX ON passages USING gin (recherche);

-- Down Migration
-- Supprimer la colonne supprime aussi son index.
ALTER TABLE passages DROP COLUMN recherche;
