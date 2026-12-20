/** Programme goals and source-aware decisions. Unknown requirements remain unknown. */
import { getOfficialUniversityReference, PROGRAMMES, UC_IDS, UC_ESTIMATE } from './university-references.js';
import { getProfileRecommendations } from './profile-evidence.js';
import { calculateSubject } from './grades.js';

export const UNIVERSITY_PRESETS = [
  { id: 'ucl', name: 'University College London', shortName: 'UCL', country: 'UK', programme: 'Computer Science BSc', url: 'https://www.ucl.ac.uk/study/prospective-students/undergraduate/courses/computer-science-bsc' },
  ...[
    ['ucla', 'University of California, Los Angeles', 'UCLA'],
    ['berkeley', 'University of California, Berkeley', 'UC Berkeley'],
    ['ucsd', 'University of California, San Diego', 'UC San Diego'],
    ['goethe', 'Goethe-Universität Frankfurt am Main', 'Goethe-Universität Frankfurt'],
    ['mainz', 'Hochschule Mainz', 'Hochschule Mainz'],
  ].map(([id, name, shortName]) => ({ id, name, shortName, country: UC_IDS.includes(id) ? 'USA' : 'Germany', programme: PROGRAMMES[id].name, url: PROGRAMMES[id].url })),
];
export const REQUIREMENT_KINDS = ['qualification', 'overall', 'subject', 'english', 'sat', 'admissions-test', 'route', 'deadline', 'documents', 'cost', 'aid', 'profile'];
export const REQUIREMENT_LABELS = { qualification: 'Qualifikation', overall: 'Abiturziel / Gesamtnote', subject: 'Fachvoraussetzung', english: 'Englischnachweis', sat: 'SAT / ACT', 'admissions-test': 'Weitere Zulassungstests', route: 'Bewerbungsweg', deadline: 'Bewerbungsfrist', documents: 'Unterlagen', cost: 'Gebühren & Kosten', aid: 'Finanzielle Förderung', profile: 'Fachliches Profil' };
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const text = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const number = (value, min, max, integer = false) => value !== '' && value !== null && value !== undefined && typeof value !== 'boolean' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max && (!integer || Number.isInteger(Number(value))) ? Number(value) : null;
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value ? value : '';
const safeURL = value => { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; } };
const sameText = (a, b) => text(a).toLocaleLowerCase('de-DE') === text(b).toLocaleLowerCase('de-DE');
const pointLabel = value => value.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const unique = (entries, convert, max = 100) => {
  const seen = new Set();
  return (Array.isArray(entries) ? entries : []).slice(0, max).flatMap(entry => {
    const value = convert(object(entry));
    if (!value?.id || seen.has(value.id)) return [];
    seen.add(value.id); return [value];
  });
};

export function normalizeUniversityRequirement(value = {}) {
  const input = object(value);
  return { id: text(input.id, 150), kind: REQUIREMENT_KINDS.includes(input.kind) ? input.kind : 'profile', label: text(input.label, 200), text: text(input.text, 3000), evidence: ['missing', 'preparing', 'ready'].includes(input.evidence) ? input.evidence : 'unknown', subjectId: text(input.subjectId, 150), minPoints: number(input.minPoints, 0, 15), maxAbiturGrade: number(input.maxAbiturGrade, 1, 4), minimumBand: number(input.minimumBand, 0, 9),
    testPolicy: ['required', 'optional', 'not-used', 'not-required'].includes(input.testPolicy) ? input.testPolicy : 'unknown', sourceUrl: safeURL(input.sourceUrl), sourceInstitution: text(input.sourceInstitution), sourceProgramme: text(input.sourceProgramme), sourceScope: input.sourceScope === 'institution' ? 'institution' : 'programme', entryYear: number(input.entryYear, 2020, 2100, true), referenceYear: number(input.referenceYear, 2020, 2100, true), verifiedAt: date(input.verifiedAt), status: ['confirmed', 'not-published'].includes(input.status) ? input.status : 'provisional', manualChecked: input.manualChecked === true, manualNote: text(input.manualNote, 3000), deadlineDate: date(input.deadlineDate), evidenceScope: ['semester', 'abitur-exam'].includes(input.evidenceScope) ? input.evidenceScope : 'unknown', semester: ['Q1', 'Q2', 'Q3', 'Q4'].includes(input.semester) ? input.semester : '' };
}

// Journey notes track decisions and work, never official verification or admission.
export function normalizeJourney(value) {
  const input = object(value);
  return {
    selectedId: text(input.selectedId, 150),
    interests: [...new Set((Array.isArray(input.interests) ? input.interests : [])
      .filter(id => ['business','engineering','tech','community','explore'].includes(id)))],
    area: ['Frankfurt','Wiesbaden','Online'].includes(input.area) ? input.area : '',
    focus: text(input.focus, 80),
    opportunityId: text(input.opportunityId, 100),
    records: (Array.isArray(input.records) ? input.records : []).flatMap(row => {
      if (!row || !date(row.date) || !text(row.key) || !text(row.goalId)) return [];
      return [{ goalId:text(row.goalId,150), programme:text(row.programme), year:number(row.year,2020,2100,true),
        key:text(row.key,200), date:row.date, note:text(row.note,2000), title:text(row.title,300) }];
    }),
  };
}

export function changeJourney(data, patch) {
  const config = data.universityGoals;
  return { ...data, universityGoals: { ...config, journey: normalizeJourney({ ...config?.journey, ...patch }) } };
}

export function saveJourneyStep(data, goal, step, today, note) {
  const journey = normalizeJourney(data.universityGoals.journey);
  const records = journey.records.filter(row => !sameStep(row,goal,step.key));
  if (note != null) records.push({goalId:goal.id, programme:goal.programme, year:goal.entryYear, key:step.key, title:step.title, date:today, note});
  return changeJourney(data,{records});
}

export function sameStep(record,goal,key) {
  return record.goalId === goal.id && record.programme === goal.programme && record.year === goal.entryYear && record.key === key;
}

export function normalizeUniversityGoals(value = {}) {
  const input = object(value);
  return { version: 1,
    ...(input.journey && { journey: normalizeJourney(input.journey) }),
    ...(input.budget && { budget: normalizeBudget(input.budget) }),
    goals: unique(input.goals, goal => {
    const id = text(goal.id, 150), name = text(goal.name), programme = text(goal.programme);
    if (!id || !name || !programme) return null;
    return { id, annualUSD: number(goal.annualUSD, 0, 10000000), aidUSD: number(goal.aidUSD, 0, 10000000),
      documents: unique(goal.documents, item => ({ id: text(item.id, 150), title: text(item.title), ready: item.ready === true })).filter(item => item.title),
      activityIds: [...new Set((Array.isArray(goal.activityIds) ? goal.activityIds : []).map(id => text(id, 150)).filter(Boolean))],
      institutionId: UNIVERSITY_PRESETS.some(preset => preset.id === goal.institutionId) ? goal.institutionId : 'custom', name, country: ['UK', 'USA', 'Germany'].includes(goal.country) ? goal.country : 'Germany', programme, entryYear: number(goal.entryYear, 2020, 2100, true) ?? 2028, priority: ['high', 'low'].includes(goal.priority) ? goal.priority : 'normal', active: goal.active !== false, notes: text(goal.notes, 3000), sourceUrl: safeURL(goal.sourceUrl), requirements: unique(goal.requirements, normalizeUniversityRequirement, 100) };
  }) };
}

export function createUniversityGoal(presetId, options = {}) {
  const preset = UNIVERSITY_PRESETS.find(item => item.id === presetId);
  const name = preset?.name || text(options.name), programme = text(options.programme) || preset?.programme || '';
  const entryYear = number(options.entryYear, 2020, 2100, true) ?? 2028;
  const goal = { id: text(options.id, 150) || `university-goal-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`, institutionId: preset?.id || 'custom', name, country: options.country || preset?.country || 'Germany', programme, entryYear, priority: options.priority || 'normal', active: true, notes: '', sourceUrl: preset?.url || safeURL(options.sourceUrl), requirements: [] };
  const facts = getOfficialUniversityReference(goal.institutionId, programme)?.facts || [];
  goal.requirements = REQUIREMENT_KINDS.filter(kind => kind !== 'aid' || PROGRAMMES[presetId]).map(kind => {
    const reference = facts.find(item => item.kind === kind);
    return normalizeUniversityRequirement({ id: `requirement-${kind}`, kind, label: REQUIREMENT_LABELS[kind], text: kind === 'sat' && UC_IDS.includes(preset?.id) ? 'Nach deinem bisherigen Stand berücksichtigt die UC SAT/ACT nicht für Zulassungsentscheidungen. Für dein Eintrittsjahr noch offiziell prüfen.' : 'Offizielle Anforderung für dieses Programm und Eintrittsjahr noch prüfen.', sourceUrl: reference?.sourceUrl || goal.sourceUrl, sourceInstitution: name, sourceProgramme: programme, entryYear, testPolicy: kind === 'sat' && UC_IDS.includes(preset?.id) ? 'not-used' : 'unknown' });
  });
  return normalizeUniversityGoals({ goals: [goal] }).goals[0] || null;
}

export function saveUniversityGoal(data, value) {
  const current = normalizeUniversityGoals(data.universityGoals);
  const old = current.goals.find(goal => goal.id === value.id);
  let goal = normalizeUniversityGoals({ goals: [{ ...old, ...value }] }).goals[0];
  if (!goal) throw new TypeError('Trage Hochschule und Studiengang ein.');
  if (!old && current.goals.length >= 100) throw new TypeError('Bis zu 100 Studienziele sind möglich.');
  if (!old && !goal.requirements.length) goal = { ...goal, requirements: createUniversityGoal(goal.institutionId, goal)?.requirements || [] };
  const duplicate = current.goals.find(item => item.id !== goal.id && sameText(item.name, goal.name) && sameText(item.programme, goal.programme) && item.entryYear === goal.entryYear);
  if (duplicate) throw new TypeError('Dieses Studienziel für dieses Eintrittsjahr ist bereits gespeichert.');
  return { ...data, universityGoals: { ...current, goals: old ? current.goals.map(item => item.id === goal.id ? goal : item) : [...current.goals, goal] } };
}
export function removeUniversityGoal(data, id) { return { ...data, universityGoals: { ...normalizeUniversityGoals(data.universityGoals), goals: normalizeUniversityGoals(data.universityGoals).goals.filter(goal => goal.id !== id) } }; }

function officialSource(goal, source) {
  let host; try { host = new URL(source).hostname; } catch { return false; }
  const under = domain => host === domain || host.endsWith(`.${domain}`);
  const domains = { ucl: 'ucl.ac.uk', ucla: 'ucla.edu', berkeley: 'berkeley.edu', ucsd: 'ucsd.edu', goethe: 'uni-frankfurt.de', mainz: 'hs-mainz.de' };
  return domains[goal.institutionId] ? under(domains[goal.institutionId]) || (UC_IDS.includes(goal.institutionId) && under('universityofcalifornia.edu')) : !!goal.sourceUrl && host === new URL(goal.sourceUrl).hostname;
}

/** User-recorded verification is explicit; a URL or checkbox alone proves nothing. */
export function getRequirementReliability(goal, requirement, today) {
  const sourceMatches = officialSource(goal, requirement.sourceUrl) && sameText(requirement.sourceInstitution, goal.name) && (requirement.sourceScope === 'institution' || sameText(requirement.sourceProgramme, goal.programme));
  const checked = sourceMatches && requirement.manualChecked && !!requirement.manualNote && !!requirement.verifiedAt && (!date(today) || requirement.verifiedAt <= today) && requirement.entryYear === goal.entryYear;
  const confirmed = checked && requirement.status === 'confirmed' && requirement.referenceYear === goal.entryYear;
  const unpublished = checked && requirement.status === 'not-published';
  return { status: confirmed ? 'confirmed' : unpublished ? 'not-published' : 'provisional', confirmed, sourceMatches, verifiedAt: checked ? requirement.verifiedAt : '', reason: confirmed ? `Von dir anhand der offiziellen Quelle für ${goal.entryYear} geprüft.` : unpublished ? `Von dir geprüft: für ${goal.entryYear} noch nicht veröffentlicht.` : requirement.referenceYear && requirement.referenceYear !== goal.entryYear ? `Referenz ${requirement.referenceYear}; für ${goal.entryYear} nicht bestätigt.` : `Für ${goal.entryYear} noch nicht anhand der offiziellen Quelle geprüft.` };
}

export function saveUniversityRequirement(data, goalId, value, today) {
  const goal = normalizeUniversityGoals(data.universityGoals).goals.find(item => item.id === goalId);
  if (!goal) throw new TypeError('Wähle zuerst ein Studienziel.');
  const requirement = normalizeUniversityRequirement(value);
  if (!requirement.id || !requirement.label) throw new TypeError('Ergänze die Bezeichnung der Anforderung.');
  if (requirement.status !== 'provisional' && getRequirementReliability(goal, requirement, today).status !== requirement.status) throw new TypeError('Für eine Bestätigung fehlen die passende offizielle Quelle, Eintritts-/Referenzjahr, Prüfdatum oder deine konkrete Quellennotiz.');
  return saveUniversityGoal(data, { ...goal, requirements: goal.requirements.some(item => item.id === requirement.id) ? goal.requirements.map(item => item.id === requirement.id ? requirement : item) : [...goal.requirements, requirement] });
}

export function compareUniversityRequirement(data, goal, requirement, today) {
  const reliability = getRequirementReliability(goal, requirement, today);
  const base = { ...requirement, reliability, confirmed: reliability.confirmed, current: null, status: 'information-pending', statusLabel: 'Information offen', nextAction: 'Offizielle Anforderung prüfen' };
  if (!reliability.confirmed) return { ...base, explanation: reliability.reason };
  if (requirement.kind === 'sat' && ['not-used', 'not-required'].includes(requirement.testPolicy)) return { ...base, status: 'not-applicable', statusLabel: 'Nicht erforderlich', explanation: 'Die von dir bestätigte Regel verlangt diesen Test für dieses Ziel nicht.', nextAction: 'Zeit für relevante Schul- und Sprachziele nutzen' };
  if (requirement.kind === 'subject' && requirement.minPoints !== null) {
    if (requirement.evidenceScope === 'unknown' || (requirement.evidenceScope === 'semester' && !requirement.semester)) return { ...base, status: 'not-assessed', statusLabel: 'Nachweisart klären', explanation: 'Die Schwelle ist erfasst. Ob sie für eine bestimmte Halbjahresnote oder die Abiturprüfung gilt, muss ausdrücklich zugeordnet werden.', nextAction: 'Verlangten Nachweis in der Quelle prüfen' };
    const results = (requirement.evidenceScope === 'abitur-exam' ? data.hessen?.examinationSubjects || [] : data.hessen?.semesterResults || []).filter(result => result.subjectId === requirement.subjectId && result.status === 'confirmed' && Number.isInteger(result.points) && result.points >= 0 && result.points <= 15 && (requirement.evidenceScope !== 'semester' || result.semester === requirement.semester));
    const latest = [...results].sort((a, b) => String(b.semester || '').localeCompare(String(a.semester || '')))[0];
    if (!latest) return { ...base, status: 'not-assessed', statusLabel: 'Noch nicht belegt', explanation: 'Einzelnoten und Ausgangsschätzungen sind kein bestätigter Halbjahresnachweis.', nextAction: 'Bestätigtes Halbjahresergebnis erfassen' };
    const met = latest.points >= requirement.minPoints;
    return { ...base, current: latest.points, status: met ? 'met' : 'improvement-needed', statusLabel: met ? 'Erfasster Wert erreicht die Schwelle' : 'Verbesserung nötig', explanation: `${latest.semester || 'Abiturprüfung'}: ${pointLabel(latest.points)} / 15; eingetragene Schwelle ${pointLabel(requirement.minPoints)}. Andere Programmvorgaben bleiben separat zu prüfen.`, nextAction: met ? 'Weitere Anforderungen prüfen' : 'Gezielte Fachübung und Halbjahresszenario prüfen' };
  }
  if (requirement.kind === 'english' && requirement.minimumBand !== null) {
    const official = (data.ielts?.scores || []).filter(score => (score.source === 'official' || score.type === 'official') && date(score.date) && (!date(today) || score.date <= today));
    const latest = [...official].filter(score => typeof score.overall === 'number').sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    if (latest) { const met = latest.overall >= requirement.minimumBand; return { ...base, current: latest.overall, status: met ? 'met' : 'improvement-needed', statusLabel: met ? 'Erfasster Overall-Wert erreicht die Schwelle' : 'Verbesserung nötig', explanation: 'Nur Overall verglichen. Einzelbandvorgaben, Gültigkeit und akzeptierte Testform gesondert prüfen.', nextAction: met ? 'Einzelbandvorgaben und Gültigkeit prüfen' : 'Schwächste belegte IELTS-Fähigkeit trainieren' }; }
  }
  return { ...base, status: 'not-assessed', statusLabel: 'Noch nicht abgeglichen', explanation: 'Quelle erfasst. Für eine belastbare Erfüllung fehlen geeignete Nachweise oder genaue Anwendungsbedingungen.', nextAction: requirement.kind === 'overall' ? 'Abiturszenario mit bestätigtem Hochschulziel vergleichen' : 'Benötigten Nachweis ergänzen' };
}

const priorityOrder = { high: 0, normal: 1, low: 2 };
const activeGoals = data => normalizeUniversityGoals(data.universityGoals).goals.filter(goal => goal.active).sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
export function supportsSubject(goal, subjectId) {
  const technical = /engineering|ingenieur|technik|technolog/i.test(goal.programme);
  const business = /business|wirtschaft|economics|management/i.test(goal.programme);
  const computing = /computer science|informatik|\bai\b|artificial intelligence|data science|computing/i.test(goal.programme);
  return ({ mathematics: technical || business || computing, physics: technical, politics: business, 'computer-science': computing, english: goal.country === 'USA' || goal.country === 'UK' })[subjectId] || false;
}

export function getUniversitySubjectBoost(data, subjectId, today) {
  const goals = activeGoals(data);
  const linked = goals.filter(goal => supportsSubject(goal, subjectId));
  const confirmed = goals.flatMap(goal => goal.requirements.filter(requirement => requirement.kind === 'subject' && requirement.subjectId === subjectId && requirement.minPoints !== null && getRequirementReliability(goal, requirement, today).confirmed).map(requirement => ({ goal, requirement })));
  const highest = confirmed.sort((a, b) => b.requirement.minPoints - a.requirement.minPoints)[0];
  return { boost: highest ? highest.goal.priority === 'high' ? 12 : 9 : linked.length ? linked.some(goal => goal.priority === 'high') ? 8 : 5 : 0, goalIds: [...new Set([...linked.map(goal => goal.id), ...confirmed.map(item => item.goal.id)])], targetPoints: highest?.requirement.minPoints ?? null, reason: highest ? `${highest.goal.name} · ${highest.goal.programme}: von dir quellengeprüftes Fachziel ${pointLabel(highest.requirement.minPoints)} Punkte.` : linked.length ? `${linked[0].programme} passt zu diesem Fach. Eine konkrete Hochschulvorgabe ist noch nicht bestätigt.` : '' };
}

export function getUniversityGoalSummary(data, today) {
  const goals = activeGoals(data).map(goal => ({ ...goal, label: `${UNIVERSITY_PRESETS.find(item => item.id === goal.institutionId)?.shortName || goal.name} · ${goal.programme}`, comparisons: goal.requirements.map(requirement => compareUniversityRequirement(data, goal, requirement, today)) }));
  const primary = goals.find(goal => goal.id === data.universityGoals?.journey?.selectedId) || goals[0] || null;
  if (!primary) return { goals, primary: null, destination: 'Dein Studienziel', gap: 'Noch kein Studiengang ausgewählt.', nextAction: { type: 'goal-setup', title: 'Ein konkretes Studienziel wählen', why: 'Mit Studiengang und Eintrittsjahr lässt sich prüfen, welche Anforderungen wirklich zählen.', minutes: 10, subjectId: '' } };
  const academic = supportsSubject(primary, 'mathematics') ? calculateSubject(data, 'mathematics') : null;
  const relevant = primary.comparisons.find(item => item.status === 'improvement-needed');
  const target = relevant?.minPoints ?? academic?.target ?? null;
  const actual = relevant?.current ?? (academic?.source === 'assessments' ? academic.average : null);
  const subjectGap = actual !== null && target !== null && actual < target;
  const nextSubjectId = relevant?.kind === 'english' ? 'english' : relevant?.subjectId || 'mathematics';
  const nextSubject = (data.subjects || []).find(item => item.id === nextSubjectId);
  const subjectName = { mathematics: 'Mathematik', english: 'Englisch', german: 'Deutsch', physics: 'Physik' }[nextSubjectId] || nextSubject?.name || 'Fach';
  let nextAction = relevant || subjectGap ? { type: 'academic', subjectId: nextSubjectId, title: `${subjectName}: eine gezielte Aufgabe lösen`, why: relevant ? relevant.explanation : 'Dein berechneter Mathematikstand liegt unter deinem eigenen Fachziel. Das ist noch keine bestätigte Zulassungslücke.', minutes: 25 } : { type: 'requirements', subjectId: '', title: `${primary.name === 'University College London' ? 'UCL' : primary.name}: Anforderung für ${primary.entryYear} prüfen`, why: 'Bestätige zuerst, welche Noten und Tests dein konkreter Studiengang tatsächlich verlangt.', minutes: 10 };
  const budget = getGoalBudget(data, primary);
  const gap = primary.comparisons.find(item => item.evidence === 'missing');
  if (nextAction.type !== 'academic') {
    const science = UC_IDS.includes(primary.institutionId) && primary.comparisons.find(item =>
      item.kind === 'subject' && !item.confirmed && item.evidence !== 'ready');
    const focus = gap || (budget?.shortfall > 0 && primary.comparisons.find(item => item.kind === 'cost')) || science;
    if (focus) {
      nextAction = { ...nextAction, requirementId: focus.id,
        title: gap ? `${gap.label} · fehlenden Nachweis anfragen` : focus.kind === 'cost' ? 'Finanzierungslücke besprechen' : 'Frühere Zeugnisse auf Biologie oder Chemie neben Physik prüfen',
        why: gap ? 'Prüfe, wer dir den Beleg ausstellen kann.' : focus.kind === 'cost' ? 'Vergleiche ein zweites Programm und prüfe zugesagte Förderung.' : 'Die UC nennt zwei naturwissenschaftliche Bereiche. Kläre mit der UC, wie deine früheren Kurse zählen.' };
    }
  }
  return { goals, primary, budget, destination: primary.label, gap: relevant ? `${relevant.label}: ${relevant.statusLabel.toLocaleLowerCase('de-DE')}.` : subjectGap ? `Mathematik: ${pointLabel(actual)} → eigenes Ziel ${pointLabel(target)} Punkte.` : gap ? `${gap.label} · Nachweis fehlt.` : budget?.shortfall > 0 ? `Finanzierungslücke im Szenario · ${budget.shortfall.toLocaleString('de-DE')} € pro Jahr.` : nextAction.requirementId ? nextAction.title : 'Anforderungen und geeignete Nachweise noch abgleichen.', nextAction, abiturTarget: getVerifiedUniversityAbiturTarget(data, today), deadlines: getUniversityGoalDeadlines(data, today) };
}

/** An explicit apply action is required elsewhere; never overwrite the learner's goal. */
export function getVerifiedUniversityAbiturTarget(data, today) {
  const matches = activeGoals(data).flatMap(goal => goal.requirements.filter(requirement => requirement.kind === 'overall' && requirement.maxAbiturGrade !== null && getRequirementReliability(goal, requirement, today).confirmed).map(requirement => ({ grade: requirement.maxAbiturGrade, goalId: goal.id, label: `${UNIVERSITY_PRESETS.find(item => item.id === goal.institutionId)?.shortName || goal.name} · ${goal.programme}`, requirementId: requirement.id, sourceUrl: requirement.sourceUrl, entryYear: goal.entryYear, verifiedAt: requirement.verifiedAt })));
  return matches.sort((a, b) => a.grade - b.grade)[0] || null;
}

export function getUniversityGoalDeadlines(data, today) {
  return activeGoals(data).flatMap(goal => goal.requirements.filter(requirement => requirement.kind === 'deadline' && requirement.deadlineDate && getRequirementReliability(goal, requirement, today).confirmed).map(requirement => ({ id: `university-goal:${goal.id}:${requirement.id}`, date: requirement.deadlineDate, title: `${UNIVERSITY_PRESETS.find(item => item.id === goal.institutionId)?.shortName || goal.name} · ${requirement.label}`, subjectId: '', source: 'university', goalId: goal.id, sourceUrl: requirement.sourceUrl, daysUntil: date(today) ? Math.round((Date.parse(`${requirement.deadlineDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000) : null, dateVerified: true })));
}

/** Programme-specific evidence steps, not promised admission outcomes. */
export function getUniversityGoalRoadmap(data, goalId, today) {
  const goal=activeGoals(data).find(item=>item.id===goalId);
  if(!goal)return null;
  const stages=[['academic','Schulische Voraussetzungen',['qualification','overall','subject']],['tests','Sprache & Zulassungstests',['english','sat','admissions-test']],['evidence','Fachliches Profil & Nachweise',['profile','documents']],['application','Bewerbung vorbereiten',['route','deadline','cost','aid']]];
  return {goal, ...planningActions(data, goal, today), stages:stages.map(([id,title,kinds])=>{const requirements=goal.requirements.filter(requirement=>kinds.includes(requirement.kind)).map(requirement=>compareUniversityRequirement(data,goal,requirement,today));return {id,title,requirements,checked:requirements.filter(requirement=>requirement.reliability.confirmed).length,total:requirements.length,next:requirements.find(requirement=>!['met','not-applicable'].includes(requirement.status))||null};})};
}

export function getSATRelevance(data, today) {
  const goals = activeGoals(data);
  const items = goals.map(goal => {
    const requirement = goal.requirements.find(item => item.kind === 'sat');
    const reliability = requirement ? getRequirementReliability(goal, requirement, today) : { confirmed: false, reason: 'SAT-Regel für dieses Programm noch prüfen.' };
    const policy = requirement?.testPolicy || 'unknown';
    const currentUCPolicy = UC_IDS.includes(goal.institutionId) && policy === 'not-used';
    const status = reliability.confirmed ? ['not-used', 'not-required'].includes(policy) ? 'not-needed' : policy === 'required' ? 'required' : policy === 'optional' ? 'optional' : 'unknown' : currentUCPolicy ? 'not-needed' : 'unknown';
    return { id: goal.id, label: `${UNIVERSITY_PRESETS.find(item => item.id === goal.institutionId)?.shortName || goal.name} · ${goal.programme}`, status, reason: reliability.confirmed ? requirement.text : currentUCPolicy ? `Bisheriger Stand: UC berücksichtigt SAT/ACT nicht für die Zulassung. Für ${goal.entryYear} noch zu prüfen.` : 'Keine bestätigte SAT-Pflicht. Fachspezifische Zulassungstests getrennt prüfen.', sourceUrl: requirement?.sourceUrl || goal.sourceUrl, provisional: !reliability.confirmed };
  });
  const recommendPreparation = items.some(item => item.status === 'required' && !item.provisional);
  const allNotNeeded = items.length > 0 && items.every(item => item.status === 'not-needed');
  const decision = recommendPreparation ? 'required' : allNotNeeded ? 'not-needed' : items.some(item => item.status === 'optional' && !item.provisional) ? 'optional' : 'verify';
  const needsVerification = !items.length || items.some(item => item.provisional || item.status === 'unknown');
  const headline = recommendPreparation ? 'Mindestens ein bestätigtes Studienziel verlangt SAT.' : allNotNeeded ? 'SAT ist für deine aktuellen UC-Ziele kein Schwerpunkt.' : items.length ? 'SAT nicht automatisch einplanen. Zuerst die konkrete Studiengangsregel prüfen.' : 'Wähle zuerst deine Studienziele. SAT ist kein pauschaler Zulassungsschritt.';
  return { items, recommendPreparation, shouldPrepare: recommendPreparation, decision, status: decision, headline, needsVerification };
}

export function getUniversityGoalCandidates(data, today, plan) {
  if (plan) {
    const { action, booked, paused } = plan;
    if (!action || action.subjectId || paused || booked) return [];
    const score = action.urgent ? 170 : action.priority ? 109 : 73;
    return [{ key: action.taskKey, title:action.title, minutes:action.minutes, score,
      priority:score > 100 ? 'high' : 'medium', category:'university', goalId:'university',
      universityGoalId:action.goal.id, linkedGoal:text(action.goal.label,400), roadmapAction:true,
      roadmapStepId:action.taskKey, roadmapItemId:'admissions-' + action.goal.id,
      reason:action.why, objective:action.title, steps:action.steps, expectedResult:action.result,
      resource:action.source?.url || '' }];
  }
  const summary = getUniversityGoalSummary(data, today);
  if (!summary.primary) return [];
  const deadline = summary.deadlines.filter(item => item.daysUntil != null && item.daysUntil >= 0 && item.daysUntil <= 30).sort((a, b) => a.daysUntil - b.daysUntil)[0];
  if (summary.nextAction.type === 'academic' && !deadline) return [];
  const goal = deadline ? activeGoals(data).find(goal => goal.id === deadline.goalId) || summary.primary : summary.primary;
  const focus = !deadline && goal.requirements.find(item => item.id === summary.nextAction.requirementId);
  const missing = focus || goal.requirements.find(requirement => !getRequirementReliability(goal, requirement, today).confirmed);
  if (!missing && !deadline) return [];
  const prompt = focus ? summary.nextAction : null;
  return [{ key: `university-goal-${goal.id}-${deadline?.id || missing?.id || 'requirements'}`, title: `${UNIVERSITY_PRESETS.find(item => item.id === goal.institutionId)?.shortName || goal.name}: ${deadline ? 'Unterlagen für die Bewerbungsfrist prüfen' : prompt?.title || 'eine Studienanforderung klären'}`, category: 'university', minutes: 10, score: deadline ? deadline.daysUntil <= 7 ? 150 : 100 : goal.priority === 'high' ? 55 : 45, priority: deadline?.daysUntil <= 7 ? 'high' : 'medium', reason: deadline ? `Bestätigte Bewerbungsfrist in ${deadline.daysUntil} Tagen. Prüfe den nächsten erforderlichen Schritt.` : prompt?.why || `Für ${goal.programme} · Eintritt ${goal.entryYear} fehlen noch bestätigte Angaben. So vermeidest du unnötige Testvorbereitung.`, goalId: 'university', subjectId: '', learningTopic: '', objective: prompt?.title || 'Eine offizielle Anforderung mit Eintrittsjahr und Quelle speichern.', expectedResult: 'Ein belegbarer nächster Bewerbungsschritt statt einer unbegründeten Annahme.', steps: prompt ? [prompt.title, prompt.why, 'Ergebnis im Studienziel festhalten.'] : ['Öffne Zukunft → Studienziele und die offizielle Programmseite.', 'Prüfe genau eine Anforderung für dein Eintrittsjahr.', 'Speichere den Wortlaut, das Bezugsjahr und das Prüfdatum.'], resource: focus?.sourceUrl || goal.sourceUrl, universityGoalId: goal.id }];
}

export function normalizeBudget(value = {}) {
  value = object(value);
  return { annualEUR: number(value.annualEUR, 0, 10000000) ?? 50000, usdPerEUR: number(value.usdPerEUR, 0.0001, 100) };
}

/** A dated UC nonresident scenario. Never infer residency, a rate or financial aid. */
export function getGoalBudget(data, goal) {
  if (goal.country !== 'USA') return null;
  const budget = normalizeBudget(data.universityGoals?.budget);
  const reference = goal.annualUSD == null && UC_IDS.includes(goal.institutionId);
  const annualUSD = reference ? UC_ESTIMATE.annualUSD : goal.annualUSD ?? null;
  const netUSD = annualUSD == null ? null : Math.max(0, annualUSD - (goal.aidUSD ?? 0));
  const annualEUR = netUSD == null || !budget.usdPerEUR ? null : Math.round(netUSD / budget.usdPerEUR);
  return { ...budget, annualUSD, reference, netUSD, netEUR: annualEUR,
    breakEven: netUSD == null || !budget.annualEUR ? null : netUSD / budget.annualEUR,
    shortfall: annualEUR == null ? null : Math.max(0, annualEUR - budget.annualEUR) };
}

export function createUniversityShortlist(entryYear, existing) {
  const config = normalizeUniversityGoals(existing);
  const additions = UNIVERSITY_PRESETS.filter(item => PROGRAMMES[item.id] && !config.goals.some(goal =>
    goal.institutionId === item.id || sameText(goal.name, item.name) || sameText(goal.name, item.shortName)));
  return { ...config, budget: normalizeBudget(config.budget), goals: [
    ...config.goals,
    ...additions.slice(0, Math.max(0, 100 - config.goals.length)).map(item =>
      createUniversityGoal(item.id, { entryYear, priority: item.country === 'USA' ? 'high' : 'normal' })),
  ] };
}

function planningActions(data, goal, today) {
  const selected = { ...data, universityGoals: { ...data.universityGoals, goals: [goal] } };
  const summary = getUniversityGoalSummary(selected, today);
  const budget = summary.budget;
  const missing = summary.primary.comparisons.find(item => item.evidence === 'missing' || item.status === 'improvement-needed');
  const deadlines = summary.deadlines.filter(item => item.daysUntil != null).sort((a,b) => a.daysUntil - b.daysUntil);
  const next = deadlines.find(item => item.daysUntil >= 0);
  const past = deadlines.length > 0 && !next;
  const activities = (data.activities || []).filter(item => goal.activityIds.includes(item.id));
  const experience = getProfileRecommendations({ activities })[0];
  const pending = goal.documents.find(item => !item.ready);
  const options = activeGoals(data).filter(item => item.country === 'Germany' && item.id !== goal.id)
    .map(item => UNIVERSITY_PRESETS.find(preset => preset.id === item.institutionId)?.shortName || item.name);
  const checkFunds = budget?.shortfall > 0 || (budget && budget.netEUR == null);
  const documents = pending ? `„${pending.title}“ fertigstellen` : 'Bewerbungsunterlagen mit der offiziellen Liste abgleichen';
  const fallback = goal.country === 'USA'
    ? `${options.join(' oder ') || 'Ein deutsches Bachelorprogramm'} parallel prüfen. Bei einer Finanzierungslücke kommen ein Austauschsemester oder ein späterer Master in den USA infrage. Zugang und Finanzierung dafür separat klären.`
    : 'Bei knapper Frist den nächsten Studienbeginn und einen zulassungsfreien verwandten Studiengang prüfen.';
  const horizons = [
    ['Studienbeginn', `${goal.entryYear} · ${goal.programme}`],
    ['Dieses Jahr', past ? 'Status der Bewerbung klären und bei verpasster Frist Eintrittsjahr anpassen.' :
      next ? `Bis ${next.date} die bestätigte Frist für ${next.title} einhalten.` :
      `${data.profile?.schoolYear || 'Schule'} · Zeugnisse und Fächer mit den Vorgaben für ${goal.entryYear} vergleichen. Offizielle Bewerbungsfrist eintragen.`],
    ['Diesen Monat', checkFunds ? 'Gesamtkosten und Förderung anhand der offiziellen Quellen prüfen. Finanzierbare Alternative sichern.' :
      missing ? `${missing.label} · Nachweis oder Ersatzweg klären.` : `${documents}.`],
    ['Diese Woche', pending || next?.daysUntil <= 30 ? `${documents}.` :
      experience ? `${experience.title}. ${experience.how}` : 'Ein konkretes Beispiel für deine persönliche Entwicklung aus deinen Erfahrungen auswählen.'],
    ['Heute', next?.daysUntil <= 7 ? `${documents}. Portalzugang testen.` :
      summary.nextAction.title],
  ];
  return { horizons, fallback, missing, past, budget };
}
