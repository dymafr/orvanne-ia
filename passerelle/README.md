# passerelle

La passerelle IA d’Orvanne : LiteLLM, et sa base PostgreSQL. Deux services du
`compose.yaml` : `passerelle` et `passerelle-base`.

## Version

LiteLLM v1.115.0, fixée par l’empreinte de son image :

```
ghcr.io/berriai/litellm:v1.115.0@sha256:985c86adab944dc7d8dc88ff8a1b8d325c221b196c965ab1747f29eb5a33fc07
```

Jamais `latest`, `main-stable` ni `main-latest` : ces étiquettes changent
d’image sans prévenir.

## Les secrets, une seule fois

À la racine du dépôt, dans le fichier `.env` (jamais commité), avant toute
commande `docker compose` :

```bash
echo "LITELLM_MASTER_KEY=sk-$(openssl rand -hex 32)" >> .env
echo "LITELLM_SALT_KEY=sk-$(openssl rand -hex 32)" >> .env
echo "PASSERELLE_BASE_MOT_DE_PASSE=$(openssl rand -hex 32)" >> .env
echo "UI_PASSWORD=$(openssl rand -hex 32)" >> .env
```

S’il en manque un, ou s’il est vide, Compose s’arrête et le nomme. Cela vaut
pour toutes les commandes `docker compose` du dépôt, même pour les autres
services.

- `LITELLM_MASTER_KEY` : la clé d’administration. La passerelle refuse aussi une
  valeur d’exemple connue. Aucun programme ne la reçoit.
- `LITELLM_SALT_KEY` : chiffre les identifiants gardés dans la base. Ne la
  changez jamais : ils deviendraient illisibles.
- `PASSERELLE_BASE_MOT_DE_PASSE` : le mot de passe de la base. PostgreSQL le
  prend à la création du volume ; le changer ensuite dans `.env` ne suffit pas.
- `UI_PASSWORD` : le mot de passe de l’interface d’administration
  (utilisateur : `admin`).

## Lancer

```bash
docker compose up -d passerelle
curl http://localhost:4000/health/liveliness   # "I'm alive!"
curl http://localhost:4000/health/readiness    # {"status":"healthy","db":"connected"}
```

Au premier démarrage, la passerelle crée ses tables : comptez quelques dizaines
de secondes. L’interface d’administration est sur http://localhost:4000/ui

## Ce qui ne sort pas

- `LITELLM_LOCAL_MODEL_COST_MAP` : la passerelle lit les tarifs livrés dans
  l’image au lieu de les télécharger au démarrage.
- `LITELLM_TELEMETRY_DISABLED` : la télémétrie reste éteinte : personne ne peut
  plus l’allumer, même par l’API.
- `LITELLM_LOG: INFO` : jamais `DEBUG` avec de vraies données.

## Les modèles

Ils sont déclarés dans `config.yaml`. Les programmes ne connaissent que le nom
stable :

| Nom stable | Modèle | Serveur | Qui l’appelle |
| --- | --- | --- | --- |
| `orvanne-texte` | Ministral 3 8B | vLLM, `serveur-gpu/` | les courriers, l’assistant, le chat |
| `orvanne-texte-secours` | Granite 4.2 8B | `llama-server` | la passerelle, quand vLLM ne répond pas |
| `orvanne-embedding` | EmbeddingGemma 2 | `ollama` | l’assistant, les documents du chat |
| `orvanne-lettre` | Mistral Small 3.2 | un hébergeur, hors d’Orvanne | la lettre d’information |

- Préfixe `openai/` pour les trois modèles locaux : la requête part telle quelle.
- `api_base` se lit depuis le conteneur : un nom de service, jamais `localhost`.
- `api_key` est obligatoire, même pour Ollama, qui l’ignore. Une vraie clé
  s’écrit `os.environ/NOM`, et sa valeur reste dans `.env`.
- Le reranker reste joint directement par l’assistant.

Après chaque changement, relancez la passerelle, qui lit ce fichier au
démarrage :

```bash
docker compose up -d --force-recreate --wait passerelle
```

## Les équipes et leurs clés

`bash passerelle/equipes.sh` crée les équipes, ou les remet aux valeurs du script :
modèles, budget du mois, limite de la clé `assistant`. Il lui faut `curl` et `jq`.

| Équipe | Modèles autorisés | Clé | Application |
| --- | --- | --- | --- |
| `gestionnaires` | `orvanne-texte`, `orvanne-texte-secours` | `courriers` | les courriers |
| `conseillers` | `orvanne-texte`, `orvanne-texte-secours`, `orvanne-embedding` | `assistant` | l’assistant |
| `service-informatique` | `orvanne-texte`, `orvanne-texte-secours`, `orvanne-embedding` | `essais` | les essais de Claire |
| `communication` | `orvanne-texte`, `orvanne-texte-secours`, le groupe `peut-sortir` | `lettre` | la lettre d’information |
| `chat-documents` | `orvanne-embedding` | `chat-documents` | les documents du chat |

Le chat a une clé dans chaque équipe, limitée à `orvanne-texte` et à son secours :
`chat-gestionnaires`, `chat-conseillers`, `chat-service-informatique` et
`chat-communication`. Chacune s’arrête à 3 $ par mois.

- Une clé par application, créée comme **compte de service** : elle appartient à
  l’équipe, pas à une personne.
- Une clé sans liste de modèles prend celle de son équipe.
- Un modèle qui a un secours se donne avec son secours.
- La passerelle montre une clé une seule fois. Sa valeur va dans les `.env`, jamais
  ici ; celle de la clé `essais` reste dans une variable du terminal.

| Clé | Dans le `.env` de la racine | Dans le `.env` du programme |
| --- | --- | --- |
| `courriers` | `CLE_COURRIERS` | `courriers/.env`, `OPENAI_API_KEY` |
| `assistant` | `CLE_ASSISTANT` | `assistant/.env`, `OPENAI_API_KEY` |
| les clés du chat | `CLE_CHAT_…` | aucun : le chat ne tourne qu’en conteneur |
| `lettre` | aucun : la lettre se lance à la main | `passerelle/lettre/.env`, `OPENAI_API_KEY` |

Le premier sert au conteneur, le second au programme lancé à la main. La clé
maîtresse n’entre jamais dans un programme.

Remplacer une clé : renommer l’ancienne, en créer une nouvelle, changer les deux
`.env`, relancer l’application, la vérifier, bloquer l’ancienne, puis la
supprimer. Deux clés ne peuvent pas porter le même nom.

## Les prix, les budgets et les limites

- `config.yaml` donne à `orvanne-texte` et à son secours le prix de Mistral Small
  en ligne : un budget se lit « ce que l’équipe aurait dépensé chez un
  fournisseur ». Relevé en décembre 2026, à relire une fois par an.
- `orvanne-embedding` est écrit à 0 des deux côtés : il ne passe pas par les
  budgets.
- Les budgets repartent le 1er du mois à minuit, heure de Paris (`timezone`).

| Équipe | Budget du mois | Limite de débit |
| --- | --- | --- |
| `gestionnaires` | 20 $ | aucune |
| `conseillers` | 20 $ | clé `assistant` : 60 requêtes par minute |
| `service-informatique` | 5 $ | aucune |
| `communication` | 5 $ | aucune |
| `chat-documents` | aucun | aucune |

Budget atteint : la passerelle répond 422 jusqu’au mois suivant, ou jusqu’à un
budget relevé dans `equipes.sh`. Limite de débit atteinte : 429, avec l’en-tête
`retry-after`. Une limite se pose sur une clé ou une équipe, jamais sur le modèle.

## Quand un serveur ne répond pas

```bash
docker compose --profile serveur-equipe up -d --wait llama-server   # le secours
```

- **Qui réessaie** : la passerelle, une fois (`num_retries: 1`), sauf devant vLLM :
  `orvanne-texte` bascule tout de suite sur `orvanne-texte-secours`. Les programmes ne
  réessaient pas (`maxRetries: 0`). La file des courriers garde sa reprise,
  pour les pannes longues.
- **Une clé limitée** à certains modèles porte les deux noms, sinon le secours lui
  est refusé (erreur 500).
- **Qui a répondu** : l’en-tête `x-litellm-attempted-fallbacks`. Zéro, le modèle
  prévu ; un, le secours. `bash passerelle/qui-repond.sh` le montre. Ne lisez pas
  le champ `model` de la réponse.
- **Les délais** : `orvanne-texte` n’a que `timeout`. vLLM garde son modèle
  chargé : au-delà de 60 secondes sans aucune réponse, la demande part au secours.
  `stream_timeout` et `stream_ttft_timeout` restent pour les modèles qu’Ollama
  charge à la demande : remettez-les si `orvanne-texte` revient sur Ollama.
- **`orvanne-embedding` n’a pas de secours** : Ollama arrêté, l’assistant ne
  cherche plus. Un autre modèle donnerait d’autres vecteurs ; il faudrait le
  même, sur un second serveur.
- **Une réponse coupée en plein flux** n’est pas rattrapée : le programme reçoit
  une erreur.
- **Jamais de `rpm`** sur Ollama : la passerelle refuserait la seconde requête
  (429) et l’enverrait au secours, au lieu de la laisser attendre.
- **Jamais de secours en ligne**, ni de secours qui n’a pas passé le jeu d’essai.

`GET /health` envoie une vraie requête à chaque modèle, et les charge : à lancer
à la main. Pour savoir si la passerelle est prête, c’est `/health/readiness`.

## Ouvrir les traces

Langfuse, l’outil de traces, tourne en six services. Ils sont décrits dans
`traces.yaml`, que le `compose.yaml` du dépôt inclut.

| Service | Rôle |
| --- | --- |
| `traces-web` | l’interface et l’API |
| `traces-worker` | le traitement en arrière-plan |
| `traces-base` | PostgreSQL : organisations, projets, utilisateurs, clés |
| `traces-clickhouse` | ClickHouse : les traces |
| `traces-redis` | la file d’attente et le cache |
| `traces-minio` | le stockage objet : les événements bruts |

Une seule fois, avant toute commande `docker compose` :

```bash
bash passerelle/generer-secrets-traces.sh
```

Ensuite :

```bash
docker compose up -d traces-web traces-worker
curl http://localhost:3600/api/public/health   # {"status":"OK","version":"…"}
```

Ouvrez http://localhost:3600 et connectez-vous avec `claire@orvanne.invalid` et
le mot de passe `TRACES_CLAIRE_MOT_DE_PASSE` du `.env`.

### Nos écarts avec le compose officiel

- **Versions** : chaque image est fixée par son empreinte, sauf `postgres:19`,
  l’image des autres bases du dépôt. Les versions se lisent dans `traces.yaml`.
- **Ports** : un seul, `127.0.0.1:3600`. Si vous le changez, changez aussi
  `NEXTAUTH_URL`.
- **PostgreSQL 19** au lieu de 17, et **Redis 7.2**, la version conseillée pour
  cette version de Langfuse.
- **En moins** : la passerelle IA de Langfuse, les exports par lots, le
  redémarrage automatique.
- **Fermés** : la télémétrie et l’inscription libre.
- **Mémoire** : un plafond par service.

### Ce qui part vers Langfuse, et ce qui ne part pas

Une trace par demande, avec une génération par essai : modèle, jetons, coût,
durée, équipe, nom de la clé, message d’erreur. Jamais le texte des messages.

| Réglage | Où | Ce qu’il protège |
| --- | --- | --- |
| capture laissée à son défaut, `no_content` | rien à écrire | les traces |
| `turn_off_message_logging: true` | `config.yaml` | les traces, si la capture est rallumée |
| `store_prompts_in_spend_logs: false` | chaque équipe, `equipes.sh` | le journal des appels de la passerelle |
| `LITELLM_LOG: INFO` | `compose.yaml` | les journaux de Docker |

- Ces champs partent toujours : `user`, les étiquettes, le nom de trace,
  l’identifiant de session, le nom de la clé. Jamais un numéro de dossier ni un
  nom d’adhérent dedans.
- `LANGFUSE_HOST` doit rester écrit : sans lui, les traces partent vers le
  service en ligne de Langfuse, aux États-Unis.
- Jamais `allow_client_message_redaction_opt_out`, `log_raw_request_response`
  ni `LITELLM_LOG: DEBUG`.

Vérifier, après chaque mise à jour ou changement de réglage : envoyer un courrier
fictif avec un repère unique, une demande qui échoue avec le même repère, puis

```bash
bash passerelle/chercher-texte.sh orvanne-texte   # contrôle : doit trouver
bash passerelle/chercher-texte.sh ZIRCON-7Q4      # le repère : zéro partout
```

### À sauvegarder

Services arrêtés, les volumes `traces-base-donnees`, `traces-clickhouse-donnees`
et `traces-minio-donnees`, et le fichier `.env`, qui porte les secrets : sans lui,
Langfuse n’ouvre plus les volumes restaurés.
`docker compose down -v` efface tout, y compris les données des autres services.

## Ouvrir le chat

Open WebUI et sa base sont dans `chat.yaml`, inclus par le `compose.yaml` de la
racine. Leurs valeurs, une seule fois, dans le `.env` :

```bash
echo "CHAT_ADRESSE=http://localhost:3700" >> .env
echo "WEBUI_SECRET_KEY=$(openssl rand -hex 32)" >> .env
echo "WEBUI_ADMIN_PASSWORD=$(openssl rand -hex 32)" >> .env
echo "CHAT_BASE_MOT_DE_PASSE=$(openssl rand -hex 32)" >> .env
```

Puis, passerelle lancée et équipes créées :

```bash
bash passerelle/cles-chat.sh   # crée une clé par équipe et l’écrit dans le .env
docker compose up -d chat      # le chat et sa base
```

Le chat est sur http://localhost:3700, pour votre poste seulement. Le compte de
secours est `secours@orvanne.invalid`, son mot de passe est `WEBUI_ADMIN_PASSWORD`.

- Les réglages se changent dans `chat.yaml`, jamais à l’écran : un réglage changé
  à l’écran disparaît au redémarrage.
- Les `CLE_CHAT_…` sont les seules valeurs de `chat.yaml` sans `:?` : tant qu’elles
  manquent, Compose avertit et continue, car il faut lancer la passerelle pour les créer.
- Le nom et le logo d’Open WebUI restent en place : c’est sa licence.
- Le chat garde les conversations en clair dans sa base.

Les derniers appels reçus par la passerelle, clé par clé :

```bash
docker compose exec -T passerelle-base psql -U litellm -d litellm < passerelle/derniers-appels.sql
```

## Se connecter avec l’annuaire

Keycloak et sa base sont dans `chat.yaml`. Le domaine `orvanne` (le client
`chat`, les rôles, les groupes, quatre comptes d’essai) est décrit dans
`annuaire/orvanne-realm.json`, sans aucun secret. Les valeurs, une seule fois,
dans le `.env` :

```bash
echo "ANNUAIRE_ADRESSE=http://localhost:3800" >> .env
for nom in KC_BOOTSTRAP_ADMIN_PASSWORD ANNUAIRE_BASE_MOT_DE_PASSE CHAT_CLIENT_SECRET \
  CLAIRE_MOT_DE_PASSE SOPHIE_MOT_DE_PASSE KARIM_MOT_DE_PASSE LEA_MOT_DE_PASSE; do
  echo "$nom=$(openssl rand -hex 32)" >> .env
done
docker compose up -d --wait annuaire   # la première fois, comptez une minute
docker compose up -d chat              # relancé avec ses nouveaux réglages
```

- L’annuaire est sur http://localhost:3800, sa console sur `/admin` (utilisateur : `admin`).
- Le fichier du domaine n’est lu qu’une fois. Ensuite, un domaine déjà présent
  n’est plus importé : changez-le dans la console, et reportez-le dans le fichier.
- Le compte de secours se connecte sur http://localhost:3700/auth?form=1.
- En HTTP, ces deux adresses ne servent que sur votre poste.

## Les groupes et les modèles

Un groupe de l’annuaire porte le nom de son équipe dans la passerelle. Chat
démarré, une fois :

```bash
bash passerelle/chat-acces.sh   # crée les groupes du chat, ouvre à chacun son modèle
```

| Groupe | Modèle dans le chat | Clé |
| --- | --- | --- |
| `salaries` | aucun | |
| `gestionnaires` | `gestionnaires.orvanne-texte` | `chat-gestionnaires` |
| `conseillers` | `conseillers.orvanne-texte` | `chat-conseillers` |
| `service-informatique` | `service-informatique.orvanne-texte` | `chat-service-informatique` |
| `communication` | `communication.orvanne-texte` | `chat-communication` |

- Les groupes se changent dans l’annuaire, jamais dans le chat : il les relit à
  chaque connexion.
- Personne ne sort de `salaries` : si l’annuaire n’envoie aucun groupe, le chat
  ne retire rien.
- Une personne qui part : son compte est désactivé dans l’annuaire, et ses
  sessions fermées. Retirer ses groupes ne suffit pas.
- Une équipe de plus : une ligne dans `equipes.sh`, dans `cles-chat.sh` et dans
  `chat-acces.sh`, une connexion dans `chat.yaml`, un groupe dans l’annuaire.
- Le secours a sa place dans les clés, pour le repli. Il n’est ouvert à aucun
  groupe.

## Les documents du chat

Un fichier joint, ou rangé dans une base de connaissances, est découpé en
passages. `orvanne-embedding` les vectorise, par la passerelle, avec la clé
`chat-documents` : ce réglage est unique pour tout le chat.

| Ce qui reste | Où |
| --- | --- |
| les conversations et leurs titres | `chat-base`, tables `chat` et `chat_message` |
| le fichier d’origine | volume `chat-donnees`, dossier `uploads` |
| son texte | `chat-base`, table `file` |
| les passages et leurs vecteurs | `chat-base`, table `document_chunk` |

Rien n’est chiffré par le chat : le disque et les sauvegardes doivent l’être.

Les derniers documents déposés, avec leur compte et leur date :

```bash
docker compose exec -T chat-base psql -U chat -d chat < passerelle/documents.sql
```

- Supprimer une conversation ne supprime pas les fichiers joints. Ils se
  suppriment dans Paramètres, Contrôles des données, Gérer les fichiers.
- Rien ne s’efface tout seul : la durée se décide avec le DPO, et s’applique.
- Après un changement de modèle d’embedding, de préfixe ou de découpage,
  réindexez : Paramètres, Documents, Réindexer les vecteurs.
- Un PDF scanné n’a pas de texte : le chat le refuse.

## Ce qui peut sortir

Un seul modèle est hors d’Orvanne : `orvanne-lettre`, pour la lettre d’information. Il est seul dans le groupe
`peut-sortir` ; les autres sont dans `reste-local`. La politique est dans `politique.md`.

```bash
docker compose up -d passerelle faux-hebergeur
bash passerelle/lettre/creer-cle.sh        # une seule fois : le groupe pour l’équipe, puis la clé lettre
cd passerelle/lettre && npm ci && node --env-file=.env rediger.ts
```

- Replis : `orvanne-lettre` vers `orvanne-texte`, jamais l’inverse, et aucun `default_fallbacks`.
- Ajouter un modèle au groupe `peut-sortir`, c’est l’ouvrir à toutes les clés qui portent ce groupe.
- Le faux hébergeur note tout ce qu’il reçoit : `docker compose logs --no-log-prefix faux-hebergeur`.

Pour passer au vrai hébergeur, une fois le contrat signé et la ligne de `politique.md` validée : dans le `.env` de la racine,
`HEBERGEUR_URL=https://oai.endpoints.kepler.ai.cloud.ovh.net/v1` et la clé du contrat dans `OVHCLOUD_API_KEY`, puis
`docker compose up -d passerelle`.

## Le filet

Presidio lit chaque texte envoyé à `orvanne-lettre`. Il refuse un numéro de sécurité sociale, un IBAN ou une carte
bancaire ; il masque les noms, les adresses e-mail et les téléphones, et la passerelle les remet dans la réponse.

```bash
docker compose up -d --build --wait passerelle && bash passerelle/verifier-filet.sh   # à chaque démarrage
docker compose run --rm filet-mesure                                                  # à chaque changement de réglage
```

Le filet a des trous : un motif de santé écrit en toutes lettres, une personne reconnaissable sans être nommée, une adresse
e-mail interne, un IBAN ou une carte mal recopiés passent. Il n’autorise rien : `politique.md` décide de ce qui sort.

LiteLLM ignore un filet mal écrit et démarre sans lui : seul `verifier-filet.sh` le dit.

## Le serveur GPU

`orvanne-texte` mène à vLLM (`serveur-gpu/`), `orvanne-texte-secours` à llama-server, et `orvanne-embedding` reste sur Ollama.

```bash
ssh -f -N -L 8000:127.0.0.1:8000 serveur-gpu   # le tunnel, avant la passerelle
docker compose up -d --force-recreate --wait passerelle
```

- Sous Linux, le conteneur ne joint pas un tunnel ouvert sur `127.0.0.1` : ouvrez-le sur l’adresse du pont de Docker,
  `-L 172.17.0.1:8000:127.0.0.1:8000`.
- Qui a répondu ? Les en-têtes `x-litellm-model-group` et `x-litellm-attempted-fallbacks` le disent. Vérifiez-les après
  chaque changement : si vLLM refuse les demandes, le secours répond à sa place, avec un code 200.
- Une file pleine (503) n’est pas une panne : grâce à `allowed_fails_policy`, ces refus ne mettent pas vLLM à
  l’écart. S’ils sont fréquents, la borne est trop basse, ou la carte trop petite.
- Le secours s’essaie pour de vrai, une fois par mois : `docker compose stop vllm` sur le serveur, puis une demande.
