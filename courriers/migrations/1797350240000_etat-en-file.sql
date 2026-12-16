-- Up Migration
-- Un courrier peut attendre dans la file de traitement : l’état en_file s’ajoute à la liste.
ALTER TABLE courriers DROP CONSTRAINT courriers_etat_check;
ALTER TABLE courriers ADD CONSTRAINT courriers_etat_check
  CHECK (etat IN ('recu', 'en_file', 'lu', 'a_relire', 'erreur'));

-- Down Migration
ALTER TABLE courriers DROP CONSTRAINT courriers_etat_check;
ALTER TABLE courriers ADD CONSTRAINT courriers_etat_check
  CHECK (etat IN ('recu', 'lu', 'a_relire', 'erreur'));
