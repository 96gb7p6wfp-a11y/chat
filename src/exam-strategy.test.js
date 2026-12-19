import test from 'node:test';
import assert from 'node:assert/strict';
import { addGrade, createInitialData, saveExam } from './coach.js';
import { getAcademicOverview } from './grades.js';
import { withSchoolPlan } from './course-plan.js';
import { getExamStrategy } from './exam-strategy.js';
import { getSemesterProjection, saveSemesterConfig } from './semester-grades.js';
import { parseBackup, serializeBackup } from './storage.js';

const today = '2026-11-02';
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, `${x} ≠ ${y}`);
const setup = (subjectId = 'english') => {
  const state = createInitialData({ today, demo: false });
  state.subjects.find(subject => subject.id === subjectId).target = 10;
  return saveExam(state, { id: 'a', title: 'Klausur', subjectId, semester: 'Q1', date: '2026-11-08', format: 'written', topics: ['A', 'B'] });
};
const mark = (state, type, points, extra = {}) => addGrade(state, { id: type, type, subjectId: state.exams[0].subjectId, semester: 'Q1', points, date: today, ...extra });
const strategy = (state, id = 'a') => getExamStrategy(state, state.exams.find(exam => exam.id === id), today);

test('one Hessen Klausur uses an explicit one-third scenario; partial data, semester boundaries and zero survive', () => {
  const state = setup();
  assert.equal(strategy(state).required.status, 'missing-data');
  const foreign = mark(state, 'oral', 11, { semester: 'Q2' });
  assert.equal(strategy(foreign).required.status, 'missing-data');
  const oral = mark(state, 'oral', 11);
  const result = strategy(oral);
  assert.equal(result.share, 1/3);
  assert.equal(result.forecast, null);
  assert.equal(result.required.minimumWholePoints, 8);
  assert.equal(result.mandatory, true);
  assert.equal(strategy(mark(oral, 'oral', 12)).required.minimumWholePoints, 6);
  assert.equal(strategy(mark(state, 'written', 0)).forecast, null);
  const unassigned = saveExam(oral, { ...oral.exams[0], semester: '' });
  assert.equal(strategy(unassigned).required.status, 'missing-data');
});

test('undated German and Religion starting assumptions stay separate from dated evidence and confirmed grades', () => {
  let state = withSchoolPlan(setup('german'), { semester: 'Q1' });
  const result = strategy(state);
  assert.equal(result.current, 4.5);
  assert.equal(result.required.status, 'impossible');
  close(result.required.maxPossible, 7.75);
  assert.equal(result.recovery.minimumWholePoints, 12);
  assert.equal(result.forecast, 4.5);
  assert.equal(state.grades.length, 0);
  assert.equal(state.hessen.semesterResults.length, 0);
  state = mark(state, 'written', 12);
  assert.equal(strategy(state).written, 12);
  assert.equal(strategy(state).required.minimumWholePoints, 14);
  close(getSemesterProjection(state, 'religion', 'Q1', today).forecast, 4);
  state.hessen.semesterResults = [{ id: 'q1g', subjectId: 'german', semester: 'Q1', points: 6, status: 'confirmed' }];
  const official = strategy(state);
  assert.equal(official.current, 6);
  assert.equal(official.confirmed, true);
  assert.equal(official.forecast, null);
});

test('calendar slots consume saved assumptions once and follow their own exam after rescheduling', () => {
  let state = mark(setup('german'), 'oral', 12);
  state = saveExam(state, { ...state.exams[0], id: 'b', date: '2026-11-18' });
  const open = strategy(state);
  assert.equal(open.required.mean, true);
  close(open.required.requiredScore, 8);
  assert.equal(open.required.range.minWholePoints, 1);
  state = saveSemesterConfig(state, { subjectId: 'german', semester: 'Q1', writtenShare: .5, writtenMode: 'weighted',
    futureWritten: [{ id: 'slot1', examId: 'a', weight: 3 }, { id: 'slot2', examId: 'b', weight: 1, points: 11 }] });
  assert.equal(strategy(state).required.minimumWholePoints, 7);
  assert.equal(strategy(state, 'b').required.mean, true);
  state = saveExam(state, { ...state.exams.find(e => e.id === 'a'), date: '2026-11-20' });
  const restored = parseBackup(serializeBackup(state), today);
  assert.equal(strategy(restored).required.minimumWholePoints, 7);
  assert.equal(strategy(restored).openCount, 1);
});

test('individual weights and non-written replacements require evidence', () => {
  let state = mark(mark(setup('german'), 'written', 6, { weight: 2 }), 'oral', 10);
  state = saveExam(state, { ...state.exams[0], format: 'practical' });
  assert.equal(strategy(state).required.status, 'missing-data');
  const settings = { subjectId: 'german', semester: 'Q1', writtenShare: .5, writtenMode: 'weighted', replacementExamIds: ['a'] };
  assert.equal(strategy(saveSemesterConfig(state, settings)).required.status, 'missing-data');
  state = saveSemesterConfig(state, { ...settings, futureWritten: [{ id: 'slot', weight: 4 }] });
  assert.equal(strategy(state).required.minimumWholePoints, 12);
  close(strategy(state).forecast, 8);
});

test('subject category weights, study evidence, missed sessions and date move update independent outputs', () => {
  let state = mark(mark(setup(), 'written', 6), 'oral', 12);
  state.subjects.find(x => x.id === 'english').grading = { mode: 'category', weights: { oral: 2, written: 1 } };
  const initial = strategy(state);
  assert.equal(initial.required.minimumWholePoints, 6);
  close(initial.current, 10);
  state.learning.attempts = [{ subjectId: 'english', topic: 'A', rating: 'good', date: today }, { subjectId: 'english', topic: 'B', rating: 'again', date: today }];
  state.tasks.push({ date: today, skipped: true, examId: 'a', minutes: 15 });
  const after = strategy(state);
  assert.equal(after.weakestTopic, 'B');
  assert.match(after.action, /„B“/);
  assert.equal(after.missed, 1);
  assert.ok(after.priority > initial.priority);
  assert.ok(after.realistic < initial.realistic);
  state = saveExam(state, { ...state.exams[0], date: '2026-11-03' });
  const tomorrow = strategy(state);
  assert.ok(tomorrow.priority > after.priority);
  assert.equal(tomorrow.windowDays, 1);
  assert.equal(tomorrow.required.minimumWholePoints, initial.required.minimumWholePoints);
});

test('grade overview, calendar and forecast agree after each new grade and retain raw averages', () => {
  const overview = state => getAcademicOverview(state, id => getSemesterProjection(state, id, 'Q1', today));
  const state = withSchoolPlan(setup('german'), { semester: 'Q1' });
  assert.equal(overview(state).average, strategy(state).current);
  const updated = mark(state, 'oral', 10);
  const german = overview(updated).subjects.find(item => item.subjectId === 'german');
  assert.equal(german.current, strategy(updated).current);
  assert.equal(german.current, 6);
  assert.equal(german.average, 10);
  const comparison = saveSemesterConfig(updated, { subjectId: 'german', semester: 'Q1', writtenShare: .5, writtenMode: 'equal', futureWritten: [{ id: 'later', points: 12 }] });
  assert.equal(strategy(comparison).forecast, 8.5);
  assert.equal(strategy(comparison).required.status, 'impossible');
});
