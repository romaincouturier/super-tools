# Audit de l'espace apprenant : plan de correction

Périmètre : écrans apprenant uniquement. Quiz non touchés. Aucun email envoyé, aucun contenu de leçon modifié. Trois lots livrables séparément, dans l'ordre P1, P2, P3.

## Ce que j'ai vérifié, et ce que je n'ai pas pu vérifier

Vérifié dans le code et les règles d'accès :
- La progression, les inscriptions, les dépôts et les publications sont déjà filtrés côté serveur sur l'email de la session. Changer `?email=` dans l'URL ne donne pas accès aux données d'une autre personne.
- Les données de l'espace apprenant (`get_learner_portal_data`) refusent un email différent de la session, sauf pour l'équipe.
- L'accueil du cours lit encore l'email dans l'URL au lieu de la session, et tous les liens internes le réinjectent : c'est la cause du point 1.
- Le dépôt d'un travail est enregistré en « partagé » sans poser la question (valeur fixée dans l'écran de dépôt).
- La durée « 5 min » et le type « Lecture » sont les valeurs par défaut des leçons.
- Aucune règle n'empêche deux leçons d'avoir la même position.

Non vérifiable depuis ce brouillon (il n'a pas les données réelles) : les doublons de position du module 1, les 110 dépôts sans nom, les 100 % de dépôts partagés. La première étape de chaque point concerné sera une lecture de contrôle sur les vraies données, avant toute écriture.

## Décisions à prendre avant de commencer

1. **Noms (point 2)** : masquer à l'écran ne suffit pas. Aujourd'hui les publications et dépôts des autres arrivent dans le navigateur avec l'email complet de leur auteur. Je propose de traiter aussi le serveur (lot 2b ci-dessous). Plus long, mais c'est la seule vraie protection.
2. **Dépôts déjà partagés (point 3)** : je propose de ne rien changer aux dépôts existants et de n'appliquer le choix qu'aux nouveaux. L'alternative (repasser les anciens en privé) ferait disparaître des travaux de la communauté.
3. **Visibilité par défaut** : je propose « moi + formateur » pré-coché.
4. **Fin de formation (point 5)** : je propose « terminée » = date de fin de la session passée, ou 100 % des leçons validées pour les sessions permanentes.
5. **Textes des états de l'accueil (point 5)** : je ne les invente pas ; je te propose des libellés courts à valider.
6. **Points 7 et 9** : ils écrivent dans les leçons (durée, type, position), sans toucher au contenu. J'ai besoin de ton accord explicite, comme convenu.
7. **Liens dans les emails (point 1)** : sans `?email=`, la page de connexion ne sera plus préremplie pour une personne non connectée.
