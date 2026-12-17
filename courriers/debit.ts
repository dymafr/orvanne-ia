// Le débit de chaque passage. Un passage, ce sont les courriers mis en file ensemble :
// ils ont la même heure d’entrée dans la file (en_file_le).
import { base } from "./base.ts";

const { rows } = await base.query<{ passage: Date; lus: number; duree: number; mediane: number }>(`
  SELECT en_file_le AS passage,
         count(*)::int AS lus,
         extract(epoch FROM max(lu_le) - min(pris_le))::float AS duree,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM lu_le - pris_le))::float AS mediane
  FROM courriers
  WHERE en_file_le IS NOT NULL AND lu_le IS NOT NULL
  GROUP BY en_file_le
  ORDER BY en_file_le`);

const heure = new Intl.DateTimeFormat("fr-FR", { timeStyle: "medium" });
const n = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
for (const p of rows) {
  const parMinute = p.lus / (p.duree / 60);
  console.log(`Passage de ${heure.format(p.passage)} : ${p.lus} courriers en ${n.format(p.duree)} s, ` +
    `${n.format(parMinute)} par minute ; une fiche : ${n.format(p.mediane)} s (médiane)`);
}
await base.end();
