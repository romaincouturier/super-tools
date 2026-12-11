## Démarche

1. Liste nominative des 18 comptes qui consultent sans inscription (cours, dernière visite, lien éventuel avec une session), remise avant toute fermeture. Aucune inscription créée sans ton accord.
2. Changement des règles d'accès (un seul lot, réversible) :
   - une fonction unique « cours lisibles par la personne connectée », calculée une fois par requête, réutilisant l'identité et l'inscription déjà en place ;
   - suppression des 7 règles anonymes et remplacement des 7 règles « tout compte connecté » par « inscrit·e à ce cours publié » ; les règles staff ne bougent pas ;
   - fiche des cours : visiteur limité aux cours publiés gratuits et payants ; compte connecté : ceux-là plus ses propres cours.
3. Écrans apprenant : un compte connecté non inscrit qui ouvre un cours voit un message clair « Vous n'êtes pas inscrit·e à cette formation » avec retour à son espace, au lieu d'un cours vide. Les libellés de leçon dans la communauté et le tableau de bord tolèrent un titre absent.
4. Envoi de fichiers : connexion obligatoire.
5. Tests, puis récapitulatif avec ce qui a été vérifié et ce qui ne l'a pas été.

Aucune leçon n'est modifiée, aucun email envoyé, aucune tâche planifiée touchée.

## Chemins de lecture anonymes et leur sort

| Chemin | Aujourd'hui | Après |
|---|---|---|
| Appel direct à l'API sur modules, leçons, blocs, quiz, questions, devoirs, forums | renvoie tout cours publié | renvoie zéro ligne |
| Appel direct sur la fiche des cours | tout cours publié, intra compris | gratuits et payants publiés seulement |
| Landing, inscription, choix des formations | lisent la fiche des cours | inchangé |
| `get-academy-catalog` | accès serveur | inchangé |
| Bloc « Prochaines sessions » (`get_lms_upcoming_sessions`) | dates et villes seulement | inchangé |
| Fichiers par adresse directe | publics | inchangés à l'étape 1 |

Fonctions serveur : celles qui lisent ces tables (duplication de cours, notifications de dépôt et de commentaire, rappels, sauvegarde, indexation, audit Qualiopi, serveur MCP historique) utilisent l'accès serveur et ne dépendent pas de ces règles. Le MCP généré et l'archivage audio agissent avec le compte staff de l'appelant, couvert par les règles staff. Chacune est relue une à une pendant la réalisation ; toute exception est corrigée ou signalée.

## Ordre de livraison

« Au programme » dépend de l'autre brouillon. Deux cas :
- l'autre brouillon est accepté avant celui-ci : rien à faire, sa fonction contourne volontairement ces règles ;
- celui-ci passe en premier : l'autre brouillon continue de fonctionner tel quel une fois accepté.
Dans les deux cas, je teste « Au programme » dès que les deux sont réunis.

Accepter ce brouillon applique les nouvelles règles à l'app sans autre étape ; les données d'essai du brouillon n'y vont jamais. La version en ligne actuelle reste compatible pour les inscrit·es, il n'y a pas d'ordre de publication à respecter.

## Étape 2 en option (à décider après l'étape 1)

Rendre privés les fichiers des cours et les dépôts d'apprenants, avec des liens temporaires. C'est un chantier à part : 675 blocs et des contenus HTML contiennent des adresses publiques en dur, et ta règle « ne pas modifier les leçons » s'applique. Je te proposerai un plan dédié si tu le souhaites.
