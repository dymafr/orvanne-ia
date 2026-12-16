// Inscrit dans la base les courriers d’un dossier : un courrier par fichier, reconnu par son empreinte.
// Relancé, il n’ajoute rien : la contrainte UNIQUE sur l’empreinte écarte le doublon.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { base } from "./base.ts";

const dossier = process.argv[2] ?? "exemples/lot";
const fichiers = (await fs.readdir(dossier)).filter((f) => /\.(txt|pdf|png|jpe?g|webp)$/i.test(f)).sort();

let inscrits = 0;
for (const nom of fichiers) {
  const fichier = path.join(dossier, nom); // relatif au dossier courriers/, d’où se lancent les programmes
  const empreinte = createHash("sha256").update(await fs.readFile(fichier)).digest("hex");
  const { rowCount } = await base.query(
    "INSERT INTO courriers (fichier, empreinte) VALUES ($1, $2) ON CONFLICT (empreinte) DO NOTHING",
    [fichier, empreinte],
  );
  inscrits += rowCount ?? 0;
}
console.log(`${fichiers.length} fichiers, ${inscrits} courriers inscrits, ${fichiers.length - inscrits} déjà connus.`);
await base.end();
