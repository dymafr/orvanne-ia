// Les réglages de génération, envoyés avec chaque requête.
// Sans eux, le serveur prend ceux du modèle : pour Granite, une température de 1.
export const REGLAGES = {
  temperature: 0, // aucun hasard : le même courrier donne la même fiche
  max_tokens: 400, // une fiche complète en prend jusqu’à 260 : la limite coupe ce qui s’emballe
};
