// ── Daily Action Constants ──
// Category configuration, display order, and type definitions for daily actions.

export interface CategoryConfig {
  label: string;
  emoji: string;
  color: string;
}

/** Display order for categories (matches daily digest email order) */
export const CATEGORY_ORDER = [
  "archives_expiration",
  "missions_actions",
  "formations_facture",
  "formations_supports",
  "formations_inscriptions_a_verifier",
  "missions_a_facturer",
  "missions_activites_non_facturees",
  "elearning_groupe",
  "okr_initiatives",
  "reservations_mission",
  "reservations_formation",
  "reservations_evenement",
  "deplacements",
  "cfp_soumettre",
  "missions_sans_date",
  "devis_a_faire",
  "devis_a_relancer",
  "opportunites",
  "articles_relire",
  "articles_bloques",
  "formations_conventions",
  "formations_tarifs_manquants",
  "formations_acces_manquants",
  "commentaires_contenu",
  "evenements",
  "cfp_surveiller",
  "emails_a_valider",
  "marches_publics",
  "support_tickets",
  "supertilt_a_valider",
  "supertilt_recues",
  "supertilt_formation_a_router",
  "supertilt_dropshipping_relance",
  "supertilt_dropshipping",
  "dropshipping_contrat_non_finalise",
  "dropshipping_fiche_produit",
  "supertilt",
  "lms_communaute",
  "elearning_integration",
  "transcripts_a_affecter",
  "evaluations_froid_bloquees",
  "suites_retours",
  "prerequis_decision",
  "risques_revue",
  "risques_sans_amelioration",
  "commentaires_site",
  "qualiopi",
  "watch_sources_validate",
  "watch_sources_subscribe",
] as const;

export const CATEGORIES: Record<string, CategoryConfig> = {
  archives_expiration: { label: 'Archives — documents à renouveler', emoji: '', color: 'text-destructive' },
  qualiopi: { label: 'Audit blanc Qualiopi — écarts à traiter', emoji: '', color: 'text-destructive' },
  watch_sources_validate: { label: 'Sources de veille à valider', emoji: '', color: 'text-foreground' },
  watch_sources_subscribe: { label: 'Sources de veille — abonnements à faire', emoji: '', color: 'text-foreground' },
  missions_actions: { label: "Missions \u2014 Actions \u00e0 traiter", emoji: "\u26a1", color: "text-orange-600" },
  elearning_groupe: { label: "Groupes priv\u00e9s e-learning", emoji: "\ud83d\udcac", color: "text-indigo-600" },
  okr_initiatives: { label: "Initiatives OKR", emoji: "\ud83c\udfaf", color: "text-emerald-600" },
  reservations_mission: { label: "R\u00e9servations \u00e0 faire", emoji: "\ud83d\ude84", color: "text-sky-600" },
  reservations_formation: { label: "R\u00e9servations formations", emoji: "\ud83c\udf93", color: "text-sky-600" },
  reservations_evenement: { label: "R\u00e9servations \u00e9v\u00e9nements", emoji: "\ud83d\udcc5", color: "text-amber-600" },
  deplacements: { label: "Déplacements", emoji: "🧳", color: "text-sky-600" },
  formations_facture: { label: "Factures \u00e0 \u00e9mettre", emoji: "\ud83e\uddfe", color: "text-red-600" },
  formations_supports: { label: "Supports \u00e0 envoyer", emoji: "\ud83d\udcda", color: "text-orange-600" },
  formations_inscriptions_a_verifier: { label: "Inscriptions \u00e0 v\u00e9rifier (prix, identit\u00e9)", emoji: "\ud83d\udd0e", color: "text-amber-600" },
  missions_a_facturer: { label: "Factures missions", emoji: "\ud83d\udcb0", color: "text-green-600" },
  missions_activites_non_facturees: { label: "Activit\u00e9s non factur\u00e9es", emoji: "\ud83d\udccb", color: "text-amber-600" },
  missions_sans_date: { label: "Missions sans date", emoji: "\ud83d\udcc5", color: "text-orange-600" },
  devis_a_faire: { label: "Devis \u00e0 faire", emoji: "\ud83d\udcdd", color: "text-blue-600" },
  devis_a_relancer: { label: "Devis \u00e0 relancer", emoji: "\ud83d\udd04", color: "text-orange-600" },
  opportunites: { label: "Opportunit\u00e9s \u00e0 contacter", emoji: "\ud83c\udfaf", color: "text-amber-600" },
  articles_relire: { label: "Articles \u00e0 relire", emoji: "\ud83d\udccb", color: "text-purple-600" },
  articles_bloques: { label: "Articles bloqu\u00e9s / en attente", emoji: "\u23f8\ufe0f", color: "text-yellow-600" },
  cfp_soumettre: { label: "CFP \u00e0 soumettre", emoji: "\ud83d\udce8", color: "text-orange-600" },
  formations_conventions: { label: "Formations", emoji: "\ud83c\udf93", color: "text-red-600" },
  formations_tarifs_manquants: { label: "Formations — tarifs à associer", emoji: "🎓", color: "text-destructive" },
  formations_acces_manquants: { label: "Formations — instructions d’accès manquantes", emoji: "", color: "text-destructive" },
  evenements: { label: "\u00c9v\u00e9nements", emoji: "\ud83d\udcc5", color: "text-teal-600" },
  cfp_surveiller: { label: "CFP \u00e0 surveiller", emoji: "\ud83d\udd01", color: "text-blue-600" },
  emails_a_valider: { label: "Emails à valider", emoji: "\ud83d\udce7", color: "text-violet-600" },
  marches_publics: { label: "Marchés publics", emoji: "⚖️", color: "text-sky-600" },
  support_tickets: { label: "Tickets support", emoji: "\ud83c\udfab", color: "text-rose-600" },
  supertilt_a_valider: { label: "SuperTilt — commandes à valider", emoji: "\ud83c\udfb2", color: "text-yellow-700" },
  supertilt_recues: { label: "SuperTilt — commandes reçues", emoji: "\ud83d\udce6", color: "text-blue-600" },
  supertilt_formation_a_router: { label: "Formations à router", emoji: "🎓", color: "text-orange-600" },
  lms_communaute: { label: "Communautés LMS — publications à traiter", emoji: "💬", color: "text-indigo-600" },
  elearning_integration: { label: "E-learning — intégration supertilt.fr à corriger", emoji: "🔌", color: "text-red-600" },
  supertilt_dropshipping: { label: "SuperTilt — Dropshipping en attente", emoji: "\ud83d\ude9a", color: "text-orange-600" },
  dropshipping_contrat_non_finalise: { label: "Dropshipping — contrat signé non finalisé", emoji: "\ud83d\udd34", color: "text-red-700" },
  dropshipping_fiche_produit: { label: "Dropshipping — fiche produit à créer", emoji: "\ud83c\udfb2", color: "text-orange-600" },
  supertilt_dropshipping_relance: { label: "SuperTilt — Dropshipping relancé", emoji: "\ud83d\udd34", color: "text-red-700" },
  transcripts_a_affecter: { label: "Transcripts à affecter", emoji: "🎙️", color: "text-teal-600" },
  evaluations_froid_bloquees: { label: "Évaluations à froid non envoyées", emoji: "🧊", color: "text-red-600" },
  suites_retours: { label: "Suites à donner aux retours de formation", emoji: "💬", color: "text-blue-600" },
  prerequis_decision: { label: "Prérequis non rempli : décision à prendre", emoji: "🎯", color: "text-red-600" },
  risques_revue: { label: "Risques qualité — revue à faire", emoji: "🛡️", color: "text-red-600" },
  risques_sans_amelioration: { label: "Risques qualité — sans amélioration liée", emoji: "🛡️", color: "text-orange-600" },
  commentaires_site: { label: "Commentaires à créer sur le site", emoji: "⭐", color: "text-amber-600" },
  supertilt: { label: "Projets", emoji: "\u26a1", color: "text-yellow-600" },
};

export const DEFAULT_CATEGORY_CONFIG: CategoryConfig = {
  label: "",
  emoji: "\ud83d\udccc",
  color: "text-gray-600",
};

/** Get config for a category, falling back to defaults */
export function getCategoryConfig(category: string): CategoryConfig {
  return CATEGORIES[category] ?? { ...DEFAULT_CATEGORY_CONFIG, label: category };
}

// ── Shared types ──

export interface DailyAction {
  id: string;
  category: string;
  title: string;
  description: string | null;
  link: string | null;
  is_completed: boolean;
  completed_at: string | null;
  auto_completed: boolean;
  entity_type?: string | null;
  entity_id?: string | null;
}

export interface CategoryAnalytics {
  label: string;
  avg_completion_minutes: number | null;
  total: number;
  completed: number;
}

export interface DailyAnalytics {
  total_actions: number;
  completed_count: number;
  category_stats: Record<string, CategoryAnalytics>;
}
