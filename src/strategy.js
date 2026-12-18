import { withSchoolPlan } from './course-plan.js';
import { createUniversityShortlist } from './university-goals.js';
import { getExamStrategy } from './exam-strategy.js';
import { getAbiturTargetPlan } from './abitur-target.js';

// The nested plan doubles as the migration marker. Once edited, even cleared
// fields stay cleared. Never change legacy grades, exclusions or priority flags.
export function upgradeStrategy(data) {
  if (data.demo || data.hessen.plan || !['mathematics', 'physics', 'german', 'sport', 'politics'].every(id => data.subjects.some(s => s.id === id))) return data;
  const next = withSchoolPlan(data, { semester: 'Q1', cohort: '2028' });
  next.hessen.plan.automatic = !data.hessen.semesterResults.some(r => r.included);
  const fresh = !data.onboardingCompleted && !data.grades.length && !data.hessen.semesterResults.length;
  if (fresh) next.subjects = data.subjects.map(s => next.hessen.plan.terms[s.id] ? { ...s, enabled: true } : s);
  next.universityGoals = createUniversityShortlist(data.profile.universityStartYear || data.profile.graduationYear, data.universityGoals);
  return next;
}

export function examFocus(data, date) {
  return data.exams.filter(e => e.date >= date && !data.recovery?.records?.some(r => r.examId === e.id && r.gradeId))
    .map(exam => getExamStrategy(data, exam, date))
    .sort((a,b) => b.priority - a.priority || a.days - b.days)[0];
}

export function abiturStatus(data, today) {
  const plan = getAbiturTargetPlan(data, today);
  const { regulatoryValidation: checks, projected, target, selection } = plan;
  if (checks.risks.length) return checks.message;
  if (plan.status === 'impossible') return 'Ziel rechnerisch nicht erreichbar';
  const low = selection?.deficits ?? 0;
  const label = plan.semesters.some(s => s.value != null && !s.actualConfirmed) ? 'Unterkurse im Modell' : 'bekannte Unterkurse';
  if (checks.status === 'eligible') return 'Standardbedingungen erfüllt';
  if (projected.total != null) {
    const delta = target.points == null ? '' : projected.total >= target.points ? ' · Ziel erreicht' : ` · ${Math.ceil(target.points - projected.total)} P. fehlen`;
    const grade = projected.grade == null ? '' : ` · Note ${projected.grade.toFixed(1).replace('.', ',')}`;
    return `Szenario ${projected.total.toLocaleString('de-DE',{maximumFractionDigits:2})} P.${grade}${delta}`;
  }
  if (!selection || !plan.selectionComplete) return 'Kurswahl ergänzen';
  if (selection.pending.length) return `${low}/6 ${label} · Beleglaufbahn prüfen`;
  return `${low}/6 ${label} · ${plan.semesters.filter(s => s.actualConfirmed).length}/32 bestätigt · Prognose offen`;
}
