-- Up Migration
-- Les documents d’Orvanne que l’assistant a ingérés : une ligne par fichier, avec ses métadonnées.
CREATE TABLE documents (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chemin text NOT NULL UNIQUE, -- dans documents/ : « conditions-generales/conditions-generales-2027.pdf »
  type text NOT NULL CHECK (type IN ('conditions-generales', 'tableau-des-garanties', 'pratique')),
  formule text CHECK (formule IN ('essentielle', 'equilibre', 'confort')), -- NULL : commun aux trois formules
  edition text, -- « 2027 », lue dans le document ; NULL s’il n’en dit rien
  empreinte text NOT NULL, -- le SHA-256 du fichier : il change dès qu’un octet change
  ingere_le timestamptz NOT NULL DEFAULT now()
);

-- Des vecteurs se recalculent, ils ne se migrent pas : on vide la table, l’ingestion la remplit.
TRUNCATE passages;
-- Le titre d’une fiche devient le contexte d’un passage : document, formule, article.
ALTER TABLE passages RENAME COLUMN titre TO contexte;
ALTER TABLE passages
  -- Chaque passage appartient à un document ; supprimer le document supprime ses passages.
  ADD COLUMN document_id bigint NOT NULL REFERENCES documents ON DELETE CASCADE,
  ADD COLUMN ordre integer NOT NULL, -- sa place dans le document : 1, 2, 3…
  ADD COLUMN page integer, -- la page du PDF ; NULL pour un Markdown
  ADD UNIQUE (document_id, ordre);

-- Down Migration
-- Les passages des documents ne valent rien sans leur document : on les vide aussi.
TRUNCATE passages;
ALTER TABLE passages DROP COLUMN document_id, DROP COLUMN ordre, DROP COLUMN page;
ALTER TABLE passages RENAME COLUMN contexte TO titre;
DROP TABLE documents;
