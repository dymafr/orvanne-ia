-- Up Migration
-- Les heures d’un passage : quand le courrier entre dans la file, quand un travailleur le prend.
-- Avec lu_le, elles donnent l’attente dans la file, la durée de la lecture et le débit.
ALTER TABLE courriers
  ADD COLUMN en_file_le timestamptz,
  ADD COLUMN pris_le timestamptz;

-- Down Migration
ALTER TABLE courriers DROP COLUMN en_file_le, DROP COLUMN pris_le;
