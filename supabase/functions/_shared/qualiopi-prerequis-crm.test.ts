import { describe, expect, it } from 'vitest';
import { auditPlan, automaticAnswers, buildFacts, evaluateIndicator, type RawAuditData } from './qualiopi-checks';

const training = { id: 't', training_name: 'Session', objectives: ['Objectif'], program_file_url: 'programme', supports_lms_course_id: null, trainer_id: 'trainer' };
const raw: RawAuditData = {
  sampleIds: ['t'], sampleTrainings: [training],
  activeFormations: [], submittedEvaluations: [], submittedSurveys: [], participants: [], adequacy: [],
  positioningDecisions: [], crmCards: [], crmCardEmails: [], signedQuotes: [],
  reglementUrl: 'pdf', activeVhdProcedures: 1, lmsModules: [], lmsLessons: [], lmsCourseIds: [], trainers: [], trainerDocumentOwners: [],
  watchItemsLastYear: 1, watchSourcesFollowed: 0, watchItemsLinkedToAction: 0, referentName: 'Romain', referentEmail: 'r@example.org',
  handicapPartnersActive: 1, coldEvaluationsSubmitted: 0, sponsorEvaluationsSubmitted: 0, funderAppreciations: 0, reclamations: [], risks: [], improvements: 1,
};
const check = (indicator: number, id: string, data: RawAuditData) => {
  const plan = auditPlan().find((p) => p.indicator.number === indicator)!;
  return evaluateIndicator(plan, buildFacts(data), {}).checks.find((c) => c.id === id)!;
};

describe('Indicateur 8 : prérequis et décisions', () => {
  it('considère une session « Sans prérequis » comme non applicable, donc couverte', () => {
    expect(check(8, '8.prerequis', raw).status).not.toBe('ok');
    const result = check(8, '8.prerequis', { ...raw, sampleTrainings: [{ ...training, no_prerequisites: true }] });
    expect(result.status).toBe('ok');
    expect(result.detail).toContain('1 sans prérequis (non applicable)');
  });

  it('lit le statut global enregistré comme preuve de positionnement', () => {
    expect(check(8, '8.prerequis', { ...raw, submittedSurveys: [{ training_id: 't', participant_id: 'p', prerequis_validation: 'valides' }] }).status).toBe('ok');
  });

  it('exige une décision datée et nominative quand les prérequis ne sont pas tous validés', () => {
    const surveys = [{ training_id: 't', participant_id: 'p', prerequis_validation: 'partiellement' }];
    const missing = { ...raw, submittedSurveys: surveys };
    expect(check(8, '8.decision', missing).status).toBe('ko');
    expect(buildFacts(missing).affectedItems?.['8.decision']).toHaveLength(1);
    expect(automaticAnswers(buildFacts(missing))['8.suite']).toBeUndefined();

    const decidedData = { ...missing, positioningDecisions: [{ id: 'p', training_id: 't', prerequisite_decision: 'admis_avec_adaptation', prerequisite_decision_date: '2026-12-01', prerequisite_decision_by: 'Romain Couturier' }] };
    expect(check(8, '8.decision', decidedData).status).toBe('ok');
    expect(automaticAnswers(buildFacts(decidedData))['8.suite']).toBe('oui');
  });

  it('attend la décision automatique quand tous les prérequis sont déclarés remplis', () => {
    const surveys = [{ training_id: 't', participant_id: 'p', prerequis_validation: 'valides' }];
    const missing = { ...raw, submittedSurveys: surveys };
    expect(check(8, '8.decision', missing).status).toBe('ko');
    expect(automaticAnswers(buildFacts(missing))['8.validation']).toBeUndefined();

    const auto = { ...missing, positioningDecisions: [{ id: 'p', training_id: 't', prerequisite_decision: 'admis', prerequisite_decision_date: '2026-12-14', prerequisite_decision_by: 'automatique (questionnaire)', prerequisite_decision_reason: 'Prérequis déclarés remplis dans le questionnaire de positionnement', prerequisite_decision_questionnaire_id: 'q' }] };
    const result = check(8, '8.decision', auto);
    expect(result.status).toBe('ok');
    expect(result.detail).toContain('1/1');
    expect(result.detail).toContain('dont 1 automatique(s)');
    const answers = automaticAnswers(buildFacts(auto));
    expect(answers['8.suite']).toBe('oui');
    expect(answers['8.validation']).toBe('oui');
  });

  it('ne répond pas à 8.validation tant qu’une décision manque ou n’a ni motif ni questionnaire', () => {
    const surveys = [
      { training_id: 't', participant_id: 'p', prerequis_validation: 'valides' },
      { training_id: 't', participant_id: 'p2', prerequis_validation: 'non_valides' },
    ];
    const auto = { id: 'p', training_id: 't', prerequisite_decision: 'admis', prerequisite_decision_date: '2026-12-14', prerequisite_decision_by: 'automatique (questionnaire)', prerequisite_decision_reason: 'Motif', prerequisite_decision_questionnaire_id: 'q' };
    const partial = { ...raw, submittedSurveys: surveys, positioningDecisions: [auto] };
    expect(check(8, '8.decision', partial).detail).toContain('1/2');
    expect(automaticAnswers(buildFacts(partial))['8.validation']).toBeUndefined();

    const bare = { ...partial, positioningDecisions: [auto, { id: 'p2', training_id: 't', prerequisite_decision: 'refuse', prerequisite_decision_date: '2026-12-14', prerequisite_decision_by: 'Romain Couturier' }] };
    expect(check(8, '8.decision', bare).status).toBe('ok');
    expect(automaticAnswers(buildFacts(bare))['8.validation']).toBeUndefined();

    const documented = { ...partial, positioningDecisions: [auto, { id: 'p2', training_id: 't', prerequisite_decision: 'refuse', prerequisite_decision_date: '2026-12-14', prerequisite_decision_by: 'Romain Couturier', prerequisite_decision_reason: 'Niveau insuffisant' }] };
    expect(automaticAnswers(buildFacts(documented))['8.validation']).toBe('oui');
  });

  it('ne compte ni les formations sans prérequis ni deux fois la même personne', () => {
    const surveys = [{ training_id: 't', participant_id: 'p', prerequis_validation: 'non_valides' }, { training_id: 't', participant_id: 'p', prerequis_validation: 'non_valides' }];
    expect(buildFacts({ ...raw, submittedSurveys: surveys }).prerequisiteDecisionsNeeded).toBe(1);
    const free = { ...raw, sampleTrainings: [{ ...training, no_prerequisites: true }], submittedSurveys: surveys };
    expect(buildFacts(free).prerequisiteDecisionsNeeded).toBe(0);
    expect(check(8, '8.decision', free).status).toBe('ok');
  });
});

describe('Indicateur 4 : besoin analysé avec l’entreprise ou le financeur', () => {
  it('signale une formation sans carte CRM ni devis signé', () => {
    expect(check(4, '4.commanditaire', raw).status).toBe('ko');
    expect(buildFacts(raw).affectedItems?.['4.commanditaire']?.[0].missing).toContain('Aucune carte CRM');
  });

  it('accepte le brief ou les mails archivés de la carte CRM rattachée', () => {
    const linked = { ...raw, sampleTrainings: [{ ...training, crm_card_id: 'c' }] };
    expect(check(4, '4.commanditaire', { ...linked, crmCards: [{ id: 'c', description_html: '<p></p>' }] }).status).toBe('ko');
    expect(check(4, '4.commanditaire', { ...linked, crmCards: [{ id: 'c', description_html: '<p>Brief : équipe de 8 managers</p>' }] }).status).toBe('ok');
    expect(check(4, '4.commanditaire', { ...linked, crmCards: [{ id: 'c' }], crmCardEmails: [{ card_id: 'c' }] }).status).toBe('ok');
  });

  it('accepte le devis signé rattaché à la formation', () => {
    const data = { ...raw, signedQuotes: [{ id: 'd', training_id: 't', crm_card_id: null }] };
    expect(check(4, '4.commanditaire', data).status).toBe('ok');
    expect(automaticAnswers(buildFacts(data))['4.entreprise']).toBe('oui');
  });

  it('se contente du questionnaire de besoins pour une formation en ligne vendue à des particuliers', () => {
    const online = { ...raw, sampleTrainings: [{ ...training, format_formation: 'e_learning', sponsor_email: null }] };
    expect(check(4, '4.commanditaire', online).status).toBe('ko');
    expect(check(4, '4.commanditaire', { ...online, submittedSurveys: [{ training_id: 't', prerequis_validation: null }] }).status).toBe('ok');
    const company = { ...online, sampleTrainings: [{ ...training, format_formation: 'e_learning', sponsor_email: 'rh@client.fr' }], submittedSurveys: [{ training_id: 't', prerequis_validation: null }] };
    expect(check(4, '4.commanditaire', company).status).toBe('ko');
  });

  it('lit le rattachement par participant pour une session inter-entreprises', () => {
    const inter = { ...raw, sampleTrainings: [{ ...training, format_formation: 'inter-entreprises' }], crmCardEmails: [{ card_id: 'c' }], crmCards: [{ id: 'c' }] };
    const company = { training_id: 't', payment_mode: 'invoice' };
    const individual = { training_id: 't', payment_mode: 'online' };
    const missing = { ...inter, participantLinks: [{ ...company, crm_card_id: 'c' }, company] };
    expect(check(4, '4.commanditaire', missing).status).toBe('ko');
    expect(buildFacts(missing).affectedItems?.['4.commanditaire']?.[0].missing).toContain("1 participant(s) d'entreprise");
    expect(check(4, '4.commanditaire', { ...inter, participantLinks: [{ ...company, crm_card_id: 'c' }, { ...company, crm_card_id: 'c' }] }).status).toBe('ok');
    // Un particulier inscrit en ligne reste couvert par le questionnaire de besoins.
    const mixed = { ...inter, participantLinks: [{ ...company, crm_card_id: 'c' }, individual] };
    expect(check(4, '4.commanditaire', mixed).status).toBe('ko');
    expect(check(4, '4.commanditaire', { ...mixed, submittedSurveys: [{ training_id: 't', prerequis_validation: null }] }).status).toBe('ok');
  });

  it('ignore les rattachements par participant pour une formation intra', () => {
    const intra = { ...raw, sampleTrainings: [{ ...training, format_formation: 'intra' }], crmCards: [{ id: 'c' }], crmCardEmails: [{ card_id: 'c' }], participantLinks: [{ training_id: 't', payment_mode: 'invoice', crm_card_id: 'c' }] };
    expect(check(4, '4.commanditaire', intra).status).toBe('ko');
  });
});
