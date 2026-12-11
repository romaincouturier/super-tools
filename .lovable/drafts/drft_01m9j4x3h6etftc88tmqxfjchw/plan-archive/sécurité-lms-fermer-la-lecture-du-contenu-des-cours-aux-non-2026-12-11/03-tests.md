## Risques de régression et tests

| Risque | Parade |
|---|---|
| Apprenant·e légitime sans inscription | liste de l'étape 1, décidée avant fermeture |
| Adresse du compte différente de celle de l'inscription | contrôle des écarts sur les données réelles avant fermeture |
| Lenteur des listes staff (3 800 blocs) | fonction évaluée une fois par requête, plan d'exécution mesuré avant et après |
| Écran vide ou « Chargement… » sans fin pour un non-inscrit | message dédié, testé au navigateur |
| Inscription gratuite : cours ouvert avant que l'inscription soit enregistrée | test du parcours complet, attente de l'inscription avant l'ouverture |
| Communauté : titres de leçon absents pour les membres « communauté seule » | affichage sans titre, vérifié |

Tests en base par rôle, joués par de vrais appels à l'API du brouillon avec des comptes d'essai (exemples de données ajoutés à ce brouillon : un cours payant, un intra lié à une session, un gratuit, un brouillon) :

| Rôle | Attendu |
|---|---|
| Visiteur | zéro ligne sur les 7 tables de contenu ; fiche des cours gratuits et payants visible, intra invisible |
| Connecté non inscrit | zéro ligne sur le contenu des cours où il n'est pas inscrit |
| Inscrit·e (payant) | contenu complet de son cours, rien des autres ; progression, tentative de quiz, dépôt, commentaire toujours possibles |
| Participant·e intra | inscription créée automatiquement à l'ajout à la session, contenu lisible |
| Inscrit·e à un cours repassé en brouillon | rien (comme aujourd'hui) |
| Staff | lecture et écriture complètes, brouillons compris |
| Tous | aucune écriture de contenu hors staff |

Ces cas sont aussi ajoutés aux tests d'isolation existants pour rester joués à chaque changement des règles.

Parcours au navigateur, comptes d'essai du brouillon :
1. Apprenant·e d'un cours payant : accueil du cours, lecteur, leçon terminée, quiz, dépôt d'un travail, communauté, téléchargement d'une ressource.
2. Participant·e intra : mêmes étapes depuis le lien de support de formation.
3. Inscription gratuite par `/academy/inscription?course=` : nouveau compte, compte existant, ouverture du cours.
4. Visiteur : landing et page d'inscription inchangées.
5. Staff : éditeur de leçon, aperçu, duplication d'un cours, liste des leçons.
6. Connecté non inscrit : message « pas inscrit·e ».

Non testable depuis le brouillon, à vérifier par toi après acceptation : un appel réel des outils MCP de leçons avec ton compte, et un vrai parcours apprenant sur l'app en ligne.

## Détails techniques

- Nouvelle fonction `lms_readable_course_ids()` (security definer, stable, `search_path` public) : cours publiés où `lms_learner_is_enrolled` est vrai, via `get_learner_email()` (JWT seul). Pas de recopie du test d'identité (règle 062).
- Policies : suppression de `anon_read_*` sur `lms_modules`, `lms_lessons`, `lms_lesson_blocks`, `lms_quizzes`, `lms_quiz_questions`, `lms_assignments`, `lms_forums`, `lms_badges` ; `auth_read_*` réécrites en `course_id in (select lms_readable_course_ids())` (jointure module ou leçon pour les tables filles). `lms_courses` : `anon` limité à `status = 'published' and access_type in ('gratuit','payant')`, `authenticated` idem ou cours lisible. Règles staff et restrictives inchangées.
- Migration additive enregistrée dans ce brouillon, sans suppression de table ni de colonne ; retour arrière = recréer les anciennes policies (script fourni).
- `upload-lms-content` : `verifyAuth` avant l'envoi ; `upload-watch-file` signalé mais non modifié (hors périmètre).
- Front : garde d'inscription dans `LmsCourseHomePage` et `LmsCoursePlayer` via hook et service existants ; tolérance aux titres absents dans `usePracticeFeed` et `useLearnerPortalData`.
- Tests : `supabase/tests/rls_learner_isolation.test.sql` complété, test PGlite de la fonction, ajout à `scripts/sql-tested-functions.txt`, règle et check dans `IMPROVEMENTS.md` et `scripts/check-rules.sh` (aucune policy `anon` sur les tables de contenu LMS). Impact sécurité explicité dans la PR.

## Idées en option

- Masquer au visiteur les colonnes d'accueil (`home_config`, `welcome_text`, `welcome_video_url`) des cours payants en faisant passer les pages publiques par `get-academy-catalog`.
- Ne plus renvoyer les bonnes réponses des quiz aux apprenant·es avant leur tentative.
