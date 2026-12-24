// Le panneau de l’assistant : envoyer la question, lire la réponse au fil de l’eau, l’afficher comme du texte.
// Du JavaScript servi tel quel : le navigateur n’efface pas les types.
const formulaire = document.querySelector("#poser");
const champ = document.querySelector("#question");
const envoyer = document.querySelector("#envoyer");
const arreter = document.querySelector("#arreter");
const echanges = document.querySelector("#echanges");
const etat = document.querySelector("#etat");
let annulation = null; // l’AbortController de la question en cours
let nombre = 0;

/** Crée un élément avec son texte. Jamais innerHTML : le texte du modèle reste du texte. */
function element(balise, classe = "", texte = "") {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  e.textContent = texte;
  return e;
}

/** Les évènements du flux. Un morceau reçu n’est pas un évènement : on garde un reste jusqu’à la ligne vide. */
async function* evenements(corps) {
  let reste = "";
  for await (const morceau of corps.pipeThrough(new TextDecoderStream())) {
    reste += morceau;
    const blocs = reste.split("\n\n");
    reste = blocs.pop(); // le dernier bloc n’est peut-être pas fini
    for (const bloc of blocs) {
      let type = "message", donnees = "";
      for (const ligne of bloc.split("\n")) {
        if (ligne.startsWith("event: ")) type = ligne.slice(7);
        if (ligne.startsWith("data: ")) donnees = ligne.slice(6);
      }
      if (donnees) yield { type, ...JSON.parse(donnees) };
    }
  }
}

/** Le texte du modèle, en nœuds : **gras**, et [2] ou [1, 3] en liens vers les sources vérifiées. Rien d’autre. */
function rendre(brut, fini, sources, id) {
  const morceaux = brut.split("**");
  // Pendant l’écriture, un gras ouvert s’affiche déjà en gras ; à la fin, un « ** » resté seul redevient du texte.
  if (fini && morceaux.length % 2 === 0) morceaux.push(morceaux.splice(-2).join("**"));
  return morceaux.flatMap((morceau, i) => {
    const noeuds = sources ? lierCitations(morceau, sources, id) : [morceau];
    if (i % 2 === 0) return noeuds;
    const gras = element("strong");
    gras.append(...noeuds);
    return [gras];
  });
}

/** Chaque numéro cité devient un lien vers sa source ; un numéro sans source vérifiée est signalé. */
function lierCitations(texte, sources, id) {
  const connues = new Set(sources.map((s) => s.numero));
  return texte.split(/\[(\d+(?:\s*,\s*\d+)*)\]/).flatMap((morceau, i) => {
    if (i % 2 === 0) return [morceau];
    const numeros = morceau.split(",").map((n) => {
      const numero = Number(n);
      if (!connues.has(numero)) return element("span", "introuvable", `${numero} : citation introuvable`);
      const lien = element("a", "citation", String(numero));
      lien.href = `#source-${id}-${numero}`;
      return lien;
    });
    return ["[", ...numeros.flatMap((n, k) => (k ? [", ", n] : [n])), "]"];
  });
}

function afficherSources(echange, sources, id) {
  if (!sources.length) return;
  const liste = element("ul", "sources");
  for (const s of sources) {
    const ligne = element("li", "", `[${s.numero}] ${s.source}`);
    ligne.id = `source-${id}-${s.numero}`;
    liste.append(ligne);
  }
  echange.append(element("h3", "", "Sources"), liste);
}

/** Les boutons d’avis, sous une réponse finie. Un second avis remplace le premier. */
function demanderAvis(id) {
  const zone = element("div", "avis");
  const boutons = { utile: element("button", "", "Utile"), "a-revoir": element("button", "", "À revoir") };
  const details = document.querySelector("#motifs").content.firstElementChild.cloneNode(true);
  details.hidden = true;
  const enregistrer = async (retour) => {
    const reponse = await fetch(`${location.pathname}/retours/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(retour), // l’avis seul : le serveur de l’application ajoute le conseiller et le dossier
    }).catch(() => null);
    etat.textContent = reponse?.ok ? "Retour enregistré" : "Le retour n’a pas pu être enregistré. Réessayez.";
    if (!reponse?.ok) return;
    for (const [avis, bouton] of Object.entries(boutons)) bouton.setAttribute("aria-pressed", String(avis === retour.avis));
    details.hidden = true;
  };
  for (const bouton of Object.values(boutons)) { bouton.type = "button"; bouton.setAttribute("aria-pressed", "false"); }
  boutons.utile.addEventListener("click", () => enregistrer({ avis: "utile" }));
  boutons["a-revoir"].addEventListener("click", () => { details.hidden = false; details.querySelector("input").focus(); });
  details.addEventListener("submit", (e) => {
    e.preventDefault();
    const champs = new FormData(details);
    const motifs = champs.getAll("motifs");
    if (!motifs.length) etat.textContent = "Choisissez au moins un motif.";
    else enregistrer({ avis: "a-revoir", motifs, commentaire: champs.get("commentaire") });
  });
  zone.append(...Object.values(boutons), details);
  return zone;
}

async function poser(question) {
  const id = (nombre += 1);
  const echange = element("article", "echange");
  const outils = element("ul", "outils");
  const texte = element("p", "reponse");
  echange.append(element("p", "question", question), outils, texte);
  echange.setAttribute("aria-busy", "true"); // la réponse s’écrit : à annoncer une fois finie
  echanges.append(echange);
  etat.textContent = "En attente du modèle…";
  annulation = new AbortController();
  let brut = ""; // la réponse telle que le modèle l’écrit
  let sources = null; // les sources vérifiées, envoyées après le texte
  let conclusion = null; // ce que dira la zone d’état, une fois le flux fermé
  try {
    const reponse = await fetch(`${location.pathname}/assistant`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }), // la question seule : le serveur de l’application ajoute le dossier
      signal: annulation.signal,
    });
    if (!reponse.ok) throw new Error(`statut ${reponse.status}`);
    for await (const e of evenements(reponse.body)) {
      if (e.type === "outil") {
        brut = ""; // un texte écrit avant un appel d’outil n’était pas la réponse
        texte.replaceChildren();
        if (!e.libelle) continue; // un appel refusé par le code : rien n’a été lu
        const libelle = e.categorie ? `${e.libelle} : ${e.categorie}` : e.libelle;
        outils.append(e.ok === false ? element("li", "echec", `${libelle}, sans réponse`) : element("li", "", libelle));
        etat.textContent = "Réponse en préparation…";
      } else if (e.type === "texte") {
        brut += e.morceau;
        texte.replaceChildren(...rendre(brut, false));
      } else if (e.type === "sources") {
        sources = e.sources;
        afficherSources(echange, sources, id);
      } else if (e.type === "signalement") {
        echange.append(element("p", "signalement", e.message));
      } else if (e.type === "fin") {
        conclusion = e.raison === "reponse" ? "Réponse terminée" : "Réponse incomplète";
        if (e.message) echange.append(element("p", "erreur", e.message)); // une limite atteinte : la phrase de l’API
        if (e.echange) echange.append(demanderAvis(e.echange));
      } else if (e.type === "erreur") {
        conclusion = "Réponse interrompue";
        echange.append(element("p", "erreur", e.message));
      }
      echanges.scrollTop = echanges.scrollHeight;
    }
    if (!conclusion) throw new Error("flux coupé");
  } catch {
    const arretee = annulation.signal.aborted;
    if (!arretee) echange.append(element("p", "erreur", "La réponse n’est pas arrivée jusqu’au bout. Reposez votre question."));
    conclusion = arretee ? "Réponse arrêtée" : "Réponse interrompue";
  } finally {
    texte.replaceChildren(...rendre(brut, true, sources, id));
    etat.textContent = conclusion;
    echange.setAttribute("aria-busy", "false");
    annulation = null;
    envoyer.disabled = false;
    arreter.disabled = true;
  }
}

formulaire.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  const question = champ.value.trim();
  if (!question || annulation) return;
  champ.value = "";
  envoyer.disabled = true;
  arreter.disabled = false;
  champ.focus(); // le focus reste dans le champ
  poser(question);
});
arreter.addEventListener("click", () => {
  annulation?.abort();
  champ.focus();
});
champ.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); formulaire.requestSubmit(); }
});
