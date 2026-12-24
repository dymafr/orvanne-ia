# Choix du modèle des courriers

Décidé le 11/12/2026. À revoir à chaque nouveau modèle candidat (voir la fin).

## Le choix

- **Modèle** : Ministral 3 8B, quantification Q4_K_M.
- **Chez Ollama** : `ministral-3:8b-instruct-2512-q4_K_M`, ID `1922accd5827`
  (le même fichier que `ministral-3:8b` le jour du choix).
- **Serveur** : Ollama 0.40.22, contexte de 4 096 jetons.
- **Poste** : carte graphique de 8 Go (RTX 4070 portable).
- **Programme** : consigne et réglages du commit « C09-L03 » (température 0,
  `max_tokens` à 600, réflexion coupée).

## La règle

Rapide sur la carte : un modèle qui garde sa vitesse sur la carte de 8 Go,
puis le plus exact sur le jeu d'essai.

## Les mesures

Jeu d'essai : 50 courriers, `essais/jeu/` (empreinte `30e857c3…6389a`).
Deux passages par modèle, identiques à l'octet.

| | Ministral 3 8B | Qwen3.5 9B | Granite 4.2 8B |
| --- | --- | --- | --- |
| fiche entière, sur 50 | 36 | 35 | 19 |
| fiche entière, consigne précédente | 37 | 0 | 28 |
| durée d'une fiche, médiane | 4,4 s | 4,5 s | 4 s |
| couches sur la carte | 34 sur 35 | 33 sur 33 | 41 sur 41 |
| lit les images | oui | oui | non |
| confiance « haute » fausse | 13 sur 49 | 15 sur 48 | 29 sur 46 |

Quantification de Ministral, même jeu, même poste :

| | Q4_K_M | Q8_0 |
| --- | --- | --- |
| fichier | 6,0 Go | 9,9 Go |
| fiche entière, sur 50 | 36 | 40 |
| durée d'une fiche, médiane | 4,4 s | 18,2 s |
| écriture, médiane | 43 jetons/s | 11 jetons/s |
| couches sur la carte | 34 sur 35 | 19 sur 35 |

## Pourquoi

- Ministral et Qwen sont devant. Une fiche d'écart ne les départage pas :
  chacun réussit des courriers que l'autre rate.
- Ministral reste stable quand la consigne change. Qwen a demandé une
  consigne réglée pour lui, et Granite a perdu neuf fiches sur la même
  retouche.
- Ministral lit les images : un seul modèle pour les courriers et les scans.
- La vitesse ne départage pas les trois.
- La Q8_0 fait un peu mieux sur ce jeu (40 fiches contre 36), mais une
  partie de ses couches tourne sur le processeur (19 sur 35 sur la carte) :
  une fiche prend 18,2 s au lieu de 4,4. Elle ne passe pas la règle : la
  Q4_K_M reste. Avec une carte plus grande, la Q8_0 est la première à
  remesurer.

## Sur le serveur

Ajouté le 23/12/2026, pour vLLM 0.35.0 sur un serveur GPU (carte de 24 Go).

- **Modèle** : Ministral 3 8B, format FP8 de Mistral,
  `mistralai/Ministral-3-8B-Instruct-2512`, commit
  `d2ff65a33fc5f72d77a65a2bc366feefd44ca320`.
- **Longueur** : 8 192 jetons par demande.
- **Carte** : réservée à vLLM.

Même jeu d'essai, même consigne :

| | vLLM, huit bits | vLLM, seize bits | Ollama, Q4_K_M, poste |
| --- | --- | --- | --- |
| fiche entière, sur 50 | 34 | 35 | 36 |
| poids sur la carte | 10,4 Go | 17,8 Go | |
| jetons dans le cache | 74 240 | 21 504 | |

Quatorze courriers échouent dans les deux formats de vLLM : l'écart d'une fiche
peut tenir au hasard. Le FP8 laisse plus de trois fois plus de place au cache.

## Les risques, et ce qui les couvre

- Des catégories et des montants faux, annoncés en confiance « haute » :
  `controle.ts` compare les montants au courrier, et un gestionnaire relit.
- Une couche passe déjà au processeur : un contexte plus long ou une image
  peuvent le ralentir. À remesurer avant tout changement de contexte.
- Ses résumés pour le gestionnaire sortent avec du gras, et parfois un titre :
  la consigne du résumé doit demander du texte simple.
- La consigne a été écrite avec Granite : une retouche peut changer le
  classement. Le jeu d'essai se repasse pour les trois modèles.

## Quand revoir ce choix

- Un nouveau modèle candidat sort : le jeu d'essai se repasse sur lui et sur
  le modèle retenu.
- La consigne, le schéma ou les réglages changent.
- La version d'Ollama, le serveur ou la carte changent (avec plus de
  mémoire, repasser la Q8_0).
- Au plus tard le 11/03/2027 : les modèles ouverts changent tous les trois
  mois.
