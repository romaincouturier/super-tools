Seuls usages du jaune : barre de progression, leçon active (fond très pâle + filet), trait sous le H1, bouton « Leçon suivante ». Soit 4 zones au plus.

## Changements par priorité

**1. Grille**
- Zone de contenu centrée, `max-width` 1 060 px ; paragraphes et listes à `68ch`. Marges 48 / 24 / 16 px (desktop / tablette / mobile), 40 px entre sections.
- Menu latéral fixe à 288 px, défilement indépendant. Sous 1 024 px il devient un tiroir ouvert par un bouton « Sommaire · 3/19 ».
- Médias larges (vidéo, galerie, tableau, embed) gardent la largeur de la zone, pas la largeur de lecture.

**2. Navigation pédagogique** (`CourseHomeSidebar`)
- En-tête « VOTRE PARCOURS », titre du cours, barre 6 px, « X sur Y leçons terminées » (mêmes calculs qu'aujourd'hui, simple affichage).
- Modules : surtitre `MODULE 01` + titre, repliables, « Module terminé » avec coche quand c'est le cas.
- Leçons : 14 px, 40 px de haut minimum, titres sur plusieurs lignes, plus aucune troncature ; pictos d'état de 16 px (coche pleine, fond pâle + filet, rond vide).
- Encart lives conservé mais en gris, plus de jaune sur fond sombre.
- Communauté déplacée en bas du menu en lien discret ; le fil des derniers posts de l'accueil reste dans la page, sous le parcours.

**3. Typographie**
- Metropolis Light 300, Regular 400, Bold 700, uniquement sur `.lms-learner`.
- H1 34 px, H2 24 px, H3 19 px, texte 16 px / 1,6, navigation 14 px / 1,4, surtitres 12,5 px capitales, interlettrage 0,08em.

**4. Composants**
- Tokens `--st-*` complétés : `--st-cream #F7F5F0`, `--st-yellow-pale`, `--st-radius-sm 10px`, `--st-radius-panel 22px`, `--st-reading 68ch`. Les tokens existants ne changent pas (le builder s'en sert).
- Bordures supprimées ou ramenées à 1 px anthracite 8 %, ombres retirées. Arrondi 10 px pour les blocs, 22 px pour les grands panneaux.
- Plus de cartes imbriquées autour de la leçon (Card shadcn retiré du lecteur apprenant). Points clés en pastilles jaune pâle 28 px, chiffre anthracite.
- Retours de quiz en vert et rouge doux ; boutons secondaires en contour fin.

**5. Identité**
- Header de 68 px : logo SuperTilt Academy lisible, fil d'Ariane, avatar et cloche existants.
- Panneau d'accroche : texte à gauche, picto 200 px à droite sans cadre. Sur mobile, le picto passe au-dessus et se réduit.
- Accueil du cours : picto de bienvenue, arc « parcours » de la charte sur la progression, soleil texturé seulement à 100 %.
- Un crayonné au plus par écran (soulignement du H1 sur l'accueil).

## Picto de chaque leçon

Catalogue unique `src/lib/academyIllustrations.ts` : clés thématiques vers `https://supertilt.fr/wp-content/uploads/2026/11/<fichier>.webp` (tables du skill, sans variantes `-1`, `-2` ni `.png`).

Choix automatique, sans toucher aux leçons (fonction pure testée) :
1. Accueil du cours : `accueil` ; fin de module ou parcours : `felicitations` ; état vide : `vide`.
2. Leçon de quiz, d'exercice ou de dépôt : `action` ; ressources : `ressources`.
3. Sinon, mots-clés du titre sans accents ni majuscules (« communauté », « pause », « exercice », « ressource »…).
4. Sinon : 1re leçon d'un module → `parcours`, autres → `comprendre`.
5. Dans un thème, choix stable par l'identifiant de la leçon, pour que la même leçon garde toujours son picto.

Le panneau d'accroche s'affiche pour la 1re leçon de chaque module et les leçons d'introduction, pas sur toutes. Deux illustrations au plus par écran.

## Fichiers concernés
- `src/index.css` : `@font-face`, tokens, styles scopés `.lms-learner`.
- `public/fonts/metropolis/*.woff2` (nouveau) + `OFL.txt`.
- `src/components/lms/LmsCourseLayout.tsx` : grille, classe racine, tiroir mobile.
- `src/components/lms/LearnerCourseHeader.tsx` : header.
- `src/components/lms/CourseHomeSidebar.tsx` : navigation, Communauté en bas.
- `src/components/lms/HomeIntroBox.tsx`, nouveau `LessonHero.tsx`, nouveau `LessonFooter.tsx`.
- `src/pages/LmsCoursePlayer.tsx`, `src/pages/LmsCourseHomePage.tsx` : présentation seulement.
- `src/components/lms/blocks/LessonBlocksPlayer.tsx` et habillage des visionneuses par CSS scopé, sans changer leur code de rendu.
- `src/lib/academyIllustrations.ts` + test ; `AGENTS.md` (règle de scoping) ; mémoire design.

## Risques et vérifications
- **Builder impacté** : tout est sous `.lms-learner`. Capture builder avant/après, rien ne doit bouger.
- **Bloc cassé** : page de test locale (non publiée) qui rend les 40 types de blocs, capturée en desktop 1 440, tablette 834 et mobile 390.
- **Embeds isolés** : hauteur des iframes HTML, Tally et Google Agenda revérifiée ; Metropolis ne s'y applique pas.
- **Logique** : aucune modification des hooks ni des services ; `npm test`, `npm run typecheck`, `check-rules.sh`.
- **Parcours réel** : connexion d'un apprenant de test dans ce brouillon, ouverture d'une leçon, « Leçon suivante », marquage terminé et progression relue dans le menu.
- **Accessibilité** : contraste AA du gris secondaire (≥ 60 %), focus visible, tiroir mobile au clavier.

## Points à confirmer
- Source de Metropolis : version OFL de Chris Simpson en WOFF2, sauf si tu as les fichiers de la charte.
- Fichiers SVG « parcours », crayonnés, soleil et flèche de la charte : je ne les ai pas dans le projet. Sans eux, je n'improvise pas de courbe et ces éléments restent en attente.
- Durée de leçon : affichée seulement si elle existe déjà dans les données.
