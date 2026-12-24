// Envoie huit questions en même temps à un serveur de modèle, et montre l'avancée de chaque réponse.
//   node ensemble.mjs ollama
//   node ensemble.mjs vllm        (le jeton du serveur est lu dans VLLM_API_KEY)
//   node ensemble.mjs vllm 1      (une seule question)
const SERVEURS = {
  ollama: { adresse: "http://localhost:11434/v1", modele: "ministral-3:8b" },
  vllm: { adresse: "http://localhost:8000/v1", modele: "ministral-3-8b", jeton: process.env.VLLM_API_KEY },
};
const QUESTIONS = [
  ["Ticket modérateur", "Qu'est-ce qu'un ticket modérateur ?"],
  ["Télétransmission", "Comment fonctionne la télétransmission ?"],
  ["Tiers payant", "À quoi sert une carte de tiers payant ?"],
  ["Dépassement", "Qu'est-ce qu'un dépassement d'honoraires ?"],
  ["Forfait journalier", "Que couvre un forfait journalier hospitalier ?"],
  ["Délai de carence", "Qu'est-ce qu'un délai de carence ?"],
  ["Devis dentaire", "À quoi sert un devis dentaire ?"],
  ["Base de remboursement", "Qu'est-ce qu'une base de remboursement ?"],
];
const JETONS_MAX = 200;

const serveur = SERVEURS[process.argv[2]];
if (!serveur) throw new Error("Usage : node ensemble.mjs ollama|vllm [nombre de questions]");
const reponses = QUESTIONS.slice(0, Number(process.argv[3] ?? 8)).map(([titre, question]) => ({ titre, question, jetons: 0 }));

const depart = performance.now();
const secondes = () => (performance.now() - depart) / 1000;
const enTexte = (s) => `${s.toFixed(1).replace(".", ",").padStart(6)} s`;

async function demander(reponse) {
  const r = await fetch(`${serveur.adresse}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${serveur.jeton ?? "aucun"}` },
    body: JSON.stringify({
      model: serveur.modele,
      messages: [
        { role: "system", content: "Vous répondez en français, simplement." },
        { role: "user", content: `${reponse.question} Répondez en six phrases.` },
      ],
      temperature: 0,
      max_completion_tokens: JETONS_MAX,
      stream: true,
    }),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  let reste = "";
  for await (const bout of r.body.pipeThrough(new TextDecoderStream())) {
    const lignes = (reste + bout).split("\n");
    reste = lignes.pop();
    for (const ligne of lignes) {
      if (!ligne.startsWith("data: ") || ligne.includes("[DONE]")) continue;
      if (!JSON.parse(ligne.slice(6)).choices?.[0]?.delta?.content) continue;
      reponse.premierMot ??= secondes();
      reponse.jetons += 1;
    }
  }
  reponse.fin = secondes();
}

function ligne({ titre, jetons, premierMot, fin }) {
  const pleins = Math.min(20, Math.ceil((jetons / JETONS_MAX) * 20));
  const barre = "█".repeat(pleins) + "░".repeat(20 - pleins);
  const etat = fin ? "finie" : premierMot ? "écrit" : "attend";
  const temps = (premierMot ? `   1er mot ${enTexte(premierMot)}` : "") + (fin ? `   fin ${enTexte(fin)}` : "");
  return `${titre.padEnd(22)} ${barre}  ${etat.padEnd(6)}${temps}`;
}

function afficher(remonter = true) {
  const debut = remonter ? `\x1b[${reponses.length}A` : "";
  process.stdout.write(debut + reponses.map((r) => `${ligne(r)}\x1b[K\n`).join(""));
}

afficher(false);
const horloge = setInterval(afficher, 100);
try {
  await Promise.all(reponses.map(demander));
} finally {
  clearInterval(horloge);
}
afficher();
console.log(`\nTout est fini en ${enTexte(secondes()).trim()}`);
