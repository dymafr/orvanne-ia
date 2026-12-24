// L’API HTTP de l’assistant : une question par requête, la réponse en continu (SSE).
import { createHash, timingSafeEqual } from "node:crypto";

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { streamSSE } from "hono/streaming";
import OpenAI from "openai";
import * as z from "zod";

import { OutilsInjoignables, repondreParEtapes, type Suivi } from "./etapes.ts";

const JETON = process.env.ASSISTANT_JETON;
if (!JETON) throw new Error("Variable ASSISTANT_JETON absente : voir .env.example");
const PORT = Number(process.env.PORT ?? 3000);

const Question = z.strictObject({
  adherent: z.int().min(1).max(999999),
  question: z.string().trim().min(1).max(500),
});

// timingSafeEqual exige deux tampons de même longueur : on compare les empreintes.
const empreinte = (texte: string) => createHash("sha256").update(texte).digest();
const attendu = empreinte(`Bearer ${JETON}`);

/** Le journal : une ligne par requête, jamais la question, la réponse ni le numéro du dossier. */
const journaliser = (ligne: object) => console.log(JSON.stringify({ date: new Date().toISOString(), route: "/questions", ...ligne }));
/** Le nom d’une erreur : sa classe, jamais son message, qui peut porter une adresse ou un morceau de la question. */
const nomErreur = (erreur: unknown) => (erreur instanceof Error ? erreur.constructor.name : "Inconnue");
/** Ce que voit le conseiller : un code court, une phrase fixe. */
function erreurPour(erreur: unknown) {
  if (erreur instanceof OpenAI.OpenAIError) return { code: "modele", message: "Le modèle ne répond pas. Réessayez dans un instant." };
  if (erreur instanceof OutilsInjoignables) return { code: "mcp", message: "Le dossier ne peut pas être lu pour le moment. Réessayez dans un instant." };
  return { code: "interne", message: "La réponse n’a pas pu être préparée. Réessayez, ou prévenez l’équipe." };
}

const app = new Hono();

app.get("/sante", (c) => c.json({ statut: "ok" }));

app.use("/questions", async (c, next) => {
  await next();
  if (c.res.status !== 200) journaliser({ statut: c.res.status }); // un refus ; une réponse écrit sa ligne à la fin du flux
});
// Le jeton d’abord : le corps d’un inconnu n’est pas lu.
app.use("/questions", async (c, next) => {
  if (!timingSafeEqual(empreinte(c.req.header("authorization") ?? ""), attendu)) {
    return c.json({ erreur: "Jeton d’accès absent ou invalide." }, 401, { "www-authenticate": "Bearer" });
  }
  await next();
});
app.use("/questions", bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ erreur: "Question trop longue." }, 413) }));

app.post("/questions", async (c) => {
  const corps = Question.safeParse(await c.req.json().catch(() => null));
  if (!corps.success) return c.json({ erreur: "Envoyez un numéro d’adhérent et une question de 500 caractères au plus." }, 400);

  const debut = Date.now();
  const arret = new AbortController();
  const suivi: Suivi = { outils: [] };
  let issue = "";

  return streamSSE(c, async (flux) => {
    flux.onAbort(() => arret.abort()); // le client est parti : on arrête le modèle et l’outil en cours
    const envoyer = async (type: string, donnees: object) => {
      await flux.writeSSE({ event: type, data: JSON.stringify(donnees) });
    };
    try {
      issue = await repondreParEtapes({ ...corps.data, envoyer, suivi, signal: arret.signal });
    } catch (erreur) {
      if (arret.signal.aborted) issue = "arrete";
      else {
        issue = `erreur ${nomErreur(erreur)}`;
        // Le statut 200 est déjà parti : l’erreur devient un évènement, avec une phrase fixe.
        await envoyer("erreur", erreurPour(erreur));
      }
    } finally {
      journaliser({ statut: 200, issue, ...suivi, ms: Date.now() - debut });
    }
  });
});

app.onError((erreur, c) => {
  console.error(`assistant : ${nomErreur(erreur)}`);
  return c.json({ erreur: "Erreur interne." }, 500);
});

const serveur = serve({ fetch: app.fetch, port: PORT }, () => console.log(`API de l’assistant prête : port ${PORT}.`));
for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, () => serveur.close(() => process.exit(0)));
