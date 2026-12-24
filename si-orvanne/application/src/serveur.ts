// L’application des conseillers : chercher un adhérent, ouvrir sa fiche, interroger l’assistant sur ce dossier.
// Son journal ne porte ni nom, ni numéro de dossier, ni question ; la trace des accès est un fichier à part.
import fs from "node:fs/promises";

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { html } from "hono/html";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import * as z from "zod";

import { chercher, dossierDe, remboursementsDe } from "./si.ts";

const CONSEILLER = process.env.APPLICATION_CONSEILLER;
if (!CONSEILLER) throw new Error("APPLICATION_CONSEILLER manque : qui utilise l’application ?");
const PORT = Number(process.env.PORT ?? 3000);
const { ASSISTANT_URL, ASSISTANT_JETON } = process.env; // sans elles, la fiche s’affiche sans panneau

const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const jour = (d: string) => d.split("-").reverse().join("/");
const groupe = (n: number) => n.toLocaleString("fr-FR");

/** La trace des accès : qui a lu quel dossier. Un fichier à part, jamais la sortie du service. */
const tracer = (dossier: number) =>
  fs.appendFile("traces/acces.jsonl", `${JSON.stringify({ date: new Date().toISOString(), conseiller: CONSEILLER, dossier })}\n`);

const page = (titre: string, corps: unknown) => html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>${titre}</title>
<link rel="stylesheet" href="/application.css"><link rel="stylesheet" href="/assistant.css"></head>
<body><header><a href="/">Application des conseillers</a><span class="qui">${CONSEILLER}</span></header>
<main>${corps}</main></body></html>`;

const recherche = (nom = "") => html`<form class="recherche" action="/" method="get" role="search">
<label for="nom">Nom ou numéro de l’adhérent</label><input id="nom" name="nom" value="${nom}" autocomplete="off"><button>Chercher</button></form>`;

/** Les motifs d’un avis « À revoir » : une liste fermée, qui se compte. */
const MOTIFS = {
  fausse: "Réponse fausse",
  source: "Source manquante ou fausse",
  incomplete: "Réponse incomplète",
  "hors-sujet": "Réponse hors sujet",
  dossier: "Données du dossier fausses",
};

/** Le panneau de l’assistant : la région des échanges et la zone d’état sont là dès le départ, vides. */
const panneau = () => html`<section class="assistant" aria-labelledby="titre-assistant">
<h2 id="titre-assistant">Assistant</h2>
<div id="echanges" role="log" aria-live="polite" aria-labelledby="titre-assistant"></div>
<p id="etat" role="status"></p>
<form id="poser" method="post">
<label for="question">Votre question sur ce dossier</label>
<textarea id="question" name="question" rows="2" maxlength="500" required></textarea>
<div class="boutons"><button id="arreter" type="button" disabled>Arrêter</button><button id="envoyer">Envoyer</button></div>
</form>
</section>
<template id="motifs"><form class="motifs">
<fieldset><legend>Qu’est-ce qui ne va pas ?</legend>
${Object.entries(MOTIFS).map(([cle, libelle]) => html`<label><input type="checkbox" name="motifs" value="${cle}"> ${libelle}</label>`)}</fieldset>
<label>Commentaire (facultatif) <textarea name="commentaire" rows="2" maxlength="300"></textarea></label>
<p>L’échange est déjà joint : n’y recopiez ni nom ni donnée de santé.</p>
<button>Enregistrer le retour</button>
</form></template>
<script type="module" src="/assistant.js"></script>`;

const app = new Hono();

app.use(secureHeaders({
  contentSecurityPolicy: { defaultSrc: ["'self'"], connectSrc: ["'self'"], imgSrc: ["'self'"] },
}));
app.use(csrf()); // un envoi venu d’une page d’un autre site est refusé

for (const [nom, type] of [["application.css", "text/css"], ["assistant.css", "text/css"], ["assistant.js", "text/javascript"]]) {
  const corps = await fs.readFile(new URL(`../public/${nom}`, import.meta.url), "utf8");
  app.get(`/${nom}`, (c) => c.body(corps, 200, { "content-type": `${type}; charset=utf-8` }));
}

app.get("/", async (c) => {
  const nom = c.req.query("nom")?.trim() ?? "";
  // Un numéro ouvre le dossier. Le SI rend au plus vingt adhérents par nom : un nom répandu n’y mène pas toujours.
  const numero = nom.replace(/\s/g, ""); // « 18 204 », comme sur la fiche
  if (/^[0-9]{1,9}$/.test(numero)) return c.redirect(`/adherents/${numero}`);
  const trouves = nom ? await chercher(nom) : [];
  return c.html(page("Chercher un adhérent", html`<h1>Chercher un adhérent</h1>${recherche(nom)}
${nom ? html`<table><thead><tr><th>Dossier</th><th>Adhérent</th><th>Ville</th></tr></thead><tbody>${trouves.map((a) => html`<tr>
<td><a href="/adherents/${a.numero}">n° ${groupe(a.numero)}</a></td><td>${a.civilite} ${a.prenom} ${a.nom}</td><td>${a.ville}</td></tr>`)}</tbody></table>
${trouves.length ? "" : html`<p>Aucun adhérent de ce nom.</p>`}` : ""}`));
});

app.get("/adherents/:n{[0-9]+}", async (c) => {
  const numero = Number(c.req.param("n"));
  const dossier = await dossierDe(numero);
  if (!dossier) return c.html(page("Dossier introuvable", html`<h1>Aucun adhérent n° ${groupe(numero)}</h1>`), 404);
  await tracer(numero);
  const soins = await remboursementsDe(numero);
  const { contrat } = dossier;
  return c.html(page(`${dossier.prenom} ${dossier.nom}`, html`<div class="${ASSISTANT_URL ? "deux" : ""}">
<section class="fiche">
<h1>${dossier.civilite} ${dossier.prenom} ${dossier.nom} <span class="numero">n° ${groupe(numero)}</span></h1>
<dl><div><dt>Formule</dt><dd>${contrat.formule}</dd></div>
<div><dt>Contrat</dt><dd>${contrat.numero} <span class="statut ${contrat.statut === "actif" ? "actif" : "autre"}">${contrat.statut}</span></dd></div>
<div><dt>Adhérent depuis</dt><dd>${dossier.adherentDepuis.slice(0, 4)}</dd></div>
<div><dt>Date de naissance</dt><dd>${jour(dossier.dateNaissance)}</dd></div>
<div><dt>Ville</dt><dd>${dossier.codePostal} ${dossier.ville}</dd></div></dl>
<h2>Remboursements des douze derniers mois</h2>
<table><thead><tr><th>Date</th><th>Soin</th><th class="n">Dépense</th><th class="n">Sécurité sociale</th><th class="n">Orvanne</th><th>État</th></tr></thead>
<tbody>${soins.map((s) => html`<tr><td>${jour(s.dateSoins)}</td><td>${s.acte}</td><td class="n">${euros(s.depense)}</td><td class="n">${euros(s.partSecu)}</td>
<td class="n fort">${euros(s.partOrvanne)}</td><td><span class="statut ${s.statut === "payé" ? "actif" : "cours"}">${s.statut}</span></td></tr>`)}</tbody></table>
${soins.length ? "" : html`<p>Aucun remboursement.</p>`}
</section>
${ASSISTANT_URL ? panneau() : ""}
</div>`));
});

// Le relais : le navigateur n’envoie que la question ; le numéro du dossier vient de l’adresse, ajouté ici.
const Envoi = z.strictObject({ question: z.string().trim().min(1).max(500) });
app.post("/adherents/:n{[0-9]+}/assistant", bodyLimit({ maxSize: 16 * 1024 }), async (c) => {
  const envoi = Envoi.safeParse(await c.req.json().catch(() => null));
  if (!envoi.success) return c.json({ erreur: "Écrivez une question de 500 caractères au plus." }, 400);
  const adherent = Number(c.req.param("n"));
  await tracer(adherent); // l’assistant lit ce dossier pour le conseiller
  const reponse = await fetch(`${ASSISTANT_URL}/questions`, {
    method: "POST",
    headers: { authorization: `Bearer ${ASSISTANT_JETON}`, "content-type": "application/json" },
    body: JSON.stringify({ conseiller: CONSEILLER, adherent, question: envoi.data.question }),
    signal: c.req.raw.signal, // le conseiller arrête, ou ferme la page : l’assistant s’arrête aussi
  }).catch(() => null); // l’API ne répond pas : fetch lève, et le relais rend un 502
  if (!reponse?.ok) {
    console.error(`application : assistant ${reponse?.status ?? "injoignable"}`);
    return c.json({ erreur: "L’assistant ne peut pas répondre pour le moment." }, 502);
  }
  return new Response(reponse.body, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache" } });
});

// L’avis sur une réponse : même relais. La page envoie l’avis ; le conseiller et le dossier s’ajoutent ici.
const Avis = z.strictObject({ avis: z.string(), motifs: z.array(z.string()).optional(), commentaire: z.string().optional() });
app.put("/adherents/:n{[0-9]+}/retours/:echange{[0-9a-f-]{36}}", bodyLimit({ maxSize: 16 * 1024 }), async (c) => {
  const envoi = Avis.safeParse(await c.req.json().catch(() => null));
  if (!envoi.success) return c.json({ erreur: "Choisissez un avis." }, 400);
  const reponse = await fetch(`${ASSISTANT_URL}/echanges/${c.req.param("echange")}/retour`, {
    method: "PUT",
    headers: { authorization: `Bearer ${ASSISTANT_JETON}`, "content-type": "application/json" },
    body: JSON.stringify({ ...envoi.data, conseiller: CONSEILLER, adherent: Number(c.req.param("n")) }),
  }).catch(() => null);
  if (reponse?.ok) return c.body(null, 204);
  console.error(`application : retour ${reponse?.status ?? "injoignable"}`);
  return c.json({ erreur: "Le retour n’a pas pu être enregistré." }, 502);
});

app.onError((erreur, c) => {
  if (erreur instanceof HTTPException) return erreur.getResponse(); // un refus de Hono (403, 413) garde son statut
  console.error(`application : ${erreur.name}`);
  return c.html(page("Erreur", html`<p>La page n’a pas pu s’afficher. Réessayez, ou prévenez l’équipe.</p>`), 500);
});

const serveur = serve({ fetch: app.fetch, port: PORT }, () => console.log(`Application des conseillers prête : port ${PORT} (conseiller ${CONSEILLER}).`));
for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, () => serveur.close(() => process.exit(0)));
