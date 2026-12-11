# Sécurité LMS : fermer la lecture du contenu des cours aux non-inscrits

## Ce que l'inventaire confirme

La fuite est réelle et plus large que les modules et leçons. Sept tables de contenu ont une règle de lecture « le cours est publié », ouverte au visiteur non connecté et à tout compte connecté :

| Table | Lecture actuelle | Lecture proposée |
|---|---|---|
| Modules, leçons, blocs de leçon | anonyme + tout compte, si cours publié | inscrit·e au cours (cours publié) ou staff |
| Quiz, questions de quiz (réponses comprises) | idem | idem |
| Devoirs, forums du cours | idem | idem |
| Cours (fiche : titre, description, accueil, vidéo de bienvenue) | anonyme + tout compte, tout cours publié, intra compris | anonyme : cours publiés gratuits et payants seulement ; compte connecté : ceux-là + ses cours ; staff : tout |
| Badges | anonyme + tout compte | comptes connectés seulement |
| Progression, tentatives, dépôts, commentaires, messages, inscriptions | déjà limitées à la personne ou au staff | inchangé |

Autres constats :

- Le lecteur de cours ne vérifie aucune inscription : aujourd'hui un compte connecté ouvre n'importe quel cours publié par son adresse. La fermeture en base change donc aussi ce comportement à l'écran.
- Formations intra : les 1 009 participant·es de sessions liées à un cours (support de formation) ont tous une inscription au cours, créée automatiquement. Aucun n'est orphelin.
- Sur 90 jours, 18 comptes non staff ont consulté un cours sans y être inscrits (7 sur des cours intra, 6 sur des payants, 5 sur des gratuits). Ils perdront l'accès : la liste nominative est la première étape, pour que tu décides qui inscrire.
- 19 participant·es reliés à un cours uniquement pour sa communauté n'ont pas d'inscription : ils gardent la communauté, pas les leçons.
- La fonction « Au programme » (`get_academy_course_outline`) n'existe ni dans ce brouillon ni dans l'app en ligne : elle vit dans l'autre brouillon. Voir « Ordre de livraison ».
- Les pages publiques (landing, inscription, choix des formations) lisent ici la fiche des cours directement, sans passer par `get-academy-catalog` : la fiche des cours gratuits et payants doit donc rester lisible par un visiteur.

## Stockage

| Espace | État actuel | Proposition |
|---|---|---|
| Fichiers des cours (`lms-content` : 224 images, 434 dépôts d'apprenants, 41 fichiers de pratique) | public : lisible par quiconque connaît l'adresse du fichier ; pas de listage possible sans être staff | étape 1 : inchangé (les adresses ne sont plus découvrables une fois les leçons fermées) ; étape 2 en option, voir plus bas |
| Médiathèque (`media`, 559 blocs y pointent) | public, même logique | inchangé à l'étape 1 |
| Envoi de fichiers (`upload-lms-content`) | accepte un envoi sans aucune connexion | exiger un compte connecté (apprenant ou staff) |

Limite à connaître : une adresse de fichier déjà copiée reste téléchargeable tant que l'espace est public.
