// L’écran de relecture : la file des courriers à relire, et pour chacun le document à côté de sa fiche.
// Un serveur Hono : des pages HTML écrites ici, des formulaires envoyés en POST, aucun code dans le navigateur.
// Il n’écoute que sur l’adresse locale du poste ; le gestionnaire qui relit est nommé dans .env.
// Son journal ne porte que des noms d’erreur : rien du courrier.
import fs from "node:fs/promises";
import path from "node:path";

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { html } from "hono/html";
import * as z from "zod";

import { base } from "./base.ts";
import type { Doute } from "./controle.ts";
import { CATEGORIES, Fiche } from "./fiche.ts";
import { nomErreur } from "./journal.ts";

z.config(z.locales.fr()); // les messages de Zod en français, pour le gestionnaire

const GESTIONNAIRE = process.env.RELECTURE_GESTIONNAIRE;
if (!GESTIONNAIRE) throw new Error("RELECTURE_GESTIONNAIRE manque dans .env : qui relit ?");
const PORT = Number(process.env.RELECTURE_PORT ?? 3200);

/** La fiche du gestionnaire : le schéma de la fiche du modèle, sans la confiance, qui n’a plus de sens une fois relue. */
const FicheRelue = Fiche.omit({ confiance: true });

/** Un courrier à relire, tel que la base le rend. fiche vaut null quand le modèle n’a pas rendu de fiche valide. */
type Courrier = { id: string; fichier: string; recu_le: Date; categorie: string | null; motifs: string[]; doutes: Doute[] | null; fiche: Fiche | null };

/** Ce que contient le formulaire : du texte, champ par champ, tel que le gestionnaire l’a saisi. */
type Saisie = {
  nom: string; numero: string; demande: string; categorie: string;
  montants: { objet: string; euros: string }[]; dates: { objet: string; date: string }[]; pieces: string;
};

const LIBELLES: Record<string, string> = {
  "fiche-invalide": "fiche invalide", doute: "doute du contrôle", "sans-temoin": "image sans texte", "sans-numero": "sans numéro",
  echantillon: "échantillon contrôlé",
};
const TYPES: Record<string, string> = {
  ".txt": "text/plain; charset=utf-8", ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
};

const euros = (n: number) => n.toFixed(2).replace(".", ",");
const quand = (d: Date) => d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

/** La fiche du modèle, champ par champ, pour remplir le formulaire. */
function saisieDe(fiche: Fiche | null): Saisie {
  return {
    nom: fiche?.nom ?? "", numero: fiche?.numero ?? "", demande: fiche?.demande ?? "", categorie: fiche?.categorie ?? "autre",
    montants: (fiche?.montants ?? []).map((m) => ({ objet: m.objet, euros: euros(m.euros) })),
    dates: (fiche?.dates ?? []).map((d) => ({ objet: d.objet, date: d.date })),
    pieces: (fiche?.pieces ?? []).join("\n"),
  };
}

/** Le formulaire envoyé : un champ répété (une ligne de montant par exemple) arrive en liste. */
function saisieEnvoyee(corps: Record<string, string | File | (string | File)[]>): Saisie {
  const liste = (nom: string) => [corps[nom] ?? []].flat().map(String);
  const un = (nom: string) => liste(nom)[0] ?? "";
  // Deux champs répétés mis côte à côte, ligne par ligne ; une ligne laissée vide est ignorée.
  const lignes = (a: string[], b: string[]) => a.map((x, i) => [x.trim(), (b[i] ?? "").trim()]).filter(([x, y]) => x || y);
  return {
    nom: un("nom"), numero: un("numero"), demande: un("demande"), categorie: un("categorie"),
    montants: lignes(liste("montant-objet"), liste("montant-euros")).map(([objet, euros]) => ({ objet, euros })),
    dates: lignes(liste("date-objet"), liste("date-date")).map(([objet, date]) => ({ objet, date })),
    pieces: un("pieces"),
  };
}

/** La saisie mise en forme de fiche : le schéma de Zod dira ce qui ne va pas. « 80,00 » se lit 80. */
function ficheDe(s: Saisie) {
  return {
    nom: s.nom.trim(), numero: s.numero.trim() || null, demande: s.demande.trim(), categorie: s.categorie,
    montants: s.montants.map((m) => ({ objet: m.objet, euros: Number(m.euros.replace(/[\s  €]/g, "").replace(",", ".")) })),
    dates: s.dates.map((d) => ({ objet: d.objet, date: d.date })),
    pieces: s.pieces.split("\n").map((p) => p.trim()).filter(Boolean),
  };
}

const page = (titre: string, corps: unknown) => html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>${titre}</title><link rel="stylesheet" href="/relecture.css"></head>
<body><header><a href="/">Relecture des courriers</a><span class="qui">${GESTIONNAIRE}</span></header>
<main>${corps}</main></body></html>`;

const pastilles = (motifs: string[]) => html`<span class="motifs">${motifs.map((m) => html`<span class="motif">${LIBELLES[m] ?? m}</span>`)}</span>`;

/** Le document à gauche : le texte tel quel, l’image, ou le PDF dans le lecteur du navigateur. */
async function documentDe(c: Courrier) {
  const extension = path.extname(c.fichier).toLowerCase();
  const adresse = `/courriers/${c.id}/document`;
  if (extension === ".txt") return html`<pre class="lettre">${await fs.readFile(c.fichier, "utf8")}</pre>`;
  if (extension === ".pdf") return html`<iframe src="${adresse}" title="Document du courrier"></iframe>`;
  return html`<img src="${adresse}" alt="Document du courrier">`;
}

/** La fiche à relire : le document à gauche, la fiche modifiable à droite, motifs et doutes en tête. */
async function pageFiche(c: Courrier, s: Saisie, erreurs: string[] = []) {
  const montants = [...s.montants, { objet: "", euros: "" }]; // une ligne vide pour en ajouter un
  const dates = [...s.dates, { objet: "", date: "" }];
  return page(`Courrier n° ${c.id}`, html`<div class="relire">
<section class="document">${await documentDe(c)}</section>
<section class="fiche">
<h1>Courrier n° ${c.id} ${pastilles(c.motifs)}</h1>
${c.doutes?.length ? html`<ul class="doutes">${c.doutes.map((d) => html`<li>${d.message}</li>`)}</ul>` : ""}
${c.fiche ? "" : html`<p class="doutes">Le modèle n’a pas rendu de fiche valide : remplissez-la à partir du document.</p>`}
${erreurs.length ? html`<ul class="erreurs">${erreurs.map((e) => html`<li>${e}</li>`)}</ul>` : ""}
<form method="post" action="/courriers/${c.id}/corriger">
<div class="champs">
<label for="nom">Nom</label><input id="nom" name="nom" value="${s.nom}">
<label for="numero">Numéro</label><input id="numero" name="numero" value="${s.numero}" inputmode="numeric">
<label for="categorie">Catégorie</label><select id="categorie" name="categorie">${Object.keys(CATEGORIES).map(
    (k) => html`<option${k === s.categorie ? html` selected` : ""}>${k}</option>`,
  )}</select>
<label for="demande">Demande</label><textarea id="demande" name="demande" rows="2">${s.demande}</textarea>
<span class="titre">Montants</span><div class="lignes">${montants.map((m) => html`<div class="ligne">
<input name="montant-objet" value="${m.objet}" placeholder="objet"><input class="euros" name="montant-euros" value="${m.euros}" placeholder="euros" inputmode="decimal"><span>€</span></div>`)}</div>
<span class="titre">Dates</span><div class="lignes">${dates.map((d) => html`<div class="ligne">
<input name="date-objet" value="${d.objet}" placeholder="objet"><input type="date" name="date-date" value="${d.date}"></div>`)}</div>
<label for="pieces">Pièces</label><textarea id="pieces" name="pieces" rows="2">${s.pieces}</textarea>
</div>
<div class="boutons">
${c.fiche ? html`<button class="valider" formaction="/courriers/${c.id}/valider">Valider</button>` : ""}
<button class="corriger">Enregistrer la correction</button>
</div>
</form>
</section>
</div>`);
}

/** Un courrier qui attend encore sa relecture ; undefined s’il a déjà été relu, ou s’il n’existe pas. */
async function aRelire(id: string): Promise<Courrier | undefined> {
  const { rows } = await base.query<Courrier>(
    "SELECT id, fichier, recu_le, categorie, motifs, doutes, fiche FROM courriers WHERE id = $1 AND etat = 'a_relire'",
    [id],
  );
  return rows[0];
}

const css = await fs.readFile(new URL("./relecture.css", import.meta.url), "utf8");
const app = new Hono();

app.get("/relecture.css", (c) => c.body(css, 200, { "content-type": "text/css; charset=utf-8" }));

// La file de relecture : les courriers à relire, le plus ancien en tête.
app.get("/", async (c) => {
  const { rows } = await base.query<Courrier>(
    "SELECT id, fichier, recu_le, categorie, motifs FROM courriers WHERE etat = 'a_relire' ORDER BY recu_le, id",
  );
  return c.html(page("File de relecture", html`<h1>File de relecture <span class="nombre">${rows.length}</span></h1>
<table><thead><tr><th>Courrier</th><th>Reçu le</th><th>Document</th><th>Catégorie lue</th><th>Motifs</th></tr></thead>
<tbody>${rows.map((r) => html`<tr><td><a href="/courriers/${r.id}">n° ${r.id}</a></td><td>${quand(r.recu_le)}</td>
<td>${path.basename(r.fichier)}</td><td>${r.categorie ?? "aucune"}</td><td>${pastilles(r.motifs)}</td></tr>`)}</tbody></table>`));
});

app.get("/courriers/:id{[0-9]+}", async (c) => {
  const courrier = await aRelire(c.req.param("id"));
  if (!courrier) return c.redirect("/"); // déjà relu par un autre, ou absent
  return c.html(await pageFiche(courrier, saisieDe(courrier.fiche)));
});

// Le document du courrier : son chemin vient de la base, jamais de l’adresse demandée.
app.get("/courriers/:id{[0-9]+}/document", async (c) => {
  const { rows } = await base.query<{ fichier: string }>("SELECT fichier FROM courriers WHERE id = $1", [c.req.param("id")]);
  if (!rows[0]) return c.notFound();
  const type = TYPES[path.extname(rows[0].fichier).toLowerCase()] ?? "application/octet-stream";
  return c.body(await fs.readFile(rows[0].fichier), 200, { "content-type": type });
});

// Valider : la fiche du modèle est juste. AND etat = 'a_relire' : un second envoi ne change rien.
app.post("/courriers/:id{[0-9]+}/valider", async (c) => {
  await base.query(
    "UPDATE courriers SET etat = 'valide', relu_par = $2, relu_le = now() WHERE id = $1 AND etat = 'a_relire' AND fiche IS NOT NULL",
    [c.req.param("id"), GESTIONNAIRE],
  );
  return c.redirect("/", 303); // 303 : le navigateur revient à la file par un GET
});

// Corriger : la fiche du gestionnaire va dans fiche_corrigee ; celle du modèle reste dans fiche.
app.post("/courriers/:id{[0-9]+}/corriger", async (c) => {
  const id = c.req.param("id");
  const saisie = saisieEnvoyee(await c.req.parseBody({ all: true }));
  const resultat = FicheRelue.safeParse(ficheDe(saisie));
  if (!resultat.success) {
    const courrier = await aRelire(id);
    if (!courrier) return c.redirect("/", 303);
    const erreurs = resultat.error.issues.map((i) => `${i.path.map((p) => (typeof p === "number" ? p + 1 : String(p))).join(" ")} : ${i.message}`);
    return c.html(await pageFiche(courrier, saisie, erreurs), 400);
  }
  await base.query(
    "UPDATE courriers SET etat = 'corrige', fiche_corrigee = $2, relu_par = $3, relu_le = now() WHERE id = $1 AND etat = 'a_relire'",
    [id, resultat.data, GESTIONNAIRE],
  );
  return c.redirect("/", 303);
});

// Une erreur : un message simple à l’écran, son seul nom dans le journal, jamais une valeur du courrier.
app.onError((erreur, c) => {
  console.error(`relecture : ${nomErreur(erreur)}`);
  return c.html(page("Erreur", html`<p>La page n’a pas pu s’afficher. Réessayez, ou prévenez l’équipe.</p>`), 500);
});

serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, (info) => {
  console.log(`Relecture des courriers : http://${info.address}:${info.port} (gestionnaire ${GESTIONNAIRE}). Ctrl+C pour arrêter.`);
});
