// Les réglages de génération, envoyés avec chaque requête.
// Sans eux, le serveur prend ceux du modèle : pour Granite, une température de 1.
export const REGLAGES = {
  temperature: 0, // aucun hasard : le même courrier donne la même fiche
  max_completion_tokens: 600, // une fiche complète en prend jusqu’à 422 : la limite coupe ce qui s’emballe
};
