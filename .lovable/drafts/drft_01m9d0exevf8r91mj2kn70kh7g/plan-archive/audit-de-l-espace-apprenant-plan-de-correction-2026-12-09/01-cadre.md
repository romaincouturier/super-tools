# Audit de l'espace apprenant : plan de correction

Périmètre : écrans apprenant uniquement. Quiz non touchés. Aucun email envoyé, aucun contenu de leçon modifié. Trois lots livrables séparément, dans l'ordre P1, P2, P3.

## Ce que j'ai vérifié

Dans le code et les règles d'accès :
- La progression, les inscriptions, les dépôts et les publications sont déjà filtrés côté serveur sur l'email de la session. Changer `?email=` dans l'URL ne donne pas accès aux données d'une autre personne.
- Les données de l'espace apprenant refusent un email différent de la session, sauf pour l'équipe.
- L'accueil du cours lit encore l'email dans l'URL au lieu de la session, et tous les liens internes le réinjectent : c'est la cause du point 1.
- Le dépôt d'un travail est enregistré en « partagé » sans poser la question (valeur fixée dans l'écran de dépôt).
- Aucune règle n'empêche deux leçons d'avoir la même position.

Sur les données réelles (lecture seule, ce matin) :
- Ce cours : 282 dépôts, tous partagés, 110 sans nom d'auteur ; 47 leçons sur 47 à « 5 min ».
- Positions en doublon : 9 cas répartis sur 5 modules, tous cours confondus (pas seulement le module 1 de ce cours).
- Leçons avec dépôt mais non validées : 7 leçons, pour 6 personnes, toutes sur ce cours. Les 20 personnes qui déposent valident presque toujours déjà (162 cas sur 169).

## Décisions enregistrées

1. Noms : l'écran et le serveur sont traités ; un apprenant ne reçoit plus l'email des autres.
2. Dépôts existants inchangés ; le choix de visibilité ne vaut que pour les nouveaux.
3. Visibilité : aucune option pré-cochée, choix obligatoire, présentation neutre.
4. Formation terminée = date de fin de session passée, ou 100 % des leçons validées pour une session permanente.
5. Textes des états de l'accueil : proposés au point 5, à valider.
6. Accord pour écrire durée, type et positions des leçons, avec aperçu avant application.
7. Liens des emails sans email prérempli : accepté.
8. Binômes : même règle « Prénom + initiale ».
9. Validation après coup des leçons avec dépôt : oui, 7 leçons pour 6 personnes à ce jour ; je te redonne le chiffre et la liste juste avant de l'appliquer.
