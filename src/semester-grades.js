/**
 * Explicit semester scenarios. These calculations are not a mechanical official
 * semester grade and never convert an individual assessment into an Abitur result.
 * School-specific weights must be supplied by the learner/teacher.
 */
import { SEMESTERS, calculateSubject, requiredFutureGrades, calculateGradeAverage } from './grades.js';
import { courseAssessmentPlan } from './hessen.js';

const numeric = value => value !== '' && value !== null && value !== undefined && typeof value !== 'boolean' && Number.isFinite(Number(value)) ? Number(value) : null;
const bounded = (value, min, max) => { const number = numeric(value); return number !== null && number >= min && number <= max ? number : null; };
const points = value => bounded(value, 0, 15);
const weight = value => { const number = bounded(value, 0, 100000); return number !== null && number > 0 ? number : null; };
const short = value => typeof value === 'string' ? value.trim().slice(0, 150) : '';
const dateIsValid = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(`${value}T12:00:00Z`).getTime()) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
const display = value => value.toLocaleString('de-DE', { maximumFractionDigits: 1 });

export function normalizeSemesterConfig(value = {}) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const seen = new Set();
  const futureWritten = (Array.isArray(input.futureWritten) ? input.futureWritten : []).slice(0, 8).map((entry, index) => {
    const raw = entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {};
    let id = short(raw.id);
    if (!id || seen.has(id)) id = `semester-future-${index}`;
    seen.add(id);
    return { id, points: points(raw.points), weight: weight(raw.weight), ...(short(raw.examId) ? { examId: short(raw.examId) } : {}) };
  });
  const rangeMin = points(input.continuousRange?.min);
  const rangeMax = points(input.continuousRange?.max);
  return {
    subjectId: short(input.subjectId),
    semester: SEMESTERS.includes(input.semester) ? input.semester : 'Q1',
    writtenShare: bounded(input.writtenShare, 0, 1),
    continuousPoints: points(input.continuousPoints),
    continuousStatus: input.continuousStatus === 'confirmed' ? 'confirmed' : 'estimate',
    teacherConfirmed: input.teacherConfirmed === true,
    writtenMode: ['equal', 'weighted'].includes(input.writtenMode) ? input.writtenMode : 'unset',
    futureWritten,
    replacementExamIds: [...new Set((Array.isArray(input.replacementExamIds) ? input.replacementExamIds : []).map(short).filter(Boolean))].slice(0, 100),
    replacementGradeIds: [...new Set((Array.isArray(input.replacementGradeIds) ? input.replacementGradeIds : []).filter(value => typeof value === 'string' && value.trim()).map(short))].slice(0, 100),
    continuousRange: { min: rangeMin, max: rangeMax },
  };
}

export function normalizeSemesterGrading(value = {}) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const configs = new Map();
  for (const value of (Array.isArray(input.configs) ? input.configs : []).slice(0, 500)) {
    const config = normalizeSemesterConfig(value);
    if (config.subjectId) configs.set(`${config.subjectId}:${config.semester}`, config);
  }
  return { configs: [...configs.values()] };
}

export function saveSemesterConfig(data, config) {
  const next = normalizeSemesterConfig(config);
  const current = normalizeSemesterGrading(data.semesterGrading);
  return { ...data, semesterGrading: normalizeSemesterGrading({ configs: [...current.configs.filter(entry => entry.subjectId !== next.subjectId || entry.semester !== next.semester), next] }) };
}

function solve(constant, coefficient, target) {
  if (target === null || !Number.isFinite(constant) || !Number.isFinite(coefficient)) return { status: 'missing-data', requiredScore: null, minimumWholePoints: null, achievable: null };
  const minPossible = constant;
  const maxPossible = constant + coefficient * 15;
  if (coefficient === 0) return { status: constant + 1e-9 >= target ? 'already-met' : 'impossible', requiredScore: null, minimumWholePoints: null, achievable: constant + 1e-9 >= target, minPossible, maxPossible, constant, coefficient };
  const requiredScore = Math.max(0, (target - constant) / coefficient);
  const achievable = requiredScore <= 15 + 1e-9;
  return { status: achievable ? 'achievable' : 'impossible', requiredScore, minimumWholePoints: Math.ceil(requiredScore - 1e-9), achievable, minPossible, maxPossible, constant, coefficient };
}

/** Only actual dated semester assessments enter the written pool. */
export function getSemesterEstimate(data, subjectId, semester = 'Q1', scenario = {}) {
  const subject = (data.subjects || []).find(entry => entry.id === subjectId);
  const scope = SEMESTERS.includes(semester) ? semester : 'Q1';
  const config = scenario.config || normalizeSemesterGrading(data.semesterGrading).configs.find(entry => entry.subjectId === subjectId && entry.semester === scope) || normalizeSemesterConfig({ subjectId, semester: scope });
  const target = points(subject?.target);
  const records = (data.grades || []).filter(record => record.subjectId === subjectId && record.semester === scope && dateIsValid(record.date) && points(record.points) !== null);
  const writtenRecords = records.filter(record => record.type === 'written' || config.replacementGradeIds.includes(record.id));
  const otherRecords = records.filter(record => !writtenRecords.includes(record));
  const missing = [];
  if (config.writtenShare === null) missing.push('Gewicht des Klausurbereichs');
  if (config.writtenShare !== 0 && config.writtenMode === 'unset') missing.push('Gewichtung der Klausuren untereinander');
  const weighted = config.writtenMode === 'weighted';
  const known = writtenRecords.map(record => ({ ...record, points: Number(record.points), scenarioWeight: weighted ? weight(record.weight) : 1 }));
  // The live forecast may use a separate, term-specific starting assumption.
  // Never count that assumption as an assessment or combine it with dated marks.
  if (!known.length && points(scenario.writtenBaseline) !== null) known.push({ points: scenario.writtenBaseline, scenarioWeight: weighted ? null : 1 });
  const future = config.futureWritten.map(record => ({ ...record, scenarioWeight: weighted ? record.weight : 1 }));
  if (config.writtenShare !== 0 && weighted && [...known, ...future].some(record => record.scenarioWeight === null)) missing.push('Einzelgewicht jeder Klausur');
  const all = [...known, ...future];
  if (config.writtenShare !== 0 && !all.length) missing.push('Klausurergebnis oder geplante Klausur');
  const totalWeight = all.reduce((sum, record) => sum + (record.scenarioWeight || 0), 0);
  const knownWeight = known.reduce((sum, record) => sum + (record.scenarioWeight || 0), 0);
  const knownSum = known.reduce((sum, record) => sum + record.points * (record.scenarioWeight || 0), 0);
  const knownWrittenAverage = knownWeight && config.writtenMode !== 'unset' && !known.some(record => record.scenarioWeight === null) ? knownSum / knownWeight : null;
  const base = { subject, subjectId, semester: scope, config, target, records, writtenRecords, otherRecords, knownWrittenAverage, source: 'selected-scenario', officialSemesterGrade: false };
  const missingResult = explanation => ({ status: 'missing-data', requiredScore: null, minimumWholePoints: null, achievable: null, explanation });
  const noCalculation = explanation => ({ ...base, status: 'missing-data', missing, estimatedPoints: null, projectedWrittenAverage: null, requiredNext: missingResult(explanation), requiredRemaining: missingResult(explanation), requiredContinuous: missingResult(explanation), nextRange: null, outcomeRange: null, explanation });
  if (missing.length) return noCalculation(`Ergänze: ${missing.join(', ')}. Es wird keine Gewichtung angenommen.`);


  if (target === null && !scenario.config) return noCalculation('Lege zuerst dein Fachziel fest.');
  const share = config.writtenShare;
  const denominator = share === 0 ? 1 : totalWeight;
  const weightedValue = record => record.points * record.scenarioWeight;
  const fixedFuture = future.filter(record => record.points !== null);
  const unknownFuture = future.filter(record => record.points === null);
  const fixedWrittenSum = knownSum + fixedFuture.reduce((sum, record) => sum + weightedValue(record), 0);
  const unknownWeight = unknownFuture.reduce((sum, record) => sum + record.scenarioWeight, 0);
  // A zero share removes the written pool's influence, not its denominator.
  // Its descriptive average still needs explicit, complete internal weights.
  const writtenWeightsComplete = config.writtenMode !== 'unset' && all.every(record => record.scenarioWeight !== null);
  const projectedWrittenAverage = unknownFuture.length || !all.length || !totalWeight || !writtenWeightsComplete ? null : fixedWrittenSum / totalWeight;
  const continuousKnown = config.continuousPoints !== null || share === 1;
  const continuous = config.continuousPoints ?? 0;
  const fixedContribution = share * fixedWrittenSum / denominator + (1 - share) * continuous;
  const estimatedPoints = continuousKnown && (!unknownFuture.length || share === 0) ? fixedContribution : null;
  const requiredRemaining = continuousKnown && unknownFuture.length ? { ...solve(fixedContribution, share * unknownWeight / denominator, target), explanation: 'Gesucht ist derselbe Mittelwert für alle noch unbewerteten Klausuren. Bereits angenommene Ergebnisse bleiben fest.' } : missingResult(!continuousKnown ? 'Für einen eindeutigen Klausurwert fehlt die angenommene Mitarbeit.' : 'Markiere mindestens eine zukünftige Klausur als offen.');

  const next = future[0];
  const laterUnknown = future.slice(1).filter(record => record.points === null);
  let requiredNext = missingResult('Trage die nächste Klausur als Szenario ein.');
  let nextRange = null;
  if (next) {
    const laterFixedSum = future.slice(1).filter(record => record.points !== null).reduce((sum, record) => sum + weightedValue(record), 0);
    const laterUnknownWeight = laterUnknown.reduce((sum, record) => sum + record.scenarioWeight, 0);
    const nextCoefficient = share * next.scenarioWeight / denominator;
    const nextConstant = share * (knownSum + laterFixedSum) / denominator + (1 - share) * continuous;
    if (continuousKnown && !laterUnknown.length) requiredNext = { ...solve(nextConstant, nextCoefficient, target), explanation: 'Nur die nächste Klausur wird gesucht. Die Mitarbeit und spätere Klausurergebnisse bleiben deine festen Annahmen.' };
    else requiredNext = missingResult(!continuousKnown ? 'Für eine eindeutige nächste Note fehlt die Mitarbeit. Lege einen Wert oder deinen eigenen Szenariobereich fest.' : 'Für eine eindeutige nächste Note fehlen angenommene spätere Klausurergebnisse. Der nötige Mittelwert aller offenen Klausuren ist separat berechenbar.');
    const range = config.continuousRange;
    const continuousLow = continuousKnown ? continuous : range.min;
    const continuousHigh = continuousKnown ? continuous : range.max;
    if (nextCoefficient > 0 && continuousLow !== null && continuousHigh !== null && continuousLow <= continuousHigh && (!continuousKnown || laterUnknown.length)) {
      const minimumConstant = share * (knownSum + laterFixedSum) / denominator + (1 - share) * continuousLow;
      const maximumConstant = share * (knownSum + laterFixedSum + laterUnknownWeight * 15) / denominator + (1 - share) * continuousHigh;
      const easiest = solve(maximumConstant, nextCoefficient, target);
      const hardest = solve(minimumConstant, nextCoefficient, target);
      nextRange = { minRequired: easiest.requiredScore, maxRequired: hardest.requiredScore, minWholePoints: easiest.minimumWholePoints, maxWholePoints: hardest.minimumWholePoints, continuousMin: continuousLow, continuousMax: continuousHigh, laterScoresMin: 0, laterScoresMax: 15, explanation: laterUnknown.length ? 'Szenariospanne: Spätere offene Klausuren werden zwischen 0 und 15 angesetzt. Das ist keine Leistungsprognose.' : 'Szenariospanne für deinen eingegebenen Mitarbeitbereich, keine garantierte Kursnote.' };
    }
  }
  const allFutureFixed = future.every(record => record.points !== null);
  const requiredContinuous = allFutureFixed || share === 0 ? { ...solve(share * fixedWrittenSum / denominator, 1 - share, target), explanation: 'Die angenommenen Klausurergebnisse bleiben fest. Gesucht wird die Mitarbeit für dein Ziel.' } : missingResult('Für die nötige Mitarbeit fehlen feste Annahmen für die offenen Klausuren.');
  const minContinuous = continuousKnown ? continuous : config.continuousRange.min;
  const maxContinuous = continuousKnown ? continuous : config.continuousRange.max;
  const outcomeRange = minContinuous !== null && maxContinuous !== null && minContinuous <= maxContinuous ? { min: share * fixedWrittenSum / denominator + (1 - share) * minContinuous, max: share * (fixedWrittenSum + unknownWeight * 15) / denominator + (1 - share) * maxContinuous } : null;
  const explanation = estimatedPoints === null ? 'Einzelleistungen, Mitarbeit und offene Annahmen bleiben getrennt. Fehlende Angaben ergeben keine bestätigte Halbjahresnote.' : `Dein gewähltes Modell ergibt ${display(estimatedPoints)} Punkte. Die Halbjahresnote wird von deiner Lehrkraft festgelegt; die App bestätigt sie nicht.`;
  return { ...base, status: 'scenario', missing: [], estimatedPoints, projectedWrittenAverage, requiredNext, requiredRemaining, requiredContinuous, nextRange, outcomeRange, writtenShare: share, explanation, assumptions: [config.teacherConfirmed ? 'Die Gewichtung wurde von dir als lehrkraftbestätigt markiert.' : 'Vorläufige Gewichtung von dir gewählt; noch nicht durch die Lehrkraft bestätigt.', config.writtenMode === 'equal' ? 'Du hast gleiche Gewichte für alle einbezogenen Klausuren gewählt.' : 'Du hast Einzelgewichte für die einbezogenen Klausuren gewählt.', config.continuousStatus === 'confirmed' ? 'Die Mitarbeit wurde von dir als mitgeteilt markiert.' : 'Die Mitarbeit ist deine eigene Annahme.', 'Präsentationen und andere Leistungen gehen nur mit deiner ausdrücklichen Zuordnung als Klausurersatz in den Klausurbereich ein.'] };
}

const missingTarget = explanation => ({ status: 'missing-data', minimumWholePoints: null, requiredScore: null, explanation });
const byTime = (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || a.id.localeCompare(b.id);

/** Match saved assumptions to calendar slots without appending a second copy of the same exam. */
function matchSlots(saved, events) {
  const unlinked = saved.filter(item => !item.examId);
  const slots = events.map(event => {
    const savedSlot = saved.find(item => item.examId === event.id) || unlinked.shift();
    return { points: null, weight: null, ...savedSlot, examId: event.id };
  });
  return [...slots, ...unlinked];
}

function selectRequired(model, openCount) {
  if (model.target === null) return missingTarget('Lege ein Fachziel in den Noteneinstellungen fest.');
  if (openCount > 1) return { ...model.requiredRemaining, mean: true, range: model.nextRange };
  return model.requiredNext;
}

/** One live scenario for the calendar, grade detail, priority and Abitur projection.
 * A forecast never creates a grade. Custom subject rules apply unless a separate
 * semester model was chosen. Non-written exams need an explicit assignment.
 */
export function getSemesterProjection(data, subjectId, semester, today, exam = null) {
  const scoped = { ...data, grades: (data.grades || []).filter(grade => grade.date <= today) };
  const academic = calculateSubject(scoped, subjectId, semester || undefined);
  const base = { current: academic.average, target: academic.target, forecast: null, semester, currentLabel: academic.methodLabel };
  if (!SEMESTERS.includes(semester)) return { ...base, required: missingTarget('Ordne die Prüfung zuerst einem Halbjahr zu.') };
  const confirmed = data.hessen?.semesterResults?.find(row => row.subjectId === subjectId && row.semester === semester && row.status === 'confirmed' && row.points != null);
  if (confirmed) return { ...base, current: confirmed.points, currentLabel: 'Bestätigte Halbjahresnote', confirmed: true, required: missingTarget('Das Halbjahr ist bereits bestätigt. Prüfe die Zuordnung.') };

  const reported = new Set((data.recovery?.records || []).filter(item => item.gradeId && scoped.grades.some(grade => grade.id === item.gradeId)).map(item => item.examId));
  const events = (data.exams || []).filter(item => {
    const term = item.semester || (/^q1-hessen-2026/.test(item.importKey || '') ? 'Q1' : '');
    return item.subjectId === subjectId && term === semester && item.date >= today && !reported.has(item.id);
  }).sort(byTime);
  const config = normalizeSemesterConfig(data.semesterGrading?.configs?.find(item => item.subjectId === subjectId && item.semester === semester) || { subjectId, semester });
  if (academic.mode && academic.mode !== 'simple' && config.writtenShare === null && config.writtenMode === 'unset' && !config.futureWritten.length && config.continuousPoints === null && !config.replacementExamIds.length && !config.replacementGradeIds.length) {
    return subjectProjection(base, academic, events, exam);
  }

  const assessment = courseAssessmentPlan(scoped, subjectId, semester);
  const projectedEvents = events.filter(item => (item.format || 'written') === 'written' || config.replacementExamIds.includes(item.id));
  const slots = matchSlots(config.futureWritten, projectedEvents);
  const forecastSlots = slots.slice();
  const index = exam ? slots.findIndex(entry => entry.examId === exam.id) : 0;
  // Solve the selected event independently, keeping every other fixed assumption.
  if (index >= 0 && slots[index]) {
    const [active] = slots.splice(index, 1);
    slots.unshift({ ...active, points: null });
  }
  const known = academic.records.filter(record => record.type === 'written' || config.replacementGradeIds.includes(record.id));
  const participation = academic.records.filter(record => ['oral', 'participation'].includes(record.type) && !known.includes(record));
  const baseline = data.hessen?.plan?.baselines?.find(item => item.subjectId === subjectId && item.semester === semester);
  const writtenBaseline = known.length ? null : points(baseline?.written);
  const oralBaseline = participation.length || config.continuousPoints !== null ? null : points(baseline?.oral);
  const oral = config.continuousPoints ?? calculateGradeAverage(participation).average ?? oralBaseline;
  const count = known.length + Number(writtenBaseline !== null);
  const total = Math.max(count + slots.length, assessment.expected ?? 0);
  const share = config.writtenShare ?? (total === 1 ? 1 / 3 : total > 1 ? .5 : null);
  const model = { ...config, writtenShare: share, writtenMode: config.writtenMode === 'unset' ? 'equal' : config.writtenMode, continuousPoints: oral };
  const evaluate = futureWritten => getSemesterEstimate(scoped, subjectId, semester, { config: { ...model, futureWritten }, writtenBaseline });
  const now = evaluate([]);
  const current = now.estimatedPoints ?? academic.average;
  const result = evaluate(slots);
  const openCount = slots.filter(item => item.points === null).length;
  const outstanding = Math.max(0, total - count - slots.length);
  const projected = evaluate(forecastSlots.map(item => ({ ...item, points: item.points ?? result.knownWrittenAverage })));
  const required = index < 0 ? missingTarget('Ordne diese Leistung bei Bedarf als Klausurersatz zu oder hinterlege die Gewichtung der Leistungsart.')
    : outstanding && slots.length ? missingTarget('Weitere Leistungsnachweise sind vorgesehen. Ergänze Termine oder die offenen Klausuren im Halbjahresmodell.')
    : selectRequired(result, openCount);
  return {
    ...base, required, current, currentLabel: now.estimatedPoints !== null ? 'Gewichtete Schätzung' : base.currentLabel,
    forecast: outstanding || index < 0 ? null : projected.estimatedPoints,
    written: result.knownWrittenAverage, oral, share, slots, outstanding, events, projectedEvents,
    suggestedShare: config.writtenShare === null, automaticOral: config.continuousPoints === null && participation.length > 0,
    baseline: writtenBaseline !== null || oralBaseline !== null, weighted: model.writtenMode === 'weighted',
    openCount, teacherConfirmed: config.teacherConfirmed,
    recovery: required.status === 'impossible' ? evaluate(slots.map(item => ({ ...item, points: item.points ?? 15 }))).requiredContinuous : null,
  };
}

// A saved subject-specific rule (e.g. oral 2 : written 1) uses the same solver
// as the existing grade screen. Do not silently drop unsupported categories.
function subjectProjection(base, academic, events, exam) {
  const saved = academic.subject.forecast;
  const assumptions = saved?.semester === base.semester ? saved.future || [] : [];
  const future = events.map((item, index) => {
    const type = ({ oral: 'oral', test: 'other', practical: 'other' })[item.format] || 'written';
    const slot = assumptions[index]?.type === type ? assumptions[index] : {};
    return { ...slot, type, points: slot.points ?? null };
  });
  future.push(...assumptions.slice(events.length));
  const projected = future.map(item => ({ ...item, points: item.points ?? academic.categories[item.type] }));
  const index = exam ? events.findIndex(item => item.id === exam.id) : 0;
  if (future[index]) future[index] = { ...future[index], points: null };
  const openCount = future.filter(item => item.points == null).length;
  const { records, target, grading } = academic;
  const result = requiredFutureGrades({ target, records, future, grading });
  const changes = result.calculation;
  const required = { ...result, mean: openCount > 1, constant: result.minPossible, coefficient: changes ? changes.coefficient / changes.denominator : null };
  const forecast = records.length + projected.length < 2 || projected.some(item => item.points === null) ? null : calculateGradeAverage([...records, ...projected], grading).average;
  return { ...base, required, forecast, events, custom: true, openCount };
}
