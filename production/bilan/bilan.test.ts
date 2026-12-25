// npm test : le calcul refait sur des nombres simples, puis les refus.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { calculer, verifier, type Hypotheses } from "./bilan.ts";

const lire = (): Hypotheses => JSON.parse(readFileSync(new URL("hypotheses.json", import.meta.url), "utf8"));
const proche = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} au lieu de ${b}`);

test("le fichier livré est complet", () => assert.deepEqual(verifier(lire()), []));

test("le serveur loué : douze loyers, et le minimum du support", () => {
  proche(calculer(lire()).totaux[0], 12 * 540 + 12 * 250);
  proche(calculer(lire()).totaux[1], 12 * 3880 * 1.1);
});

test("la carte achetée : la TVA retirée, puis le prix étalé", () => {
  const h = lire();
  h.carte96Go.valeur = 12_000;
  h.anneesAmortissement.valeur = 5;
  proche(calculer(h).lignes[0].montants[2] as number, 2_000);
});

test("doubler les courriers ne change que la colonne en ligne", () => {
  const avant = calculer(lire()), h = lire();
  h.courriersParNuit.valeur = 4000;
  const apres = calculer(h);
  assert.deepEqual(apres.totaux.slice(0, 3), avant.totaux.slice(0, 3));
  proche(apres.lignes[5].montants[3] as number, 2 * (avant.lignes[5].montants[3] as number));
  proche(apres.parCourrier[0], avant.parCourrier[0] / 2);
});

test("un prix à demander ne vaut pas zéro : le total le signale", () => {
  const h = lire();
  assert.deepEqual(calculer(h).incomplets, [true, true, true, false]);
  h.secours = { valeur: 100, unite: "€ HT", origine: "prix lu", date: "2026-12-24", source: "essai" };
  assert.deepEqual(calculer(h).incomplets, [false, false, true, false]);
});

test("sans date, sans source ou sans HT ni TTC, le fichier est refusé", () => {
  const h = lire();
  h.loyer24Go = { valeur: 540, unite: "€", origine: "prix lu", date: "", source: "" };
  assert.equal(verifier(h).length, 3);
});
