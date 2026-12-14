# essais

Les jeux d’essai annotés d’Orvanne et le script qui compare les modèles sur ces
données.

## Le jeu d’essai des courriers (`jeu/`)

Cinquante courriers fictifs d’adhérents (`jeu/courriers/`), et pour chacun la
fiche qu’un gestionnaire en tirerait, écrite à la main (`jeu/attendu/`). Les
règles d’annotation (`jeu/regles.md`) tranchent les cas douteux : elles ont été
écrites avant la première fiche.

Ce jeu est fictif et public : il peut entrer dans l’entraînement de futurs
modèles. Le vrai jeu d’Orvanne, fait de vrais courriers, reste en interne, hors
de tout dépôt.

Le jeu est figé. Une retouche après une première mesure se fait dans un commit
à part, qui dit pourquoi, et tous les modèles repassent.

## Comparer les modèles (`comparer/`)

Le programme `courriers/` doit être installé (`npm install` dans `courriers/`)
et son `.env` rempli.

```bash
cd essais/comparer
node --env-file=../../courriers/.env comparer.ts      # les cinquante courriers
node --env-file=../../courriers/.env comparer.ts 10   # les dix premiers
COURRIERS_MODELE=qwen3.5:9b node --env-file=../../courriers/.env comparer.ts
```

Le rapport donne l’exactitude champ par champ, la latence et la mémoire. Le
détail de chaque fiche va dans `comparer/resultats/`, que Git ignore : chaque
poste produit les siens.

## Noter les résumés (`comparer/`)

Le résumé d’un courrier pour le gestionnaire est une réponse ouverte : il se
note avec une grille (`comparer/grille.ts`), par un modèle juge, dont on mesure
l’accord avec des notes humaines (`jeu/resumes-notes.json` : quarante résumés
notés à la main, dont dix piégés, écrits à la main avec un seul défaut).

`grille.ts` importe Zod : installez une fois les dépendances du dossier.

```bash
cd essais/comparer
npm install
node --env-file=../../courriers/.env resumer.ts                                  # résume les courriers
JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../courriers/.env juger.ts      # juge les résumés notés, puis l’accord
node relire-accord.ts resultats/jugements-….json                                 # l’accord d’un passage gardé
node relire-accord.ts resultats/jugements-….json fidele                          # ses désaccords sur un critère
```

Le juge trie les résumés pour un relecteur ; il ne décide jamais seul.
