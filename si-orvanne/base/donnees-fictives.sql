-- Les données fictives du SI d’Orvanne : 180 000 adhérents, leur contrat et
-- leurs remboursements des douze derniers mois. Aucune ne vient d’une vraie
-- personne : noms, dates et montants sont tirés d’une suite déterministe, la
-- même à chaque création de la base.

-- Un tirage pseudo-aléatoire, toujours le même pour un même (n, sel), entre 0 et m - 1.
CREATE FUNCTION pg_temp.tirage(n bigint, sel bigint, m bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE
RETURN ((((((n * 2654435761 + sel * 40503) # ((n * 2654435761 + sel * 40503) >> 15)) % 2147483647) * 2246822519) % 4294967291)
        # ((((((n * 2654435761 + sel * 40503) # ((n * 2654435761 + sel * 40503) >> 15)) % 2147483647) * 2246822519) % 4294967291) >> 13)) % m;

INSERT INTO formules (code, nom, cotisation_mensuelle) VALUES
  ('essentielle', 'Essentielle', 38.50),
  ('equilibre', 'Équilibre', 61.20),
  ('confort', 'Confort', 89.90);

INSERT INTO actes (code, libelle, categorie, base_remboursement, taux_secu) VALUES
  ('consultation-generaliste', 'Consultation chez un médecin généraliste', 'soins courants', 30.00, 70),
  ('consultation-specialiste', 'Consultation chez un médecin spécialiste', 'soins courants', 30.00, 70),
  ('detartrage', 'Détartrage', 'dentaire', 29.00, 60),
  ('couronne-dentaire', 'Couronne dentaire', 'dentaire', 120.00, 60),
  ('lunettes', 'Lunettes (monture et verres)', 'optique', NULL, 0),
  ('lentilles', 'Lentilles de contact, par an', 'optique', NULL, 0),
  ('osteopathie', 'Séance d’ostéopathie', 'médecines douces', NULL, 0),
  ('chambre-particuliere', 'Chambre particulière à l’hôpital, par nuit', 'hospitalisation', NULL, 0);

INSERT INTO garanties (formule, acte, taux_base, forfait) VALUES
  ('essentielle', 'consultation-generaliste', 100, NULL),
  ('essentielle', 'consultation-specialiste', 100, NULL),
  ('essentielle', 'detartrage', 100, NULL),
  ('essentielle', 'couronne-dentaire', 125, NULL),
  ('essentielle', 'lunettes', NULL, 100),
  ('essentielle', 'lentilles', NULL, 0),
  ('essentielle', 'osteopathie', NULL, 0),
  ('essentielle', 'chambre-particuliere', NULL, 30),
  ('equilibre', 'consultation-generaliste', 150, NULL),
  ('equilibre', 'consultation-specialiste', 150, NULL),
  ('equilibre', 'detartrage', 100, NULL),
  ('equilibre', 'couronne-dentaire', 250, NULL),
  ('equilibre', 'lunettes', NULL, 200),
  ('equilibre', 'lentilles', NULL, 100),
  ('equilibre', 'osteopathie', NULL, 30),
  ('equilibre', 'chambre-particuliere', NULL, 50),
  ('confort', 'consultation-generaliste', 200, NULL),
  ('confort', 'consultation-specialiste', 200, NULL),
  ('confort', 'detartrage', 100, NULL),
  ('confort', 'couronne-dentaire', 350, NULL),
  ('confort', 'lunettes', NULL, 350),
  ('confort', 'lentilles', NULL, 150),
  ('confort', 'osteopathie', NULL, 50),
  ('confort', 'chambre-particuliere', NULL, 80);

INSERT INTO adherents (numero, civilite, prenom, nom, date_naissance, code_postal, ville, date_adhesion)
SELECT n,
  CASE WHEN femme THEN 'Mme' ELSE 'M.' END,
  CASE WHEN femme
    THEN (ARRAY['Anne', 'Camille', 'Agathe', 'Élise', 'Emma', 'Hélène', 'Margaux', 'Julie', 'Léa', 'Louise',
                'Manon', 'Marie', 'Nadia', 'Nathalie', 'Pauline', 'Sarah', 'Sophie', 'Yasmine', 'Zoé', 'Chloé'])[1 + pg_temp.tirage(n, 2, 20)]
    ELSE (ARRAY['Alexandre', 'Antoine', 'Benoît', 'David', 'Éric', 'Hugo', 'Julien', 'Karim', 'Louis', 'Lucas',
                'Samir', 'Marc', 'Mathieu', 'Nicolas', 'Olivier', 'Paul', 'Pierre', 'Thomas', 'Vincent', 'Yanis'])[1 + pg_temp.tirage(n, 2, 20)]
  END,
  (ARRAY['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau',
         'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'David', 'Bertrand', 'Roux', 'Vincent', 'Fournier',
         'Morel', 'Girard', 'André', 'Lefèvre', 'Mercier', 'Dupont', 'Lambert', 'Bonnet', 'François', 'Martinez',
         'Legrand', 'Garnier', 'Faure', 'Rousseau', 'Blanc', 'Guérin', 'Muller', 'Henry', 'Roussel', 'Nicolas',
         'Perrin', 'Morin', 'Mathieu', 'Clément', 'Gauthier', 'Dumont', 'Lopez', 'Fontaine', 'Chevalier', 'Robin'])[1 + pg_temp.tirage(n, 3, 50)],
  naissance,
  (ARRAY['69003', '33000', '44000', '31000', '59000', '35000', '67000', '13006', '34000', '21000',
         '37000', '63000', '87000', '49000', '76000', '38000', '75011', '06000', '29200', '51100'])[ville],
  (ARRAY['Lyon', 'Bordeaux', 'Nantes', 'Toulouse', 'Lille', 'Rennes', 'Strasbourg', 'Marseille', 'Montpellier', 'Dijon',
         'Tours', 'Clermont-Ferrand', 'Limoges', 'Angers', 'Rouen', 'Grenoble', 'Paris', 'Nice', 'Brest', 'Reims'])[ville],
  greatest(naissance + 18 * 365, date '2001-01-01' + adhesion)
FROM generate_series(1, 180000) AS n,
  LATERAL (SELECT pg_temp.tirage(n, 1, 4294967291) AS h) AS h,
  LATERAL (SELECT h % 2 = 0 AS femme,
                  date '1940-01-01' + ((h / 2) % 23000)::int AS naissance,
                  1 + ((h / 46000) % 20)::int AS ville,
                  pg_temp.tirage(n, 4, 9100)::int AS adhesion) AS t;

INSERT INTO contrats (numero, adherent, formule, date_effet, statut)
SELECT 'CT-' || lpad(numero::text, 6, '0'), numero,
  CASE WHEN f < 4 THEN 'essentielle' WHEN f < 8 THEN 'equilibre' ELSE 'confort' END,
  date_adhesion,
  CASE WHEN pg_temp.tirage(numero, 7, 50) = 0 THEN 'résilié' ELSE 'actif' END
FROM adherents, LATERAL (SELECT pg_temp.tirage(numero, 6, 10) AS f) AS t;

-- Le dossier n° 18 204, celui qu’on suit d’un exemple à l’autre.
UPDATE adherents SET civilite = 'Mme', prenom = 'Anne', nom = 'Laurent', date_naissance = '1971-05-14',
  code_postal = '69003', ville = 'Lyon', date_adhesion = '2012-03-01'
WHERE numero = 18204;
UPDATE contrats SET formule = 'equilibre', statut = 'actif', date_effet = '2012-03-01' WHERE adherent = 18204;

-- Environ deux remboursements par adhérent, du 1er décembre 2025 au 30 novembre 2026.
WITH tirages AS (
  SELECT adherent, h % 100 AS p, (h / 100) % 100 AS v, date '2025-12-01' + ((h / 10000) % 365)::int AS date_soins
  FROM (SELECT numero AS adherent, pg_temp.tirage(numero, 10 + k, 4294967291) AS h
        FROM adherents, generate_series(1, 4) AS k WHERE numero <> 18204) AS brut
  WHERE (h / 3650000) % 2 = 0
),
soins AS (
  SELECT adherent, date_soins,
    CASE WHEN p < 35 THEN 'consultation-generaliste' WHEN p < 55 THEN 'consultation-specialiste'
         WHEN p < 65 THEN 'detartrage' WHEN p < 70 THEN 'couronne-dentaire'
         WHEN p < 80 THEN 'lunettes' WHEN p < 85 THEN 'lentilles'
         WHEN p < 95 THEN 'osteopathie' ELSE 'chambre-particuliere' END AS acte,
    CASE WHEN p < 35 THEN 30 + 5 * (v % 2) WHEN p < 55 THEN 30 + 10 * (v % 7)
         WHEN p < 65 THEN 29 + 10 * (v % 4) WHEN p < 70 THEN 450 + 50 * (v % 9)
         WHEN p < 80 THEN 150 + 50 * (v % 11) WHEN p < 85 THEN 90 + 20 * (v % 9)
         WHEN p < 95 THEN 55 + 5 * (v % 5) ELSE 70 + 10 * (v % 6) END::numeric AS depense
  FROM tirages
  UNION ALL
  SELECT 18204, d::date, a, m::numeric FROM (VALUES
    ('2026-02-12', 'consultation-specialiste', 60),
    ('2026-09-03', 'detartrage', 29),
    ('2026-10-07', 'consultation-generaliste', 30),
    ('2026-11-24', 'lunettes', 420)
  ) AS anne (d, a, m)
)
INSERT INTO remboursements (adherent, acte, date_soins, montant_depense, part_secu, part_orvanne, statut)
SELECT s.adherent, s.acte, s.date_soins, s.depense,
  round(coalesce(a.base_remboursement * a.taux_secu / 100.0, 0), 2),
  round(CASE WHEN g.forfait IS NOT NULL THEN least(s.depense, g.forfait)
             ELSE greatest(0, least(s.depense, a.base_remboursement * g.taux_base / 100.0)
                              - a.base_remboursement * a.taux_secu / 100.0) END, 2),
  CASE WHEN s.date_soins > date '2026-11-20' THEN 'en cours' ELSE 'payé' END
FROM soins AS s
JOIN contrats AS c ON c.adherent = s.adherent
JOIN actes AS a ON a.code = s.acte
JOIN garanties AS g ON g.formule = c.formule AND g.acte = s.acte
ORDER BY s.date_soins, s.adherent;

ANALYZE;
