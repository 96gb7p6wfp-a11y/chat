/** Ordinary Gymnasium route. A revision is pinned to each saved course plan. */
export const COURSE_RULES = {
  'he-2026-08': {
    cohort: '2028', from: '2026-08-01', lk: 8, gk: 24, deficits: 6, lkDeficits: 2,
    lkMin: 80, gkMin: 120, examMin: 100, socialMin: 6, sportMax: 3,
    schoolSource: 'https://mosbacher-berg.de/sites/mosbacher-berg.de/files/2025-11/info_go.pdf',
    checked: '2026-12-18',
  },
};
export const TERMS = ['Q1', 'Q2', 'Q3', 'Q4'];
const subjects = ['mathematics', 'physics', 'german', 'english', 'history', 'politics', 'religion', 'computer-science', 'art', 'sport'];
const exams = ['mathematics', 'physics', 'politics', 'german', 'sport'];
const firstTwo = ['art', 'computer-science'];
const social = ['history', 'politics', 'religion'];
const termCount = id => firstTwo.includes(id) ? 2 : 4;
const mark = n => typeof n === 'number' && n >= 0 && n <= 15 ? n : null;

export function normalizeCoursePlan(plan) {
  if (!plan || typeof plan !== 'object') return null;
  return {
    revision: String(plan.revision || '').slice(0, 40),
    school: String(plan.school || '').slice(0, 120),
    automatic: plan.automatic === true,
    excludeReligion: plan.excludeReligion === true,
    cohortConfirmed: String(plan.cohortConfirmed || '').slice(0, 4),
    prerequisites: String(plan.prerequisites || '').slice(0, 1500),
    terms: Object.fromEntries(subjects.map(id => [id, TERMS.filter(term => Array.isArray(plan.terms?.[id]) && plan.terms[id].includes(term))])),
    baselines: (Array.isArray(plan.baselines) ? plan.baselines : []).slice(0, 20).filter(row => subjects.includes(row?.subjectId)).map(row => ({
      subjectId: row.subjectId, semester: TERMS.includes(row.semester) ? row.semester : '', written: mark(row.written), oral: mark(row.oral),
    })),
  };
}

// Only fill open choices. Never replace a grade, a course setting or a saved choice.
export function withSchoolPlan(data, { semester = '', cohort = '' } = {}) {
  const hessen = data.hessen;
  if (hessen.plan) return data;
  const terms = Object.fromEntries(subjects.map(id => [id, id === 'art' ? TERMS.slice(0, 2) : TERMS]));
  const plan = normalizeCoursePlan({ revision: 'he-2026-08', terms, automatic: true, school: 'Gymnasium am Mosbacher Berg',
    cohortConfirmed: cohort,
    baselines: [{ subjectId: 'german', semester, oral: 7, written: 2 }, { subjectId: 'religion', semester, oral: 6, written: 0 }],
  });
  const examinationSubjects = hessen.examinationSubjects.map(row => {
    const subjectId = exams[row.slot - 1];
    return row.subjectId || row.points !== null || hessen.examinationSubjects.some(item => item.subjectId === subjectId) ? row : { ...row, subjectId };
  });
  const courseSettings = hessen.courseSettings.slice();
  if (!courseSettings.some(item => item.subjectId === 'sport' && !item.semester)) {
    courseSettings.push({ subjectId: 'sport', semester: '', weeklyHours: 3, teacherConfirmed: false, replacements: [], countOverride: null, note: '' });
  }
  return { ...data, hessen: { ...hessen, plan, examinationSubjects, courseSettings } };
}

export function courseRole(data, subjectId, semester) {
  const plan = data.hessen?.plan, terms = plan?.terms?.[subjectId] || [];
  const exam = data.hessen?.examinationSubjects?.some(row => row.subjectId === subjectId);
  const lk = data.subjects?.some(item => item.id === subjectId && item.level === 'LK');
  const requiredAttendance = !!(exam || lk || (subjects.includes(subjectId) && TERMS.indexOf(semester) >= 0 && TERMS.indexOf(semester) < termCount(subjectId)));
  const mandatory = !!(lk || exam || ['mathematics', 'german', 'english', 'physics'].includes(subjectId)
    || (terms.length === 2 && [...firstTwo, 'history', 'politics'].includes(subjectId)));
  return { planned: terms.includes(semester), requiredAttendance, mandatory };
}

// Changing subjects, course load or exams invalidates the earlier prerequisite check.
export function prerequisiteKey(data) {
  const { plan, examinationSubjects } = data.hessen;
  return JSON.stringify([plan.revision, plan.school, plan.terms, data.profile?.graduationYear,
    data.subjects.filter(s => s.level === 'LK').map(s => s.id), examinationSubjects.map(e => [e.subjectId, e.mode])]);
}

const sum = rows => rows.reduce((total, row) => total + (row.points ?? 0), 0);
const open = rows => rows.filter(row => row.points === null).length;
const deficits = rows => rows.filter(row => row.points !== null && row.points < 5).length;
const upper = rows => sum(rows) + open(rows) * 15;

// At most 16 subsets per subject. Collapse equivalent partial combinations
// by count, deficits, social quota and unknown count. No guessed marks saved.
function choose(gk, lk, rules, excludeReligion, assumption) {
  let states = [{ rows: [], social: 0, deficits: deficits(lk), missing: 0, score: 0 }];
  for (const id of subjects) {
    const group = gk.filter(row => row.subjectId === id);
    if (!group.length) continue;
    const min = ['history', 'politics', ...firstTwo].includes(id) ? 2 : 0;
    const options = [];
    for (let mask = 0; mask < 2 ** group.length; mask++) {
      const rows = group.filter((row, i) => mask & (1 << i));
      if (rows.length < min || group.some(row => row.locked && !rows.includes(row))) continue;
      if (rows.some(row => row.points === 0 || row.inclusion === 'excluded')) continue;
      if (id === 'religion' && excludeReligion && rows.length) continue;
      if (id === 'sport' && !group.some(row => row.exam) && rows.length > rules.sportMax) continue;
      options.push(rows);
    }
    const next = new Map();
    for (const state of states) for (const rows of options) {
      const count = state.rows.length + rows.length, low = state.deficits + deficits(rows);
      if (count > rules.gk || low > rules.deficits) continue;
      const quota = Math.min(rules.socialMin, state.social + (social.includes(id) ? rows.length : 0));
      const missing = state.missing + open(rows), score = state.score + sum(rows);
      const key = [count, low, quota, missing].join('/');
      if (!next.has(key) || next.get(key).score < score) next.set(key, { rows: [...state.rows, ...rows], social: quota, deficits: low, missing, score });
    }
    states = [...next.values()];
  }
  const value = state => state.score + state.missing * (assumption ?? 0);
  return states.filter(s => s.rows.length === rules.gk && s.social === rules.socialMin && upper(s.rows) >= rules.gkMin)
    .sort((a,b) => value(b) - value(a) || a.deficits - b.deficits || a.missing - b.missing)[0]?.rows;
}

export function solveCoursePlan(data, config, assumption = null) {
  const plan = config.plan, rules = COURSE_RULES[plan?.revision];
  if (!plan) return null;
  const problems = [], pending = [], courses = [];
  if (!rules || !Object.hasOwn(COURSE_RULES, plan.revision)) return { problems: ['Unbekannte Regelversion. Kursplan prüfen.'], pending, courses };
  const cohort = String(data.profile?.graduationYear || '');
  const gmb = plan.school === 'Gymnasium am Mosbacher Berg';
  if (!gmb) pending.push('Abweichende Schule. Belegung und schulisches Kursangebot separat bestätigen lassen.');
  if (gmb && data.subjects.some(s => s.level === 'LK' && ['sport', 'religion', 'computer-science'].includes(s.id)))
    problems.push('LK nicht im veröffentlichten GMB-Angebot. Kursniveau und Prüfungswahl prüfen.');
  if (cohort !== rules.cohort || plan.cohortConfirmed !== cohort) pending.push('Jahrgang bestätigen. Die geprüfte Fassung gilt hier für das Abitur 2028 mit Q1 ab 2026/27.');
  if (!plan.prerequisites || plan.prerequisites !== prerequisiteKey({...data, hessen: config})) pending.push('Durchgängige Prüfungsfächer ab E, Fremdsprachen, LK-Voraussetzungen und regulären Verlauf mit der Schule klären.');
  for (const id of subjects) {
    const subject = data.subjects.find(item => item.id === id);
    const exam = config.examinationSubjects.some(row => row.subjectId === id);
    const terms = plan.terms[id];
    const missing = TERMS.filter(term => courseRole(data, id, term).requiredAttendance && !terms.includes(term));
    if (!subject || missing.length) problems.push(`${subject?.name || id}: Belegpflicht ${missing.join(', ') || 'nicht zugeordnet'} (§ 13).`);
    for (const semester of terms) {
      const records = config.semesterResults.filter(row => row.subjectId === id && row.semester === semester);
      if (records.length > 1) problems.push(`${id} · ${semester}: Mehrere Ergebnisse. Wiederholungen mit der Schule klären.`);
      const record = records[0] || { id: `semester-${id}-${semester}`, subjectId: id, semester, points: null, status: 'scenario', inclusion: 'optional' };
      const role = courseRole(data, id, semester);
      if (role.requiredAttendance && record.points === 0) problems.push(`${subject?.name || id} · ${semester}: 0 im Pflichtkurs erfüllt die Belegpflicht auch ohne Einbringung nicht (§ 13).`);
      if (exam && id === 'sport') {
        const hours = config.courseSettings.find(s => s.subjectId === id && s.semester === semester)?.weeklyHours ?? config.courseSettings.find(s => s.subjectId === id && !s.semester)?.weeklyHours;
        if (hours == null) pending.push(`Sport · ${semester}: Wochenstunden für Fachprüfung prüfen.`);
        else if (hours < 3) problems.push(`Sport · ${semester}: als Prüfungsfach mindestens dreistündig.`);
      }
      courses.push({ ...record, ...role, exam, level: subject?.level || 'GK', locked: role.mandatory || record.inclusion === 'mandatory' });
    }
  }
  for (const row of config.semesterResults) if (!plan.terms[row.subjectId]?.includes(row.semester) && (row.status === 'confirmed' || row.inclusion === 'mandatory' || row.included))
    problems.push(`${row.subjectId} · ${row.semester}: Gespeichertes Ergebnis außerhalb der Belegung. Kursplan oder manuelle Auswahl prüfen.`);
  const lk = courses.filter(c => c.level === 'LK'), gk = courses.filter(c => c.level !== 'LK');
  if (lk.length !== rules.lk || lk.some(c => c.inclusion === 'excluded')) problems.push('Alle acht LK-Halbjahre sind einzubringen.');
  if (deficits(lk) > rules.lkDeficits || upper(lk) * 2 < rules.lkMin) problems.push('LK-Grenze verletzt. Höchstens zwei Unterkurse und mindestens 80 Punkte doppelt.');
  const without = choose(gk, lk, rules, true, assumption);
  const selection = plan.excludeReligion ? without : choose(gk, lk, rules, false, assumption);
  if (!selection) problems.push('Keine zulässige Auswahl von 24 GK. Pflichtkurse, Ausschlüsse, Unterkurse und Mindestpunkte prüfen.');
  // Keep the offending marks visible when no feasible set exists.
  const selected = plan.automatic ? [...lk, ...(selection || gk.filter(c => c.locked))] : config.semesterResults.filter(c => c.included);
  const excluded = courses.filter(row => !selected.some(s => s.id === row.id));
  const unknown = courses.filter(c => c.points === null).length;
  const attendanceOpen = courses.filter(c => c.requiredAttendance && (c.points === null || c.status !== 'confirmed')).length;
  return { rules, courses, selected, excluded, problems, pending, gkCount: gk.length, religionPossible: !!without && !problems.length,
    unknown, attendanceOpen, deficits: deficits(selected), lkDeficits: deficits(lk), automatic: plan.automatic };
}
