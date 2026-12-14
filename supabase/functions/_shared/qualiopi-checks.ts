/**
 * Moteur de l'audit blanc : des faits vers un verdict.
 *
 * Chaque indicateur porte des **contrôles automatiques**, qui interrogent des
 * données réelles, et des **questions à l'auditeur**, pour ce qu'aucune donnée
 * ne peut établir. Un contrôle ne rend jamais « conforme » tout seul : il rend
 * un fait, et c'est la règle de gradation du guide qui en tire un verdict.
 *
 * La règle, citée du guide : « Les non-conformités mineures sont relevées en
 * cas de respect partiel de l'attendu afférent à l'indicateur tandis que des
 * non-conformités majeures peuvent être prononcées lorsque l'attendu n'est pas
 * du tout respecté. » Un indicateur hors de la liste graduée ne connaît que la
 * majeure, quel que soit le degré du manque.
 *
 * Les seuils utilisés ci-dessous sont des conventions internes destinées à
 * attirer l'œil, pas des exigences du référentiel : le guide ne fixe aucun
 * pourcentage. C'est l'auditeur qui apprécie.
 */

import { APPLICABLE_INDICATORS, type AuditIndicator, type Gradation } from "./qualiopi-referential.ts";
import { AUTO_PREREQUISITE_DECISION_BY } from "./prerequisite-status.ts";

export type CheckStatus = "ok" | "ko" | "unknown";

export interface CheckOutcome {
  status: CheckStatus;
  /** Phrase chiffrée, destinée à être lue telle quelle par l'auditeur. */
  detail: string;
}

export interface AuditAffectedItem {
  label: string;
  href: string;
  missing: string;
}

export interface AuditSendEvidence {
  trainingId: string;
  trainingName: string;
  sentAt: string;
  emailIds: string[];
  reminderCount: number;
}

export const NEEDS_SOLICITATION_EMAIL_TYPES = [
  'needs_survey', 'scheduled_needs_survey', 'needs_survey_reminder', 'scheduled_needs_survey_reminder',
] as const;
export const EVALUATION_SOLICITATION_EMAIL_TYPES = [
  'thank_you', 'evaluation', 'evaluation_reminder', 'evaluation_reminder_1', 'evaluation_reminder_2',
  'scheduled_evaluation_reminder_1', 'scheduled_evaluation_reminder_2',
] as const;

export interface AuditFacts {
  affectedItems?: Record<string, AuditAffectedItem[]>;
  sendEvidence?: Record<string, AuditSendEvidence[]>;
  auditFocus?: number[];
  sample?: Array<{ trainingId: string; trainingName: string; endDate: string | null }>;
  /** Indicateur 1 */
  activeFormations: number;
  formationsWithAllDisclosures: number;
  /** Indicateur 2 */
  formationsWithSatisfaction: number;
  satisfactionMethodAvailable: boolean;
  /** Échantillon de sessions tirées pour l'audit */
  sampleSize: number;
  sampleWithObjectives: number;
  sampleWithProgramme: number;
  sampleWithTrainer: number;
  sampleWithNeedsSurvey: number;
  sampleWithPrerequisiteCheck: number;
  sampleWithEvaluations: number;
  sampleWithEvaluationResponses?: number;
  sampleWithObjectiveRatings?: number;
  sampleWithPositioning?: number;
  sampleWithConvocation: number;
  sampleWithTrainerAdequacy: number;
  /** Indicateur 4 : besoin analysé avec l'entreprise ou le financeur (carte CRM, mails, devis signé). */
  sampleWithSponsorNeedEvidence?: number;
  sponsorNeedEvidenceDetail?: string;
  /** Indicateur 8 : sessions « Sans prérequis » et décisions tracées. */
  sampleWithoutPrerequisites?: number;
  prerequisiteDecisionsNeeded?: number;
  prerequisiteDecisionsRecorded?: number;
  /** Décisions tracées avec leur preuve (motif ou questionnaire lié) et part enregistrée automatiquement. */
  prerequisiteDecisionsDocumented?: number;
  prerequisiteDecisionsAutomatic?: number;
  /** Indicateur 9 */
  reglementInterieurPublished: boolean;
  /** Indicateur 12 */
  vhdProcedureActive: boolean;
  vhdProcedurePublished: boolean;
  vhdReferentDesignated?: boolean;
  /** Indicateur 19 */
  elearningCourses: number;
  elearningCoursesWithMandatoryLessons: number;
  /** Inscriptions anciennes de 21 jours, avec une activité réelle détectée. */
  elearningEnrollmentsToVerify?: number;
  elearningEnrollmentsWithActivity?: number;
  formationsOverPedagogicalThreshold?: number;
  formationsWithPedagogicalReferent?: number;
  /** Indicateurs 21 et 22 */
  trainers: number;
  trainersWithCompetences: number;
  trainersWithDocuments: number;
  trainersWithContinuingEducation: number;
  /** Indicateurs 23 à 25 */
  watchItemsLastYear: number;
  watchSourcesFollowed: number;
  watchItemsLinkedToAction: number;
  /** Indicateur 26 */
  handicapReferentDesignated: boolean;
  handicapPartnersActive: number;
  /** Indicateur 30 */
  coldEvaluationsSubmitted: number;
  sponsorEvaluationsSubmitted: number;
  funderAppreciations: number;
  /** Indicateur 31 */
  reclamations: number;
  reclamationsAcknowledged: number;
  reclamationsAnswered: number;
  /** Indicateur 32 */
  qualityRisks: number;
  highRisksWithoutMeasure: number;
  improvements: number;
  trainerReturns?: number;
  startReminders?: number;
  stakeholderSolicitations?: number;
  improvementsWithOrigin?: number;
}

/**
 * Ce que signifie, pour un contrôle donné, l'absence de matière à contrôler.
 *
 * Par défaut, rien : zéro réclamation reçue n'est pas un défaut, c'est une
 * bonne nouvelle. Mais les deux autres cas ne doivent pas se confondre avec
 * celui-là :
 *
 * - `defect` : l'absence est le manque lui-même. Un organisme sans aucun
 *   intervenant enregistré ne démontre pas l'attendu de l'indicateur 21, il
 *   n'a simplement rien à montrer ;
 * - `cannot_conclude` : l'absence empêche de juger. Sans session à
 *   échantillonner, l'auditeur ne peut rien vérifier, et un audit ne conclut
 *   pas sur ce qu'il n'a pas pu regarder.
 */
export type EmptyMeaning = "defect" | "cannot_conclude";

export interface AuditCheckDef {
  id: string;
  label: string;
  run: (f: AuditFacts) => CheckOutcome;
  /** Où corriger, quand le contrôle échoue faute de donnée saisie. */
  fix?: { label: string; href: string };
  onEmpty?: EmptyMeaning;
}

export interface AuditQuestionDef {
  id: string;
  /** Question posée à l'auditeur, dans les termes du guide. */
  label: string;
  /** Ce qu'il faut pouvoir montrer si la réponse est oui. */
  hint?: string;
}

export interface IndicatorPlan {
  indicator: AuditIndicator;
  checks: AuditCheckDef[];
  questions: AuditQuestionDef[];
}

const ok = (detail: string): CheckOutcome => ({ status: "ok", detail });
const ko = (detail: string): CheckOutcome => ({ status: "ko", detail });

/** Contrôle de couverture : tout ou rien, avec le compte en clair. */
function ratio(done: number, total: number, noun: string, zeroDetail?: string): CheckOutcome {
  if (total === 0) return { status: "unknown", detail: zeroDetail ?? `Aucun ${noun} à contrôler` };
  const detail = `${done}/${total} ${noun}`;
  return done >= total ? ok(detail) : ko(detail);
}

function ratioWithSendEvidence(done: number, total: number, noun: string, sendEvidenceCount: number): CheckOutcome {
  const outcome = ratio(done, total, noun);
  if (sendEvidenceCount > 0) outcome.detail += `, dont ${sendEvidenceCount} avec envoi tracé sans réponse`;
  return outcome;
}

const PLANS: Record<number, Omit<IndicatorPlan, "indicator">> = {
  1: {
    checks: [
      {
        id: "1.mentions",
        label: "Mentions obligatoires renseignées sur chaque formation active",
        run: (f) =>
          ratio(f.formationsWithAllDisclosures, f.activeFormations, "formations complètes"),
        fix: { label: "Compléter le catalogue", href: "/catalogue" },
      },
    ],
    questions: [
      {
        id: "1.publie",
        label: "Ces informations sont-elles accessibles au public, hors de l'application ?",
        hint: "Page produit du site, plaquette, conditions générales. L'information doit être à jour.",
      },
      {
        id: "1.trompeuse",
        label: "La communication est-elle exempte de mention pouvant induire le public en erreur ?",
        hint: "Conditions d'accès, contenu, financement, droits conférés par la formation.",
      },
    ],
  },
  2: {
    checks: [
      {
        id: "2.calcul",
        label: "Un indicateur de résultat est calculé par formation",
        run: (f) =>
          f.formationsWithSatisfaction > 0
            ? ok(`${f.formationsWithSatisfaction} formations avec un résultat mesuré`)
            : ko("Aucun résultat calculé"),
      },
      {
        id: "2.methode",
        label: "La méthode de calcul accompagne le résultat",
        run: (f) =>
          f.satisfactionMethodAvailable
            ? ok("Texte de diffusion avec méthode disponible")
            : ko("Aucun texte de méthode"),
      },
    ],
    questions: [
      {
        id: "2.publie",
        label: "Les résultats sont-ils diffusés au public avec leur méthode de calcul ?",
        hint: "Le décret ajoute la transparence de la méthode : un taux seul ne suffit plus.",
      },
    ],
  },
  4: {
    checks: [
      {
        id: "4.recueil",
        label: "Recueil des besoins rempli ou envoyé sans réponse sur les sessions échantillonnées",
        run: (f) => ratioWithSendEvidence(f.sampleWithNeedsSurvey, f.sampleSize, "sessions", f.sendEvidence?.['4.recueil']?.length ?? 0),
        onEmpty: "cannot_conclude",
      },
      {
        id: "4.commanditaire",
        label: "Besoin analysé avec l'entreprise ou le financeur : carte CRM, mails archivés ou devis signé",
        run: (f) => {
          if (f.sampleWithSponsorNeedEvidence === undefined) return { status: "unknown", detail: "Relevé antérieur à ce contrôle : relancer l'audit" };
          const outcome = ratio(f.sampleWithSponsorNeedEvidence, f.sampleSize, "sessions");
          if (f.sponsorNeedEvidenceDetail) outcome.detail += ` (${f.sponsorNeedEvidenceDetail})`;
          return outcome;
        },
      },
    ],
    questions: [
      {
        id: "4.entreprise",
        label: "Le besoin est-il analysé en lien avec l'entreprise et/ou le financeur ?",
        hint: "Compte rendu d'entretien, cahier des charges, synthèse partagée avec le commanditaire.",
      },
    ],
  },
  5: {
    checks: [
      {
        id: "5.objectifs",
        label: "Objectifs définis sur les sessions échantillonnées",
        run: (f) => ratio(f.sampleWithObjectives, f.sampleSize, "sessions"),
        onEmpty: "cannot_conclude",
      },
      {
        id: "5.evaluables",
        label: "Objectifs notés un à un ou évaluation envoyée sans réponse",
        run: (f) => ratioWithSendEvidence(f.sampleWithObjectiveRatings ?? f.sampleWithEvaluations, f.sampleSize, "sessions avec objectifs évalués", f.sendEvidence?.['5.evaluables']?.length ?? 0),
        onEmpty: "cannot_conclude",
      },
    ],
    questions: [],
  },
  6: {
    checks: [
      {
        id: "6.programme",
        label: "Programme ou parcours rattaché aux sessions échantillonnées",
        run: (f) => ratio(f.sampleWithProgramme, f.sampleSize, "sessions"),
        onEmpty: "cannot_conclude",
      },
    ],
    questions: [
      {
        id: "6.adaptation",
        label: "Les contenus sont-ils adaptés aux objectifs et aux publics accueillis ?",
        hint: "Déroulés, séquences, modalités techniques et pédagogiques.",
      },
    ],
  },
  8: {
    checks: [
      {
        id: "8.prerequis",
        label: "Positionnement recueilli ou demande envoyée sans réponse",
        run: (f) => {
          const outcome = ratioWithSendEvidence(f.sampleWithPositioning ?? f.sampleWithPrerequisiteCheck, f.sampleSize, "sessions positionnées", f.sendEvidence?.['8.prerequis']?.length ?? 0);
          if ((f.sampleWithoutPrerequisites ?? 0) > 0) outcome.detail += `, dont ${f.sampleWithoutPrerequisites} sans prérequis (non applicable)`;
          return outcome;
        },
        onEmpty: "cannot_conclude",
      },
      {
        id: "8.decision",
        label: "Décision de prérequis tracée pour chaque questionnaire complété",
        run: (f) => {
          if (f.prerequisiteDecisionsNeeded === undefined) return { status: "unknown", detail: "Relevé antérieur à ce contrôle : relancer l'audit" };
          if (f.prerequisiteDecisionsNeeded === 0) return ok("Aucun participant concerné sur l'échantillon");
          const outcome = ratio(f.prerequisiteDecisionsRecorded ?? 0, f.prerequisiteDecisionsNeeded, "décisions tracées");
          if ((f.prerequisiteDecisionsAutomatic ?? 0) > 0) outcome.detail += `, dont ${f.prerequisiteDecisionsAutomatic} automatique(s) (prérequis déclarés remplis dans le questionnaire)`;
          return outcome;
        },
      },
    ],
    questions: [
      {
        id: "8.suite",
        label: "Un prérequis non validé donne-t-il lieu à une décision tracée ?",
        hint: "Validation formateur du dossier, repositionnement, refus motivé.",
      },
      {
        id: "8.validation",
        label: "Pour les prérequis applicables, la vérification et les décisions sont-elles documentées ?",
        hint: "Preuve : la réponse à chaque prérequis dans le questionnaire de positionnement et la décision tracée sur la fiche participant (automatique quand tout est déclaré rempli, prise par le formateur sinon).",
      },
    ],
  },
  9: {
    checks: [
      {
        id: "9.convocation",
        label: "Convocation envoyée sur les sessions échantillonnées",
        run: (f) => ratio(f.sampleWithConvocation, f.sampleSize, "sessions"),
        onEmpty: "cannot_conclude",
      },
      {
        id: "9.reglement",
        label: "Règlement intérieur publié et accessible",
        run: (f) =>
          f.reglementInterieurPublished ? ok("Publié") : ko("Aucun règlement publié"),
        fix: { label: "Publier le règlement intérieur", href: "/parametres?find=reglement_interieur" },
      },
    ],
    questions: [
      {
        id: "9.referents",
        label: "Les noms des référents pédagogique et administratif sont-ils communiqués ?",
      },
    ],
  },
  10: {
    checks: [],
    questions: [
      {
        id: "10.adaptation",
        label: "La prestation est-elle adaptée quand l'analyse du besoin l'établit ?",
        hint: "Durées, contenus, groupes de niveaux, rythmes.",
      },
      {
        id: "10.handicap",
        label: "Les aménagements décidés pour une personne en situation de handicap sont-ils tracés ?",
        hint: "Plan de compensation, fiche de suivi, trace de ce qui a été mis en place.",
      },
    ],
  },
  11: {
    checks: [
      {
        id: "11.evaluation",
        label: "Évaluation de fin recueillie ou envoyée sans réponse",
        run: (f) => ratioWithSendEvidence(f.sampleWithEvaluations, f.sampleSize, "sessions", f.sendEvidence?.['11.evaluation']?.length ?? 0),
        onEmpty: "cannot_conclude",
      },
    ],
    questions: [],
  },
  12: {
    checks: [
      {
        id: "12.procedure",
        label: "Procédure de prévention des violences en vigueur",
        run: (f) => (f.vhdProcedureActive ? ok("Une version active") : ko("Aucune version active")),
        fix: { label: "Rédiger la procédure", href: "/signalements" },
      },
      {
        id: "12.diffusion",
        label: "Procédure portée à la connaissance des apprenants",
        run: (f) =>
          f.vhdProcedurePublished
            ? ok("Publiée sur la page de session")
            : ko("Non diffusée"),
      },
      {
        id: "12.referent",
        label: "Référent chargé des signalements identifié et joignable",
        run: (f) => f.vhdReferentDesignated === undefined
          ? { status: "unknown", detail: "Contrôle absent de ce passage historique" }
          : f.vhdReferentDesignated ? ok("Nom et contact renseignés") : ko("Référent ou contact manquant"),
        fix: { label: "Renseigner le référent", href: "/signalements" },
      },
    ],
    questions: [
      {
        id: "12.information",
        label: "Le règlement intérieur et l’accueil définissent-ils les violences, le harcèlement et les discriminations ?",
        hint: "Montrer la version diffusée et les définitions reprises des textes, sans inventer de catégories.",
      },
      {
        id: "12.accompagnement",
        label: "Une personne peut-elle signaler les faits, être écoutée et être accompagnée ?",
        hint: "Canal de signalement, interlocuteur, confidentialité, première mesure et accompagnement.",
      },
      {
        id: "12.sanctions",
        label: "Les sanctions applicables à un auteur présumé sont-elles formalisées et connues ?",
        hint: "Règlement intérieur, procédure contradictoire et sanctions prévues par les textes applicables.",
      },
      {
        id: "12.ressources",
        label: "Les personnes ressources chargées de la prévention et du traitement sont-elles formées ?",
        hint: "Désignation, formation suivie, date et compétences réellement mobilisables.",
      },
      {
        id: "12.abandons",
        label: "Des mesures de prévention des ruptures de parcours sont-elles mises en œuvre ?",
        hint: "Relances, gestion des abandons, contacts individuels.",
      },
    ],
  },
  17: {
    checks: [],
    questions: [
      {
        id: "17.moyens",
        label: "Les locaux, équipements et moyens humains sont-ils adaptés aux objectifs ?",
        hint: "Matériel, plateforme LMS, aides à la connexion à distance.",
      },
    ],
  },
  18: {
    checks: [
      {
        id: "18.intervenant",
        label: "Intervenant identifié sur les sessions échantillonnées",
        run: (f) => ratio(f.sampleWithTrainer, f.sampleSize, "sessions"),
        onEmpty: "cannot_conclude",
      },
    ],
    questions: [],
  },
  19: {
    checks: [
      {
        id: "19.suivi",
        label: "Parcours à distance dotés de modules obligatoires, donc d'un attendu vérifiable",
        run: (f) =>
          ratio(
            f.elearningCoursesWithMandatoryLessons,
            f.elearningCourses,
            "parcours",
            "Aucun parcours à distance",
          ),
      },
      {
        id: "19.effectivite",
        label: "Inscriptions à vérifier avec leçon terminée, quiz réussi ou travail déposé",
        run: (f) => {
          const total = f.elearningEnrollmentsToVerify;
          const done = f.elearningEnrollmentsWithActivity;
          if (total === undefined || done === undefined) return { status: "unknown", detail: "Contrôle absent de ce passage historique" };
          if (total === 0) return { status: "unknown", detail: "Aucune inscription depuis plus de 21 jours" };
          if (done === 0) return ko(`Aucune activité réelle détectée sur ${total} inscriptions`);
          return ok(`${done}/${total} inscriptions avec activité réelle ; ${total - done} à examiner, sans non-conformité déduite de leur seule inactivité`);
        },
        fix: { label: "Vérifier le suivi à distance", href: "/lms" },
      },
      {
        id: "19.referent",
        label: "Formations de plus de huit intervenants avec référent pédagogique désigné",
        run: (f) => f.formationsOverPedagogicalThreshold === undefined || f.formationsWithPedagogicalReferent === undefined
          ? { status: "unknown", detail: "Contrôle absent de ce passage historique" }
          : ratio(f.formationsWithPedagogicalReferent, f.formationsOverPedagogicalThreshold, "formations", "Aucune formation de l’échantillon au-delà de huit intervenants"),
        fix: { label: "Ouvrir les formations", href: "/formations" },
      },
    ],
    questions: [
      {
        id: "19.ressources",
        label: "Les ressources pédagogiques sont-elles disponibles et appropriables ?",
      },
      {
        id: "19.activites",
        label: "Les classes virtuelles et replays sont-ils complétés par des activités ou livrables qui prouvent la participation ?",
        hint: "Quiz, cas pratiques, travaux intersessions ou production individuelle : une connexion ou un replay seul ne suffit pas.",
      },
    ],
  },
  21: {
    checks: [
      {
        id: "21.competences",
        label: "Compétences définies pour chaque intervenant",
        run: (f) => ratio(f.trainersWithCompetences, f.trainers, "intervenants"),
        fix: { label: "Renseigner les compétences", href: "/parametres?find=tab%3Atrainers" },
        onEmpty: "defect",
      },
      {
        id: "21.justificatifs",
        label: "Justificatifs disponibles : CV, diplômes, certifications",
        run: (f) => ratio(f.trainersWithDocuments, f.trainers, "intervenants"),
        fix: { label: "Charger CV et diplômes", href: "/parametres?find=tab%3Atrainers" },
        onEmpty: "defect",
      },
      {
        id: "21.adequation",
        label: "Adéquation intervenant/session validée sur l'échantillon",
        run: (f) => ratio(f.sampleWithTrainerAdequacy, f.sampleSize, "sessions"),
        onEmpty: "cannot_conclude",
      },
    ],
    questions: [],
  },
  22: {
    checks: [
      {
        id: "22.formation",
        label: "Formation continue renseignée pour chaque intervenant",
        run: (f) => ratio(f.trainersWithContinuingEducation, f.trainers, "intervenants"),
        fix: { label: "Renseigner les formations suivies", href: "/parametres?find=tab%3Atrainers" },
        onEmpty: "defect",
      },
    ],
    questions: [
      {
        id: "22.leviers",
        label: "Quels leviers de professionnalisation sont mobilisés ?",
        hint: "Communauté de pairs, analyse de pratiques, formations suivies.",
      },
    ],
  },
  23: {
    checks: [
      {
        id: "23.veille",
        label: "Veille alimentée sur les douze derniers mois",
        run: (f) =>
          f.watchItemsLastYear > 0
            ? ok(`${f.watchItemsLastYear} éléments captés`)
            : ko("Aucun élément sur douze mois"),
      },
      {
        id: "23.exploitation",
        label: "Veille exploitée : un élément au moins a produit une décision tracée",
        run: (f) =>
          f.watchItemsLinkedToAction > 0
            ? ok(`${f.watchItemsLinkedToAction} éléments rattachés à une action`)
            : ko("Aucun lien entre un élément de veille et une décision"),
      },
    ],
    questions: [
      {
        id: "23.legale",
        label: "La veille couvre-t-elle le champ légal et réglementaire de la formation ?",
      },
      {
        id: "23.comptes",
        label: "Le dépôt des derniers comptes annuels est-il prouvé lorsque cette obligation s’applique ?",
        hint: "Récépissé de dépôt ou Annuaire des entreprises, avec date. Ne pas joindre les comptes eux-mêmes ; confidentialité et dépôt sont distincts.",
      },
    ],
  },
  24: {
    checks: [
      {
        id: "24.exploitation",
        label: "Veille exploitée : un élément au moins a produit une décision tracée",
        run: (f) =>
          f.watchItemsLinkedToAction > 0
            ? ok(`${f.watchItemsLinkedToAction} éléments rattachés à une action`)
            : ko("Aucun lien entre un élément de veille et une décision"),
      },
    ],
    questions: [
      {
        id: "24.metiers",
        label: "La veille couvre-t-elle les évolutions des compétences, métiers et emplois ?",
      },
    ],
  },
  25: {
    checks: [
      {
        id: "25.exploitation",
        label: "Veille exploitée : un élément au moins a produit une décision tracée",
        run: (f) =>
          f.watchItemsLinkedToAction > 0
            ? ok(`${f.watchItemsLinkedToAction} éléments rattachés à une action`)
            : ko("Aucun lien entre un élément de veille et une décision"),
      },
    ],
    questions: [
      {
        id: "25.innovation",
        label: "La veille couvre-t-elle les innovations pédagogiques et technologiques ?",
      },
    ],
  },
  26: {
    checks: [
      {
        id: "26.referent",
        label: "Référent handicap désigné et joignable",
        run: (f) =>
          f.handicapReferentDesignated ? ok("Désigné") : ko("Aucun référent désigné"),
        fix: { label: "Désigner le référent", href: "/parametres?find=referent_handicap" },
      },
      {
        id: "26.reseau",
        label: "Réseau de partenaires du handicap identifié",
        run: (f) =>
          f.handicapPartnersActive > 0
            ? ok(`${f.handicapPartnersActive} partenaires actifs`)
            : ko("Aucun partenaire enregistré"),
        fix: { label: "Alimenter le réseau", href: "/parametres?find=partenaires_handicap" },
      },
    ],
    questions: [
      {
        id: "26.recours",
        label: "Les modalités de recours à ce réseau sont-elles connues des personnels ?",
        hint: "Montrer si possible un recours concret : partenaire contacté, orientation réalisée ou mesure mise en œuvre, pas seulement un annuaire.",
      },
    ],
  },
  30: {
    checks: [
      {
        id: "30.beneficiaires",
        label: "Appréciations des bénéficiaires recueillies",
        run: (f) => ratio(f.sampleWithEvaluationResponses ?? f.sampleWithEvaluations, f.sampleSize, "sessions"),
        onEmpty: "cannot_conclude",
      },
      {
        id: "30.froid",
        label: "Appréciations recueillies à froid",
        run: (f) =>
          f.coldEvaluationsSubmitted > 0
            ? ok(`${f.coldEvaluationsSubmitted} retours à froid`)
            : { status: "unknown", detail: "Aucun retour à froid : vérifier les échéances et les sollicitations, pas de non-conformité déduite du seul zéro" },
      },
      {
        id: "30.commanditaire",
        label: "Appréciations des entreprises clientes recueillies",
        run: (f) =>
          f.sponsorEvaluationsSubmitted > 0
            ? ok(`${f.sponsorEvaluationsSubmitted} retours commanditaires`)
            : { status: "unknown", detail: `${f.stakeholderSolicitations ?? 0} sollicitations à froid/financeur tracées ; aucun retour commanditaire` },
      },
      {
        id: "30.financeur",
        label: "Financeurs sollicités au moins une fois dans l'année",
        run: (f) =>
          f.funderAppreciations > 0
            ? ok(`${f.funderAppreciations} appréciations financeur`)
            : { status: "unknown", detail: "Aucune appréciation financeur : vérifier les financeurs concernés et la preuve de sollicitation" },
      },
    ],
    questions: [
      {
        id: "30.pedagogique",
        label: "L'équipe pédagogique est-elle sollicitée ?",
        hint: "Auto-évaluation du formateur, comptes rendus de réunions d'équipe.",
      },
      {
        id: "30.solicitations",
        label: "Les parties prenantes concernées ont-elles été sollicitées et les absences de réponse suivies ?",
        hint: "Vérifier les échéances dans Évaluations et les sollicitations financeurs dans la fiche formation. Les sessions terminées avant le 03/11/2026 restent suivies manuellement, sans rattrapage automatique.",
      },
    ],
  },
  31: {
    checks: [
      {
        id: "31.accuse",
        label: "Accusé de réception envoyé à chaque réclamant",
        run: (f) =>
          ratio(
            f.reclamationsAcknowledged,
            f.reclamations,
            "réclamations",
            "Aucune réclamation reçue à ce jour",
          ),
        fix: { label: "Ouvrir le registre", href: "/reclamations" },
      },
      {
        id: "31.reponse",
        label: "Réponse apportée à chaque réclamation",
        run: (f) =>
          ratio(
            f.reclamationsAnswered,
            f.reclamations,
            "réclamations",
            "Aucune réclamation reçue à ce jour",
          ),
        fix: { label: "Ouvrir le registre", href: "/reclamations" },
      },
    ],
    questions: [
      {
        id: "31.modalites",
        label: "Les modalités de traitement des aléas et difficultés sont-elles formalisées ?",
        hint: "Le registre distingue réclamation, aléa et difficulté. Montrer la procédure.",
      },
    ],
  },
  32: {
    checks: [
      {
        id: "32.risques",
        label: "Analyse des risques sur la qualité des formations",
        run: (f) =>
          f.qualityRisks > 0 ? ok(`${f.qualityRisks} risques analysés`) : ko("Registre vide"),
        fix: { label: "Alimenter le registre des risques", href: "/risques" },
      },
      {
        id: "32.mesures",
        label: "Risques élevés ou critiques couverts par une mesure de prévention",
        run: (f) =>
          f.highRisksWithoutMeasure === 0
            ? ok("Tous couverts")
            : ko(`${f.highRisksWithoutMeasure} sans mesure`),
        fix: { label: "Opposer une mesure", href: "/risques" },
      },
      {
        id: "32.ameliorations",
        label: "Mesures d'amélioration engagées",
        run: (f) =>
          f.improvements > 0 ? ok(`${f.improvements} actions`) : ko("Aucune action d'amélioration"),
        fix: { label: "Ouvrir le plan d'amélioration", href: "/ameliorations" },
      },
    ],
    questions: [
      {
        id: "32.origine",
        label: "Les actions d'amélioration sont-elles reliées aux appréciations et réclamations ?",
      },
      {
        id: "32.revue",
        label: "Une revue structurée et datée des risques et actions préventives est-elle réalisée chaque année ?",
        hint: "Compte rendu, SWOT ou revue mensuelle conservée : risques revus, décisions et mesures préventives, pas seulement des actions correctives.",
      },
    ],
  },
};

/** Préparation administrative du jour d’audit : hors verdict des 22 indicateurs. */
export const AUDIT_DAY_QUESTIONS: AuditQuestionDef[] = [
  {
    id: "0.identite",
    label: "Le dirigeant et les salariés participants peuvent-ils justifier de leur identité et de leur qualité ?",
    hint: "Préparer les justificatifs choisis par SuperTilt ; l’auditeur ne demande pas nécessairement une pièce d’identité.",
  },
  {
    id: "0.mandats",
    label: "Les salariés non dirigeants disposent-ils d’un mandat explicite pour participer ?",
    hint: "Mandat daté et nominatif pour chaque salarié permanent concerné.",
  },
  {
    id: "0.participants",
    label: "Le dirigeant ou les salariés mandatés sont-ils prêts à répondre sans se faire remplacer par un consultant ?",
    hint: "Le consultant peut rassurer et préparer ; le représentant de SuperTilt porte les réponses pendant l’audit.",
  },
  {
    id: "0.documents",
    label: "Les justificatifs administratifs sont-ils accessibles le jour de l’audit ?",
    hint: "Dépôt des comptes, déclaration d’activité, mandats et pièces demandées par le certificateur.",
  },
  {
    id: "0.transition",
    label: "Pour un audit avant le 31 décembre 2026, le référentiel applicable a-t-il été confirmé avec le certificateur ?",
    hint: "Les conditions transitoires V9 dépendent de la situation et de la date de programmation ; sans objet après cette fenêtre.",
  },
];

export function auditPlan(): IndicatorPlan[] {
  return APPLICABLE_INDICATORS.map((indicator) => ({
    indicator,
    checks: PLANS[indicator.number]?.checks ?? [],
    questions: PLANS[indicator.number]?.questions ?? [],
  }));
}

export type Verdict = "conforme" | "mineure" | "majeure" | "a_verifier";

export type AnswerValue = "oui" | "non" | null;

export interface IndicatorFinding {
  number: number;
  verdict: Verdict;
  checks: Array<{ id: string; label: string } & CheckOutcome>;
  /** Questions restées sans réponse. */
  pending: string[];
  /** Contrôles qui n'ont rien trouvé à mesurer et empêchent de conclure. */
  blocked: string[];
  /** Ce qui fonde le verdict, en une phrase. */
  rationale: string;
}

/**
 * Verdict d'un indicateur.
 *
 * Un contrôle `unknown` ne compte ni pour ni contre : il n'y avait rien à
 * contrôler. Une question sans réponse suspend le verdict, parce qu'un audit
 * ne conclut pas sur ce qu'il n'a pas regardé.
 */
export function evaluateIndicator(
  plan: IndicatorPlan,
  facts: AuditFacts,
  answers: Record<string, AnswerValue>,
): IndicatorFinding {
  answers = { ...automaticAnswers(facts), ...answers };
  // Un contrôle sans matière ne dit pas la même chose partout : pour
  // certains c'est le manque lui-même, pour d'autres l'impossibilité de
  // juger. Les deux sont déclarés sur le contrôle, pas devinés ici.
  const checks = plan.checks.map((c) => {
    const outcome = c.run(facts);
    if (outcome.status === "unknown" && c.onEmpty === "defect") {
      return { id: c.id, label: c.label, status: "ko" as CheckStatus, detail: outcome.detail };
    }
    return { id: c.id, label: c.label, ...outcome };
  });

  const blocked = plan.checks
    .filter((c) => c.onEmpty === "cannot_conclude")
    .filter((c) => checks.find((x) => x.id === c.id)?.status === "unknown")
    .map((c) => c.id);

  const pending = plan.questions.filter((q) => !answers[q.id]).map((q) => q.id);

  const failed = checks.filter((c) => c.status === "ko").length;
  const passed = checks.filter((c) => c.status === "ok").length;
  const answeredNo = plan.questions.filter((q) => answers[q.id] === "non").length;
  const answeredYes = plan.questions.filter((q) => answers[q.id] === "oui").length;

  if (blocked.length > 0) {
    return {
      number: plan.indicator.number,
      verdict: "a_verifier",
      checks,
      pending,
      blocked,
      rationale: "Rien à échantillonner : l'audit ne peut pas se prononcer",
    };
  }

  if (pending.length > 0) {
    return {
      number: plan.indicator.number,
      verdict: "a_verifier",
      checks,
      pending,
      blocked,
      rationale: `${pending.length} question${pending.length > 1 ? "s" : ""} sans réponse`,
    };
  }

  const problems = failed + answeredNo;
  if (problems === 0) {
    return {
      number: plan.indicator.number,
      verdict: "conforme",
      checks,
      pending,
      blocked,
      rationale: "Attendu respecté",
    };
  }

  // Respect partiel contre attendu pas du tout respecté : c'est la distinction
  // que le guide pose entre mineure et majeure.
  const satisfied = passed + answeredYes;
  const minorAllowed = plan.indicator.gradation === "mineure_possible";
  const verdict: Verdict = minorAllowed && satisfied > 0 ? "mineure" : "majeure";

  return {
    number: plan.indicator.number,
    verdict,
    checks,
    pending,
    blocked,
    rationale:
      verdict === "mineure"
        ? `Respect partiel : ${problems} point${problems > 1 ? "s" : ""} en défaut sur ${problems + satisfied}`
        : minorAllowed
          ? "Attendu non respecté"
          : "Cet indicateur ne connaît que la non-conformité majeure",
  };
}

export function automaticAnswers(facts: AuditFacts): Record<string, AnswerValue> {
  const answers: Record<string, AnswerValue> = {};
  if ((facts.trainerReturns ?? 0) > 0) answers['30.pedagogique'] = 'oui';
  if ((facts.startReminders ?? 0) > 0) answers['12.abandons'] = 'oui';
  if ((facts.improvementsWithOrigin ?? 0) > 0) answers['32.origine'] = 'oui';
  if (facts.sampleSize > 0 && facts.sampleWithSponsorNeedEvidence === facts.sampleSize) answers['4.entreprise'] = 'oui';
  if ((facts.prerequisiteDecisionsNeeded ?? 0) > 0 && facts.prerequisiteDecisionsRecorded === facts.prerequisiteDecisionsNeeded) answers['8.suite'] = 'oui';
  if ((facts.prerequisiteDecisionsNeeded ?? 0) > 0 && facts.prerequisiteDecisionsDocumented === facts.prerequisiteDecisionsNeeded) answers['8.validation'] = 'oui';
  return answers;
}

export interface AuditSummary {
  conforme: number;
  mineure: number;
  majeure: number;
  aVerifier: number;
  total: number;
  /** Vrai dès qu'une majeure est prononcée. */
  blocking: boolean;
}

export function summarize(findings: IndicatorFinding[]): AuditSummary {
  const count = (v: Verdict) => findings.filter((f) => f.verdict === v).length;
  const majeure = count("majeure");
  return {
    conforme: count("conforme"),
    mineure: count("mineure"),
    majeure,
    aVerifier: count("a_verifier"),
    total: findings.length,
    blocking: majeure > 0,
  };
}

/* ────────────────────────────────────────────────────────────────────────
 * Construction des faits
 *
 * Le navigateur et la tâche de nuit lisent les mêmes tables avec deux clients
 * différents. L'arithmétique, elle, ne doit exister qu'une fois : sinon
 * l'écran et le cron finiraient par prononcer des verdicts divergents sur la
 * même base.
 * ──────────────────────────────────────────────────────────────────────── */

export interface RawAuditData {
  sampleIds: string[];
  sampleTrainings: Array<{
    id: string;
    training_name?: string;
    end_date?: string | null;
    objectives: string[] | null;
    program_file_url: string | null;
    supports_lms_course_id: string | null;
    trainer_id: string | null;
    pedagogical_referent_name?: string | null;
    pedagogical_referent_designated_at?: string | null;
    no_prerequisites?: boolean | null;
    crm_card_id?: string | null;
    devis_signature_id?: string | null;
    format_formation?: string | null;
    session_format?: string | null;
    sponsor_email?: string | null;
  }>;
  activeFormations: Array<{
    id?: string;
    formation_name?: string;
    recognition_type: string | null;
    funding_terms: string | null;
    access_delay: string | null;
    accessibility_terms: string | null;
  }>;
  submittedEvaluations: Array<{ training_id: string; objectifs_evaluation?: unknown }>;
  submittedSurveys: Array<{ training_id: string; participant_id?: string | null; prerequis_validation: string | null; niveau_actuel?: number | null; competences_actuelles?: string | null }>;
  /** Décisions de positionnement des participants de l'échantillon. */
  positioningDecisions?: Array<{ id: string; training_id: string; prerequisite_decision: string | null; prerequisite_decision_date?: string | null; prerequisite_decision_by?: string | null; prerequisite_decision_reason?: string | null; prerequisite_decision_questionnaire_id?: string | null }>;
  /** Cartes CRM rattachées aux sessions de l'échantillon. */
  crmCards?: Array<{ id: string; brief_questions?: unknown; description_html?: string | null; raw_input?: string | null }>;
  crmCardEmails?: Array<{ card_id: string }>;
  signedQuotes?: Array<{ id: string; training_id?: string | null; crm_card_id?: string | null }>;
  /** Rattachement commercial par participant (sessions multi-clients : inter-entreprises, en ligne). */
  participantLinks?: Array<{ training_id: string; payment_mode?: string | null; financeur_name?: string | null; crm_card_id?: string | null; devis_signature_id?: string | null }>;
  participants: Array<{ training_id: string; needs_survey_sent_at: string | null }>;
  invitationTrainingIds?: string[];
  solicitations?: Array<{ id: string; training_id: string; participant_id?: string | null; email_type: string; sent_at: string }>;
  adequacy: Array<{ training_id: string }>;
  reglementUrl: string | null;
  activeVhdProcedures: number;
  vhdReferentName?: string | null;
  vhdReferentEmail?: string | null;
  /** Modules des parcours, pour rattacher chaque leçon à son cours. */
  lmsModules: Array<{ id: string; course_id: string }>;
  lmsLessons: Array<{ id?: string; module_id: string | null; is_mandatory: boolean | null }>;
  lmsCourseIds: string[];
  /** Inscriptions assez anciennes pour exiger une activité, filtrées par le collecteur. */
  lmsEnrollments?: Array<{ course_id: string; learner_email: string }>;
  lmsProgress?: Array<{ course_id: string; learner_email: string; status: string | null }>;
  lmsQuizzes?: Array<{ id: string; course_id: string }>;
  lmsQuizAttempts?: Array<{ quiz_id: string; learner_email: string; passed: boolean | null }>;
  lmsWorkDeposits?: Array<{ course_id: string; learner_email: string; file_url: string | null }>;
  lmsAssignmentSubmissions?: Array<{ lesson_id: string; learner_email: string }>;
  trainingTrainerLinks?: Array<{ training_id: string; trainer_id: string | null }>;
  trainers: Array<{ first_name?: string; last_name?: string; id: string; competences: string[] | null; formations_suivies: unknown; cv_url?: string | null }>;
  trainerDocumentOwners: string[];
  watchItemsLastYear: number;
  watchSourcesFollowed: number;
  watchItemsLinkedToAction: number;
  referentName: string | null;
  referentEmail: string | null;
  handicapPartnersActive: number;
  coldEvaluationsSubmitted: number;
  sponsorEvaluationsSubmitted: number;
  funderAppreciations: number;
  reclamations: Array<{ id?: string; description?: string; acknowledgement_sent_at: string | null; response_date: string | null }>;
  risks: Array<{ id?: string; label?: string; criticality: number | null; preventive_measure: string | null; status: string }>;
  improvements: number;
  trainerReturns?: number;
  startReminders?: number;
  stakeholderSolicitations?: number;
  improvementsWithOrigin?: number;
}

const filled = (v: unknown): boolean => typeof v === "string" && v.trim().length > 0;

/**
 * Parcours dotés d'au moins une leçon obligatoire, donc d'un attendu
 * vérifiable. Le compte est fait **par cours** : une seule leçon obligatoire
 * quelque part ne rend pas tous les parcours contrôlables.
 *
 * Une leçon dont `is_mandatory` est nul compte comme obligatoire, même
 * convention que le suivi distanciel, pour que les deux écrans comptent
 * pareil.
 */
function coursesWithMandatoryLessons(raw: RawAuditData): number {
  const courseOfModule = new Map(raw.lmsModules.map((m) => [m.id, m.course_id]));
  const covered = new Set<string>();
  for (const lesson of raw.lmsLessons) {
    if (lesson.is_mandatory === false) continue;
    const courseId = lesson.module_id ? courseOfModule.get(lesson.module_id) : undefined;
    if (courseId) covered.add(courseId);
  }
  return raw.lmsCourseIds.filter((id) => covered.has(id)).length;
}

function collectSendEvidence(
  raw: RawAuditData,
  emailTypes: readonly string[],
  respondedTrainingIds: Set<string>,
): AuditSendEvidence[] {
  const allowedTypes = new Set(emailTypes);
  return raw.sampleTrainings.flatMap((training) => {
    if (respondedTrainingIds.has(training.id)) return [];
    const emails = (raw.solicitations ?? [])
      .filter((email) => email.training_id === training.id && allowedTypes.has(email.email_type))
      .sort((a, b) => a.sent_at.localeCompare(b.sent_at) || a.id.localeCompare(b.id));
    if (emails.length === 0) return [];
    const firstRequest = emails.find((email) => !email.email_type.includes('reminder')) ?? emails[0];
    return [{
      trainingId: training.id,
      trainingName: training.training_name ?? training.id,
      sentAt: firstRequest.sent_at,
      emailIds: emails.map((email) => email.id),
      reminderCount: emails.filter((email) => email.email_type.includes('reminder')).length,
    }];
  });
}

export function buildFacts(raw: RawAuditData): AuditFacts {
  const withEvaluation = new Set(raw.submittedEvaluations.map((e) => e.training_id));
  const withSurvey = new Set(raw.submittedSurveys.map((s) => s.training_id));
  const withPrerequisite = new Set(
    raw.submittedSurveys.filter((s) => filled(s.prerequis_validation)).map((s) => s.training_id),
  );
  const withConvocation = new Set(raw.invitationTrainingIds ?? []);
  const withPositioning = new Set(raw.submittedSurveys.filter(s =>
    filled(s.prerequis_validation) || typeof s.niveau_actuel === 'number' || filled(s.competences_actuelles),
  ).map(s => s.training_id));
  const withObjectiveRatings = new Set(raw.submittedEvaluations.filter(e =>
    Array.isArray(e.objectifs_evaluation) && e.objectifs_evaluation.some(r => r && typeof r.niveau === 'number' && filled(r.objectif)),
  ).map(e => e.training_id));
  const needsSendEvidence = collectSendEvidence(raw, NEEDS_SOLICITATION_EMAIL_TYPES, withSurvey);
  const evaluationSendEvidence = collectSendEvidence(raw, EVALUATION_SOLICITATION_EMAIL_TYPES, withEvaluation);
  const withNeedsSend = new Set(needsSendEvidence.map((item) => item.trainingId));
  const withEvaluationSend = new Set(evaluationSendEvidence.map((item) => item.trainingId));
  const sendEvidence = {
    '4.recueil': needsSendEvidence,
    '5.evaluables': evaluationSendEvidence,
    '8.prerequis': needsSendEvidence,
    '11.evaluation': evaluationSendEvidence,
  };
  const withAdequacy = new Set(raw.adequacy.map((a) => a.training_id));

  // Indicateur 8 : une session « Sans prérequis » n'a rien à vérifier.
  const withoutPrerequisites = new Set(raw.sampleTrainings.filter((t) => t.no_prerequisites).map((t) => t.id));
  for (const id of withoutPrerequisites) withPositioning.add(id);
  const decided = new Set((raw.positioningDecisions ?? [])
    .filter((p) => filled(p.prerequisite_decision) && filled(p.prerequisite_decision_date) && filled(p.prerequisite_decision_by)).map((p) => p.id));
  // Chaque questionnaire complété d'une session à prérequis attend une décision : automatique quand tout est
  // déclaré rempli (déclencheur de la base), prise par le formateur sinon.
  const seenParticipants = new Set<string>();
  const decisionsNeeded = raw.submittedSurveys.filter((s) => {
    if (withoutPrerequisites.has(s.training_id) || s.prerequis_validation === 'sans_prerequis') return false;
    if (!s.participant_id) return true;
    const key = `${s.training_id}|${s.participant_id}`;
    if (seenParticipants.has(key)) return false;
    seenParticipants.add(key);
    return true;
  });
  const decisionsMissing = decisionsNeeded.filter((s) => !s.participant_id || !decided.has(s.participant_id));
  const decisionRows = new Map((raw.positioningDecisions ?? []).map((p) => [p.id, p]));
  const decisionsRecorded = decisionsNeeded.filter((s) => s.participant_id && decided.has(s.participant_id));
  const decisionsDocumented = decisionsRecorded.filter((s) => {
    const row = decisionRows.get(s.participant_id!);
    return filled(row?.prerequisite_decision_reason) || filled(row?.prerequisite_decision_questionnaire_id);
  });
  const decisionsAutomatic = decisionsRecorded.filter((s) => decisionRows.get(s.participant_id!)?.prerequisite_decision_by === AUTO_PREREQUISITE_DECISION_BY);

  // Indicateur 4 : preuve du besoin analysé avec l'entreprise ou le financeur.
  const stripHtml = (v: unknown) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, ' ').replace(/-{2,}/g, ' ') : '');
  const cardsWithBrief = new Set((raw.crmCards ?? []).filter((c) =>
    filled(stripHtml(c.description_html)) || filled(c.raw_input)
    || (Array.isArray(c.brief_questions) && c.brief_questions.some((q) => q && (q.answered === true || filled(q.answer)))),
  ).map((c) => c.id));
  const cardsWithEmails = new Set((raw.crmCardEmails ?? []).map((e) => e.card_id));
  const signedQuoteIds = new Set((raw.signedQuotes ?? []).map((q) => q.id));
  const quoteTrainings = new Set((raw.signedQuotes ?? []).map((q) => q.training_id).filter(Boolean));
  const quoteCards = new Set((raw.signedQuotes ?? []).map((q) => q.crm_card_id).filter(Boolean));
  const sponsorEvidenceCounts = { crm: 0, devis: 0, participants: 0, particuliers: 0 };
  const withSponsorNeedEvidence = new Set<string>();
  // Sessions multi-clients : la preuve se lit participant par participant. Un participant facturé à une
  // entreprise ou financé par un tiers doit avoir sa carte CRM ou son devis signé ; les achats en ligne
  // de particuliers sont couverts par le questionnaire de besoins.
  const companyParticipantsMissing = new Map<string, number>();
  const participantEvidence = (t: RawAuditData['sampleTrainings'][number]): boolean => {
    if (t.format_formation !== 'inter-entreprises' && t.format_formation !== 'e_learning') return false;
    const links = (raw.participantLinks ?? []).filter((p) => p.training_id === t.id);
    const company = links.filter((p) => p.payment_mode === 'invoice' || filled(p.financeur_name));
    if (company.length === 0) return false;
    const missing = company.filter((p) => !(
      (!!p.crm_card_id && (cardsWithBrief.has(p.crm_card_id) || cardsWithEmails.has(p.crm_card_id) || quoteCards.has(p.crm_card_id)))
      || (!!p.devis_signature_id && signedQuoteIds.has(p.devis_signature_id))
    )).length;
    if (missing > 0) { companyParticipantsMissing.set(t.id, missing); return false; }
    return company.length === links.length || withSurvey.has(t.id) || withNeedsSend.has(t.id);
  };
  for (const t of raw.sampleTrainings) {
    const viaCard = !!t.crm_card_id && (cardsWithBrief.has(t.crm_card_id) || cardsWithEmails.has(t.crm_card_id));
    const viaQuote = (!!t.devis_signature_id && signedQuoteIds.has(t.devis_signature_id)) || quoteTrainings.has(t.id) || (!!t.crm_card_id && quoteCards.has(t.crm_card_id));
    const isElearning = t.format_formation === 'e_learning' || t.session_format === 'distanciel_asynchrone';
    const viaSurvey = isElearning && !filled(t.sponsor_email) && (withSurvey.has(t.id) || withNeedsSend.has(t.id));
    const viaParticipants = !viaCard && !viaQuote && participantEvidence(t);
    if (viaCard) sponsorEvidenceCounts.crm++;
    else if (viaQuote) sponsorEvidenceCounts.devis++;
    else if (viaParticipants) sponsorEvidenceCounts.participants++;
    else if (viaSurvey) sponsorEvidenceCounts.particuliers++;
    if (viaCard || viaQuote || viaParticipants || viaSurvey) withSponsorNeedEvidence.add(t.id);
  }
  const sponsorNeedEvidenceDetail = [
    sponsorEvidenceCounts.crm ? `${sponsorEvidenceCounts.crm} par carte CRM` : '',
    sponsorEvidenceCounts.devis ? `${sponsorEvidenceCounts.devis} par devis signé` : '',
    sponsorEvidenceCounts.participants ? `${sponsorEvidenceCounts.participants} par rattachement de chaque participant d'entreprise` : '',
    sponsorEvidenceCounts.particuliers ? `${sponsorEvidenceCounts.particuliers} en ligne pour particuliers, questionnaire de besoins` : '',
  ].filter(Boolean).join(', ');
  const docOwners = new Set(raw.trainerDocumentOwners);

  const enrollmentKey = (courseId: string, email: string) => `${courseId}:${email.trim().toLowerCase()}`;
  const activities = new Set<string>();
  for (const p of raw.lmsProgress ?? []) {
    if (p.status === 'completed') activities.add(enrollmentKey(p.course_id, p.learner_email));
  }
  const quizCourses = new Map((raw.lmsQuizzes ?? []).map(q => [q.id, q.course_id]));
  for (const a of raw.lmsQuizAttempts ?? []) {
    const courseId = quizCourses.get(a.quiz_id);
    if (courseId && a.passed === true) activities.add(enrollmentKey(courseId, a.learner_email));
  }
  for (const d of raw.lmsWorkDeposits ?? []) {
    if (filled(d.file_url)) activities.add(enrollmentKey(d.course_id, d.learner_email));
  }
  const courseOfModule = new Map(raw.lmsModules.map(m => [m.id, m.course_id]));
  const courseOfLesson = new Map(raw.lmsLessons.filter(l => l.id).map(l => [l.id as string, l.module_id ? courseOfModule.get(l.module_id) : undefined]));
  for (const s of raw.lmsAssignmentSubmissions ?? []) {
    const courseId = courseOfLesson.get(s.lesson_id);
    if (courseId) activities.add(enrollmentKey(courseId, s.learner_email));
  }
  const enrollments = new Set((raw.lmsEnrollments ?? []).map(e => enrollmentKey(e.course_id, e.learner_email)));
  const enrollmentsWithActivity = [...enrollments].filter(key => activities.has(key)).length;

  const trainerIdsByTraining = new Map<string, Set<string>>();
  for (const t of raw.sampleTrainings) {
    const ids = new Set<string>();
    if (t.trainer_id) ids.add(t.trainer_id);
    trainerIdsByTraining.set(t.id, ids);
  }
  for (const link of raw.trainingTrainerLinks ?? []) {
    if (link.trainer_id) trainerIdsByTraining.get(link.training_id)?.add(link.trainer_id);
  }
  const overThreshold = raw.sampleTrainings.filter(t => (trainerIdsByTraining.get(t.id)?.size ?? 0) > 8);
  const withPedagogicalReferent = overThreshold.filter(t => filled(t.pedagogical_referent_name) && filled(t.pedagogical_referent_designated_at)).length;

  const affectedItems: Record<string, AuditAffectedItem[]> = {};
  const add = (check: string, label: string, href: string, missing: string) => {
    (affectedItems[check] ??= []).push({ label, href, missing });
  };
  for (const t of raw.sampleTrainings) {
    const label = `${t.training_name ?? t.id}${t.end_date ? ` — ${t.end_date}` : ''}`;
    const href = `/formations/${t.id}`;
    const checks: Array<[string, boolean, string]> = [
      ['4.recueil', withSurvey.has(t.id) || withNeedsSend.has(t.id), 'Aucun questionnaire complété ni envoi de recueil des besoins tracé.'],
      ['4.commanditaire', raw.crmCards === undefined || withSponsorNeedEvidence.has(t.id), t.crm_card_id ? 'Carte CRM rattachée sans brief, mail archivé ni devis signé.'
        : companyParticipantsMissing.has(t.id) ? `${companyParticipantsMissing.get(t.id)} participant(s) d'entreprise sans carte CRM ni devis signé rattaché.`
        : 'Aucune carte CRM ni devis signé rattaché à la formation.'],
      ['8.decision', !decisionsMissing.some((s) => s.training_id === t.id), `${decisionsMissing.filter((s) => s.training_id === t.id).length} participant(s) au questionnaire complété sans décision de prérequis tracée.`],
      ['5.objectifs', (t.objectives ?? []).length > 0, 'Objectifs de formation manquants.'],
      ['5.evaluables', withObjectiveRatings.has(t.id) || withEvaluationSend.has(t.id), 'Aucune notation des objectifs ni évaluation envoyée tracée.'],
      ['6.programme', !!(t.program_file_url || t.supports_lms_course_id), 'Aucun programme ou parcours rattaché.'],
      ['8.prerequis', withPositioning.has(t.id) || withNeedsSend.has(t.id), 'Aucun positionnement renseigné ni demande envoyée tracée.'],
      ['9.convocation', withConvocation.has(t.id), 'Aucune convocation ou bienvenue journalisée.'],
      ['11.evaluation', withEvaluation.has(t.id) || withEvaluationSend.has(t.id), 'Aucune évaluation reçue ni sollicitation tracée.'],
      ['18.intervenant', !!t.trainer_id, 'Aucun formateur rattaché.'],
      ['21.adequation', withAdequacy.has(t.id), 'Adéquation formateur/session sans validation datée et nominative.'],
      ['19.referent', (trainerIdsByTraining.get(t.id)?.size ?? 0) <= 8 || (filled(t.pedagogical_referent_name) && filled(t.pedagogical_referent_designated_at)), 'Plus de huit intervenants recensés, sans référent pédagogique nominativement désigné et daté.'],
      ['30.beneficiaires', withEvaluation.has(t.id), 'Aucune appréciation de fin reçue.'],
    ];
    for (const [check, covered, missing] of checks) if (!covered) add(check, label, href, missing);
  }
  const disclosures: Array<[keyof RawAuditData['activeFormations'][number], string]> = [
    ['recognition_type', 'reconnaissance'], ['funding_terms', 'financement'], ['access_delay', 'délai d’accès'], ['accessibility_terms', 'accessibilité'],
  ];
  for (const f of raw.activeFormations) {
    const missing = disclosures.filter(([key]) => !filled(f[key])).map(([, label]) => label);
    if (missing.length) add('1.mentions', f.formation_name ?? 'Formation du catalogue', f.id ? `/catalogue?entry=${f.id}` : '/catalogue', `Mentions manquantes : ${missing.join(', ')}.`);
  }
  for (const t of raw.trainers) {
    const label = [t.first_name, t.last_name].filter(Boolean).join(' ') || 'Formateur';
    const href = `/parametres?find=tab%3Atrainers&trainer=${t.id}`;
    if (!(t.competences ?? []).length) add('21.competences', label, href, 'Compétences non renseignées.');
    if (!docOwners.has(t.id) && !filled(t.cv_url)) add('21.justificatifs', label, href, 'Aucun CV ou justificatif rattaché.');
    if (!Array.isArray(t.formations_suivies) || !t.formations_suivies.length) add('22.formation', label, href, 'Aucune formation continue renseignée.');
  }
  for (const r of raw.reclamations) {
    const href = r.id ? `/reclamations?id=${r.id}` : '/reclamations';
    if (!r.acknowledgement_sent_at) add('31.accuse', r.description ?? 'Réclamation', href, 'Accusé de réception non enregistré.');
    if (!r.response_date) add('31.reponse', r.description ?? 'Réclamation', href, 'Réponse datée non enregistrée.');
  }
  for (const r of raw.risks) if ((r.criticality ?? 0) >= 8 && r.status !== 'closed' && !filled(r.preventive_measure)) {
    add('32.mesures', r.label ?? 'Risque élevé', r.id ? `/risques?id=${r.id}` : '/risques', 'Mesure de prévention manquante.');
  }
  return {
    affectedItems,
    sendEvidence,
    sample: raw.sampleTrainings.map(t => ({ trainingId: t.id, trainingName: t.training_name ?? t.id, endDate: t.end_date ?? null })),
    activeFormations: raw.activeFormations.length,
    formationsWithAllDisclosures: raw.activeFormations.filter(
      (f) =>
        filled(f.recognition_type) &&
        filled(f.funding_terms) &&
        filled(f.access_delay) &&
        filled(f.accessibility_terms),
    ).length,
    formationsWithSatisfaction: withEvaluation.size,
    satisfactionMethodAvailable: true,
    sampleSize: raw.sampleTrainings.length,
    sampleWithObjectives: raw.sampleTrainings.filter((t) => (t.objectives ?? []).length > 0).length,
    sampleWithProgramme: raw.sampleTrainings.filter(
      (t) => t.program_file_url || t.supports_lms_course_id,
    ).length,
    sampleWithTrainer: raw.sampleTrainings.filter((t) => t.trainer_id).length,
    sampleWithNeedsSurvey: raw.sampleIds.filter((id) => withSurvey.has(id) || withNeedsSend.has(id)).length,
    sampleWithPrerequisiteCheck: raw.sampleIds.filter((id) => withPrerequisite.has(id)).length,
    sampleWithEvaluations: raw.sampleIds.filter((id) => withEvaluation.has(id) || withEvaluationSend.has(id)).length,
    sampleWithEvaluationResponses: raw.sampleIds.filter((id) => withEvaluation.has(id)).length,
    sampleWithObjectiveRatings: raw.sampleIds.filter((id) => withObjectiveRatings.has(id) || withEvaluationSend.has(id)).length,
    sampleWithPositioning: raw.sampleIds.filter((id) => withPositioning.has(id) || withNeedsSend.has(id)).length,
    sampleWithConvocation: raw.sampleIds.filter((id) => withConvocation.has(id)).length,
    sampleWithTrainerAdequacy: raw.sampleIds.filter((id) => withAdequacy.has(id)).length,
    ...(raw.crmCards === undefined ? {} : {
      sampleWithSponsorNeedEvidence: raw.sampleIds.filter((id) => withSponsorNeedEvidence.has(id)).length,
      sponsorNeedEvidenceDetail,
    }),
    sampleWithoutPrerequisites: raw.sampleIds.filter((id) => withoutPrerequisites.has(id)).length,
    ...(raw.positioningDecisions === undefined ? {} : {
      prerequisiteDecisionsNeeded: decisionsNeeded.length,
      prerequisiteDecisionsRecorded: decisionsRecorded.length,
      prerequisiteDecisionsDocumented: decisionsDocumented.length,
      prerequisiteDecisionsAutomatic: decisionsAutomatic.length,
    }),
    reglementInterieurPublished: filled(raw.reglementUrl),
    vhdProcedureActive: raw.activeVhdProcedures > 0,
    vhdProcedurePublished: raw.activeVhdProcedures > 0,
    vhdReferentDesignated: filled(raw.vhdReferentName) && filled(raw.vhdReferentEmail),
    elearningCourses: raw.lmsCourseIds.length,
    elearningCoursesWithMandatoryLessons: coursesWithMandatoryLessons(raw),
    elearningEnrollmentsToVerify: enrollments.size,
    elearningEnrollmentsWithActivity: enrollmentsWithActivity,
    formationsOverPedagogicalThreshold: overThreshold.length,
    formationsWithPedagogicalReferent: withPedagogicalReferent,
    trainers: raw.trainers.length,
    trainersWithCompetences: raw.trainers.filter((t) => (t.competences ?? []).length > 0).length,
    trainersWithDocuments: raw.trainers.filter((t) => docOwners.has(t.id) || filled(t.cv_url)).length,
    trainersWithContinuingEducation: raw.trainers.filter(
      (t) => Array.isArray(t.formations_suivies) && t.formations_suivies.length > 0,
    ).length,
    watchItemsLastYear: raw.watchItemsLastYear,
    watchSourcesFollowed: raw.watchSourcesFollowed,
    watchItemsLinkedToAction: raw.watchItemsLinkedToAction,
    handicapReferentDesignated: filled(raw.referentName) && filled(raw.referentEmail),
    handicapPartnersActive: raw.handicapPartnersActive,
    coldEvaluationsSubmitted: raw.coldEvaluationsSubmitted,
    sponsorEvaluationsSubmitted: raw.sponsorEvaluationsSubmitted,
    funderAppreciations: raw.funderAppreciations,
    reclamations: raw.reclamations.length,
    reclamationsAcknowledged: raw.reclamations.filter((r) => r.acknowledgement_sent_at).length,
    reclamationsAnswered: raw.reclamations.filter((r) => r.response_date).length,
    qualityRisks: raw.risks.length,
    highRisksWithoutMeasure: raw.risks.filter(
      (r) => (r.criticality ?? 0) >= 8 && r.status !== "closed" && !filled(r.preventive_measure),
    ).length,
    improvements: raw.improvements,
    trainerReturns: raw.trainerReturns ?? 0,
    startReminders: raw.startReminders ?? 0,
    stakeholderSolicitations: raw.stakeholderSolicitations ?? 0,
    improvementsWithOrigin: raw.improvementsWithOrigin ?? 0,
  };
}

/**
 * Constats automatiques, indépendamment des questions posées à l'auditeur.
 * C'est ce que la tâche de nuit peut affirmer seule.
 */
export interface AutomaticIssue {
  indicator: number;
  indicatorLabel: string;
  checkId: string;
  label: string;
  detail: string;
  gradation: Gradation;
  /** `sans_matiere` : le contrôle n'a rien trouvé à vérifier. */
  kind: "defaut" | "sans_matiere";
  fixHref?: string;
}

/**
 * La nuit passe par la **même** évaluation que l'écran.
 *
 * Rejouer `check.run()` à côté d'`evaluateIndicator` revenait à maintenir deux
 * lectures des mêmes contrôles : la promotion d'un contrôle sans matière en
 * défaut n'existait que d'un côté, et un organisme sans intervenant ressortait
 * en non-conformité à l'écran et silencieux la nuit. Un seul chemin rend la
 * divergence impossible plutôt qu'improbable.
 *
 * Les réponses sont vides parce qu'un cron ne répond pas aux questions de
 * l'auditeur ; seuls les contrôles et leur statut sont exploités, jamais le
 * verdict, qui serait suspendu par construction.
 */
export function automaticIssues(facts: AuditFacts): AutomaticIssue[] {
  const issues: AutomaticIssue[] = [];

  for (const plan of auditPlan()) {
    const finding = evaluateIndicator(plan, facts, {});
    const base = {
      indicator: plan.indicator.number,
      indicatorLabel: plan.indicator.label,
      gradation: plan.indicator.gradation,
    };

    for (const check of finding.checks) {
      const def = plan.checks.find((c) => c.id === check.id);

      if (check.status === "ko") {
        issues.push({
          ...base,
          checkId: check.id,
          label: check.label,
          detail: check.detail,
          kind: "defaut",
          fixHref: def?.fix?.href,
        });
        continue;
      }

      // Un contrôle qui n'a rien pu vérifier est un constat aussi : passer
      // outre rendrait une nuit vide, qui se lit comme une nuit propre.
      if (finding.blocked.includes(check.id)) {
        issues.push({
          ...base,
          checkId: check.id,
          label: check.label,
          detail: check.detail,
          kind: "sans_matiere",
          fixHref: def?.fix?.href,
        });
      }
    }
  }

  return issues;
}
