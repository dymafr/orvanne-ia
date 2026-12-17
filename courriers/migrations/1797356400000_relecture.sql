-- Up Migration
-- La relecture par un gestionnaire : pourquoi une fiche est relue, ce qu’il décide, qui et quand.
-- La fiche du modèle reste dans fiche ; celle du gestionnaire va dans fiche_corrigee.
ALTER TABLE courriers
  ADD COLUMN motifs text[] NOT NULL DEFAULT '{}',
  ADD COLUMN doutes jsonb,
  ADD COLUMN fiche_corrigee jsonb,
  ADD COLUMN relu_par text,
  ADD COLUMN relu_le timestamptz;

-- Deux états de plus : valide (fiche du modèle confirmée) et corrige (fiche refaite par le gestionnaire).
ALTER TABLE courriers DROP CONSTRAINT courriers_etat_check;
ALTER TABLE courriers ADD CONSTRAINT courriers_etat_check
  CHECK (etat IN ('recu', 'en_file', 'lu', 'a_relire', 'valide', 'corrige', 'erreur'));

-- Down Migration
ALTER TABLE courriers DROP CONSTRAINT courriers_etat_check;
ALTER TABLE courriers ADD CONSTRAINT courriers_etat_check
  CHECK (etat IN ('recu', 'en_file', 'lu', 'a_relire', 'erreur'));
ALTER TABLE courriers DROP COLUMN motifs, DROP COLUMN doutes, DROP COLUMN fiche_corrigee,
  DROP COLUMN relu_par, DROP COLUMN relu_le;
