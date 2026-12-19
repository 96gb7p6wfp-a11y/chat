import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAbitur } from './hessen.js';
import { getAbiturTargetPlan } from './abitur-target.js';
import { createPersonalProfile, ensureDailyPlan, addGrade, saveExam, getDailyPlan } from './coach.js';
import { serializeBackup, parseBackup } from './storage.js';
import { prerequisiteKey, courseRole } from './course-plan.js';
import { upgradeStrategy, examFocus, abiturStatus } from './strategy.js';
import { getSemesterProjection } from './semester-grades.js';

const today = '2026-12-18';
const profile = () => upgradeStrategy(createPersonalProfile({today}));
function complete() {
  const data = profile();
  data.hessen.semesterResults = calculateAbitur(data).selection.courses.map(({id,subjectId,semester}) =>
    ({id,subjectId,semester,points:10,status:'confirmed',inclusion:'optional',included:false}));
  data.hessen.examinationSubjects.forEach(e => Object.assign(e,{points:10,status:'confirmed'}));
  data.hessen.plan.prerequisites = prerequisiteKey(data);
  return data;
}

test('Q1 2026 cohort has 30 GK, correct examination order and no invented semester results', () => {
  const data = profile(), result = calculateAbitur(data);
  assert.deepEqual(result.config.examinationSubjects.map(e => e.subjectId), ['mathematics','physics','politics','german','sport']);
  assert.deepEqual([result.selection.gkCount, result.blockI.gkCount, result.blockI.lkCount], [30,24,8]);
  assert.equal(result.selection.religionPossible,true);
  assert.equal(result.totalPoints,null);
  assert.equal(result.regulatoryValidation.status,'data-incomplete');
  assert.equal(result.regulatoryValidation.risks.length,0);
  assert.equal(data.grades.length + data.hessen.semesterResults.length,0);
  assert.equal(courseRole(data,'art','Q2').mandatory,true);
  assert.equal(courseRole(data,'art','Q3').planned,false);
  assert.equal(courseRole(data,'computer-science','Q4').planned,true);
  assert.equal(getSemesterProjection(data,'religion','Q1',today).current,4);
  assert.equal(getSemesterProjection(data,'german','Q1',today).current,4.5);
  assert.equal(getAbiturTargetPlan(data,today).projected.grade,null);
});

test('best eligible 24 GK respect social studies and Informatics quotas and allow Religion exclusion', () => {
  const data = complete(), rows = data.hessen.semesterResults;
  const before = JSON.stringify(data);
  const a = calculateAbitur(data);
  assert.equal(a.regulatoryValidation.status,'eligible');
  assert.equal(a.totalPoints,600);
  assert.equal(a.scenarioGrade,2.3);
  assert.equal(before,JSON.stringify(data));
  for (const row of rows.filter(r => r.subjectId === 'religion')) row.points = 15;
  const b = calculateAbitur(data);
  // Only two free GK slots after exam subjects, English, Art, History and IT.
  assert.equal(b.totalPoints,610);
  assert.equal(b.blockI.included.filter(r => r.subjectId === 'religion').length,2);
  data.hessen.plan.excludeReligion = true;
  const c = calculateAbitur(data);
  assert.equal(c.totalPoints,600);
  assert.equal(c.blockI.included.some(r => r.subjectId === 'religion'),false);
  assert.equal(c.regulatoryValidation.status,'eligible');
  rows.find(r => r.subjectId === 'religion').points = 0;
  const d = calculateAbitur(data);
  assert.match(d.regulatoryValidation.message,/Belegpflicht/);
  assert.equal(d.scenarioGrade,null);
  assert.equal(d.selection.religionPossible,false);
});

test('six included deficits including two LK can pass, a seventh or third LK cannot', () => {
  const data = complete(), rows = data.hessen.semesterResults;
  rows.filter(r => r.subjectId === 'german' || r.subjectId === 'physics' && ['Q1','Q2'].includes(r.semester)).forEach(r => r.points=4);
  assert.equal(calculateAbitur(data).regulatoryValidation.status,'eligible');
  const gk = rows.find(r => r.subjectId === 'english');
  gk.points = 4;
  assert.equal(calculateAbitur(data).regulatoryValidation.status,'risk');
  gk.points = 10;
  rows.find(r => r.subjectId === 'mathematics').points = 4;
  assert.equal(calculateAbitur(data).regulatoryValidation.status,'risk');
});

test('grade evidence and Q-term exclusion differ from a zero final exam and a zero mandatory result', () => {
  const d = complete();
  d.grades.push({id:'one',subjectId:'german',date:today,type:'written',semester:'Q1',points:0});
  assert.equal(calculateAbitur(d).regulatoryValidation.status,'eligible');
  d.hessen.examinationSubjects[2].points = 0;
  assert.ok(calculateAbitur(d).regulatoryValidation.risks.some(r => r.code === 'exam-zero'));
  d.hessen.examinationSubjects[2].points = 10;
  const optional = d.hessen.semesterResults.find(r => r.subjectId === 'computer-science' && r.semester === 'Q4');
  optional.points = 0;
  assert.equal(calculateAbitur(d).regulatoryValidation.status,'eligible');
  d.hessen.semesterResults.find(r => r.subjectId === 'german').points = 0;
  assert.equal(getAbiturTargetPlan(d,today).projected.grade,null);
});

test('invalid course, written fields, Sport, evidence and cohort changes fail closed', () => {
  for (const mutate of [
    d => d.hessen.plan.terms.history.pop(),
    d => d.hessen.plan.terms.art.shift(),
    d => d.hessen.examinationSubjects[2].subjectId = 'computer-science',
    d => d.hessen.examinationSubjects[4].subjectId = 'german',
    d => d.hessen.examinationSubjects[3].mode = 'written',
    d => d.hessen.courseSettings[0].weeklyHours = 2,
    d => d.hessen.semesterResults.find(r => r.subjectId === 'sport').inclusion = 'excluded',
    d => d.hessen.plan.revision = 'future',
  ]) {
    const data = complete(); mutate(data);
    assert.equal(calculateAbitur(data).regulatoryValidation.status,'risk');
    assert.equal(getAbiturTargetPlan(data,today).projected.total,null);
  }
  const data = complete();
  data.profile.graduationYear = '2029';
  assert.equal(calculateAbitur(data).regulatoryValidation.status,'data-incomplete');
});

test('strategy upgrade and restore retain existing evidence, settings, goals and intentional edits', () => {
  let d = createPersonalProfile({today});
  d = addGrade(d,{id:'saved',subjectId:'religion',semester:'Q1',date:today,points:9,type:'written'});
  d.hessen.examinationSubjects[2].subjectId='english';
  d.hessen.semesterResults = [{id:'keep',subjectId:'english',semester:'Q1',points:8,status:'confirmed',included:true,inclusion:'optional'}];
  const next = upgradeStrategy(d);
  assert.deepEqual(next.grades,d.grades);
  assert.deepEqual(next.hessen.semesterResults,d.hessen.semesterResults);
  assert.equal(next.hessen.examinationSubjects[2].subjectId,'english');
  assert.equal(next.hessen.plan.automatic,false);
  assert.equal(getSemesterProjection(next,'religion','Q1',today).written,9);
  next.universityGoals.goals.pop();
  next.hessen.plan.baselines[0].oral = null;
  const saved = upgradeStrategy(parseBackup(serializeBackup(next), today));
  assert.deepEqual(saved.hessen,next.hessen);
  assert.deepEqual(saved.universityGoals,next.universityGoals);
});

test('live study and target views recalculate while the grade ledger stays separate', () => {
  let d = profile();
  d.abiturTarget = {mode:'grade',targetGrade:1.5,semesterAverage:10,examAverage:10};
  d = saveExam(d,{id:'g',subjectId:'german',semester:'Q1',date:'2026-12-22',format:'written',title:'Klausur',topics:['Analyse','Textanalyse']});
  d = ensureDailyPlan(d,today);
  const focus = examFocus(d,today);
  assert.equal(focus.required.status,'impossible');
  assert.equal(focus.forecast,4.5);
  assert.equal(focus.weakestTopic,'Textanalyse');
  assert.ok(getDailyPlan(d,today).tasks.find(t => t.examId === 'g').steps.some(step => step.includes('Textanalyse')));
  const plan = getAbiturTargetPlan(d,today);
  assert.equal(plan.projected.total,594.5);
  assert.equal(plan.projected.grade,null);
  d = addGrade(d,{id:'revised',subjectId:'german',date:today,semester:'Q1',points:12,type:'oral'});
  assert.equal(examFocus(d,today).required.minimumWholePoints,14);
  assert.equal(getAbiturTargetPlan(d,today).projected.total,597);
  assert.match(abiturStatus(d,today),/597/);
  assert.equal(d.hessen.semesterResults.length,0);
  d.abiturTarget.semesterAverage=3;
  assert.equal(getAbiturTargetPlan(d,today).projected.grade,null);
});
