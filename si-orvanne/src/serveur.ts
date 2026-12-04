// L’API du SI d’Orvanne, en lecture seule, sur des données fictives.
import http from "node:http";

import { attendreLaBase, base, preparerLaBase } from "./base.ts";
import { repondre, type Reponse } from "./routes.ts";

const PORT = Number(process.env.PORT ?? 3000);

await attendreLaBase();
const adherents = await preparerLaBase();

const serveur = http.createServer(async (requete, reponse) => {
  const debut = Date.now();
  const url = new URL(requete.url ?? "/", "http://si");
  let resultat: Reponse;
  try {
    resultat = requete.method === "GET"
      ? await repondre(url)
      : { statut: 405, corps: { erreur: "Le SI de démonstration est en lecture seule." } };
  } catch (erreur) {
    console.error(erreur);
    resultat = { statut: 500, corps: { erreur: "Erreur interne du SI" } };
  }
  reponse.writeHead(resultat.statut, { "content-type": "application/json; charset=utf-8" });
  reponse.end(`${JSON.stringify(resultat.corps, null, 2)}\n`);
  console.log(`${requete.method} ${url.pathname}${url.search} ${resultat.statut} ${Date.now() - debut} ms`);
});

serveur.listen(PORT, () => {
  console.log(`SI d’Orvanne prêt : ${adherents.toLocaleString("fr-FR")} adhérents fictifs, port ${PORT}.`);
});

// docker compose stop envoie SIGTERM : on ferme proprement au lieu d’attendre l’arrêt forcé.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    serveur.close();
    base.end().finally(() => process.exit(0));
  });
}
