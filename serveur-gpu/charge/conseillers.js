// Des conseillers qui interrogent l’assistant au même moment, à travers la passerelle d’essai.
//   docker compose run --rm k6 run --quiet --vus 20 --duration 60s conseillers.js
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";

const dureeVllm = new Trend("duree_vllm", true); // les réponses de vLLM seulement
const secours = new Counter("reponses_du_secours");

// Les objectifs, écrits avant de mesurer.
export const options = {
  thresholds: {
    duree_vllm: ["p(95)<15000"], // 95 réponses sur 100, entières, en moins de quinze secondes
    reponses_du_secours: ["count==0"], // vLLM a tout servi lui-même
    http_req_failed: ["rate<0.01"], // moins d’une erreur sur cent
  },
};

// Une demande de la taille des vraies : des passages des garanties, puis la question du conseiller.
const PASSAGES = ["tiers-payant", "delais-de-remboursement", "hospitalisation", "pieces-justificatives", "devis-dentaire-et-optique"]
  .map((nom) => open(`../../documents/garanties/communes/${nom}.md`)).join("\n\n");
const QUESTIONS = [
  "L’adhérent a perdu sa carte de tiers payant. Que doit-il faire ?",
  "Sous combien de jours sera-t-il remboursé d’une consultation ?",
  "Quels papiers doit-il envoyer pour une hospitalisation ?",
  "Il veut un devis pour des lunettes. Comment s’y prend-il ?",
];

export default function () {
  // Le numéro du dossier vient en premier et change à chaque demande : le cache de vLLM ne peut pas resservir la suite.
  const contenu = `Dossier ${__VU}-${__ITER}\n\n${PASSAGES}\n\nQuestion : ${QUESTIONS[__ITER % QUESTIONS.length]}`;
  const reponse = http.post(
    "http://passerelle-essai:4000/v1/chat/completions",
    JSON.stringify({
      model: "orvanne-texte",
      messages: [
        { role: "system", content: "Vous aidez un conseiller. Répondez en trois phrases, d’après les passages fournis." },
        { role: "user", content: contenu },
      ],
      max_completion_tokens: 150,
    }),
    { headers: { Authorization: `Bearer ${__ENV.CLE_ESSAI}`, "Content-Type": "application/json" }, timeout: "90s" },
  );
  check(reponse, { "réponse 200": (r) => r.status === 200 });

  const parLeSecours = Number(reponse.headers["X-Litellm-Attempted-Fallbacks"]) > 0;
  secours.add(parLeSecours ? 1 : 0);
  if (reponse.status === 200 && !parLeSecours) dureeVllm.add(reponse.timings.duration);

  sleep(1); // le conseiller lit, puis repose une question
}
