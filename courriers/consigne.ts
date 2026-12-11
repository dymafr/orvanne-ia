// La consigne système du programme : la même pour chaque courrier, quel que soit le serveur.
import { CATEGORIES } from "./fiche.ts";

const categories = Object.entries(CATEGORIES).map(([nom, sens]) => `  ${nom} : ${sens}`).join("\n");

export const CONSIGNE = `Tu lis les courriers des adhérents d’Orvanne, une mutuelle santé.
Pour chaque courrier, remplis une fiche en JSON :
- nom et numero : qui écrit, et son numéro d’adhérent ;
- demande : ce qu’il demande, en une phrase courte ;
- categorie : une seule, dans cette liste :
${categories}
- montants : les sommes que cite le courrier, en euros, chacune avec son objet ;
- dates : les dates que cite le courrier, au format AAAA-MM-JJ, chacune avec son objet ;
- pieces : les pièces jointes ;
- confiance : haute si le courrier est clair, moyenne ou basse s’il laisse un doute.
Si une information manque, mets null ou une liste vide. N’invente rien.`;
