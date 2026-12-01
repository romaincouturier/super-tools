# Contenus sociaux : vues « Visuels » et « Liste »

Objectif : ouvrir décembre et voir en moins de 5 secondes ce qui sort, sur quel réseau, avec quel visuel, et ce qui manque. Interface uniquement, aucune donnée ni règle d'alerte modifiée.

## Vue « Visuels » (par défaut)
- Grille mensuelle lun. → dim. conservée, week-end légèrement grisé.
- Une vignette carrée par publication avec le visuel de couverture (image 1) en grand.
- Pastilles réseau côte à côte dans un coin de la vignette.
- Sous la vignette : titre court sur une ligne, sans préfixe « LinkedIn page : » (ni équivalent).
- Sans visuel : vignette jaune en pointillés, icône image manquante, « à faire ».
- Plus d'heure, bordure de catégorie, pastille de statut ni « À compléter » sur la carte (restent dans le détail).
- Semaines vides repliées en une ligne : « 21 → 31 décembre · rien de prévu ».
- Clic : ouvre la publication comme aujourd'hui.

## Vue « Liste »
- Regroupement par semaine avec le nombre de publis.
- Ligne : jour + date, icônes réseau, titre complet sans préfixe, badge seulement si action nécessaire (alerte, à valider).
- Semaine vide : « Rien de prévu ».

## Bascule et allègement
- Sélecteur « Visuels / Liste » à côté de « Mois / Semaine », dernier choix mémorisé sur l'appareil.
- Colonne « Non planifiés » masquée à 0, remplacée par un petit badge cliquable (ouvre la liste) quand il y en a.
- Filtres Catégorie et Préparation regroupés derrière un bouton « Filtrer » ; filtre réseau/compte placé en premier (réutilise le filtre par compte existant).
- Ligne de synthèse au-dessus de la grille : publications du mois, nombre à traiter (alerte), date de la dernière publi prévue.

## Technical details
- `src/pages/SocialContentsPage.tsx` : état `display: "visuals" | "list"` persisté en `localStorage`, synthèse, badge non planifiés (popover avec `UndatedColumn`).
- Nouveaux composants `src/components/social/VisualTile.tsx`, `SocialListView.tsx` ; `SocialCalendar.tsx` rend les vignettes en mode visuels et replie les semaines vides (mode mois).
- Helpers purs dans `src/services/socialContents.ts` : `stripChannelPrefix(title)`, `collapseEmptyWeeks(weeks, placed)`, `monthSummary(placed)` ; tests unitaires associés.
- `SocialFilterBar.tsx` : famille Comptes en premier, Catégorie/Préparation dans un Popover « Filtrer » avec compteur.
- URL de couverture : jointure `media(file_url)` ajoutée au select des posts (lecture seule).
- Le glisser-déposer existant entre jours est conservé sur les vignettes.
