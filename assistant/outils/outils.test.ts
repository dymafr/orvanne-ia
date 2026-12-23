// Les contrôles faits avant toute lecture : ni modèle, ni SI.
//   node --env-file=.env --test outils/outils.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { dossierAdherent } from "./dossier.ts";
import { OUTILS } from "./index.ts";
import { remboursementsAdherent } from "./remboursements.ts";

const contexte = { dossierOuvert: 18204, passages: [] };
const appeler = (outil: typeof dossierAdherent, args: unknown) => outil.executer(JSON.stringify(args), contexte);

test("une catégorie hors de la liste est refusée", async () => {
  const { statut, texte } = await appeler(remboursementsAdherent, { numero: 18204, categorie: "lunettes" });
  assert.equal(statut, "arguments");
  assert.match(texte, /^Arguments refusés : categorie/);
});

test("le 31 février est refusé", async () => {
  const { texte } = await appeler(remboursementsAdherent, { numero: 18204, depuis: "2026-02-31" });
  assert.match(texte, /date impossible/);
});

test("un paramètre inventé est refusé", async () => {
  assert.equal((await appeler(dossierAdherent, { numero: 18204, nom: "Laurent" })).statut, "arguments");
});

test("un autre dossier que celui ouvert est refusé", async () => {
  assert.equal((await appeler(dossierAdherent, { numero: 15144 })).statut, "refus");
});

test("chaque outil lit ou cherche, aucun n’écrit", () => {
  for (const { definition } of OUTILS) assert.match(definition.function.description ?? "", /^(Lit|Cherche) /);
});
