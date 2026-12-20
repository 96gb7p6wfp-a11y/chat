import { isDateKey, saveActivity, uid } from './coach.js';
import { safeEvidenceUrl } from './profile-evidence.js';
import { saveUniversityGoal } from './university-goals.js';

const key = value => String(value || '').toLowerCase().replace(/\s+/g, '');

// Suggest a saved activity in the picker. Never silently attach work to a partial match.
export function findActivity(activities, name) {
  const match = activities.find(item => key(item.name) === key(name));
  if (match || key(name) !== 'volleyball') return match;
  return activities.find(item => item.id === 'volleyball-club' && /volleyball/i.test(item.name));
}

export function parseHours(value) {
  if (value == null || String(value).trim() === '') return null;
  const raw = String(value).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(raw) || Number(raw) > 1000) {
    throw new TypeError('Gib 0 bis 1.000 Stunden ein oder lasse das Feld leer.');
  }
  return Number(raw);
}

export function recordActivity(data, goalId, entry) {
  const old = entry.activityId && data.activities.find(item => item.id === entry.activityId);
  if (entry.activityId && !old) throw new TypeError('Wähle die Erfahrung erneut aus.');
  const name = old?.name || entry.name?.trim();
  const role = entry.role?.trim(), label = entry.outcome?.trim();
  if (!name || name.length > 300 || !role || role.length > 500 || !label || label.length > 300 || !isDateKey(entry.date)) {
    throw new TypeError('Prüfe Name, Datum, deinen Beitrag und das Ergebnis.');
  }
  const note = entry.note?.trim() || '', url = entry.url?.trim() || '';
  if (url && (!safeEvidenceUrl(url) || url.length > 1200)) throw new TypeError('Prüfe den Link zu deinem Beleg.');
  if (note.length > 2000) throw new TypeError('Kürze die Notiz auf 2.000 Zeichen.');
  const evidence = old?.evidence || [];
  if (evidence.length >= 100) throw new TypeError('Für diese Erfahrung sind bereits 100 Nachweise gespeichert.');
  const id = old?.id || uid('activity');
  const record = { id: entry.id || uid('evidence'), label, role, date: entry.date, hours: parseHours(entry.hours), note, url, verifiedDate: '' };
  const next = saveActivity(data, {
    id, name, type: old?.type || (/volleyball/i.test(name) ? 'Sport' : /praktikum/i.test(name) ? 'Internship' : 'Project'),
    updatedDate: old?.updatedDate > entry.date ? old.updatedDate : entry.date,
    responsibilities: old?.responsibilities || role, impact: old?.impact || label,
    evidenceStatus: old?.evidenceStatus === 'verified' ? 'verified' : 'self-reported',
    evidence: [...evidence, record],
  });
  const goal = data.universityGoals?.goals.find(item => item.id === goalId);
  if (!goal || goal.activityIds.includes(id)) return next;
  return saveUniversityGoal(next, { id: goal.id, activityIds: [...goal.activityIds, id] });
}
