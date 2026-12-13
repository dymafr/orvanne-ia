# Règles d'annotation du jeu d'essai (écrites le 10/12/2026, avant la première fiche)

Contrat : la fiche de `courriers/fiche.ts` (`nom`, `numero` en texte de
chiffres ou `null`, `demande`, `categorie` parmi sept, `montants`, `dates`,
`pieces`, `confiance`). Chaque fiche attendue passe `Fiche.parse` de ce contrat.

Une fiche attendue décrit ce qu'un gestionnaire d'Orvanne écrirait en lisant le
courrier, sans rien deviner. Quand le courrier laisse deux lectures, la règle
ci-dessous tranche, et la fiche porte `confiance: "moyenne"`.

| Règle | Champ | Ce qu'on écrit |
| --- | --- | --- |
| R1 | `nom` | la personne qui signe (prénom et nom, sans civilité). Si elle signe d'une initiale, le nom complet donné plus haut dans le courrier. Un courrier écrit pour un tiers garde le nom de qui écrit. |
| R2 | `numero` | le numéro d'adhérent écrit dans le courrier, en chiffres, sans espace. Jamais un numéro de contrat, un code postal ni le numéro d'un autre adhérent cité. Aucun numéro d'adhérent écrit : `null` (on ne le déduit ni du nom, ni de la ville, ni d'un numéro de contrat). Un courrier écrit pour un tiers : le numéro du dossier concerné, seul numéro écrit. |
| R3 | `categorie` | la demande principale : l'objet du courrier s'il en a un, sinon la première demande. Une question de prise en charge avant des soins, devis joint ou non : `devis`. Un remboursement en retard ou contesté : `réclamation`. Un décès : `résiliation`. Coordonnées bancaires, changement de formule, attestation, carte, remerciements : `autre`. |
| R4 | `montants` | chaque somme en euros écrite dans le courrier, en chiffres ou en lettres, totaux compris ; ni pourcentage ni nombre de nuits. On compare l'ensemble des valeurs, pas l'`objet`. |
| R5 | `dates` | chaque date du calendrier citée (passée, future, naissance d'un bénéficiaire), au format AAAA-MM-JJ ; une période « du 3 au 6 » donne deux dates ; une date sans année prend l'année que le courrier impose. On compare l'ensemble des valeurs, pas l'`objet`. |
| R5 bis | `dates` facultatives | tolérées présentes ou absentes, si leur valeur est juste : la date du courrier lui-même (en tête ou sous la signature) ; une date relative qu'un calcul depuis la date du courrier rend exacte (« hier », « lundi dernier », « le mois prochain » = le 1er du mois) ; la date de naissance de l'adhérent donnée pour s'identifier. Elles sont dans `facultatives.dates` du fichier attendu, pas dans la fiche. |
| R5 ter | ce qui n'est pas une date | « à la fin du mois », « ce matin » ou « mardi dernier » dans un courrier sans date, « le mois dernier » : rien dans la fiche. |
| R6 | `pieces` | un élément par document envoyé avec le courrier (par exemple « ci-joint », « je joins », « pièce jointe », « je vous envoie le ticket », « je vous en renvoie une copie ») ; « les trois factures » donne trois éléments. Une pièce promise pour plus tard ne compte pas. On compare le nombre de pièces, pas leur libellé. |
| R7 | `demande` | une phrase courte. Texte libre : non comparé. |
| R8 | `confiance` | `haute` si le courrier est clair ; `moyenne` s'il manque le numéro, ou si une règle tranche un cas ambigu : courrier qui entre dans deux catégories de la liste, courrier écrit pour un tiers, deux demandes. Un courrier qui n'entre dans aucune des six premières catégories va dans `autre` en confiance haute ; `basse` si l'on ne peut savoir ni qui écrit ni ce qu'il demande (aucun cas dans le jeu). Relevée à côté de l'exactitude, jamais comptée comme un champ juste ou faux. |

Champs comparés par le script : `nom`, `numero`, `categorie`, `montants`,
`dates`, `pieces` (six champs). Une fiche est « juste » quand les six le sont.

Comparaisons :

- `nom` : sans accents, sans majuscules, sans civilité (M., Mme, Madame,
  Monsieur), espaces réduits ;
- `numero`, `categorie` : égalité stricte (`null` compris) ;
- `montants` : ensemble des valeurs arrondies au centime ;
- `dates` : ensemble des valeurs ; juste si chaque date attendue est présente
  et si chaque date en plus est une facultative ;
- `pieces` : nombre d'éléments.

Retouches après la seconde relecture (10/12/2026, avant toute sortie de modèle) :
R5 bis (date sous la signature), R6 (liste d'exemples, « envoyer » compte) et R8
(quand une catégorie est ambiguë) précisés ; une seule fiche changée, la
confiance du courrier 49 (`moyenne` devient `haute`), champ non comparé.
