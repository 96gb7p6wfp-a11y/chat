import { getAvailability, getExamPlan, shiftDate } from './coach.js';
import { getCurriculumTopics } from './curriculum.js';
import { courseRole } from './course-plan.js';
import { getHessenImportance } from './hessen.js';
import { getSemesterProjection } from './semester-grades.js';
import { getUniversitySubjectBoost } from './university-goals.js';

const key = value => String(value).trim().toLocaleLowerCase('de');
const valid = value => Number.isFinite(value) && value >= 0 && value <= 15;
const cap = value => Math.max(0, Math.min(15, value));
const daysUntil = (today, date) => Math.round((Date.parse(date) - Date.parse(today)) / 86400000);

function topicPriority(data, exam, today, subject) {
  const topics = new Map((exam.topics || []).map(name => [key(name), { name, need: 1 }]));
  if (!topics.size) return { name: '', need: 1 };
  const practice = new Map();
  for (const item of data.learning?.attempts || []) {
    if (item.subjectId !== exam.subjectId || item.date > today) continue;
    const topic = key(item.topic);
    if (!practice.has(topic) || practice.get(topic).date <= item.date) practice.set(topic, item);
  }
  for (const name of subject?.weakTopics || []) {
    const topic = topics.get(key(name));
    if (topic) topic.need = 3;
  }
  for (const item of getCurriculumTopics(data, exam.subjectId, exam.semester)) {
    const topic = topics.get(key(item.title)) || topics.get(key(item.learningTopic));
    if (topic && item.selectionId) topic.need = ({ practice: 3, 'not-started': 2, class: 1, understood: 0 })[item.status];
  }
  // Restrict review to confirmed exam topics. A recent self-check supersedes older labels.
  for (const [name, topic] of topics) {
    const review = practice.get(name);
    if (review) topic.need = ({ again: 4, hard: 3, good: 0 })[review.rating];
  }
  return [...topics.values()].sort((a, b) => b.need - a.need)[0];
}

function studyStep(topic, risk, minutes, exam, missed) {
  if (!topic.name) return 'Kläre Themen und Aufgabenformat mit deiner Lehrkraft.';
  if (!minutes) return `Plane im nächsten freien Zeitfenster eine kurze Wiederholung zu „${topic.name}“ ein.`;
  if (minutes < 10 || missed) return `Nenne aus dem Kopf drei Kernpunkte zu „${topic.name}“. Prüfe die unsicherste Stelle mit deinen Notizen.`;
  if (exam.format === 'oral') return `Erkläre „${topic.name}“ zwei Minuten frei und prüfe eine Rückfrage.`;
  if (exam.format === 'practical') return `Übe einen Teil von „${topic.name}“ und vergleiche ihn mit den Bewertungskriterien.`;
  if (risk || topic.need >= 3) return `Prüfe bei „${topic.name}“ zuerst ein gelöstes Beispiel. Bearbeite eine ähnliche Aufgabe selbst und korrigiere den ersten Fehler.`;
  return `Löse eine Aufgabe zu „${topic.name}“ ohne Hilfe unter Zeitdruck. Vergleiche deinen Lösungsweg mit dem Erwartungshorizont.`;
}

/** Shared study capacity before the exam, after fixed activities and committed work.
 * Bound the lookahead because the planner also evaluates this on each day of a week.
 */
function capacity(data, today, days) {
  const windowDays = Math.min(3, Math.max(0, days));
  let budgetMinutes = 0, availableMinutes = 0;
  for (let i = 0; i < windowDays; i++) {
    const date = i ? shiftDate(today, i) : today;
    const reserved = (data.tasks || []).reduce((sum, task) => task.date === date && !task.skipped && (task.completed || task.origin === 'custom') ? sum + task.minutes : sum, 0);
    const free = Math.max(0, getAvailability(data, date).availableMinutes - reserved);
    if (!i) availableMinutes = free;
    budgetMinutes += free;
  }
  return { availableMinutes, budgetMinutes, windowDays };
}

/** Recommendations adapt to study evidence. The algebraic minimum never changes
 * with preparation effort, urgency or university aspirations. */
export function getExamStrategy(data, exam, today, stages = getExamPlan(data, exam.id, today)) {
  const subject = data.subjects.find(item => item.id === exam.subjectId);
  const semester = exam.semester || (/^q1-hessen-2026/.test(exam.importKey || '') ? 'Q1' : '');
  const model = getSemesterProjection(data, exam.subjectId, semester, today, exam);
  const { current, forecast, target, required } = model;
  const days = daysUntil(today, exam.date);
  const { availableMinutes, budgetMinutes, windowDays } = capacity(data, today, days);
  const topic = topicPriority(data, exam, today, subject);
  const missed = (data.tasks || []).filter(task => task.examId === exam.id && !task.completed && (task.date < today || (task.date === today && task.skipped))).length;
  const completed = stages.filter(stage => stage.completed).length;
  const remaining = stages.reduce((sum, stage) => sum + (stage.remainingMinutes ?? stage.minutes), 0);
  const university = getUniversitySubjectBoost(data, exam.subjectId, today);
  const importance = getHessenImportance(data, exam.subjectId);
  const role = courseRole(data, exam.subjectId, semester);
  const mandatory = role.mandatory || !!data.hessen?.semesterResults?.some(row => row.subjectId === exam.subjectId && row.semester === semester && row.inclusion === 'mandatory');
  const risk = [current, forecast].some(value => valid(value) && value < 5);
  const previous = exam.format === 'oral' ? model.oral ?? current : model.written ?? current;
  const anchor = previous ?? exam.target ?? target ?? 5;
  const prepared = !missed && topic.need < 3 && (completed > 0 || (days >= 3 && budgetMinutes >= 30));
  const improvement = prepared && days >= 7 && completed >= 2 ? 2 : prepared ? 1 : 0;
  const realistic = cap(Math.max(1, Math.ceil(anchor) + (valid(previous) ? improvement : 0)));
  const ambitious = cap(Math.max(realistic + 2, required.achievable ? Math.min(required.minimumWholePoints ?? 0, realistic + 3) : 0));
  const action = studyStep(topic, risk, availableMinutes, exam, missed);
  const urgency = days <= 3 ? 165 : days <= 7 ? 140 : days <= 14 ? 112 : days <= 21 ? 83 : 55;
  const gap = Math.max(0, (target ?? 5) - (forecast ?? current ?? target ?? 5));
  const potential = (required.coefficient ?? 0) * Math.max(0, 15 - (previous ?? 15)) * importance.factor;
  const priority = urgency + (mandatory ? 8 : 0) + (risk ? 14 : 0) + Math.min(22, gap * 2 + potential)
    + university.boost + Math.min(10, missed * 4) + topic.need * 2 + (remaining > budgetMinutes ? 5 : 0)
    + (exam.importance === 'high' ? 12 : exam.importance === 'low' ? -5 : 0);
  return { ...model, exam, days, completed, remaining, missed, availableMinutes, budgetMinutes, windowDays,
    mandatory, requiredAttendance: role.requiredAttendance, factor: importance.factor, priority, risk, university, action, weakestTopic: topic.name,
    previous, realistic, ambitious, improvement, prepared };
}
