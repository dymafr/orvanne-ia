# Registre des activités de traitement : les usages de l’IA

> Modèle à compléter avec votre DPO et votre juriste. Ce n’est pas un avis juridique.

| Relu par | Rôle | Date |
| --- | --- | --- |
| | DPO | |
| | RSSI | |

Responsable du traitement : Orvanne. Délégué à la protection des données : à compléter.
Hébergeur du serveur loué : certifié HDS, une exigence d’Orvanne. Certificat à joindre, avec son périmètre : le service loué doit y figurer.

## Lecture des courriers

- **Finalités** : classer chaque courrier, remplir sa fiche, signaler ce qui demande une relecture
- **Personnes** : les adhérents, leurs ayants droit, les soignants cités
- **Données** : identité, numéro d’adhérent, coordonnées, remboursements, données de santé
- **Destinataires** : les gestionnaires ; le service informatique, pour la maintenance ; l’hébergeur du serveur loué, sous-traitant
- **Transferts hors de l’Union** : aucun
- **Effacement** : voir le tableau des durées
- **Sécurité** : moteurs isolés, accès par clé, journal sans contenu, relecture humaine ; sauvegarde de la base : à essayer

## Assistant des conseillers

- **Finalités** : retrouver une garantie, et préparer une réponse que le conseiller vérifie
- **Personnes** : les adhérents, les conseillers
- **Données** : question du conseiller, dossier de l’adhérent consulté par l’outil, données de santé possibles
- **Destinataires** : les conseillers ; le service informatique ; l’hébergeur du serveur loué, sous-traitant
- **Transferts hors de l’Union** : aucun
- **Effacement** : voir le tableau des durées
- **Sécurité** : accès par jeton, outil en lecture seule, sources affichées, moteurs isolés

## Chat interne

- **Finalités** : aider les salariés à écrire, résumer et chercher
- **Personnes** : les salariés, et toute personne citée dans une conversation
- **Données** : compte du salarié, conversations en clair, fichiers déposés ; données de santé possibles, même déconseillées
- **Destinataires** : chaque salarié, pour ses conversations ; le service informatique, pour la maintenance ; l’hébergeur du serveur loué, sous-traitant
- **Transferts hors de l’Union** : aucun
- **Effacement** : voir le tableau des durées
- **Sécurité** : connexion par l’annuaire, HTTPS, conversations fermées aux administrateurs dans l’interface

## Lettre d’information

Aucune donnée d’adhérent : textes publics, les seuls qui peuvent partir vers un modèle en ligne, hébergé en Europe. À inscrire ici si un témoignage, un nom ou une liste d’envoi passe un jour par un modèle.

## Où sont les données, et qui les efface

| Endroit | Contenu | Durée | Qui efface |
| --- | --- | --- | --- |
| Base des courriers | fiche, fiche corrigée, nom du relecteur | à fixer | le service des gestionnaires |
| Dossier des courriers | les documents d’origine | à fixer | le service des gestionnaires |
| Journal des courriers | durées, catégorie, erreurs, aucun contenu | à fixer | une tâche planifiée |
| Journal de la passerelle | clé, modèle, jetons, aucun contenu | à fixer | LiteLLM, par un réglage |
| Base du chat | les conversations, en clair | à fixer | le salarié ; aucune purge automatique |
| Trace des accès de l’assistant (`traces/acces.jsonl`) | qui a lu quel dossier | à fixer | une tâche planifiée |
| Traces des appels (Langfuse) | modèle, durée, jetons ; pas le texte des messages, capture éteinte ; une erreur ou un champ libre peut en citer un morceau | à fixer | une personne désignée |
| Sauvegardes | une copie des bases | à fixer | une tâche planifiée |
