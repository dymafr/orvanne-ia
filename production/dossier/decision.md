# Décision demandée : ouvrir la lecture des courriers

> Dossier présenté à la direction. Proposé par Claire, ingénieure plateforme. Une page, deux annexes d’une page, un schéma.

**Nous demandons à la direction d’autoriser un mois d’essai sur cent courriers par nuit, tous relus, avec un serveur loué au prix de 790 € HT par mois, hors machine de secours.**

La suite (l’assistant, puis le chat) fera l’objet d’une nouvelle demande à chaque étape : voir `etapes.md`.

## Ce que cela coûte

- Au moins 9 480 € HT par an si tout s’ouvre, soit 23 € par salarié. Les mêmes volumes en ligne coûteraient environ 255 €.
- La différence paie une garantie : aucun fournisseur d’IA ne lit nos données de santé.
- Il manque au total : la machine de secours (devis), les heures d’exploitation (un mois de relevé). Détail : `production/bilan/`.
- Engagement : un mois de loyer commencé est dû. Le support se souscrit au départ pour douze mois (3 000 € HT) : l’hébergeur doit confirmer par écrit s’il s’arrête avec le serveur.

## Ce que l’essai a montré

| Usage | Résultat | Origine |
| --- | --- | --- |
| Courriers | 34 fiches entièrement justes sur 50 | mesuré sur la carte louée |
| Courriers | 2 000 courriers courts en 18 minutes | mesuré sur la carte louée |
| Assistant | 29 réponses justes sur 40 | mesuré sur la carte louée, avec Ollama |
| Assistant | une réponse du modèle, passages fournis : 12,7 secondes au plus, 95 fois sur 100, avec vingt conseillers simulés | mesuré sur la carte louée |

## Ce qui ne marche pas encore

- 16 fiches sur 50 contiennent une erreur. Le contrôle automatique n’en repère qu’une minorité.
- Donc, pendant l’essai, un gestionnaire relit chaque fiche avant de s’en servir.
- L’attente complète de l’assistant, recherche comprise, n’a pas été mesurée.
- L’assistant et le chat ensemble n’ont pas été essayés. Les PDF et les scans d’une vraie nuit non plus.

## Avant d’ouvrir

| Écrit | Relu par | Date |
| --- | --- | --- |
| Analyse d’impact des courriers | DPO | |
| Mesures de sécurité, preuves rejouées | RSSI | |
| Position au regard de l’AI Act, contrat de l’hébergeur | Juriste | |
| Consultation du comité social et économique | Direction des ressources humaines | |

## La réponse

- [ ] Oui
- [ ] Oui, à condition que :
- [ ] Non, parce que :

Décidé par : ........................ Le : ........................
