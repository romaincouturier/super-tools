# Focus quotidien de l’audit blanc

- L’audit automatique complet et sa planification sont conservés.
- Le mail utilise le modèle éditable `qualiopi_audit_focus`, sans reprendre l’ancien rapport complet éventuellement personnalisé.
- Deux indicateurs au maximum, majeurs puis mineurs puis à compléter. Si un membre de la paire reste en défaut, il reste seul ; la paire suivante commence seulement après résolution complète.
- Le choix est conservé dans `audit_runs.facts.auditFocus`. Les données de preuve par dossier sont stockées dans `affectedItems`, et l’échantillon dans `sample`. Aucune migration ni réécriture des passages historiques.
- L’écran charge le dernier passage et permet une relance manuelle. Pour les anciens passages, les détails courants sont lus uniquement si l’échantillon correspond, sans changer le verdict historique.

## Exclusion et sollicitations sans réponse

- La fiche formation permet d’exclure réversiblement une session du BPF et de l’audit blanc. Les sessions exclues sont retirées avant le tirage des cinq sessions, sans autre changement d’échantillonnage ; les alertes de complétude BPF sont également neutralisées.
- Pour les contrôles 4, 5 (`5.evaluables`), 8 et 11, une sollicitation effectivement journalisée dans `sent_emails_log` documente une session sans réponse. Les simples programmations et les emails sans rapport ne comptent pas.
- L’écran distingue les réponses reçues des preuves d’envoi, affiche « envoyé le …, sans réponse », le nombre de relances et permet de consulter le contenu des emails. Une réponse reçue ne devient jamais un envoi sans réponse et ne fait pas apparaître de notes d’objectifs absentes.
- L’indicateur 30 continue d’exiger de vraies appréciations reçues. Les autres indicateurs et les contrôles globaux des formateurs sont inchangés.

## Sécurité et vérification

Les contrôles administrateur et les droits de lecture existants sont inchangés. Aucun lien ne permet de contourner la protection de son écran. Le stockage du focus suit le circuit d’écriture et la traçabilité existants du passage d’audit. Aucun cron, email réel ou donnée d’audit historique n’a été modifié pendant les tests.

59 tests ciblés et 103 règles réussis. Vérification connectée : dernier résultat chargé, deux indicateurs, ouverture directe du détail et d’une formation, affichage mobile sans débordement. L’envoi effectif et la reprise du focus après un nouveau passage automatique restent à constater lors de la prochaine exécution normale.