#!/usr/bin/env bash
# check-rules.sh — Vérifie les règles d'IMPROVEMENTS.md
# Usage:
#   bash scripts/check-rules.sh           # Audit complet (toute la codebase)
#   bash scripts/check-rules.sh --staged  # Uniquement les fichiers staged (pre-commit)
# Exit code: 0 = OK, 1 = violations trouvées
#
# Chaque règle est définie UNE SEULE FOIS, dans l'une des trois sections :
#   1. Règles pattern     — périmètre variable : fichiers staged (--staged) ou src/ (complet)
#   2. Règles fichier fixe — cibles précises, rapides, exécutées dans les DEUX modes
#   3. Audit complet      — scans repo-wide lourds, mode complet uniquement
# Pour ajouter une règle via /learn : la placer dans la bonne section, jamais en double.

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'

STAGED_MODE=false
if [ "${1:-}" = "--staged" ]; then
  STAGED_MODE=true
fi

STAGED_FILES=""
# Pendant un merge, la base est la branche fusionnée (MERGE_HEAD) : ses fichiers
# sont déjà passés par ses propres contrôles et ne sont pas apportés ici.
MERGE_BASE_REF=""
git rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1 && MERGE_BASE_REF="MERGE_HEAD"
if [ "$STAGED_MODE" = "true" ]; then
  STAGED_FILES=$(git diff --cached $MERGE_BASE_REF --name-only --diff-filter=ACM -- '*.ts' '*.tsx' 2>/dev/null || true)
  if [ -z "$STAGED_FILES" ]; then
    echo "Aucun fichier .ts/.tsx staged — skip vérification."
    exit 0
  fi
fi

violations=0
checked=0

# grep sur le périmètre courant : fichiers staged en mode --staged, src/ sinon.
# Flags grep additionnels acceptés après le pattern (-E, -l, ...).
search_files() {
  local pattern="$1"
  shift
  if [ "$STAGED_MODE" = "true" ]; then
    echo "$STAGED_FILES" | xargs -r grep -n "$pattern" "$@" 2>/dev/null || true
  else
    grep -rn "$pattern" src/ --include='*.ts' --include='*.tsx' "$@" 2>/dev/null || true
  fi
}

# Lignes AJOUTÉES par le commit (mode staged uniquement). Les règles en ratchet
# portent sur la dette ajoutée : toucher un fichier legacy pour une raison
# orthogonale n'en ajoute pas, seules les lignes nouvelles comptent.
# Pendant un merge, comparé à MERGE_HEAD (voir STAGED_FILES).
search_added_lines() {
  local pattern="$1"
  shift
  git diff --cached $MERGE_BASE_REF -U0 --diff-filter=ACM -- '*.ts' '*.tsx' 2>/dev/null \
    | awk '/^\+\+\+ /{file=substr($0,7); next} /^\+/{print file ":" substr($0,2)}' \
    | grep -E "$pattern" "$@" || true
}

check() {
  local rule_id="$1"
  local description="$2"
  local cmd="$3"
  local expect_empty="${4:-true}"

  checked=$((checked + 1))
  result=$(eval "$cmd" 2>/dev/null || true)

  if [ "$expect_empty" = "true" ]; then
    if [ -n "$result" ]; then
      echo -e "${RED}FAIL${NC} [$rule_id] $description"
      echo "$result" | head -10
      echo ""
      violations=$((violations + 1))
    else
      echo -e "${GREEN}OK${NC}   [$rule_id] $description"
    fi
  else
    if [ -z "$result" ]; then
      echo -e "${RED}FAIL${NC} [$rule_id] $description"
      violations=$((violations + 1))
    else
      echo -e "${GREEN}OK${NC}   [$rule_id] $description"
    fi
  fi
}

echo "========================================="
echo " Vérification des règles IMPROVEMENTS.md"
if [ "$STAGED_MODE" = "true" ]; then
  echo " (mode staged — fichiers du commit uniquement)"
fi
echo "========================================="
echo ""

# =========================================================
# 1. Règles pattern (périmètre : staged ou src/ selon mode)
# =========================================================

check "001" "Pas de pattern auto-save manuel (utiliser useAutoSaveForm)" \
  "search_files 'saveTimeoutRef\|pendingUpdatesRef' | grep -v 'useAutoSaveForm'"

check "003" "getFileType/resolveContentType non dupliqué" \
  "search_files 'function getFileType\|function resolveContentType\|const getFileType\|const resolveContentType' | grep -v 'src/lib/file-utils.ts'"

check "004" "Pas d'usage direct de file.type (utiliser resolveContentType)" \
  "search_files 'file\.type' | grep -v 'file-utils.ts' | grep -v 'file-utils.test.ts' | grep -v '// safe:' | grep -vi 'resolveContentType\|resolvedContentType' | grep -v '\.d\.ts'"

check "006" "Pas de refetchOnWindowFocus: true dans le code (hors // safe: justifié)" \
  "search_files 'refetchOnWindowFocus:\s*true' | grep -v '// safe:'"

check "007" "DialogContent/SheetContent avec w-full pour le mobile" \
  "search_files 'DialogContent\|AlertDialogContent\|SheetContent' | grep 'max-w-' | grep -v 'w-full' | grep -v 'sm:max-w-md'"

# [010] registerMediaEntry sans deleteMediaFile = fichiers orphelins potentiels
# Known pre-existing: MissionPages.tsx, CrmDescriptionEditor.tsx, useLms.ts
check "010" "registerMediaEntry doit avoir un deleteMediaFile dans le même fichier (nouveaux fichiers)" \
  "search_files 'registerMediaEntry' -l | grep -v 'MissionPages.tsx' | grep -v 'CrmDescriptionEditor.tsx' | grep -v 'useLms.ts' | grep -v 'useLmsUploads.ts' | xargs -r grep -L 'deleteMediaFile' 2>/dev/null"

# [016] React Query mutations dans deps useEffect = boucle infinie
# Heuristique : deps contenant un identifiant update/create/delete + majuscule
# (convention useUpdateXxx → updateXxx). Faux positifs possibles si callback stable (useCallback).
check "016" "Pas d'objet mutation React Query dans les deps d'un useEffect" \
  "search_files '\\], \\[[^]]*\\b(update|create|delete)[A-Z][a-zA-Z]*\\b[^]]*\\]' -E"

check "018" "Utiliser useCopyToClipboard au lieu de navigator.clipboard.writeText" \
  "search_files 'navigator\.clipboard\.writeText' | grep -v 'hooks/useCopyToClipboard.ts'"

check "019" "Utiliser toastError() au lieu de toast({title:\"Erreur...\",...destructive})" \
  "search_files 'toast\\(\\{[^}]*title:\\s*\"Erreur' -E | grep -v 'lib/toastError.ts'"

check "021" "Utiliser useConfirm() au lieu de window.confirm()" \
  "search_files 'if (confirm(' | grep -v 'hooks/useConfirm.tsx'"

check "023" "Utiliser todayAsISO() au lieu de new Date().toISOString().slice(0, 10)" \
  "search_files 'new Date().toISOString().slice(0, 10)' | grep -v 'lib/dateFormatters.ts'"

if [ "$STAGED_MODE" = "true" ]; then
  # [017] et [020] : migrations progressives — legacy restant en codebase,
  # vérifiées uniquement sur les fichiers du commit.
  check "017" "Utiliser <Spinner> au lieu de <Loader2 animate-spin> (lignes ajoutées)" \
    "search_added_lines '<Loader2[^>]*animate-spin' | grep -v 'components/ui/spinner.tsx'"

  # useEdgeFunction est un hook React : la règle ne vise que le front, comme le
  # ratchet [020] du mode complet, qui ne compte que src/.
  check "020" "Préférer useEdgeFunction() au lieu de supabase.functions.invoke() inline (lignes ajoutées)" \
    "search_added_lines 'supabase\\.functions\\.invoke' | grep -v '^supabase/functions/' | grep -v 'src/services/' | grep -v 'src/lib/' | grep -v 'src/hooks/useEdgeFunction.ts'"
fi

# ==========================================================
# 2. Règles fichier fixe (cibles précises, dans les 2 modes)
# ==========================================================

check "005" "Overlays media avec will-change (pas de transition-opacity sans GPU promotion)" \
  "grep -rln 'transition-opacity' src/components/media/ --include='*.tsx' 2>/dev/null | xargs -r grep -L 'will-change' 2>/dev/null"

check "006" "QueryClient a refetchOnWindowFocus: false dans App.tsx" \
  "grep -n 'refetchOnWindowFocus:\s*false' src/App.tsx" \
  "false"

check "011" "globPatterns dans vite.config.ts ne contient pas 'js'" \
  "grep 'globPatterns' vite.config.ts | grep '\.js'"

# [026b] Les 8 edge functions d'upload critiques doivent exister et utiliser le handler partagé.
check "026b" "Les edge functions d'upload utilisent _shared/upload-handler.ts (pas de pattern inline)" \
  "for fn in upload-crm-attachment upload-support-attachment upload-trainer-document upload-training-document-field upload-participant-invoice upload-crm-image upload-participant-convention upload-participant-file; do \
     f=\"supabase/functions/\$fn/index.ts\"; \
     [ ! -f \"\$f\" ] && echo \"VIOLATION: \$f manquant\" && continue; \
     grep -q 'upload-handler' \"\$f\" || echo \"VIOLATION: \$f n'utilise pas _shared/upload-handler.ts\"; \
   done"

check "026c" "uploadSignedConvention et uploadParticipantFile passent par edge function (pas de storage direct)" \
  "f=\"src/services/participants.ts\"; \
   grep -q 'upload-participant-convention' \"\$f\" || echo \"VIOLATION: participants.ts n'invoke plus upload-participant-convention\"; \
   grep -q 'upload-participant-file' \"\$f\" || echo \"VIOLATION: participants.ts n'invoke plus upload-participant-file\"; \
   grep -q 'storage\.upload' \"\$f\" && echo \"VIOLATION: participants.ts utilise storage.upload direct\"; \
   true"

check "027" "Check admin dans useModuleAccess utilise profiles.is_admin (pas un RPC email-hardcodé)" \
  "f=\"src/hooks/useModuleAccess.ts\"; \
   grep -q 'supabase\.rpc(\"is_admin\"' \"\$f\" && echo \"VIOLATION: useModuleAccess appelle le RPC is_admin() — utiliser profiles.is_admin\"; \
   grep -q 'romain@supertilt\.fr' \"\$f\" && echo \"VIOLATION: email hardcodé dans useModuleAccess\"; \
   true"

check "030a" "ChatbotProvider n'utilise pas isAuthenticated (doit vérifier user_metadata.role)" \
  "grep -n 'isAuthenticated\|setIsAuthenticated' src/components/chatbot/ChatbotProvider.tsx"

check "030b" "rag-chatbot bloque les apprenants (403 si role=learner)" \
  "grep -n 'learner' supabase/functions/rag-chatbot/index.ts" \
  "false"

check "030c" "chatbot-query bloque les apprenants (403 si role=learner)" \
  "grep -n 'learner' supabase/functions/chatbot-query/index.ts" \
  "false"

check "030d" "rag-chatbot n'expose pas trainings/formation_configs/improvements" \
  "grep -n '\.from(\"trainings\"\|\.from(\"formation_configs\"\|\.from(\"improvements\"' supabase/functions/rag-chatbot/index.ts"

check "031c" "agent-chat bloque les apprenants (403 si role=learner)" \
  "grep -n 'learner' supabase/functions/agent-chat/index.ts" \
  "false"

check "031d" "notify-lms-comment a une authentification (verifyAuth)" \
  "grep -n 'verifyAuth' supabase/functions/notify-lms-comment/index.ts" \
  "false"

check "031e" "Migration staff_select_guard existe" \
  "test -f supabase/migrations/20260529100000_staff_select_guard.sql && echo 'found'" \
  "false"

# [028] Blocs LMS — tout BlockEditor doit être dans ACTIVE_CONTENT_TYPES de BuilderInsertMenu
{
  menu="src/components/lms/builder/BuilderInsertMenu.tsx"
  lms_violations=""
  for editor_file in src/components/lms/blocks/editors/*BlockEditor.tsx; do
    bname=$(basename "$editor_file" BlockEditor.tsx)
    btype=$(echo "$bname" | sed 's/\([A-Z]\)/_\1/g' | tr '[:upper:]' '[:lower:]' | sed 's/^_//')
    if ! grep -qF "\"$btype\"" "$menu" 2>/dev/null; then
      lms_violations="${lms_violations}MISSING in ACTIVE_CONTENT_TYPES: $btype\n"
    fi
  done
  if [ -n "$lms_violations" ]; then
    echo -e "${RED}FAIL${NC} [028] Tout BlockEditor LMS doit être dans ACTIVE_CONTENT_TYPES de BuilderInsertMenu"
    printf "$lms_violations" | head -10
    violations=$((violations + 1))
  else
    echo -e "${GREEN}OK${NC}   [028] Tout BlockEditor LMS doit être dans ACTIVE_CONTENT_TYPES de BuilderInsertMenu"
  fi
  checked=$((checked + 1))
}

# [035] Liens supports/LMS dans les emails — toute fonction manipulant supports_url
# doit passer par _shared/supports-url.ts (personnalisation ?email= par destinataire).
check "035" "Les edge functions utilisant supports_url importent _shared/supports-url.ts" \
  "grep -rln 'supports_url' supabase/functions/ --include='index.ts' | xargs -r grep -L 'supports-url.ts' 2>/dev/null"

# [037] Observabilité — les points de capture Sentry ne doivent jamais disparaître.
check "037" "Erreurs affichées à l'utilisateur reportées à Sentry (toastError, toast sonner, QueryClient, createErrorResponse)" \
  "grep -q 'reportHandledError' src/lib/toastError.ts || echo 'VIOLATION: toastError.ts ne capture plus vers Sentry'; \
   grep -q 'reportHandledError' src/lib/toast.ts || echo 'VIOLATION: lib/toast.ts (wrapper sonner) ne capture plus vers Sentry'; \
   grep -q 'queryCache: new QueryCache' src/App.tsx && grep -q 'mutationCache: new MutationCache' src/App.tsx || echo 'VIOLATION: App.tsx sans onError global queryCache/mutationCache'; \
   grep -q 'reportEdgeError' supabase/functions/_shared/cors.ts || echo 'VIOLATION: createErrorResponse ne reporte plus les 5xx à Sentry'; \
   true"

# [037c] Sonner — jamais importé directement : passer par le wrapper @/lib/toast
# (exceptions : le wrapper lui-même, le composant Toaster, et les tests qui mockent le module).
check "037c" "Pas d'import direct de sonner (utiliser @/lib/toast)" \
  "grep -rln 'from \"sonner\"' src --include='*.ts' --include='*.tsx' | grep -v 'src/lib/toast.ts' | grep -v 'src/components/ui/sonner.tsx' | grep -v '\.test\.'"

# [037d] Un catch qui reporte à Sentry ne doit pas AUSSI appeler createErrorResponse
# (double événement) : cause/fn se passent via createErrorResponse.
check "037d" "Pas de reportEdgeError + createErrorResponse dans la même fonction edge" \
  "for f in \$(grep -rl 'reportEdgeError' supabase/functions --include=index.ts); do grep -q 'createErrorResponse' \"\$f\" && echo \"VIOLATION: \$f — passer cause/fn à createErrorResponse au lieu de reportEdgeError\"; done"

# [036] Crons pg_cron — pas de vault.decrypted_secrets ni de secret de cron dans
# les nouvelles migrations versionnées (secret dédié inline posé directement en base).
# Les migrations legacy (<= 2026-07-08) sont tolérées : crons re-planifiés en base.
check "036" "Pas de vault.decrypted_secrets / x-cron-secret dans les nouvelles migrations" \
  "for f in supabase/migrations/*.sql; do bn=\$(basename \"\$f\"); ts=\${bn%%_*}; [ \"\$ts\" -gt 20260708235959 ] 2>/dev/null || continue; grep -vE '^\s*--' \"\$f\" | grep -qE 'vault\.decrypted_secrets|x-cron-secret' && echo \"VIOLATION: \$f\"; done; true"

# [046] Réglages en base — un UPDATE de app_settings dans une migration doit être
# conditionné à la valeur attendue, sinon il écrase un réglage fait depuis l'écran
# d'administration (et le réécrase à chaque rejeu). On repère l'UPDATE qui écrit
# setting_value et on exige une seconde occurrence, celle du WHERE.
# Deux migrations du 03/08 (URL GSC, dossiers Drive) sont antérieures à la règle :
# déjà appliquées, valeurs posées une fois pour toutes, laissées telles quelles.
check "046" "Migrations app_settings — UPDATE de setting_value conditionné à la valeur attendue" \
  "for f in supabase/migrations/*.sql; do bn=\$(basename \"\$f\"); ts=\${bn%%_*}; [ \"\$ts\" -gt 20260803155909 ] 2>/dev/null || continue; grep -vE '^[[:space:]]*--' \"\$f\" | awk -v F=\"\$f\" '/UPDATE[[:space:]]+public\.app_settings/{u=1;s=\"\"} u{s=s\" \"\$0} u&&/;[[:space:]]*\$/{u=0; if (s ~ /SET[[:space:]]+setting_value/ && gsub(/setting_value/,\"&\",s) < 2) print \"VIOLATION: \" F \" — UPDATE setting_value sans condition sur la valeur precedente\"}'; done; true"

# [047] Buckets storage — les nouveaux buckets sont privés. La politique de
# l'espace de travail refuse les buckets publics, et sur un bucket privé c'est
# la policy SELECT de storage.objects qui autorise le téléchargement.
# Les buckets antérieurs au 04/08/2026 sont legacy : publics et déjà en service.
check "047" "Pas de nouveau bucket storage public dans les migrations" \
  "for f in supabase/migrations/*.sql; do bn=\$(basename \"\$f\"); ts=\${bn%%_*}; [ \"\$ts\" -gt 20260804162002 ] 2>/dev/null || continue; grep -vE '^[[:space:]]*--' \"\$f\" | awk -v F=\"\$f\" '/INSERT INTO storage\\.buckets/{u=1;s=\"\"} u{s=s\" \"\$0} u&&/;[[:space:]]*\$/{u=0; if (s ~ /,[[:space:]]*true[[:space:]]*,/) print \"VIOLATION: \" F \" — bucket cree en public, les buckets doivent etre prives\"}'; done; true"

# [071] Jeton de flux public — une table qui porte un jeton de signature ou
# d'accès (lien envoyé par email) n'ouvre sa ligne en lecture qu'aux admins.
# Une policy SELECT/ALL plus large livre le jeton, donc le droit de signer ou
# d'accéder à la place du destinataire. Exception annotée : -- token-safe: <raison>.
TOKEN_TABLES="convention_signatures|learner_magic_links|location_contract_signatures|partner_access_tokens|reclamations|sponsor_cold_evaluations|stakeholder_appreciations|trainer_evaluations|training_survey_recipients"
check "071" "Tables à jeton : aucune policy de lecture au-delà des admins dans les nouvelles migrations" \
  "for f in supabase/migrations/*.sql; do bn=\$(basename \"\$f\"); ts=\${bn%%_*}; [ \"\$ts\" -ge 20260924100000 ] 2>/dev/null || continue; awk -v F=\"\$f\" -v T=\"$TOKEN_TABLES\" 'BEGIN{IGNORECASE=1} /^[[:space:]]*--/{if (\$0 ~ /token-safe:/) safe=1; next} /CREATE POLICY/{u=1;s=\"\"} u{s=s\" \"\$0} u&&/;[[:space:]]*\$/{u=0; if (s ~ (\"ON public\\\\.(\" T \")[[:space:]]\") && s ~ /FOR (SELECT|ALL)/ && s !~ /USING[[:space:]]*\\([[:space:]]*public\\.is_admin\\(auth\\.uid\\(\\)\\)[[:space:]]*\\)/ && !safe) print \"VIOLATION: \" F \" — policy de lecture sur une table à jeton : \" s; safe=0}' \"\$f\"; done; true"

# [050] Connecteurs paginés — la boucle de parcours vit dans _shared/ (testable)
# et non dans le handler. Un handler *-sync qui pagine par jeton doit importer
# une fonction de parcours depuis ../_shared/, et le module de parcours (celui
# qui définit walkXxxPages) doit avoir un fichier .test.ts à côté.
check "050" "Connecteurs paginés : parcours dans _shared/ avec test" \
  "for f in supabase/functions/*-sync/index.ts; do [ -f \"\$f\" ] || continue; grep -qE 'iterationNextToken|nextToken|next_page' \"\$f\" || continue; grep -qE 'from \"\\.\\./_shared/' \"\$f\" || echo \"VIOLATION: \$f pagine sans importer de parcours _shared/\"; done; for w in \$(grep -rlE 'export (async )?function walk[A-Za-z]*Pages' supabase/functions/_shared/ 2>/dev/null); do t=\${w%.ts}.test.ts; [ -f \"\$t\" ] || echo \"VIOLATION: \$w (parcours paginé) sans \$t\"; done; true"

# [051] Filtre multi-sources — le TED a sa propre liste CPV (le volume diffère
# du BOAMP à l'échelle européenne), et le filtre de langue inerte a été retiré.
check "051" "TED : liste CPV par source, pas de filtre de langue inerte" \
  "f=supabase/functions/ted-sync/index.ts; [ -f \"\$f\" ] || exit 0; \
   grep -q 'tender_ted_cpv_codes' \"\$f\" || echo \"VIOLATION: \$f ne charge pas tender_ted_cpv_codes (liste CPV propre au TED)\"; \
   grep -qE 'tender_ted_languages|isReadableLanguage' \"\$f\" && echo \"VIOLATION: \$f référence encore le filtre de langue inerte\"; \
   grep -qE 'export function (isReadableLanguage|noticeLanguages)' supabase/functions/_shared/ted.ts && echo \"VIOLATION: filtre de langue inerte toujours exporté dans _shared/ted.ts\"; true"

# [038] Backup — toute table créée en migration doit être dans TABLES_TO_BACKUP
# des deux fonctions de backup, ou exclue explicitement (scripts/backup-exclusions.txt).
check "038" "Toute table migrée est backupée (backup-export + scheduled-backup) ou exclue explicitement" \
  "bash scripts/check-backup-tables.sh"

# [077] Tables créées seulement par Lovable (drizzle/migrations) : comptées par [038]
# (check-backup-tables.sh les inclut), et toute migration de supabase/migrations qui
# les nomme est gardée par to_regclass pour rester rejouable.
check "077" "Tables drizzle-only : migrations supabase gardées par to_regclass" \
  "bash scripts/check-drizzle-tables.sh"

# [040] Évaluations — filtre formation côté client : dropdown dérivée des évaluations
# chargées (trainingOptions), pas de refetch serveur par training_id à la sélection.
check "040" "Évaluations : filtre formation côté client (pas de refetch .eq(training_id))" \
  "grep -n 'eq(\"training_id\"' src/pages/Evaluations.tsx; grep -q 'trainingOptions' src/pages/Evaluations.tsx || echo 'VIOLATION: trainingOptions absent de src/pages/Evaluations.tsx'"

# [041] Agent — chaque extracteur d'indexation doit apparaître dans la liste
# source_types du tool search_content du serveur MCP (référentiels synchronisés).
# agent-chat est gelé depuis le 2026-09-28 : le connecteur MCP est l'agent.
check "041" "Agent : extracteurs index-documents tous listés dans source_types du serveur MCP" \
  "st_line=\$(grep 'Optional filter: crm_card' supabase/functions/mcp-server/index.ts); for ex in \$(grep -oE '^  async [a-z_]+\(' supabase/functions/index-documents/index.ts | sed 's/  async //;s/(//'); do echo \"\$st_line\" | grep -qE \"(: |, )\$ex(,|\\\"|\$)\" || echo \"VIOLATION: extracteur '\$ex' absent de source_types dans mcp-server\"; done"

# [041b] Agent — le prompt de schéma doit rester généré depuis le catalogue
# PostgreSQL. Une liste de colonnes figée dérive (422 colonnes manquantes
# constatées en juillet 2026).
check "041b" "Agent : get_agent_schema_prompt généré depuis pg_catalog (pas de liste figée)" \
  "last=\$(grep -l 'FUNCTION public.get_agent_schema_prompt' supabase/migrations/*.sql | sort | tail -1); \
   [ -n \"\$last\" ] || { echo 'VIOLATION: get_agent_schema_prompt introuvable'; exit 0; }; \
   grep -q 'pg_attribute' \"\$last\" || echo \"VIOLATION: \$last redéfinit get_agent_schema_prompt sans lire pg_attribute\""

# [043] TypeScript — `tsc --noEmit` à la racine ne vérifie AUCUN fichier
# (tsconfig.json est un fichier solution : "files": [] + references, et les
# references ne sont suivies qu'en mode --build). Le garde-fou doit cibler les
# projets, ce que fait `npm run typecheck`.
check "043" "Typecheck : cibler les projets, jamais 'tsc --noEmit' seul" \
  "grep -q '\"typecheck\"' package.json || echo 'VIOLATION: script npm typecheck absent de package.json'; \
   grep -q 'tsc -p tsconfig.app.json' package.json || echo 'VIOLATION: le script typecheck ne cible pas tsconfig.app.json'; \
   grep -rn 'tsc --noEmit' .github/workflows/ .claude/skills/ 2>/dev/null | grep -v 'npm run typecheck' | sed 's/^/VIOLATION: /'"

# [034] Enforcement machine — toute règle d'IMPROVEMENTS.md doit avoir un check ici.
# Whitelist : règles legacy à vérification manuelle documentée.
MANUAL_RULES="002|013|022|024|029|032|033|063"
check "034" "Toute règle d'IMPROVEMENTS.md a un check machine (hors whitelist manuelle)" \
  "for id in \$(grep -oE '^### \[[0-9]{3}\]' IMPROVEMENTS.md | tr -d '#[] '); do \
     echo \"\$id\" | grep -qE '^($MANUAL_RULES)\$' && continue; \
     grep -q \"check \\\"\$id\" scripts/check-rules.sh || grep -qF \"[\$id]\" scripts/check-rules.sh || echo \"VIOLATION: règle [\$id] sans check machine dans check-rules.sh\"; \
   done"

# [066] Un ratchet est un plancher, pas une preuve : sa règle doit dire ce que
# son contrôle ne voit pas. Whitelist : les quatre ratchets antérieurs à la
# règle sont des compteurs de migration progressive, pas des invariants.
RATCHET_LEGACY="017|020|037a|037b"

check "066" "Toute règle en ratchet dit ce que son contrôle ne voit pas" \
  "for id in \$(grep -oE '^[0-9]+[a-z]?=' scripts/rules-ratchet.txt | tr -d '='); do \
     echo \"\$id\" | grep -qE \"^(\$RATCHET_LEGACY)\\\$\" && continue; \
     [ \"\$(sed -n \"/^### \\[\$id\\]/,/^### \\[[0-9]/p\" IMPROVEMENTS.md \
       | grep -ciE 'plancher|ne voit pas|angle mort')\" -gt 0 ] \
       || echo \"VIOLATION [066]: la regle [\$id] est en ratchet sans dire ce que son controle ne voit pas\"; \
   done"

# ====================================================
# 3. Audit complet uniquement (scans repo-wide lourds)
# ====================================================

if [ "$STAGED_MODE" = "false" ]; then

  # [008] CORS centralisé — toutes les fonctions doivent importer depuis _shared/cors.ts
  check "008" "Pas de CORS headers définis localement dans les edge functions" \
    "grep -rn '\"Access-Control-Allow-Origin\": \"\*\"' supabase/functions/ --include='*.ts' | grep -v '_shared/cors.ts' | grep -v '\.test\.ts' | grep -v node_modules"

  # [009] RLS — pas de FOR ALL TO anon USING(true) (full open access)
  # Exclude old migrations whose policies are dropped by later fix migrations
  check "009" "Pas de FOR ALL TO anon USING(true) dans les migrations" \
    "grep -rn 'FOR ALL TO anon USING (true)' supabase/migrations/ --include='*.sql' | grep -v '20260308224610' | grep -v '20260308225436'"

  # [014] Pas d'accès données direct dans les pages agent-chat
  check "014" "Pas de supabase.from() ou fetch() direct dans les pages/composants agent" \
    "grep -rn 'supabase\.from\|\.fetch(' src/components/agent* src/pages/Agent* --include='*.tsx' 2>/dev/null | grep -v 'use[A-Z].*\.ts' | grep -v node_modules | grep -v '// safe:'"

  # [014b] Nouveaux fichiers src/pages ou src/components ne doivent pas importer supabase directement
  # Whitelist: fichiers legacy connus avec accès direct (ne pas modifier sans migration complète)
  LEGACY_DIRECT_SUPABASE="Reclamations|Admin|TimeTracker|MicroDevis|FormationEdit|PictoDico|Evaluations|InboundEmails|BPFReport|FailedEmails|Dropshipping|MissionSummary|FormationDetail|Temoignages|Transcripts|LearnerPortal|SupertiltOrders|ArenaDiscussion|ArenaSetup|EventDetail|LmsCourseHomePage|LmsCommunityAdmin|CrmKanbanBoard|CardDetailDrawer|ProvenanceTab|Step5Email|Step0ClientValidation|KanbanBoard|CommentThread|TranscriptGenerationPanel|ScheduledEmailsSummary|NewOpportunityDialog|UserAccessManager|CardTranscriptsSection|LmsCommunities|Landing|FormulaireRedirect|ForcePasswordChange|ChatbotAdmin|LmsCoursePlayer|AgentChat|BesoinsParticipants|LmsMessages|Auth|CertificateGenerator|PolitiqueConfidentialite|Onboarding|QuoteWorkflow|EventEdit|AdminArchives|ResetPassword|Formations|WoocommerceInbox|LmsLearners|SponsorEvaluation|PartnerPortal|MediaLibrary|Historique|Signup|TrainingSurveyResponse|Catalogue|SignatureConvention|FormationCreate|SignatureLocation|MultiUserSelector|PollingIndicator|GoogleCalendarConnect|WatchItemCard|CardDetailCommunication|CardDetailQualification|CardDetailTabs|CardDetailDialogs|CreateCalendarEventDialog|SentDevisSection|CoachCommercialSettings|CrmDescriptionEditor|CreateTrainingDialog|CronJobsTab|FeatureUsageTab|DbSizeTab|GoogleConnect|RequireStaff|Step1Synthesis|Step3QuoteGeneration|OnboardCollaboratorDialog|EntityMediaManager|MentionTextarea|AiIdeasSearch|NewsletterSection|ContentDashboard|ReviewPanel|ReviewRequestDialog|NotificationBell|UserMenu|ChatbotProvider|KnowledgeBaseManager|ChatbotWidget|ShareEventDialog|SendToContentBoardButton|TemplateReviewReminderCard|TrainerManager|EmailSnippetManager|CrmTagManager|SettingsEmails|AgentIndexationSettings|BackupManager|ApiKeyManager|SettingsGeneral|PostEvaluationEmailManager|BillingSection|TranscriptPromptsSettings|StaffProfileSettings|MissionPages|ImportGoogleEventsDialog|MissionDetailDrawer|GenerateInvoiceDialog|Generate8PDialog|LearnerCourseHeader|CourseHomeSidebar|LessonComments|TrainerSelector|BulkAddParticipantsDialog|FormationDetailSections|AssignedUserSelector|DuplicateParticipantDialog|TrainerEvaluationBlock|TrainerAdequacy|TrainingFormulasManager|ObjectivesEditor|FormationDetailHeader|DuplicateTrainingDialog|ViewQuestionnaireDialog|ParticipantDocumentsDialog|TrainingNameCombobox|UserEmailCombobox|ParticipantFiles|LiveMeetingsSection|ParticipantTraceabilityDrawer|PrerequisitesEditor|FormationDetailParticipants|EmailTimelineComputed|ThankYouEmailPreviewDialog|ProgramSelector|ParticipantEvaluationsBlock|InvoiceSection|DocumentDeliverySection|AttendanceSheetSection|SignedConventionFiles|ConventionSection|ConventionAuditPanel|BroadcastEmailDialog|ForgotPasswordDialog|CatalogFormDialog|OKRAICheckInDraft|OKRAIChat"
  check "014b" "Pas de nouveau import supabase direct dans src/pages ou src/components (whitelist legacy)" \
    "grep -rln 'from.*@/integrations/supabase/client' src/pages src/components --include='*.tsx' 2>/dev/null | while read f; do name=\$(basename \"\$f\" .tsx); echo \"\$name\" | grep -qE \"^(\$LEGACY_DIRECT_SUPABASE)\$\" && continue; echo \"VIOLATION [014b]: \$f\"; done"

  # [015] Pages authentifiées doivent utiliser ModuleLayout + PageHeader
  # Exceptions : pages publiques, auth, learner, error, full-screen spécialisées
  EXEMPT_PAGES="OAuthConsent|ApprenantConnexionRedirect|Auth|CompteSansAcces|Connexion|ConnexionLien|ConnexionDefinirMotDePasse|ConnexionMotDePasseOublie|ConnexionReinitialisation|Signup|AcademySignup|AcademyCourseSelection|ResetPassword|ForcePasswordChange|Landing|PolitiqueConfidentialite|Emargement|Evaluation|Questionnaire|TrainerEvaluation|SponsorEvaluation|ParticipantColdEvaluation|ReclamationPublic|LearnerPortal|LmsCoursePlayer|LmsCourseHomePage|LessonBuilderPage|LmsCourseHomeBuilderPage|NotFound|FormulaireRedirect|Screenshots|AgentChat|ArenaDiscussion|ArenaSetup|ArenaResults|Dashboard|FormationDetail|MissionSummary|TrainingSummary|TrainingSupportPage|Index|Onboarding|SignatureConvention|SignatureDevis|SignatureLocation|SignatureAttestation|GoogleDriveCallback|GoogleCalendarCallback|GoogleCallback|LmsCourseEntry|PartnerPortal|SurveyPublic|TrainingSurveyResponse|BookPublicPage|SupertiltConfirmationEnvoi|ProposerMonJeu|SignerContratDistribution"
  check "015" "Pages authentifiées utilisent ModuleLayout + PageHeader" \
    "for f in src/pages/*.tsx; do case \"\$f\" in *.test.tsx) continue;; esac; name=\$(basename \"\$f\" .tsx); echo \"\$name\" | grep -qE \"^(\$EXEMPT_PAGES)\$\" && continue; has_layout=\$(grep -l 'ModuleLayout' \"\$f\" 2>/dev/null | wc -l); has_header=\$(grep -l 'PageHeader' \"\$f\" 2>/dev/null | wc -l); if [ \"\$has_layout\" -eq 0 ] || [ \"\$has_header\" -eq 0 ]; then echo \"VIOLATION: \$name (ModuleLayout=\$has_layout, PageHeader=\$has_header)\"; fi; done"

  # [012] Composants UI morts (0 imports hors de leur propre fichier)
  check "012" "Pas de composants UI non importés" \
    "for f in src/components/ui/*.tsx; do name=\$(basename \"\$f\" .tsx); count=\$(grep -r \"from.*ui/\$name\" src/ --include='*.tsx' --include='*.ts' -l 2>/dev/null | grep -v \"ui/\$name.tsx\" | wc -l); [ \"\$count\" -eq 0 ] && echo \"DEAD: \$name\"; done"

  # [025] Catch-up mid-session — tout dialog d'ajout de participant doit
  # s'appuyer sur isTrainingOngoing + catchUpAttendanceSignaturesForParticipant.
  check "025" "Dialogs d'ajout de participant utilisent le catch-up mid-session" \
    "for f in src/components/formations/*AddParticipant*.tsx; do [ -f \"\$f\" ] || continue; has_hook=\$(grep -l 'useAddParticipant\\|isTrainingOngoing\\|catchUpAttendanceSignatures' \"\$f\" | wc -l); [ \"\$has_hook\" -eq 0 ] && echo \"VIOLATION: \$(basename \"\$f\") ne s'appuie pas sur le catch-up mid-session\"; done"

  # [026] Uploads — jamais de supabase.storage.upload() + supabase.from().insert/update() dans le même fichier src/
  # Le pattern dangereux est la combinaison storage.upload() + DB insert/update côté frontend :
  # il dépend des policies RLS qui peuvent être cassées par Lovable. Doit passer par une edge function.
  # Exclusions légitimes :
  #   useMedia.ts       — uploadMediaFile() et registerMediaEntry() sont des fonctions SÉPARÉES, les callers
  #                       passent par des edge functions pour l'upload avant d'appeler registerMediaEntry.
  #   useTrainingSupport.ts — upload TUS resumable (gros fichiers) dans une fn isolée, inserts dans d'autres fns.
  check "026" "Pas de storage.upload() + insert/update DB dans le même fichier src/ (passer par edge function)" \
    "for f in \$(grep -rln 'supabase\.storage\.' src/ --include='*.ts' --include='*.tsx' | grep -v '\.test\.' | grep -v '\.spec\.' | grep -v 'useMedia\.ts' | grep -v 'useTrainingSupport\.ts' | grep -v 'services/pearls\.ts'); do \
       has_upload=\$(grep -c '\.upload(' \"\$f\" 2>/dev/null || echo 0); \
       has_insert=\$(grep -cE '\.from\(.*\)\.(insert|update)\(' \"\$f\" 2>/dev/null || echo 0); \
       [ \"\$has_upload\" -gt 0 ] && [ \"\$has_insert\" -gt 0 ] && echo \"VIOLATION: \$f (storage.upload + DB insert/update direct)\"; \
     done"

  # [026d] Aucun supabase.storage.upload() direct dans src/ — DOIT passer par une edge function.
  # Exceptions légitimes :
  #   useMedia.ts          — uploadMediaFile() appelle upload-media-file (edge fn), pas storage direct
  #   useTrainingSupport.ts — bucket géré côté edge fn
  #   services/pearls.ts    — bucket privé client-pearls, écriture bornée par policy storage (module supertilt_fr)
  check "026d" "Aucun storage.upload() direct dans src/ (tout doit passer par une edge function)" \
    "grep -rln '\.storage\.' src/ --include='*.ts' --include='*.tsx' \
       | grep -v '\.test\.' | grep -v '\.spec\.' \
       | grep -v 'useMedia\.ts' | grep -v 'useTrainingSupport\.ts' | grep -v 'services/pearls\.ts' \
       | xargs grep -l '\.upload(' 2>/dev/null \
       | while read f; do echo \"VIOLATION: \$f appelle storage.upload() directement — passer par une edge function\"; done; true"

  # [031] Isolation données apprenants — les NOUVELLES migrations (post-2026-05-29)
  # ne doivent pas introduire de nouvelles failles.
  # « Nouvelle » se juge sur l'horodatage du NOM de fichier, pas sur la date de
  # modification : réécrire une vieille migration (rejouabilité de l'historique)
  # ne doit pas la faire passer pour une migration récente.
  check "031a" "Pas de FOR ALL TO authenticated USING (true) sur les tables sensibles dans les nouvelles migrations" \
    "ls supabase/migrations/*.sql | awk -F/ '\$NF > \"20260529100000\"' | xargs -r grep -En 'FOR ALL TO authenticated USING .true.' 2>/dev/null | grep -E 'crm_|missions|quotes|watch_|improvements|newsletters|email_templates|training_supports|coaching_summaries|agent_schema_registry'"

  check "031b" "Pas de FOR ALL TO anon USING (true) sauf formulaires token-based" \
    "grep -rn 'FOR ALL TO anon USING (true)' supabase/migrations/ | grep -v '20260308225436\|fix_rls_anon\|20260321130000\|20260308224610'"

  # [042] Rejouabilité — les migrations postérieures à la remise à plat de
  # juillet 2026 doivent s'appliquer sur une base vierge. Garde-fou statique ;
  # la vérification complète est `bash scripts/replay-migrations.sh --all --test`.
  check "042" "Migrations récentes idempotentes (CREATE TABLE/INDEX, ADD COLUMN)" \
    "ls supabase/migrations/*.sql | awk -F/ '\$NF > \"20260729000000\"' \
       | xargs -r grep -HnPi 'CREATE TABLE (?!IF NOT EXISTS)|CREATE (UNIQUE )?INDEX (?!IF NOT EXISTS)|ADD COLUMN (?!IF NOT EXISTS)' 2>/dev/null"

  # [042] Une policy créée dans une migration récente doit être protégée contre
  # le rejeu : DROP POLICY IF EXISTS préalable, ou DO ... duplicate_object.
  check "042b" "Migrations récentes : CREATE POLICY protégé contre le rejeu" \
    "ls supabase/migrations/*.sql | awk -F/ '\$NF > \"20260729000000\"' \
       | grep -v '20260915084406_755cee8f-8ff4-4016-bd73-625ad9aaf19e.sql' \
       | xargs -r grep -l 'CREATE POLICY' 2>/dev/null \
       | xargs -r grep -L 'DROP POLICY IF EXISTS\|duplicate_object' 2>/dev/null"

  # [042c] Deux migrations ne peuvent pas partager le même horodatage : la CLI
  # Supabase indexe supabase_migrations.schema_migrations sur cette version et
  # échoue en duplicate key au rejeu.
  check "042c" "Pas deux migrations avec le même horodatage de version" \
    "ls supabase/migrations/*.sql | sed -E 's|.*/([0-9]{14}).*|\\1|' | sort | uniq -d"

  # [042d] Un cron ne se désigne jamais par son identifiant numérique : ce
  # jobid n'existe qu'en production, et le rejeu sur base vierge échoue en
  # « Job N does not exist or you don't own it » (constaté le 03/08/2026, CI
  # rouge sur deux migrations du 29/07). Passer par le nom du job, ou garder
  # l'appel derrière un EXISTS sur cron.job.
  check "042d" "Pas de cron.alter_job/unschedule sur un jobid en dur sans garde" \
    "grep -l 'cron\.alter_job([0-9]\\|cron\.unschedule([0-9]' supabase/migrations/*.sql 2>/dev/null \
       | xargs -r grep -L 'FROM cron.job WHERE jobid' 2>/dev/null"

  # [061] Les valeurs que Pennylane possède ont été relevées sur des factures
  # réelles du compte, pas déduites : le taux d'exonération s'écrit "exempt" et
  # non FR_000 (F-2026-116, F-2026-141), et la création d'un client passe par
  # individual_customers / company_customers avec un billing_address imbriqué,
  # pas par un POST /customers qui n'existe pas. Les deux erreurs initiales
  # étaient invisibles au typage et à des tests verts. Le test épingle donc ces
  # valeurs avec la facture qui en fait foi : les remplacer sans nouveau relevé
  # casse ce check au lieu de casser la production.
  check "061" "Valeurs Pennylane relevées et épinglées par un test citant une facture réelle" \
    "for v in exempt individual_customers company_customers billing_address 'F-2026-'; do \
       grep -q \"\$v\" supabase/functions/_shared/pennylane-quotes.test.ts \
         || echo \"valeur relevée absente du test : \$v\"; \
     done"

  # [052a] Le rafraîchissement d'un token Google vit dans _shared/google-oauth.ts.
  # Cinq copies coexistaient, divergentes sur la gestion d'erreur, dont aucune ne
  # traitait la réponse 200 portant un corps d'erreur (31/08/2026).
  check "052a" "Aucune copie du refresh OAuth Google hors _shared/google-oauth.ts" \
    "grep -rn 'grant_type: \"refresh_token\"' supabase/functions --include='*.ts' \
       | grep -v '_shared/google-oauth.ts'"

  # [052b] Une table extension → MIME recopiée finit par diverger : seules
  # certaines connaissaient .mov, ce qui aurait envoyé les vidéos dans Drive en
  # application/octet-stream sans la moindre erreur (31/08/2026).
  # Une table par runtime, pas une par fichier : le frontend et les edge
  # functions ne peuvent pas importer le même module, mais chaque côté n'a
  # qu'une référence — _shared/mime-types.ts et src/lib/file-utils.ts. Une
  # liste d'extensions autorisées (input accept, validation de bucket) n'est
  # pas une table de conversion et n'est pas visée : la signature cherchée est
  # une entrée de conversion bureautique ou vidéo.
  check "052b" "Aucune table extension → MIME hors des deux fichiers de référence" \
    "grep -rnE '^[[:space:]]+(mov|docx|xlsx|pptx): \"(image|video|audio|application|text)/' \
       supabase/functions src --include='*.ts' 2>/dev/null \
       | grep -v '_shared/mime-types.ts' | grep -v 'src/lib/file-utils.ts'"

  # [052c] Le protocole Pennylane (URL de base de l'API externe et en-tête
  # Authorization associé) vit dans _shared/pennylane.ts. Deux appelants le
  # partagent déjà — pennylane-proxy (front) et le tool MCP create_quote — et
  # une troisième copie ferait diverger le token, les en-têtes de version
  # d'API et la forme des erreurs remontées.
  check "052c" "Aucun appel direct à l'API Pennylane hors _shared/pennylane.ts" \
    "grep -rn 'app.pennylane.com/api/external' supabase/functions --include='*.ts' \
       | grep -v '_shared/pennylane.ts' | grep -v '\.test\.ts:'"

  # [053] new Response(corps, { status: 204 }) lève une TypeError — un statut
  # sans corps ne peut pas en porter. Dans un mock, le test part alors dans le
  # catch et le chemin nominal n'est jamais exercé, en restant vert.
  check "053" "Aucun mock construisant une Response à corps sur un statut 204/205/304" \
    "grep -rnE 'new Response\\([^)]*[\"'\\''\`][^\"'\\''\`)]+[\"'\\''\`][^)]*status: (204|205|304)' \
       src supabase --include='*.test.ts' --include='*.test.tsx' 2>/dev/null"

  # [054] Une edge function absente de config.toml se déploie avec les défauts
  # de la CLI (verify_jwt = true) sans que personne ne l'ait décidé.
  check "054" "Toute edge function est déclarée dans config.toml" \
    "comm -3 <(ls -d supabase/functions/*/ | sed 's|supabase/functions/||;s|/\$||' | grep -v '^_shared\$' | sort) \
             <(grep -oP '(?<=^\\[functions\\.)[^]]+' supabase/config.toml | sort)"

  # [064] cron-auth.ts est testé par cron-auth.test.ts, chargé par vitest (Node).
  # supabase-client.ts importe le SDK depuis une URL esm.sh que le loader ESM de
  # Node ne résout pas : un import STATIQUE de supabase-client dans cron-auth.ts
  # casse le chargement du test (« 0 test »). verifyAuth doit y rester en import
  # dynamique (await import). Voir règle [062] d'IMPROVEMENTS.md.
  check "064" "Pas d'import statique de supabase-client dans _shared/cron-auth.ts" \
    "grep -nE '^import .*from \"\\./supabase-client' supabase/functions/_shared/cron-auth.ts"

  # [064b] Les dossiers joués par vitest n'acceptent pas de test écrit pour
  # Deno : Deno.test et un import https (deno.land/std) cassent le chargement
  # du fichier (« no tests »). Cinq fichiers ainsi poussés sur main ont mis la
  # CI au rouge entre le 28/09 et le 10/10/2026.
  check "064b" "Pas de test Deno (Deno.test, import https) dans les dossiers joués par vitest" \
    "grep -rnE \"Deno\\.test\\(|from ['\\\"](https://|jsr:)|^import ['\\\"](https://|jsr:)\" --include='*.test.ts' --include='*.test.tsx' src supabase/functions/_shared supabase/tests 2>/dev/null"

  # [044] Aucun CREATE POLICY ne doit lire auth.users : le rôle `authenticated`
  # n'a pas SELECT dessus, la policy échoue en 403 / 42501 et l'écran reste vide
  # (constat du 03/08/2026 sur inbound_emails). Le contrôle de droits passe par
  # une fonction SECURITY DEFINER (is_admin, is_staff_user, has_module_access).
  check "044" "Aucun CREATE POLICY lisant auth.users dans les migrations récentes" \
    "bash scripts/check-policy-auth-users.sh"

  # [059] Une adresse email sert de clef de jointure sur des colonnes en texte
  # libre, et la lecture est une égalité stricte. Une adresse prise brute dans
  # l'URL peut donc ranger une progression sous une clef que personne ne relit.
  # Toute adresse venue de l'extérieur passe par normalizeEmail().
  check "059" "Adresses email d'URL normalisées par normalizeEmail()" \
    "grep -rnE 'searchParams\\.get\\(\"(email|preview_email|learner_email)\"\\)' --include='*.ts' --include='*.tsx' src/ \
       | grep -v '\\.test\\.' \
       | grep -v 'normalizeEmail(' \
       | grep -v 'searchParams.set(' \
       | sed 's/^/VIOLATION [059]: adresse email prise brute dans l URL — /'"

  # [059b] Le front et les edge functions ont chacun leur normaliseur : ils ne
  # peuvent pas partager de module (alias Vite d'un côté, imports Deno de
  # l'autre). Si l'un cesse de couper les espaces ou de passer en minuscules,
  # une adresse écrite par une edge function n'est plus relue par le front.
  # [060] Un rebase peut perdre une suppression de fichier sans que le diff, le
  # typecheck, les tests ni le lint ne le voient. L'étape de vérification doit
  # rester dans la procédure : si la skill cesse de la prescrire, elle disparaît
  # sans que personne le remarque.
  check "060" "La skill sync-and-pr prescrit toujours verif-rebase.sh" \
    "test -x scripts/verif-rebase.sh || echo 'VIOLATION [060]: scripts/verif-rebase.sh absent ou non exécutable'; \
     grep -q 'verif-rebase.sh' .claude/skills/sync-and-pr/SKILL.md || echo 'VIOLATION [060]: la skill sync-and-pr ne prescrit plus verif-rebase.sh'"

  check "059b" "Les deux normaliseurs d'email appliquent le même contrat" \
    "for f in src/lib/stringUtils.ts supabase/functions/_shared/learner-email.ts; do \
       grep -q 'trim()\\.toLowerCase()' \"\$f\" || echo \"VIOLATION [059b]: \$f ne normalise plus par trim().toLowerCase()\"; \
     done"


  # [039] RLS LMS — chaque table de contenu apprenant doit avoir au moins une policy
  # FOR SELECT TO authenticated dans les migrations (sinon les apprenants voient la
  # structure mais pas le contenu — régression du 15/07/2026 sur lms_lesson_blocks).
  # [058] Toute fonction SQL sensible est jouée par un test de supabase/tests/,
  # chargé depuis sa migration. Une relecture ne garde aucune régression.
  check "058" "Fonctions SQL sensibles couvertes par un test (supabase/tests)" \
    "grep -v '^#' scripts/sql-tested-functions.txt | grep -v '^$' | while read -r fn; do \
       grep -rqs \"\$fn\" supabase/tests/ || echo \"VIOLATION [058]: \$fn n'est joué par aucun test de supabase/tests/\"; \
     done"

  # [062] Un contrôle d'accès ne se réimplémente jamais à la main dans plusieurs
  # fonctions SQL : le test staff passe par is_staff_user(), le test « apprenant
  # connu » par is_known_learner(). Seuil = la migration qui a fixé chaque
  # pattern (20260922110000 et 20260922100000) : toute migration postérieure qui
  # recopie le test à la main au lieu d'appeler la fonction de référence est une
  # régression du même bug (PR #437, #439).
  check "062a" "Pas de test staff à la main après la migration de référence (is_staff_user)" \
    "for f in supabase/migrations/*.sql; do bn=\$(basename \"\$f\"); ts=\${bn%%_*}; [ \"\$ts\" -gt 20260922110000 ] 2>/dev/null || continue; \
       grep -l 'EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid())' \"\$f\"; \
     done"

  check "062b" "Pas de test apprenant connu à la main après la migration de référence (is_known_learner)" \
    "for f in supabase/migrations/*.sql; do bn=\$(basename \"\$f\"); ts=\${bn%%_*}; [ \"\$ts\" -gt 20260922100000 ] 2>/dev/null || continue; \
       grep -l 'SELECT 1 FROM training_participants WHERE lower(email) = v_email' \"\$f\"; \
     done"

  check "039" "Tables LMS ont une policy SELECT TO authenticated" \
    "for t in lms_courses lms_modules lms_lessons lms_lesson_blocks lms_quizzes lms_quiz_questions; do \
       grep -rlE \"ON (public\\.)?\$t\" supabase/migrations/ --include='*.sql' 2>/dev/null \
         | xargs grep -lE 'FOR SELECT[[:space:]]+TO authenticated|FOR ALL[[:space:]]+TO authenticated' 2>/dev/null \
         | head -1 | grep -q . || echo \"VIOLATION: table \$t sans policy SELECT TO authenticated\"; \
     done"

  # [045] Coûts IA — tout appel à une API payante doit tracer sa consommation via
  # _shared/api-usage.ts, sinon un pic de facture reste inattribuable.
  check "045" "Appels aux APIs payantes tracés dans api_usage_events" \
    "grep -rl -E 'api\\.anthropic\\.com|ai\\.gateway\\.lovable\\.dev|api\\.openai\\.com|api\\.assemblyai\\.com/v2/transcript' supabase/functions/ --include='*.ts' 2>/dev/null \
       | grep -v '_shared/api-usage.ts' \
       | while read -r f; do grep -q 'api-usage' \"\$f\" || echo \"VIOLATION [045]: \$f appelle une API payante sans logApiUsage\"; done"

  # [055a] Un modèle absent de la table des tarifs est logué à 0 $ : la ligne
  # existe dans api_usage_events, le coût est faux, et rien ne le signale.
  check "055a" "Tout modèle de claude-models.ts a un tarif dans api-pricing.ts" \
    "grep -oE '\"claude-[a-z0-9.-]+\"' supabase/functions/_shared/claude-models.ts \
       | tr -d '\"' \
       | while read -r m; do \
           n=\$(echo \"\$m\" | sed -E 's/-[0-9]{8}\$//'); \
           grep -q \"\\\"\$n\\\":\" supabase/functions/_shared/api-pricing.ts \
             || echo \"VIOLATION [055a]: \$m appelé sans tarif dans api-pricing.ts\"; \
         done"

  # [055b] Le TTL d'une heure facture l'écriture de cache 2x, pas 1,25x.
  # Tant que api-pricing.ts n'a qu'un seul ratio d'écriture, l'activer
  # sous-estimerait le coût sans aucun signal.
  check "055b" "Pas de cache TTL 1h tant que le ratio d'écriture est unique" \
    "grep -rnE '[\"'\\'']?ttl[\"'\\'']?[[:space:]]*:[[:space:]]*[\"'\\'']1h[\"'\\'']' \
       supabase/functions --include='*.ts' 2>/dev/null \
       | grep -v api-pricing.ts"

  # [057] Les deux fichiers de constantes de modèles se sont désynchronisés en
  # silence : le front est resté sur Sonnet 4.6 pendant que le serveur passait
  # à Sonnet 5, l'Arena lançant donc un modèle plus ancien et plus cher que le
  # reste de l'application, sous un libellé qui annonçait encore autre chose.
  check "057" "Constantes de modèles identiques entre front et edge functions" \
    "for c in CLAUDE_DEFAULT CLAUDE_ADVANCED; do \
       a=\$(grep -oP \"(?<=^export const \$c = \\\")[^\\\"]+\" src/lib/claude-models.ts); \
       b=\$(grep -oP \"(?<=^export const \$c = \\\")[^\\\"]+\" supabase/functions/_shared/claude-models.ts); \
       [ \"\$a\" = \"\$b\" ] || echo \"VIOLATION [057]: \$c vaut \$a côté front et \$b côté serveur\"; \
     done"

  # [057b] Un identifiant de modèle écrit en dur échappe au check ci-dessus et
  # reste sur son ancienne version le jour où la constante bouge. Pire quand il
  # est répété entre l'appel et le log de consommation : les deux peuvent
  # diverger, et le tableau de bord attribue alors le coût au mauvais modèle.
  check "057b" "Aucun identifiant de modèle Claude en dur dans les edge functions" \
    "grep -rnE '\"claude-[a-z0-9.-]+\"' supabase/functions --include='*.ts' 2>/dev/null \
       | grep -vE '_shared/(claude-models|api-pricing)\\.ts' \
       | grep -v '\\.test\\.ts'"

  # [055c] L'Arena tient sa propre table de tarifs (elle facture aussi OpenAI et
  # Gemini). Les lignes Claude doivent rester égales à celles du serveur, sinon
  # deux écrans affichent deux coûts différents pour le même appel.
  check "055c" "Tarifs Claude de l'Arena alignés sur api-pricing.ts" \
    "for c in CLAUDE_DEFAULT CLAUDE_ADVANCED; do \
       m=\$(grep -oP \"(?<=^export const \$c = \\\")[^\\\"]+\" src/lib/claude-models.ts); \
       n=\$(echo \"\$m\" | sed -E 's/-[0-9]{8}\$//'); \
       ref=\$(grep -oP \"(?<=\\\"\$n\\\": ).*(?=,)\" supabase/functions/_shared/api-pricing.ts); \
       cur=\$(grep -oP \"(?<=\\[\$c\\]: ).*(?=,)\" src/lib/arena/types.ts); \
       [ -n \"\$ref\" ] && [ \"\$ref\" != \"\$cur\" ] \
         && echo \"VIOLATION [055c]: \$c (\$m) coûte \$cur dans l'Arena et \$ref côté serveur\"; \
     done; true"

  # [073] Listes BPF — la contrainte en base fait foi ; le code qui en garde une
  # copie (outil MCP) doit porter exactement les mêmes valeurs.
  check "073" "Listes BPF du MCP alignées sur la contrainte en base" \
    "mig=\$(grep -l 'training_participants_source_financement_bpf_check' supabase/migrations/*.sql | tail -1); \
     [ -n \"\$mig\" ] || echo 'VIOLATION [073]: contrainte BPF absente des migrations'; \
     for v in \$(sed -n '/TYPE_STAGIAIRE_BPF =/,/as const;/p;/SOURCE_FINANCEMENT_BPF =/,/as const;/p' supabase/functions/_shared/participant-tools.ts | grep -oE '\"[a-z_]+\"' | tr -d '\"'); do \
       grep -q \"'\$v'\" \"\$mig\" || echo \"VIOLATION [073]: valeur BPF \$v absente de la contrainte (\$mig)\"; \
     done"

  # [072] Prompt caching — un cache_control ne vaut que s'il est relu : rien de
  # variable avant le point de cache, un bloc par message d'historique.
  check "072" "Prompt caching : préfixes stables (Arena, OKR, agent-chat)" \
    "test -f supabase/functions/_shared/prompt-cache.test.ts \
       || echo 'VIOLATION [072]: test invariant supprime (_shared/prompt-cache.test.ts)'; \
     for f in arena-orchestrate arena-orchestrator; do \
       grep -q 'textBlocks(' supabase/functions/\$f/index.ts && grep -q 'isArenaHistoryAppendOnly(' supabase/functions/\$f/index.ts \
         || echo \"VIOLATION [072]: \$f doit envoyer l historique en un bloc par message (textBlocks + isArenaHistoryAppendOnly)\"; \
     done; \
     awk '/const systemPrompt = /{u=1} /const historyParts/{u=0} u && /Tour actuel/{print \"VIOLATION [072]: arena-orchestrator, Tour actuel dans le system\"}' supabase/functions/arena-orchestrator/index.ts; \
     grep -q 'function buildDateContext' supabase/functions/agent-chat/index.ts \
       || echo 'VIOLATION [072]: agent-chat, la date doit vivre dans buildDateContext'; \
     awk '/function buildSystemPrompt/{u=1} /^const TOOLS/{u=0} u && /Date actuelle :/{print \"VIOLATION [072]: agent-chat, date dans le bloc system cache\"}' supabase/functions/agent-chat/index.ts; \
     grep -q 'text: dateLine' supabase/functions/okr-ai-assistant/index.ts \
       || echo 'VIOLATION [072]: okr-ai-assistant, la date doit etre dans un bloc apres le point de cache'; true"

  # [056] Le coût d'un agent se juge par tâche aboutie, pas par appel : sans
  # identifiant de tâche, les rounds d'un même tour sont indistinguables et
  # api_usage_events ne peut pas répondre « combien a coûté cette question ».
  check "056" "Toute boucle d'agent logue un task_id" \
    "for f in supabase/functions/*/index.ts; do \
       grep -qE '(stopReason|stop_reason)[^=]*[!=]==?[[:space:]]*\"tool_use\"' \"\$f\" || continue; \
       grep -q 'task_id' \"\$f\" \
         || echo \"VIOLATION [056]: \$(dirname \$f) boucle sur tool_use sans task_id dans les logs d'usage\"; \
     done"

  # [046] Prompt caching de l'agent — le cache ne tient que si le prefixe rendu est
  # append-only pendant un tour (cutoff de compaction fige) ET si des points de cache
  # sont poses sur l'historique, pas seulement sur le system.
  check "048" "Agent : historique cache et cutoff de compaction fige" \
    "grep -q 'withCacheBreakpoints(compactForApi(conversationMessages, compactionCutoff))' supabase/functions/agent-chat/index.ts \
       || echo 'VIOLATION [046]: agent-chat doit envoyer withCacheBreakpoints(compactForApi(..., compactionCutoff))'; \
     test -f supabase/functions/_shared/agent-history.test.ts \
       || echo 'VIOLATION [046]: test invariant de prefixe supprime (_shared/agent-history.test.ts)'"

  # [049] Evenement de cout — idempotent par unite facturee. AssemblyAI facture le
  # job de transcription, pas ses relectures : sans identifiant externe, chaque
  # poll d'un job termine reecrivait un cout complet.
  check "049" "Couts : logAssemblyAiUsage porte l identifiant de transcript" \
    "grep -rl 'logAssemblyAiUsage(' supabase/functions/ --include='*.ts' 2>/dev/null \
       | grep -v '_shared/api-usage.ts' \
       | while read -r f; do \
           calls=\$(grep -c 'logAssemblyAiUsage(' \"\$f\"); \
           ids=\$(grep -c 'transcriptId' \"\$f\"); \
           [ \"\$ids\" -ge \"\$calls\" ] || echo \"VIOLATION [049]: \$f log AssemblyAI sans transcriptId (dedup impossible)\"; \
         done; \
     grep -rq 'api_usage_events_external_id_uniq' supabase/migrations/ \
       || echo 'VIOLATION [049]: index unique (provider, external_id) absent des migrations'"

  # Garde-fou de numerotation : deux regles partageant un numero rendent toute
  # reference ambigue. Arrive quand deux branches ajoutent une regle en
  # parallele — c'est exactement ce qui s'est produit le 04/08/2026, resolu a la
  # main. Un meme numero peut en revanche porter deux checks (cas [006] :
  # un check pattern + un check fichier fixe).
  # [067] Un numero de regle n'est reserve qu'au merge : la skill sync-and-pr
# doit porter l'etape de renumerotation apres rebase.
check "067" "La skill sync-and-pr prescrit la renumerotation des regles apres rebase" \
  "grep -q '3quater' .claude/skills/sync-and-pr/SKILL.md \
     || echo 'VIOLATION [067]: etape de renumerotation absente de la skill sync-and-pr'; \
   grep -q '034b' .claude/skills/sync-and-pr/SKILL.md \
     || echo 'VIOLATION [067]: la skill sync-and-pr ne renvoie pas au check [034b]'"

# [068] Mode demo — un formulaire d'edition interne floute ses champs identifiants.
# Perimetre : fichiers Edit*.tsx, dossiers edit-*/, *FormFields.tsx, pages FormationEdit.
check "068" "Formulaires d'edition internes : champs identifiants floutes en mode demo" \
  "for f in \$(grep -rlE 'value=\\{[^}]*\\b(firstName|lastName|email|company|phone|sponsorEmail|sponsorFirstName|sponsorLastName|companyAddress|clientName|clientAddress|client_name|sponsor_email)\\b' src/components src/pages --include='*.tsx' | grep -E '/Edit[A-Z][^/]*\\.tsx\$|/edit-[^/]+/|FormFields\\.tsx\$|/[A-Za-z]+Edit\\.tsx\$'); do grep -qE 'demoBlur|// demo-safe' \"\$f\" || echo \"VIOLATION [068]: \$f\"; done"

# [063] Une session valide n'est pas une garde : le relais Pennylane exige un droit.
check "063" "pennylane-proxy et create-mission-invoice verifient le droit Finances (admin ou module), pas seulement la session" \
  "for f in pennylane-proxy create-mission-invoice; do grep -q 'await canUsePennylane(' supabase/functions/\$f/index.ts || echo \"VIOLATION [063]: \$f sans canUsePennylane\"; done"

# [078] Perles clients — staff seul, widget desactive par defaut, auteur masque si anonyme.
check "078" "Perles clients : RLS staff, bucket prive, widget derriere la preference, anonymat respecte" \
  "m=\$(ls supabase/migrations/*client_pearls*.sql 2>/dev/null | head -1); \
   [ -n \"\$m\" ] || echo 'VIOLATION [078]: migration client_pearls absente'; \
   grep -q 'is_staff_user()' \"\$m\" || echo 'VIOLATION [078]: lecture non reservee au staff'; \
   grep -q \"'client-pearls', 'client-pearls', false\" \"\$m\" || echo 'VIOLATION [078]: bucket client-pearls non prive'; \
   grep -q 'enabled: false' src/hooks/useDashboardPearlPreference.ts || echo 'VIOLATION [078]: la perle du tableau de bord n est plus desactivee par defaut'; \
   grep -rq 'is_positive = true' supabase/migrations/*client_pearls_positive_flag*.sql || echo 'VIOLATION [078]: le tirage du tableau de bord ne filtre plus sur is_positive'; \
   grep -q 'if (!enabled' src/components/dashboard/PearlWidget.tsx || echo 'VIOLATION [078]: widget non conditionne a la preference'; \
   grep -q 'if (p.is_anonymous) return \"Anonyme\"' src/services/pearls.ts || echo 'VIOLATION [078]: pearlAuthorLabel n masque plus les anonymes'"

# [079] Types Supabase generes : aucune table ni fonction definie deux fois.
check "079" "types.ts : aucune cle de table ou de fonction en double" \
  "grep -E '^      [a-z_0-9]+: \\{\$' src/integrations/supabase/types.ts | sort | uniq -d | sed 's/^/VIOLATION [079]: cle en double dans types.ts :/'"

# [080] Aucun marqueur de conflit commite (hors Markdown, ou ils s'ecrivent parfois en exemple).
check "080" "Aucun marqueur de conflit de merge dans les fichiers suivis" \
  "git grep -nE '^(<<<<<<< |>>>>>>> )' -- . ':!*.md' | sed 's/^/VIOLATION [080]: marqueur de conflit /'"

# [070] Mode demo — scan dynamique de tous les ecrans internes.
check "070" "Scan dynamique du mode demo present, routes lues dans App.tsx, hors smoke CI" \
  "test -f e2e/demo-scan/demo-scan.spec.ts || echo 'VIOLATION [070]: e2e/demo-scan/demo-scan.spec.ts absent'; \
   grep -q 'RequireStaff' e2e/demo-scan/routes.ts || echo 'VIOLATION [070]: les routes ne sont plus lues dans App.tsx'; \
   grep -q 'demo-scan' playwright.config.ts || echo 'VIOLATION [070]: le scan n est plus exclu des smoke tests'; \
   grep -q 'scan:demo' package.json || echo 'VIOLATION [070]: script npm scan:demo absent'"

# [069] Bucket prive — useResolvedStorageUrl ne rend jamais l'URL publique avant signature.
check "069" "useResolvedStorageUrl ne rend pas l'URL d'un bucket prive avant sa signature" \
  "grep -q 'isPrivateStorageUrl' src/hooks/useResolvedStorageUrl.ts \
     || echo 'VIOLATION [069]: useResolvedStorageUrl ne distingue plus les buckets prives'; \
   grep -q \"ne rend pas l'URL publique d'un bucket privé\" src/hooks/useResolvedStorageUrl.test.ts \
     || echo 'VIOLATION [069]: test de non-regression absent'"

  # [063] Privilèges de profil : trigger de garde, upsert_profile borné à soi,
  # et aucune garde staff fondée sur l'existence d'une ligne profiles.
  check "063b" "Profils : trg_guard_profile_privileges, upsert_profile borne a soi, pas de garde staff par ligne profiles" \
    "bash scripts/check-profile-privileges.sh"

  check "034b" "Numeros de regles uniques dans IMPROVEMENTS.md" \
    "grep -oE '^### \\[[0-9]+\\]' IMPROVEMENTS.md | sort | uniq -d | sed 's/^/VIOLATION: numero de regle en double /'"

  # Ratchet [017] / [020] — migrations progressives : la dette ne peut que descendre.
  # Baselines dans scripts/rules-ratchet.txt. Compte > baseline = violation.
  # Compte < baseline = abaisser la baseline dans le même commit.
  ratchet() {
    local rule_id="$1"
    local description="$2"
    local current="$3"
    local baseline
    baseline=$(grep "^${rule_id}=" scripts/rules-ratchet.txt | cut -d= -f2)
    checked=$((checked + 1))
    if [ -z "$baseline" ]; then
      echo -e "${RED}FAIL${NC} [$rule_id] baseline manquante dans scripts/rules-ratchet.txt"
      violations=$((violations + 1))
    elif [ "$current" -gt "$baseline" ]; then
      echo -e "${RED}FAIL${NC} [$rule_id] $description : $current occurrences (baseline: $baseline) — la dette a augmenté"
      violations=$((violations + 1))
    elif [ "$current" -lt "$baseline" ]; then
      echo -e "${GREEN}OK${NC}   [$rule_id] $description : $current/$baseline — abaisser la baseline à $current dans scripts/rules-ratchet.txt"
    else
      echo -e "${GREEN}OK${NC}   [$rule_id] $description : $current/$baseline"
    fi
  }

  count_017=$(grep -rEn '<Loader2[^>]*animate-spin' src/ --include='*.tsx' --include='*.ts' 2>/dev/null | grep -v 'components/ui/spinner.tsx' | wc -l)
  ratchet "017" "Ratchet <Loader2 animate-spin> inline (utiliser <Spinner>)" "$count_017"

  count_020=$(grep -rn 'supabase\.functions\.invoke' src/ --include='*.ts' --include='*.tsx' 2>/dev/null | grep -v 'src/services/' | grep -v 'src/lib/' | grep -v 'hooks/useEdgeFunction.ts' | wc -l)
  ratchet "020" "Ratchet supabase.functions.invoke() inline (utiliser useEdgeFunction)" "$count_020"

  # previewAuthStorage.ts est généré et verrouillé par la plateforme : ses catch volontaires ne sont pas modifiables ici.
  count_037a=$(grep -rn '} catch {' src/ --include='*.ts' --include='*.tsx' --exclude='previewAuthStorage.ts' 2>/dev/null | wc -l)
  ratchet "037a" "Ratchet catch {} sans binding (erreur avalée — capturer et passer en cause)" "$count_037a"

  count_037b=$(grep -rn 'JSON.stringify({ error\|JSON.stringify({error' supabase/functions/ --include='index.ts' 2>/dev/null | wc -l)
  ratchet "037b" "Ratchet réponses d'erreur manuelles dans les edge functions (utiliser createErrorResponse)" "$count_037b"

  # [074] Adresses email de l'organisation : jamais en dur, toujours depuis
  # Paramètres > Général (app_settings : contact_email, sender_email...).
  check "074" "Aucune adresse email de l'organisation écrite en dur" \
    "grep -rnE '(contact|romain|noreply)@supertilt\\.fr' src/ supabase/functions/ --include='*.ts' --include='*.tsx' 2>/dev/null \
       | grep -v '\\.test\\.' | grep -vE 'placeholder=|sample:|hooks/useContactEmail.ts|_shared/email-settings.ts|settingsConstants.ts|mcp-server/index.ts|_shared/gmail.ts|default_sender' \
       | sed 's/^/VIOLATION [074]: email en dur — /'"

  # [075] Emails automatiques : objet/corps toujours issus d'un modèle éditable.
  check "075" "Aucun email automatique au texte écrit en dur" \
    "for f in \$(grep -rlE 'sendEmail\\(' supabase/functions --include='index.ts' 2>/dev/null | grep -vE '/(crm-send-email|send-quote-email|send-broadcast-email|send-mission-email-draft|resend-logged-email|send-training-survey)/'); do \
       grep -qE 'renderEditableEmail|renderCatalogEmail|prepareTemplatedEmail|email_templates|processTemplate' \"\$f\" || echo \"VIOLATION [075]: email en dur — \$f\"; done"

  # [065] Mode démo — affichage identifiant non masqué dans un écran interne.
  # Le détail des violations : bash scripts/check-demo-mask.sh
  count_065=$(bash scripts/check-demo-mask.sh --count)
  ratchet "065" "Ratchet affichages identifiants sans masque démo (src/lib/demoMask.ts)" "$count_065"

  # [076] Liste de collaborateurs : RPC get_staff_directory, jamais profiles en direct.
  count_076=$(bash scripts/check-staff-directory.sh --count)
  ratchet "076" "Ratchet lectures d'annuaire sur profiles (utiliser get_staff_directory)" "$count_076"

  # [081] Contenu des cours LMS : aucune lecture anonyme (fuite du contenu payant).
  check "081" "Aucune policy TO anon sur le contenu des cours LMS depuis la migration 0111" \
    "for f in drizzle/migrations/*.sql; do n=\$(basename \"\$f\" | cut -c1-4); [ \"\$n\" -ge 0111 ] 2>/dev/null || continue; \
       perl -0ne 'while (/CREATE POLICY[^;]*?ON public\\.lms_(modules|lessons|lesson_blocks|quizzes|quiz_questions|assignments|forums|badges)\\b[^;]*?TO[^;]*?\\banon\\b[^;]*;/gis) { print \"VIOLATION [081]: policy anon sur lms_\$1 dans \$ARGV\\n\" }' \"\$f\"; done; \
     grep -q 'aucune règle de lecture anonyme' supabase/tests/lms-content-access.test.ts || echo 'VIOLATION [081]: test des rôles absent'"

fi

echo ""
echo "========================================="
if [ "$violations" -gt 0 ]; then
  echo -e "${RED}$violations violation(s) trouvée(s) sur $checked vérifications${NC}"
  echo "Corrigez les violations avant de committer."
  exit 1
else
  echo -e "${GREEN}$checked/$checked vérifications OK${NC}"
  exit 0
fi
