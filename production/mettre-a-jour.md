# Mettre à jour la plateforme

Une fois par mois, à date fixe. Une correction de sécurité qui nous touche n’attend pas le rendez-vous : elle suit les mêmes étapes,
le jour même. Un seul changement à la fois.

## 1. Lire

- [ ] Les notes de **chaque** version traversée, pas seulement de la dernière.
- [ ] Trois mots à chercher : ce qui casse (*breaking*, *action required*), la sécurité (*security*), ce qui va partir (*deprecated*).
- [ ] Version publiée depuis au moins sept jours, sauf correction de sécurité ; empreinte et signature (`images.md`).

## 2. Sauvegarder

- [ ] `bash production/sauvegarder.sh tout`
- [ ] Une copie des fichiers sur une autre machine, sur un disque chiffré.
- [ ] L’ancienne image reste sur la machine, et sa ligne dans Git.

## 3. Essayer à côté

- [ ] Sur une autre machine, avec des données fictives.
- [ ] `bash production/controler.sh` avant, puis après.
- [ ] Le retour arrière aussi : `restaurer.sh`, l’ancienne image, `controler.sh`.

## 4. Comparer (moteur ou modèle)

- [ ] Les cinquante courriers sur l’ancien moteur, puis sur le nouveau, même machine, rien d’autre en route.
- [ ] La règle, écrite avant de lancer :
  - aucune fiche entière de moins, ou bien chaque fiche perdue est relue et expliquée ;
  - aucun montant ni numéro d’adhérent faux de plus ;
  - la durée médiane d’une fiche n’augmente pas de plus d’un dixième.

## 5. Basculer

- [ ] Le matin, jamais avant la nuit des courriers.
- [ ] `bash production/sauvegarder.sh passerelle`, juste avant.
- [ ] Une seule ligne change dans Compose (puis la même version dans `images.md` et `passerelle/README.md`), puis `docker compose up -d --no-deps --wait passerelle`.
- [ ] `controler.sh`, puis une heure devant le tableau de bord. Un panneau vide compte comme une panne.

## 6. Revenir, s’il le faut

L’image **et** la base, ensemble :

1. l’ancienne ligne dans `compose.yaml` ;
2. `bash production/restaurer.sh production/sauvegardes/<fichier>.dump` ;
3. `docker compose up -d --no-deps --wait passerelle` ;
4. `bash production/controler.sh`.

Ce qui a été écrit depuis la sauvegarde est perdu : les clés créées et le journal des appels.

## Ce qui ne change jamais

- `LITELLM_SALT_KEY` : elle chiffre les identifiants gardés en base. Changée, ils deviennent illisibles.
- PostgreSQL ne saute pas de version majeure en changeant d’image : ses fichiers ne se relisent pas. On sauvegarde, on crée un volume
  neuf, on restaure.

## Le calendrier

| Quoi | Quand |
| --- | --- |
| Avis de sécurité | chaque semaine |
| LiteLLM, Ollama, llama-server, vLLM | chaque mois |
| Prometheus, Grafana, Caddy, PostgreSQL (mineure) | chaque mois, après la passerelle |
| PostgreSQL (majeure) | une fois par an au plus, un jour prévu pour cela |
| Une restauration d’essai | chaque mois |
