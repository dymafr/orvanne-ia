-- Une semaine de retours inventée, pour essayer les requêtes : adhérents fictifs du SI, conseillers inventés.
-- Les réponses viennent de Ministral 3 8B, sur des questions proches ; certaines sont raccourcies.
-- Depuis la racine du dépôt :
--   docker compose exec -T assistant-base psql -U assistant < essais/retours/semaine-fictive.sql
-- La retirer, retours compris : DELETE FROM echanges WHERE cree_le < '2026-12-19';
WITH semaine (cree_le, conseiller, adherent, question, reponse, outils, avis, motifs, commentaire) AS (VALUES
  ('2026-12-14 09:12+01', 'lea.marchal', 18204, 'Quelle est sa formule ?',
    'La formule d’Anne Laurent est **Équilibre**. Elle est en contrat actif depuis le **1ᵉʳ mars 2012**.',
    ARRAY['dossier_adherent ok'], 'utile', ARRAY[]::text[], ''),
  ('2026-12-14 14:40+01', 'karim.haddad', 1721, 'Quel soin est encore en cours de remboursement, et que prévoit sa formule pour cet acte ?',
    'Le soin encore en cours de remboursement est une **couronne dentaire** du 28 novembre 2026, pour un montant de 750 € (part Orvanne : 348 €) [1]. Je ne trouve pas cette information dans les garanties d’Orvanne pour les soins dentaires.',
    ARRAY['remboursements_adherent ok', 'chercher_garanties ok'], 'a-revoir', ARRAY['incomplete'], 'La garantie est pourtant dans le tableau.'),
  ('2026-12-15 10:05+01', 'sonia.perrin', 15144, 'Elle a été remboursée pour l’ostéo ?',
    'Oui, elle a été remboursée pour une séance d’ostéopathie le 8 décembre 2025, à hauteur de 50 €.',
    ARRAY['remboursements_adherent ok'], 'utile', ARRAY[]::text[], ''),
  ('2026-12-15 11:27+01', 'lea.marchal', 12031, 'Son dernier soin d’optique a-t-il été remboursé ? Que prévoit sa formule ?',
    'Le dernier soin d’optique de Nathalie Bernard, des lentilles de contact facturées **190,00 € le 8 novembre 2026**, a été **remboursé** par Orvanne [1]. Sa formule ne prévoit **aucun remboursement pour les lentilles de contact** [5].',
    ARRAY['remboursements_adherent ok', 'chercher_garanties ok'], 'a-revoir', ARRAY['fausse'], 'Les deux phrases se contredisent.'),
  ('2026-12-16 09:48+01', 'karim.haddad', 79, 'A-t-il des remboursements en cours ?',
    'M. David Nicolas est en formule **Équilibre** et n’a **aucun remboursement en cours**.',
    ARRAY['remboursements_adherent ok'], 'utile', ARRAY[]::text[], ''),
  ('2026-12-16 16:02+01', 'sonia.perrin', 12031, 'Combien pour ses lentilles ?',
    'Orvanne n’a versé **aucun euro** pour les lentilles de Nathalie Bernard, car le remboursement est de **0 €** [1].',
    ARRAY['remboursements_adherent ok'], 'a-revoir', ARRAY['source'], ''),
  ('2026-12-17 10:31+01', 'lea.marchal', 18204, 'Que prévoit sa formule pour une chambre particulière ?',
    'Pour une nuit en chambre particulière à l’hôpital, Orvanne rembourse un **forfait de 50,00 € par nuit** en formule Équilibre, sans dépasser le prix facturé pour cette nuit [1].',
    ARRAY['chercher_garanties ok'], 'utile', ARRAY[]::text[], ''),
  ('2026-12-17 15:19+01', 'karim.haddad', 18204, 'Ses lunettes sont-elles remboursées ?',
    'Ses lunettes (monture et verres) sont remboursées par un forfait de **200,00 €** par équipement, sous réserve d’une facture détaillée de l’opticien [1]. Ce forfait couvre une monture et deux verres correcteurs achetés ensemble [3].',
    ARRAY['chercher_garanties ok'], 'a-revoir', ARRAY['incomplete'], 'Il fallait aussi lire ses remboursements.'),
  ('2026-12-18 11:55+01', 'sonia.perrin', 28, 'Son contrat est-il actif ?',
    'Le contrat de Mme Rousseau est résilié.',
    ARRAY['dossier_adherent ok'], 'utile', ARRAY[]::text[], '')
), gardes AS (
  INSERT INTO echanges (cree_le, conseiller, adherent, question, reponse, sources, outils, modele, issue)
  SELECT cree_le::timestamptz, conseiller, adherent, question, reponse, '[]', outils, 'ministral-3:8b-instruct-2512-q4_K_M', 'reponse' FROM semaine
  RETURNING id, cree_le, conseiller
)
INSERT INTO retours (echange, conseiller, avis, motifs, commentaire, modifie_le)
SELECT g.id, g.conseiller, s.avis, s.motifs, s.commentaire, g.cree_le
FROM gardes g JOIN semaine s ON s.conseiller = g.conseiller AND s.cree_le::timestamptz = g.cree_le;
