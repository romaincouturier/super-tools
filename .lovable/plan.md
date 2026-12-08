# Erreur Sentry « Transcript Drive introuvable ou incompatible » : diagnostic et correctif proposé

## Diagnostic

Le cas n'est pas bien géré. Ce n'est pas une situation métier attendue mais un défaut de la fonction : un transcript terminé avec succès a été repassé en « Erreur ».

Transcript concerné : « 2026-12-07_Acoss_Perfectionnement-FG_partie-2.mp4 » (`aa7b8d58-2629-4fc0-8516-13e6cc2f69de`).

### 1. Quand cette erreur est levée

Le message est trompeur : il n'a aucun rapport avec l'état du fichier dans Drive. Il est levé avant tout appel à Drive, dans trois cas seulement :

- la fiche transcript n'existe pas (ou sa lecture échoue) ;
- le fichier Drive transmis ne correspond pas à celui de la fiche ;
- la fiche n'est plus au statut « en cours » (déjà prête, en erreur ou à la corbeille).

Les vrais problèmes Drive (fichier supprimé, sans droit, format non pris en charge) produisent d'autres messages : « Drive metadata 404 », « Drive download error 403 », « MP4 fragmenté », « piste audio AAC requise », etc.

Ce qui s'est passé aujourd'hui, d'après la fiche :

- 8 morceaux audio sur 8 transcrits, texte complet (46 051 caractères), durée 4 803 s pour 4 795 s attendues ;
- résumé, titre et analyse éditoriale enregistrés à 17:10:18,745 ;
- statut passé à « Erreur » à 17:10:18,830, soit 85 ms plus tard.

Une demande d'envoi en double est donc arrivée juste après la finalisation, a trouvé la fiche « prête », a levé l'erreur, puis le traitement d'erreur a écrasé le statut. Les journaux de la fonction ne sont plus disponibles : l'origine exacte du doublon (relais entre fichiers de la file ou passage planifié) est probable, pas prouvée. Trois enregistrements longs traités en parallèle à 17:00 rendent ce croisement plausible.

### 2. Message dans l'interface

L'erreur est visible, pas silencieuse : pastille « Erreur » dans la liste et encadré rouge « Erreur : Transcript Drive introuvable ou incompatible. » dans la fiche. Mais le message est faux (le transcript est complet et lisible) et ne dit pas quoi faire.

### 3. État de la fiche

- Pas de doublon : une seule fiche pour ce fichier.
- Pas bloquée « en cours », mais incohérente : statut « Erreur » alors que texte, résumé et analyse sont présents.
- Elle ne sera pas relancée automatiquement (les fiches en erreur ne sont jamais reprises), donc pas de nouveau coût de transcription.
- Risque : la « réparer » depuis le contrôle d'inventaire relancerait toute la transcription payante pour rien.
- C'est la seule fiche portant ce message.

### 4. Sentry

Une demande en double sur une fiche déjà terminée ne doit rien remonter. En revanche, l'alerte du jour était utile : elle a révélé l'écrasement. Fiche absente ou fichier différent doivent rester des erreurs remontées.

## Correctif proposé (non appliqué)

1. `submit-drive-transcript` : séparer les cas.
   - Fiche plus « en cours » : sortie silencieuse avec une simple ligne de journal, aucune écriture, aucun envoi Sentry.
   - Fiche absente ou fichier différent : erreur conservée et remontée, avec deux messages distincts et exacts.
2. Même fonction : le traitement d'erreur ne passe la fiche en « Erreur » que si elle est encore « en cours », pour qu'aucun échec tardif ne puisse écraser une fiche prête ou à la corbeille.
3. Tests dans `supabase/functions/_shared/drive-submit.test.ts` : une demande sur une fiche « prête » n'écrit rien et ne remonte rien ; une fiche absente remonte toujours l'erreur.
4. Donnée : remettre la fiche `aa7b8d58…` au statut « prête » et vider son message d'erreur, écriture tracée, sans relancer de transcription ni d'envoi.
5. Déployer la fonction, puis marquer l'erreur Sentry JAVASCRIPT-REACT-1Q comme résolue.

## Détails techniques

- Garde actuelle : `rowError || !row || row.external_id !== drive_file_id || row.status !== "processing"` (un seul message pour trois causes).
- Le `catch` fait `update({ status: "error" }).eq("id", transcript_id)` sans condition de statut ; ajouter `.eq("status", "processing")`.
- Les passages qui mettent la fiche en « queued » entre deux morceaux puis finalisent (`poll-drive-transcripts`, `assemblyai-webhook`) laissent une courte fenêtre où le relais du `finally` peut renvoyer la fiche ; la sortie silencieuse rend ce croisement inoffensif sans toucher à ces fonctions.
- Impact sécurité : aucun changement d'accès ; la fonction reste réservée au cron et au rôle de service.

## Non vérifié

- L'origine exacte de la demande en double, faute de journaux.
- Le détail de l'événement dans Sentry (non consulté) ; l'écart de ligne 61/65 vient de la version déployée.

## Idées optionnelles

- Traduire en clair les erreurs Drive réelles affichées dans la fiche (« fichier supprimé ou déplacé », « accès refusé »), aujourd'hui techniques.
- Proposer « Reprendre » plutôt que « Réparer » pour une fiche en erreur dont des morceaux sont déjà transcrits.
