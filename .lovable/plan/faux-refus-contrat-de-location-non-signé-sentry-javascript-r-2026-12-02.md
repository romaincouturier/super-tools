# Faux refus « Contrat de location non signé » (Sentry JAVASCRIPT-REACT-1N)

## Diagnostic

1. **Action et origine de l'erreur.** L'erreur vient du bouton « Main propre » (ou « Jeu expédié ») d'une ligne de location sur la page Commandes jeux. Ce bouton enregistre `hand_delivered_at` (ou `shipped_confirmed_at`) dans `order_items`. Le contrôle `trg_guard_location_shipped` / `guard_location_shipped()` s'exécute alors en BEFORE UPDATE et lève P0001 s'il ne trouve aucune ligne `location_contract_signatures` signée pour cette commande.
2. **Commande concernée, très probablement.** La seule location encore ouverte, sans remise ni expédition, est LOC-2026-003 : commande WooCommerce 125974, jeu Deadline en location 1 mois, cliente Laura Schyns (CooperVision), statut `location_active` jusqu'au 21/12. Le contrat PDF et le document sont renseignés. Les journaux de la base ne conservent pas la requête refusée : je ne peux donc pas prouver la ligne exacte.
3. **Le contrat est bien signé.** La signature date du 21/11/2026 à 08:26 UTC, avec le statut `signed` et une intégrité PDF vérifiée. LOC-001 et LOC-002 sont signées elles aussi. Le refus est donc faux. La cause : le contrôle n'est pas exécuté avec des droits élevés, et `location_contract_signatures` n'est lisible que par les administrateurs. Or emmanuelle@supertilt.fr a accès au module Commandes jeux sans être administratrice. Pour elle, la signature est invisible et le contrôle conclut « non signé ». À l'écran, le bouton est actif parce que l'état « signé » y est déduit du statut de la commande, qui est correct.
4. **Sentry.** L'enregistrement en erreur est remonté par le signalement global des mutations, qui envoie toute erreur de la base à Sentry. Ici, ce signalement a été utile, puisqu'il a révélé un vrai bug. En revanche, un vrai refus métier (contrat réellement non signé) ne devrait pas créer d'événement Sentry.

## Corrections proposées (après validation)

1. Faire lire les signatures au contrôle avec des droits élevés (`SECURITY DEFINER`, search_path fixé), sans élargir l'accès des utilisateurs à la table des signatures. Les données de signature restent réservées aux administrateurs.
2. Classer le refus « Contrat de location non signé » comme refus attendu dans `reportHandledError` : un repère dans le journal, sans événement Sentry, comme pour « Quota interne atteint ». Le message reste affiché à l'utilisateur.
3. Ajouter un test du filtre Sentry à côté de `src/lib/toast.test.ts`.
4. Après correction, Emmanuelle refait l'action sur LOC-2026-003. Aucune donnée n'est modifiée par nous.

## Détails techniques

- Migration : `CREATE OR REPLACE FUNCTION public.guard_location_shipped() ... SECURITY DEFINER SET search_path = public`, avec un corps identique.
- Le contrôle écran (`locationSigned`, dans `SupertiltOrders.tsx`) reste inchangé.
