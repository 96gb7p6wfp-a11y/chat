import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersonalProfile, saveActivity } from './coach.js';
import { createUniversityGoal, saveUniversityGoal } from './university-goals.js';
import { parseBackup, serializeBackup } from './storage.js';
import { findActivity, recordActivity } from './activity-journal.js';

const today = '2026-12-19';
const entry = { date: today, name: 'North Star', role: 'Test moderiert', outcome: 'Fehler dokumentiert', hours: '1,5', note: 'Testnotiz', url: 'https://example.org/demo' };

test('dated contributions link to the selected programme and round-trip with hours and evidence', () => {
  const base = saveUniversityGoal(createPersonalProfile({ today }), createUniversityGoal('ucla', { id: 'target' }));
  const withApp = recordActivity(base, 'target', entry);
  const app = findActivity(withApp.activities, 'northstar');
  assert.equal(app.evidenceStatus, 'self-reported');
  assert.equal(app.responsibilities, entry.role);
  assert.equal(app.impact, entry.outcome);
  assert.equal(app.evidence[0].hours, 1.5);
  assert.equal(app.evidence[0].verifiedDate, '');
  const next = recordActivity(withApp, 'target', { ...entry, activityId: app.id, role: 'Test wiederholt', outcome: 'Problem gelöst', hours: 0 });
  assert.deepEqual(next.universityGoals.goals[0].activityIds, [app.id]);
  assert.deepEqual(base.universityGoals.goals[0].activityIds, []);
  const restored = parseBackup(serializeBackup(next), today);
  const updated = findActivity(restored.activities, 'North Star');
  assert.equal(updated.evidence.length, 2);
  assert.deepEqual(updated.evidence[0], app.evidence[0]);
  assert.equal(updated.evidence[1].hours, 0);
  assert.equal(updated.evidence[1].role, 'Test wiederholt');
  assert.equal(updated.impact, app.impact);
  assert.deepEqual(restored.grades, base.grades);
});

test('older activity details, links, weekly estimates and verification remain separate from logged time', () => {
  const base = createPersonalProfile({ today });
  const volleyball = findActivity(base.activities, 'Volleyball');
  const before = saveActivity(base, { ...volleyball, responsibilities: 'Trainingsplan', impact: 'Team unterstützt', hoursPerWeek: 3,
    evidence: [{ id: 'original', label: 'Turnier', note: 'Bestätigung', verifiedDate: today }], evidenceStatus: 'verified' });
  const after = recordActivity(before, null, { ...entry, activityId: volleyball.id, hours: '', date: '2026-11-18' });
  const saved = findActivity(parseBackup(serializeBackup(after), today).activities, 'Volleyball');
  const original = findActivity(before.activities, 'Volleyball');
  assert.deepEqual({ ...saved, evidence: saved.evidence.slice(0, 1) }, original);
  assert.equal(saved.evidence[1].hours, null);
  assert.equal(saved.evidence[1].verifiedDate, '');
});

test('invalid contributions cannot discard or misattribute existing records', () => {
  const data = createPersonalProfile({ today });
  const snapshot = structuredClone(data);
  for (const patch of [{ hours: 1001 }, { hours: -1 }, { hours: '1.2.3' }, { activityId: 'missing' },
    { date: '2026-02-31' }, { role: '' }, { outcome: ' ' }, { url: 'javascript:alert(1)' }]) {
    assert.throws(() => recordActivity(data, null, { ...entry, ...patch }), TypeError);
  }
  assert.deepEqual(data, snapshot);
});
