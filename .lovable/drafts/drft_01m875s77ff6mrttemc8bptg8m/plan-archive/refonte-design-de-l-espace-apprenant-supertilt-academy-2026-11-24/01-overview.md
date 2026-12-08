# Refonte design de l'espace apprenant SuperTilt Academy

Périmètre : `/lms/:courseId/home` et `/lms/:courseId/player` (y compris `/formation-support/:trainingId/lms/:courseId`, qui utilise le même lecteur). Application stricte du skill « supertilt-lms-design ». Aucun changement au builder admin, aux données, à la progression, aux accès ni aux quiz. Aucune leçon modifiée.

## Principe de mise en œuvre

Tout le nouveau style est rangé sous une classe racine `.lms-learner` posée par la mise en page apprenant. Les visionneuses de blocs sont partagées avec les aperçus du builder (règle de parité existante) : on ne change pas leur logique, on les habille uniquement sous `.lms-learner`. Le builder (`.builder-layout`) garde donc Lexend et son rendu actuel.

## Maquette cible de la page leçon
