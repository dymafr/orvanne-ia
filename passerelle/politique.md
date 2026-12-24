# Politique d’accès aux modèles

Une ligne par usage. Ce qui n’est pas dans cette table reste chez Orvanne.

| Usage | Équipe | Clé | Donnée la plus sensible | Issue | Modèles permis | Décidé par |
| --- | --- | --- | --- | --- | --- | --- |
| Lecture des courriers | gestionnaires | `courriers` | santé | reste | `orvanne-texte`, `orvanne-texte-secours` | DPO |
| Assistant des conseillers | conseillers | `assistant` | santé | reste | `orvanne-texte`, `orvanne-texte-secours`, `orvanne-embedding` | DPO |
| Chat de l’entreprise | toutes | `chat-<équipe>` | inconnue, traitée comme santé | reste | `orvanne-texte`, `orvanne-texte-secours` | DPO |
| Documents du chat | chat-documents | `chat-documents` | inconnue, traitée comme santé | reste | `orvanne-embedding` | DPO |
| Essais internes | service-informatique | `essais` | interne | reste | les trois modèles d’Orvanne | RSSI |
| Lettre d’information | communication | `lettre` | publique | peut sortir | `orvanne-lettre`, `orvanne-texte` | DPO, RSSI, juriste |

`orvanne-lettre` est le nom réservé au modèle hébergé en Europe. Tant que la
passerelle ne le connaît pas, la lettre s’écrit avec `orvanne-texte`.

## Les niveaux

| Niveau | Exemples | Issue |
| --- | --- | --- |
| santé | courriers, justificatifs, remboursements, témoignage sur un soin | reste |
| personnelle | nom, adresse, contrat | reste |
| interne | tarifs à venir, négociations | reste |
| publique | garanties, textes déjà publiés | peut sortir, si l’usage a sa ligne |

Un usage prend le niveau de sa donnée la plus sensible.

## La condition de la lettre

La lettre part de textes publics, et d’eux seuls. Un témoignage, un nom
d’adhérent ou un document interne la ramène à `orvanne-texte`.

## Réviser

- À chaque nouvel usage, à chaque nouvelle source de textes.
- Quand un contrat ou des conditions changent.
- Au moins une fois par an, même si rien n’a changé.

Un accès « pour essayer » porte sa date de fin.
