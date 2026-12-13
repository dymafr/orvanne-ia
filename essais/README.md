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
