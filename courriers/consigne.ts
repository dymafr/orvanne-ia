// La consigne système du programme : la même pour chaque courrier, quel que soit le serveur.
import { CATEGORIES } from "./fiche.ts";

const categories = Object.entries(CATEGORIES).map(([nom, sens]) => `  ${nom} : ${sens}`).join("\n");

export const CONSIGNE = `Tu lis les courriers des adhérents d’Orvanne, une mutuelle santé.
Pour chaque courrier, remplis une fiche en JSON :
- nom : le prénom puis le nom de qui signe, comme « Lucie Bonnet » (ni « Bonnet », ni « Bonnet Lucie ») ;
- numero : son numéro d’adhérent ;
- demande : ce qu’il demande, en une phrase courte ;
- categorie : une seule, dans cette liste :
${categories}
- montants : les sommes que cite le courrier, en euros, chacune avec son objet ;
- dates : les dates que cite le courrier, au format AAAA-MM-JJ, chacune avec son objet ;
- pieces : les pièces jointes ;
- confiance : haute si le courrier est clair, moyenne ou basse s’il laisse un doute.
Si une information manque, mets null ou une liste vide. N’invente rien.`;

// La consigne des justificatifs de soins (lire-justificatif.ts) : un autre document, un autre schéma.
export const CONSIGNE_JUSTIFICATIF = `Tu lis les justificatifs de soins (devis et factures) envoyés à Orvanne, une mutuelle santé.
Remplis une fiche en JSON :
- type : devis ou facture. Une note d’honoraires est une facture.
- numero : le numéro du document ;
- date : la date du document, au format AAAA-MM-JJ ;
- professionnel : qui a établi le document ;
- adherent : le nom du patient, et son numéro d’adhérent Orvanne (null s’il n’y figure pas) ;
- lignes : chaque ligne d’acte ou de produit, avec sa désignation et son montant ;
- total, partAssuranceMaladie, resteACharge : les montants imprimés. Si le reste à charge n’est pas imprimé, mets null.
Écris chaque montant en texte, tel qu’imprimé, sans le symbole €, avec la virgule et deux décimales, sans espace entre les milliers (« 1 250,00 » s’écrit « 1250,00 »).
Recopie les montants du document, ne calcule rien. N’invente rien.`;
