// Reçoit les alertes de Grafana et les écrit dans son journal, une ligne par alerte.
import http from "node:http";

const MOT = { firing: "DÉCLENCHÉE", resolved: "LEVÉE" };

http
  .createServer(async (requete, reponse) => {
    if (requete.method !== "POST" || requete.url !== "/alerte") return reponse.writeHead(404).end();
    let corps = "";
    for await (const morceau of requete) corps += morceau;
    try {
      for (const alerte of JSON.parse(corps).alerts) {
        const { summary = "", geste = "" } = alerte.annotations ?? {};
        console.log(`${new Date().toISOString()} ${MOT[alerte.status] ?? alerte.status} ${alerte.labels.alertname} : ${summary} Geste : ${geste}`);
      }
      reponse.writeHead(204).end();
    } catch {
      reponse.writeHead(400).end();
    }
  })
  .listen(8080, () => console.log("récepteur prêt"));
