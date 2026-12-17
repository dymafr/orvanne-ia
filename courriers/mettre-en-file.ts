// Met en file les courriers reçus : une tâche par courrier, qui ne porte que son identifiant.
// Dans une seule transaction : les courriers passent à en_file et leurs tâches sont créées, ou rien du tout.
import { base } from "./base.ts";
import { FILE, boss, preparerFiles } from "./file.ts";

await boss.start();
await preparerFiles();
const client = await base.connect();
try {
  await client.query("BEGIN");
  const { rows } = await client.query<{ id: string }>("UPDATE courriers SET etat = 'en_file', en_file_le = now() WHERE etat = 'recu' RETURNING id");
  if (rows.length) {
    // db : pg-boss écrit les tâches par ce client, donc dans la même transaction.
    await boss.insert(FILE, rows.map(({ id }) => ({ data: { courrier: id } })), {
      db: { executeSql: (texte, valeurs) => client.query(texte, valeurs) },
    });
  }
  await client.query("COMMIT");
  console.log(`${rows.length} courriers mis en file.`);
} catch (erreur) {
  await client.query("ROLLBACK");
  throw erreur;
} finally {
  client.release();
  await boss.stop();
  await base.end();
}
