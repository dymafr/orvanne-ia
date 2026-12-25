# bilan

Ce que coûte l’IA d’Orvanne sur un an, hors taxes.

| Fichier | Rôle |
| --- | --- |
| `hypotheses.json` | chaque chiffre, avec son origine, sa date et sa source |
| `bilan.ts` | le calcul, et le tableau |
| `bilan.test.ts` | le même calcul sur des nombres simples |
| `jetons.sql` | les jetons des dernières 24 heures, lus dans la base de la passerelle |

## Lancer le calcul

```bash
cd production/bilan
npm run bilan
```

`bilan.ts` refuse une ligne sans date ni source, et un prix qui ne dit pas « HT » ou « TTC ».
Un prix inconnu garde la valeur `null` et l’origine « à demander » : le total porte alors le signe « ≥ ».

## Relever les jetons d’une nuit

Depuis la racine du dépôt :

```bash
docker compose exec -T passerelle-base psql -U litellm -d litellm < production/bilan/jetons.sql
```

Divisez les jetons par le nombre d’appels, puis reportez les deux moyennes dans `hypotheses.json`.

## Les heures d’exploitation

À noter pendant un mois. Elles se présentent en heures, à côté du tableau.

| Tâche | Heures par mois | Qui |
| --- | --- | --- |
| Mettre à jour les images et les modèles | | |
| Traiter les alertes et les pannes | | |
| Gérer les clés, les comptes et les droits | | |
| Vérifier une sauvegarde | | |
| Repasser le jeu d’essai après un changement | | |
