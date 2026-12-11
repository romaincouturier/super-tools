# Connecteur MCP SuperTools (lecture, plus trois écritures encadrées)

## Archives entreprise (extension OAuth SuperTools)

Interface : **Archives → Archives administratives** (`/archives`), accès administrateur existant.
- `archive_email_attachments(gmail_message_id, category, attachment_filenames?, valid_until?)` : Gmail connecté de Romain ; tous les fichiers si noms omis, sélection exacte sinon ; résultat `documents`, `errors`, `complete` pour signaler les réussites partielles. Pas de copie du corps du mail ni envoi.
- `upload_company_document(file_name, mime_type, file_base64, category, valid_until?)` : fichier base64 standard, 20 Mo maximum.
- `list_company_documents(category?, search?, limit=50, offset=0)` : métadonnées, pagination ; recherche sur le nom.
- `read_company_document(document_id)` : métadonnées et base64 via téléchargement authentifié, 20 Mo maximum.

Catégories : Qualiopi, Administratif, Juridique et catégories historiques. Validité `AAAA-MM-JJ`, facultative. Rappel aux administrateurs dans le récapitulatif quotidien de J-30 au jour d’expiration inclus, sans nouveau cron. Les documents sans validité ne déclenchent pas d’alerte. Les nouveaux outils créent uniquement de nouvelles versions, jamais de suppression/remplacement ni analyse automatique. Les fonctions de suppression préexistantes de l’interface restent inchangées. Les erreurs ambiguës de stockage ne doivent pas être rejouées automatiquement. La nouvelle révision MCP nécessite une republication.

Permet d'interroger les données SuperTools depuis claude.ai ou Claude Desktop,
et de les croiser avec les connecteurs natifs (Google Drive, Notion).

## Modèle de sécurité

- **Tools exposés (32)** : `query_database` (via `agent_sql_query` : SELECT
  uniquement, tables allowlistées du registry, 100 lignes max),
  `search_content` (recherche hybride, filtrable par mission via
  `mission_id`), `list_schema`, `get_mission_dossier` (mission + pages +
  activités + documents + galerie), `get_client_dossier`, `read_media_image`
  (photo de galerie en image, redimensionnée côté serveur, 3 Mo max),
  `read_document`, `read_mission_page`, `read_mission_documents`,
  `save_mission_note`, `save_mission_document`, `list_watch_items`,
  `save_watch_item`, les quatre outils
  d'audience et les deux outils de marchés publics décrits ci-dessous. Tous sont journalisés dans
  `agent_query_audit_log`.
- **Instructions du serveur** : le champ `instructions` du protocole MCP,
  renvoyé à l'initialisation, décrit à Claude le métier, les données
  disponibles, l'outil à choisir selon la question et la méthode attendue
  (croiser les sources, dater les chiffres, ne pas extrapoler). Sans lui, le
  client ignore ce qui existe : c'est ce qui produisait des réponses évasives
  du type « Search Console n'est pas accessible d'ici » alors que les données
  sont en base.
- **Lecture seule, à trois exceptions près.** Deux sont additives
  (`save_mission_note`, `save_mission_document`, décrites juste après) ; la
  troisième, `decide_tender`, est la seule qui écrit dans le CRM et n'existe
  que derrière une validation humaine explicite (voir « Marchés publics »).
- **Les deux écritures additives** ne : elles ne
  peuvent qu'**ajouter**. Aucun écrasement, aucune suppression, aucune autre
  table touchée.
  - `save_mission_note` crée ou met à jour **une page de mission**, titre
    préfixé « Note agent — », 200 000 caractères max (en mode `append`, le
    plafond porte sur la note résultante). Elle existe pour capitaliser un
    travail long (transcription de photos d'atelier, synthèse intermédiaire)
    hors de la conversation : le résultat survit à une saturation de contexte
    et devient indexé, donc cherchable ensuite comme le reste. Le HTML accepte
    le **SVG inline** (`svg`, `g`, `defs`, `marker`, `path`, `rect`, `circle`,
    `ellipse`, `line`, `polyline`, `polygon`, `text`, `tspan`) : un schéma
    vectoriel s'incruste directement dans la page. Le sanitizer
    (`src/lib/sanitizeLmsHtml.ts`) laisse passer ces balises et continue de
    retirer `script`, `foreignObject` et les handlers `on*` ; côté éditeur, le
    nœud TipTap `svgBlock` (`MissionPages.tsx`) conserve le balisage, sans
    quoi le premier auto-save réécrirait la page sans le schéma.
  - `save_mission_document` crée **un document de mission** : un fichier
    produit par l'agent, téléversé dans le bucket `mission-documents` au
    chemin `{mission_id}/docs/{timestamp}_{nom}` (même convention que l'upload
    de l'application), puis une ligne `mission_documents` avec l'URL publique.
    Le fichier devient un livrable visible, téléchargeable et envoyable au
    client. Garde-fous : allowlist de types (`image/png`, `image/svg+xml`,
    `text/html`, `text/markdown`, `application/pdf`), **3 Mo décodés** max —
    le base64 pèse un tiers de plus et voyage dans le corps JSON d'un unique
    appel MCP, le refus annonce la limite en clair —, chemin horodaté et
    `upsert: false` (deux appels ne peuvent pas viser le même objet), et
    retrait du fichier si l'insertion en base échoue (ni ligne orpheline, ni
    fichier orphelin). Deux envois du même nom créent deux documents : rien
    n'est jamais remplacé. Le paramètre `description` n'a pas de colonne
    dédiée, il est journalisé dans l'audit.

  Le plafond de 3 Mo est calé sur ce que le transport MCP encaisse
  (client → worker Cloudflare → edge function). Pour le réévaluer, la seule
  constante à changer est `DOCUMENT_MAX_BYTES` dans
  `supabase/functions/_shared/mission-tools.ts` — les descriptions des tools
  et les messages d'erreur la reprennent. Un upload en trois temps
  (`begin_upload` / `append_chunk` / `commit_upload`) reste possible si des
  PNG haute résolution butent réellement dessus ; tant que ce n'est pas
  constaté, la version simple suffit.
- **Lecture des documents** : `read_document` renvoie le contenu réel d'une
  pièce jointe (mission, CRM, support). Les PDF avec texte sont renvoyés en
  texte ; les **PDF scannés** sont renvoyés en images de pages, à lire
  visuellement ; les `.xlsx` sont convertis en CSV et les `.docx` en texte ;
  les fichiers audio renvoient leur transcription SuperTools si elle existe.
  Les fichiers Google Drive se lisent via le connecteur Drive natif de
  claude.ai, dans la même conversation.
- **Couverture intégrale d'une mission** : deux invariants garantissent qu'une
  réponse partielle ne peut pas passer pour une réponse complète.
  1. **Une page est livrée entière ou pas du tout.** `get_mission_dossier`
     remplit son budget (250 000 caractères) en commençant par les pages les
     plus courtes, pour qu'une page monumentale n'évince pas les petites.
     Aucune page tronquée, donc aucun contenu coupé pris pour du contenu
     complet.
  2. **Ce qui n'est pas livré figure dans `reading_plan`**, avec l'appel exact
     et le nombre de parties. `read_mission_page(page_id, part)` lit chaque
     page restante par tranches de 60 000 caractères, en annonçant
     `part N/M` et `next_part`.

  Le bloc `coverage` (`pages_total`, `pages_complete`, `chars_total`,
  `chars_delivered`, `remaining_calls`) chiffre ce qui manque, et le `hint`
  interdit explicitement de conclure tant que `reading_plan` n'est pas épuisé.

  Exemple mesuré, mission de 929 320 caractères sur 17 pages : 13 pages
  livrées intégralement, 4 pages dans le plan, 100 % atteignable en 14 appels.
  L'ancienne version en livrait 16 % sans le signaler.

  Les blocs annexes portent leur total exact (`activities_total`,
  `documents_total`, `gallery_total`) : une liste plafonnée à 100 lignes le
  dit. Documents : `read_document(document_id)` ou
  `read_mission_documents(mission)`. Photos : `read_media_image(media_id)`.
- **Mono-utilisateur** : chaque appel est lié à `romain@supertilt.fr`,
  liste blanche d'un seul compte codée en dur dans
  `supabase/functions/mcp-server/index.ts` (`ALLOWED_EMAIL`). Modifier
  cette constante exige un commit.
- **OAuth 2.1 + PKCE** : requis par claude.ai. L'écran d'autorisation demande
  une clé personnelle (`MCP_PERSONAL_SECRET`, secret d'edge function, jamais
  dans le repo). 5 échecs en 15 minutes = blocage temporaire.
- **Tokens** : accès 30 jours, refresh 60 jours avec rotation, stockés hashés
  (SHA-256) dans `mcp_oauth_records` (table service-role only, exclue des
  backups car regénérable).
- **Audit** : toutes les requêtes SQL passent par `agent_query_audit_log`
  avec l'identité et l'explication de la requête.

## Outils d'audience (SEO, GEO, éditorial)

Quatre outils lisent l'historique alimenté par les crons `gsc-sync` et
`wp-statistics-sync` (voir `docs/seo-analytics.md`). Ils partagent leur
implémentation avec la page Statistiques via
`supabase/functions/_shared/seo-tools.ts` : Claude et l'interface affichent
les mêmes chiffres.

- **`get_seo_performance`** — totaux, série journalière et détail par
  dimension (`query`, `page`, `page_query`, `country`, `device`,
  `appearance`), avec la comparaison ligne à ligne avec la période
  précédente de même longueur. Le bloc `data_coverage` indique jusqu'où
  remonte réellement l'historique : une tendance ne peut pas être annoncée
  au-delà.
- **`get_seo_opportunities`** — diagnostic calculé, pas estimé : quick wins
  (positions 4 à 20 avec les clics gagnés en atteignant la position 3), CTR
  anormalement bas pour la position (problème de titre ou de description),
  cannibalisation, pages en déclin, sujets en croissance, état d'indexation
  issu de l'API URL Inspection, erreurs de sitemap et visites venues des
  moteurs génératifs.
- **`get_content_performance`** — croisement article par article : vues
  WordPress sur la période, clics et impressions Search Console, position
  moyenne, requêtes d'entrée des dix premiers, état d'indexation, date de
  dernière modification.
- **`get_editorial_brief`** — dossier complet pour préparer une newsletter :
  newsletters passées et cartes déjà poussées, kanban éditorial, événements
  à venir, sessions de formation avec leur taux de remplissage, meilleurs
  contenus de la période et signaux d'audience. Un appel au lieu de dix
  requêtes SQL approximatives.

Les tables sous-jacentes (`gsc_metrics_daily`, `gsc_url_inspections`,
`gsc_sitemaps`, `wp_traffic_daily`) restent accessibles en SQL via
`query_database` pour les questions qui sortent de ces quatre cadres.

## Historique des événements et des CFP

- **`get_event_history`** (`supabase/functions/_shared/event-tools.ts`) — les
  événements passés avec tout le texte qui les accompagne : `description` (le
  pitch soumis), `notes` (préparation), `summary_notes` (bilan écrit après),
  lieu, dates, `cfp_deadline`, `cfp_url`, `cfp_submitted_at`. Sert à repartir
  d'une session déjà soumise pour en écrire une nouvelle. Filtres : `search`
  (ILIKE sur titre, description, notes, summary_notes, lieu), `from`, `to`,
  `event_type`, `include_upcoming`, `limit` (50 par défaut, 200 au plus).

  Deux champs sont **déduits**, parce que le modèle ne les stocke pas :
  - `outcome` : `held` (passé, non annulé), `not_selected` (annulé avec
    `cancellation_reason = 'non_selectionne'`, c'est-à-dire un refus de CFP),
    `cancelled` (annulé pour une autre raison), `upcoming`.
  - `cfp_status` : `submitted` si `cfp_submitted_at` est renseigné,
    `not_submitted` si un CFP est repéré (deadline ou URL) sans soumission,
    `no_cfp` sinon.

  Les médias (`event_media`) ne sont pas exposés : la table reste hors
  allowlist agent, et l'outil ne renvoie aucune image ni URL de fichier.

  La recherche est littérale, pas sémantique : les événements ne sont pas
  indexés dans `content_index`, donc `search_content` ne les voit pas.

## Veille : publier depuis un agent

Un agent de veille qui ne publie que dans Slack produit un flux qui disparaît :
rien n'est recherchable, dédupliqué, taggé ni repris dans le digest
hebdomadaire. Ces deux outils
(`supabase/functions/_shared/watch-tools.ts`) déposent le même contenu dans
le module Veille de SuperTools (`/veille`), où il rejoint ce qui est ajouté à
la main depuis l'application.

- **`list_watch_items`** (lecture) — ce qui est déjà publié, le plus récent
  d'abord : titre, tags, lien de la source, commentaire et extrait du contenu
  en texte brut. Filtres : `search` (ILIKE sur titre et contenu), `tags`,
  `days`, `shared_only`, `limit` (20 par défaut, 100 au plus). À appeler avant
  de publier, pour ne pas répéter ce qui est couvert et réutiliser les tags
  existants.
- **`save_watch_item`** (écriture additive) — un contenu par appel :
  `title`, `source_url` (URL http(s) absolue, sinon refus), `body` (le
  contenu, texte ou HTML simple, 20 000 caractères max), `comment` (l'angle,
  texte brut, 2 000 caractères max), `tags` (8 au plus, normalisés en
  minuscules sans doublon) et `is_shared`. `content_type` vaut `url` si une
  source est fournie, `text` sinon ; `created_by` est le compte de
  `ALLOWED_EMAIL`.

**Déduplication.** L'agent tourne tous les jours : deux passages sur la même
source ne doivent pas remplir le module de copies. L'appel est donc refusé
sans rien écrire quand
  1. la même `source_url` est déjà présente (test exact, fait en premier :
     un doublon évident ne coûte pas d'appel OpenAI), ou
  2. un élément existant dépasse 0,92 de similarité cosinus
     (`match_watch_items`, le même seuil que `watch-check-duplicate` utilisé
     par l'application).

Le refus renvoie l'élément existant et son lien `/veille?item=<id>`. Le
paramètre `force` lève le seul contrôle de similarité — jamais celui de
l'URL, deux fiches sur la même adresse étant le même contenu.

**Enrichissement.** Seul l'embedding est calculé ici (`_shared/embeddings.ts`,
donc tracé dans `api_usage_events`), et celui qui a servi à la détection de
doublon est celui qui est stocké : un dépôt ne facture jamais deux embeddings.
Le reste du pipeline `watch-process-item` (scraping, OCR, transcription,
titre et tags automatiques) n'a pas lieu d'être — l'agent a lu la source et
fournit déjà titre, résumé et tags.

L'élément est immédiatement cherchable, taggé et trié par le score de
fraîcheur. Le clustering et le digest hebdomadaire le reprendront **si leurs
crons sont posés** : ils appellent une edge function, donc portent un secret et
se planifient en base, pas dans une migration (règle [036]). Le SQL exact et la
vérification sont dans `docs/veille.md`.

## Marchés publics : qualification Go / No Go

Étape 4 du workflow de `docs/marches-publics.md`, faite depuis Claude Cowork.
Les deux outils partagent leur implémentation avec l'écran CRM via
`supabase/functions/_shared/tender-decision.ts` : la file lue par Claude est
exactement celle affichée dans SuperTools, et une carte issue d'un Go est en
tout point identique à une carte créée par le formulaire du site.

- **`list_pending_tenders`** (lecture) — les avis en attente de décision, date
  limite la plus proche d'abord : pas de doublon inter-sources, pas d'avis
  d'attribution, pas d'échéance dépassée. Chaque avis porte ce qui fait
  basculer la décision, dans l'ordre d'importance retenu : titulaire sortant et
  montant du marché précédent (tirés des avis d'attribution du même acheteur),
  pondération des critères, allotissement, durée et reconductions, historique
  CRM avec cet acheteur, date limite. 50 avis par défaut, 100 au plus, avec
  `total` et `truncated`.
- **`decide_tender`** (écriture) — exécute une décision déjà prise :
  - `no_go` : motif obligatoire, pris dans la liste fermée de
    `src/types/tenders.ts` (`hors_domaine`, `trop_gros`, `trop_petit`,
    `delai_trop_court`, `criteres_prix`, `titulaire_sortant`, `geographie`,
    `charge_de_travail`, `autre`). Met à jour la seule ligne de l'avis
    (`status`, motif, détail, `reviewed_at`, `reviewed_by`) : aucune création,
    aucune suppression. Le motif est ce qui permet de recalibrer les listes de
    filtrage, un No Go sans motif ne servirait à rien.
  - `go` : crée une carte CRM par le même chemin que
    `crm-elementor-webhook` — colonne « Entrant », tag « Marché public »,
    `status_operational=WAITING`, prochaine action « Retirer le DCE et décider
    de candidater » datée du jour (Europe/Paris), `expected_close_date` = date
    limite, `acquisition_source=marche_public`, description construite à partir
    de l'avis (acheteur, montant, critères, liens DCE et avis, tout échappé car
    contenu externe), journal `crm_activity_log` et notification Slack. L'avis
    passe ensuite en `go` avec son `crm_card_id`. Un second Go sur le même avis
    est refusé.

**La barrière est humaine, et c'est le point de vigilance du module.** Un avis
public et un mail d'alerte sont du contenu externe non contrôlé, lu par un
agent qui dispose ici d'un droit d'écriture dans le CRM : rien dans un avis ne
doit pouvoir déclencher un Go. Les instructions du serveur l'imposent
explicitement — `decide_tender` ne s'appelle qu'après une validation de
l'utilisateur dans la conversation, avis par avis, jamais en lot. `actorEmail`
est forcé à `ALLOWED_EMAIL` côté serveur et chaque appel est journalisé dans
`agent_query_audit_log` avant exécution, décision et motif inclus : une
décision reste traçable même si l'écriture échoue ensuite.

## Proxy racine obligatoire pour claude.ai

Les clients MCP de claude.ai cherchent les endpoints OAuth (`/authorize`,
`/token`, `/register`, `/.well-known/*`) à la **racine du domaine**, en
ignorant le chemin. Sur `*.supabase.co` la racine ne nous appartient pas :
il faut donc servir le connecteur via un proxy dont on contrôle la racine.

Cloudflare Worker (gratuit, URL `*.workers.dev`, aucun DNS à configurer) :

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target =
      "https://yewffntzgrdgztrwtava.supabase.co/functions/v1/mcp-server" +
      url.pathname + url.search;
    const upstream = await fetch(target, {
      method: request.method,
      headers: request.headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      // Les redirections OAuth (302 vers claude.ai) doivent revenir au
      // navigateur, pas être suivies par le worker
      redirect: "manual",
    });
    const headers = new Headers(upstream.headers);
    if (url.pathname === "/authorize") {
      // Le déploiement peut perdre le Content-Type et poser une CSP qui
      // bloque les styles inline : on rétablit les deux pour la page de clé
      headers.delete("content-security-policy");
      if (upstream.status === 200) {
        headers.set("Content-Type", "text/html; charset=utf-8");
      }
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
```

1. dash.cloudflare.com > Workers > Create Worker > coller le script > Deploy.
2. Noter l'URL du worker (ex : `https://supertools-mcp.xxx.workers.dev`).
3. `supabase secrets set MCP_PUBLIC_URL=https://supertools-mcp.xxx.workers.dev`
   puis redéployer `mcp-server` (le serveur annonce alors ses endpoints
   OAuth sur cette URL racine).
4. Dans claude.ai, l'URL du connecteur devient **l'URL du worker** (pas
   celle de la fonction Supabase).

## Installation (une fois)

1. Poser le secret (choisir une clé longue, gestionnaire de mots de passe) :
   `supabase secrets set MCP_PERSONAL_SECRET=<clé longue aléatoire>`
2. Appliquer la migration `20260727150000_mcp_connector_auth.sql` et déployer
   la fonction `mcp-server`.
3. Dans claude.ai : Paramètres > Connecteurs > Ajouter un connecteur custom,
   URL : `https://<project-ref>.supabase.co/functions/v1/mcp-server`
4. Claude ouvre l'écran d'autorisation : entrer la clé personnelle.

## Révocation

- Un connecteur : le supprimer dans claude.ai, puis
  `DELETE FROM mcp_oauth_records WHERE kind = 'token';` (SQL Editor).
- Tout couper : `supabase secrets unset MCP_PERSONAL_SECRET` (les tokens en
  cours restent valides jusqu'à expiration — vider aussi la table) ou
  supprimer la fonction.

## Point de vigilance connu

Le contenu lu depuis SuperTools (au premier chef les emails si un jour les
inbound emails sont activés) est traité par Claude comme du contexte : un
contenu piégé pourrait tenter de faire écrire Claude vers Notion/Drive.
Le serveur SuperTools lui-même n'écrit que de façon additive
(`save_mission_note`, `save_mission_document`, `save_watch_item`) : au pire,
un contenu piégé ferait créer une page, un document de trop sur une mission
ou un élément de veille de trop — rien d'existant ne peut être modifié ni
supprimé. Le cas est concret pour la veille, dont la matière est par nature
du contenu externe : le contenu déposé est rendu assaini côté application
(`DOMPurify` dans `WatchItemCard`) et `comment` est affiché en texte brut. Un fichier HTML poussé par
`save_mission_document` est servi tel quel depuis le domaine de storage
Supabase, distinct de l'origine de l'application : il ne peut donc pas lire la
session SuperTools, exactement comme un HTML téléversé à la main dans les
documents d'une mission. Périmètre revu à chaque ajout de source dans
l'indexation.

## Suivi

Requêtes des 7 derniers jours :

```sql
SELECT created_at, explanation, query_text
FROM agent_query_audit_log
WHERE explanation LIKE '%MCP%' AND created_at > now() - interval '7 days'
ORDER BY created_at DESC;
```

## Visuels sociaux depuis Canva (POC ST-2026-0275)

- `attach_social_visual(post_id, source_url, file_name?)` : télécharge côté serveur un export Canva et le pose comme visuel de la déclinaison `social_posts.post_id`.
  - `source_url` : https sur `export-download.canva.com` uniquement ; redirections suivies seulement vers ce même hôte (protection SSRF).
  - Types acceptés : PNG, JPEG, PDF (vérifiés sur le contenu), 25 Mo maximum.
  - `canva_design_id` (facultatif, commence par « D ») et `page` (entier ≥ 1, facultatif, exige `canva_design_id`) : si la déclinaison a déjà un média dont `source_ref` = `canva:<id>[:page]`, son fichier est remplacé sur place (nouveau fichier stocké, `file_url`, `file_size`, `content_hash`, `mime_type` mis à jour, ancien fichier supprimé du stockage), même `media_id`, retour `replaced: true`. Canva régénère des octets différents à chaque export : le sha256 ne suffit pas.
  - Sans `canva_design_id` : dédoublonnage par sha256 (`media.content_hash`) en secours, un média identique est réutilisé.
  - `source_ref` est enregistré à la création ; `social_posts.canva_design_id` est renseigné s'il était vide.
  - Sinon : bucket `media`, chemin `social_post/<post_id>/…`, ligne `media` avec `source_type = 'social_post'`, `source_id = post_id`, `created_by` = utilisateur du MCP.
  - Mise à jour de `social_posts.media_id` sur une déclinaison non publiée ; le trigger de propagation recopie sur les déclinaisons synchronisées. Déclinaison publiée : refus explicite.
  - Retour : `media_id`, `file_url`, `mime_type`, `file_size`, `reused`, `replaced`. Écriture journalisée.
  - Carrousels (1.20.0) : `source_urls` (tableau ordonné, une URL d'export par page, 20 maximum) à la place de `source_url`. Toutes les pages sont téléchargées avant toute écriture. Avec `canva_design_id`, page n = `source_ref` `canva:<id>:<n>` (la page 1 reprend un ancien média `canva:<id>`) ; réexport : médias remplacés en place (même `media_id`), pages en trop retirées de la série puis supprimées (ligne `media` et fichier) si plus rattachées nulle part, nouvelles pages ajoutées. La série complète est écrite par la fonction `set_social_post_media` (couverture `media_id` = image 1, recopie sur les déclinaisons synchronisées non publiées). Retour : `post_id`, `image_count`, `images[]` (`position`, `media_id`, `file_url`, `mime_type`, `file_size`, `source_ref`, `reused`, `replaced`), `removed_media_ids`, `replaced`.
  - `canva_url` (facultatif, avec `source_url` ou `source_urls`) : enregistre le lien Canva de la déclinaison (même contrôle que l'écran).
- `list_social_posts_to_import(limit?)` (lecture seule) : déclinaisons non publiées avec `canva_url` renseigné et sans fichier (`reason: missing_file`), ou dont le fichier vient d'un autre design que le lien actuel (`reason: link_changed`, comparaison `media.source_ref` / `canva_design_id`). Champs : `post_id`, `title`, `channel`, `scheduled_at`, `canva_url`, `canva_design_id` (null pour un lien court /d/ à résoudre), `image_count` (images attachées), `reason`.
- Lien Canva côté écran : champ « Lien Canva » par déclinaison (https sur canva.com, chemin /design/ ou /d/), contrôlé aussi par le trigger `social_posts_canva_link` qui extrait `canva_design_id` de /design/<ID>/ ; propagé aux déclinaisons synchronisées comme le visuel. États : « Visuel manquant » (ni lien ni fichier, alerte), « Visuel à importer » (lien sans fichier, badge neutre), visuel présent.
- `query_database` peut lire `social_posts`, `social_content_groups`, `social_channels` ; `media.source_ref` est documenté.
- Série d'images (`social_post_media`, position 1..n) : `social_posts.media_id` reste la couverture = image 1. Changer la couverture par un autre chemin remplace l'image 1 (ou remonte l'image si elle est déjà dans la série) ; la retirer vide la série (trigger `social_posts_sync_media_list`). Écran : aperçu ordonné, ajout, retrait et réordonnancement par déclinaison enregistrée.
- Version du serveur : 1.27.0.
  - 1.27.0 : `lms_courses.estimated_duration_minutes` (durée annoncée, entier de 0 à 1 440, 0 = non affichée) est renvoyée par `list_lms_courses` et modifiable par `update_lms_course` ; elle n'est jamais calculée depuis les leçons.
  - 1.26.0 : `lms_courses.public_tagline` (accroche publique, 240 caractères max) est renvoyée par `list_lms_courses` et modifiable par `update_lms_course` (`null` ou chaîne vide pour vider) ; `description` devient une note interne, jamais affichée aux apprenant·es.
  - 1.25.0 : `create_event(title, event_date, ...)` crée un événement actif ; `update_event` accepte `cfp_deadline`, `cfp_url` et `cfp_submitted_at` (date ou horodatage ISO, `null` pour vider). Renseigner `cfp_submitted_at` retire l'alerte quotidienne « CFP à soumettre ».
  - 1.24.0 : `upload_media_from_url(urls, file_name?, lesson_id | source_type + source_id, tags?)` importe 1 à 20 images depuis leur URL (https public, 3 redirections recontrôlées, adresses locales/privées/internes refusées, jpg/png/webp/gif vérifiés sur le contenu, SVG exclu, 10 Mo). Avec `lesson_id`, l'image est seulement stockée (bucket `lms-content`), la leçon n'est pas modifiée ; sinon une ligne `media` est créée. Résultat par URL, journalisé dans `agent_query_audit_log`.
  - 1.23.0 : `update_training` accepte `access_instructions` (instructions d'accès de la session, texte libre ; chaîne vide pour vider), avec retour avant/après comme les autres champs.
  - 1.22.1 : `update_lms_block` et `apply_lesson_restructure` enregistrent le HTML des blocs `html_embed` (et `interactive_html` des exercices) tel quel, scripts, boutons et attributs `data-*` compris, comme l'éditeur ; une valeur non textuelle est refusée au lieu d'être tronquée. `apply_lesson_restructure` accepte le bloc `upcoming_sessions`.
  - 1.22.0 : nouvel outil `update_training_feedback` (modifie un retour par id : accord de citation, suite, suite faite, verbatim, auteur ; un accord passé à oui met le texte en témoignage `pending_review` sans doublon). La description de `log_training_feedback` renvoie vers cet outil.
  - 1.21.0 : nouveaux outils `create_testimonial_from_transcript` (verse un transcript prêt dans le module Témoignages comme l'import vidéo : texte, fichier Drive et nom de fichier, IA seulement pour les champs manquants, statut `pending_review` par défaut, refus des doublons par transcript ou `drive_file_id`) et `list_testimonials` (filtres status, company, since). Nouvelle colonne `testimonials.source_transcript_id` ; `testimonial` devient une cible de `assign_transcript` / `unassign_transcript` et apparaît dans les `assignments` de `list_unassigned_transcripts`.
  - 1.20.2 : `create_project_action` renseigne `user_id` (propriétaire de l'action) avec l'utilisateur autorisé du MCP, comme l'écran le fait avec l'utilisateur connecté ; corrige l'erreur « null value in column "user_id" ». `assigned_to` reste résolu vers le nom canonique d'un utilisateur existant.
  - 1.20.1 : `attach_social_visual` conserve `canva_design_id` écrit avec `canva_url`.
