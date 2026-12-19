import test from 'node:test';
import assert from 'node:assert/strict';
import { addGrade, createPersonalProfile, ensureDailyPlan, getAdmissionsCoach, saveExam, skipTask, toggleTask } from './coach.js';
import { changeJourney, getUniversityGoalSummary, saveJourneyStep, saveUniversityGoal, saveUniversityRequirement } from './university-goals.js';
import { upgradeStrategy, examFocus } from './strategy.js';
import { OPPORTUNITIES, opportunityStatus } from './opportunities.js';
import { recordActivity } from './activity-journal.js';
import { parseBackup, serializeBackup } from './storage.js';

const today = '2026-12-19';
const fresh = () => upgradeStrategy(createPersonalProfile({today}));
const coach = d => getAdmissionsCoach(d,today);
const tasks = d => ensureDailyPlan(d,today).tasks.filter(t=>t.date===today && !t.skipped && t.roadmapStepId?.startsWith('coach-'));
const step = (d,key) => coach(d).phases.flatMap(p=>p.steps).find(s=>s.key===key);

test('a Q1 beginner keeps the existing shortlist, source checks, history and grades through backup',()=>{
  const base = fresh();
  const old = parseBackup(serializeBackup(base),today);
  assert.equal(old.universityGoals.journey,undefined);
  assert.equal(coach(old).action.type,'interests');
  const goal = old.universityGoals.goals.find(g=>g.institutionId==='berkeley');
  let d=changeJourney(old,{selectedId:goal.id,interests:['tech','business'],area:'Frankfurt'});
  assert.equal(getUniversityGoalSummary(d,today).primary.id,goal.id);
  assert.equal(coach(d).action.key,'fit');
  d=saveJourneyStep(d,goal,step(d,'fit'),today,'Modulvergleich');
  d=saveJourneyStep(d,goal,step(d,'eligibility'),today,'Offene Frage');
  const restored = parseBackup(serializeBackup(d),today);
  for (const key of ['grades','activities','tasks','hessen','universities']) assert.deepEqual(restored[key],old[key]);
  assert.deepEqual(restored.universityGoals.goals,old.universityGoals.goals);
  assert.deepEqual(restored.universityGoals.journey,d.universityGoals.journey);
  assert.equal(coach(restored).currentIndex,1);
  assert.equal(step(restored,'eligibility').source.verified,false);
  assert.equal(coach(saveUniversityGoal(d,{id:goal.id,entryYear:2029})).currentIndex,0);
  assert.equal(coach(saveUniversityGoal(d,{id:goal.id,programme:'Anderes Fach'})).currentIndex,0);
  assert.equal(coach(changeJourney(d,{selectedId:old.universityGoals.goals[0].id})).currentIndex,0);
  assert.equal(coach(changeJourney(d,{selectedId:'gone'})).goal.id,old.universityGoals.goals[0].id);
});

test('one coach task shares the schedule and does not refill after completion, dismissal or a blocked day',()=>{
  const base=ensureDailyPlan(fresh(),today);
  const items=tasks(base);
  assert.equal(items.length,1);
  assert.equal(items[0].roadmapStepId,coach(base).action.taskKey);
  const completed=toggleTask(base,items[0].id,new Date(today+'T12:00Z'));
  assert.equal(tasks(completed).filter(t=>!t.completed).length,0);
  assert.equal(coach(completed).booked,true);
  assert.equal(tasks(skipTask(base,items[0].id)).length,0);
  const blocked=fresh();
  blocked.schedule.weekly.forEach(day=>day.minutes=0);
  assert.equal(coach(blocked).paused,true);
  assert.equal(tasks(blocked).length,0);
  const busy=fresh();
  busy.tasks.push({id:'busy',date:today,minutes:coach(busy).minutes,origin:'custom'});
  assert.equal(coach(busy).minutes,0);
  assert.equal(coach(busy).paused,true);
});

test('grade setbacks and imminent exams use the existing subject and exam engines',()=>{
  const base=fresh();
  const low=addGrade(base,{subjectId:'mathematics',type:'written',semester:'Q1',points:2,date:today});
  assert.equal(coach(low).action.subjectId,'mathematics');
  assert.match(coach(low).action.why,/Schätzung/);
  assert.equal(tasks(low).length,0);
  const next=saveExam(low,{id:'x',subjectId:'physics',topics:['Optik'],date:'2026-12-20',semester:'Q1',title:'Klausur'});
  const recommended=coach(next).action;
  assert.equal(recommended.subjectId,'physics');
  assert.equal(recommended.exam.realistic,examFocus(next,today).realistic);
  assert.match(recommended.title,/Optik/);
  const moved=saveExam(next,{id:'x',date:'2027-02-20'});
  assert.equal(coach(moved).action.subjectId,'mathematics');
});

test('only an explicitly checked deadline overrides study and uses the right goal',()=>{
  let d=addGrade(fresh(),{subjectId:'mathematics',type:'written',semester:'Q1',points:1,date:today});
  const other=d.universityGoals.goals[1];
  const rule={...other.requirements.find(r=>r.kind==='deadline'),deadlineDate:'2026-12-20',sourceUrl:other.sourceUrl};
  d=saveUniversityRequirement(d,other.id,rule,today);
  assert.equal(coach(d).action.type,'academic');
  d=saveUniversityRequirement(d,other.id,{...rule,status:'confirmed',entryYear:2028,referenceYear:2028,verifiedAt:today,
    sourceInstitution:other.name,sourceProgramme:other.programme,manualChecked:true,manualNote:'Synthetic test'},today);
  assert.equal(coach(d).action.goal.id,other.id);
  assert.equal(coach(d).action.urgent,true);
  d=saveJourneyStep(d,other,coach(d).action,today,'Test');
  assert.equal(coach(d).action.type,'academic');
});

test('the offline catalogue has dated provider links and retires deadlines and events independently',()=>{
  assert.equal(new Set(OPPORTUNITIES.map(o=>o.id)).size,OPPORTUNITIES.length);
  for (const item of OPPORTUNITIES) {
    assert.match(item.url,/^https:\/\//);
    assert.ok(item.checked<=today && item.steps.length>=2 && item.outcome && item.eligibility && item.cost && item.deadline);
    const data=changeJourney(fresh(),{opportunityId:item.id});
    assert.equal(coach(data).action.opportunity.id,item.id);
    if (item.deadlineDate) assert.equal(opportunityStatus(item,item.deadlineDate).checkFirst,true);
    if (item.deadlineDate || item.eventDate) {
      const later=getAdmissionsCoach(data,'2027-04-01');
      assert.ok(later.expired);
      assert.equal(later.project.opportunity,undefined);
    }
  }
});

test('end-to-end milestones distinguish planning, evidence, submission, an offer and enrollment',()=>{
  let d=changeJourney(fresh(),{interests:['community'],focus:'volleyball'});
  const {goal}=coach(d);
  assert.equal(coach(d).project.key,'volleyball');
  for(const key of ['fit','eligibility','academic','tests','volleyball']) d=saveJourneyStep(d,goal,step(d,key),today,key);
  assert.equal(coach(d).currentIndex,2);
  assert.equal(coach(d).action.type,'evidence');
  d=recordActivity(d,goal.id,{name:'Volleyball',activityId:'volleyball-club',role:'Training',outcome:'Übung erstellt',date:today,hours:'1,5'});
  assert.equal(coach(d).currentIndex,3);
  for(const key of ['funding','alternative','route','documents','writing']) d=saveJourneyStep(d,goal,step(d,key),today,key);
  assert.equal(coach(d).action.key,'submit');
  for(const key of ['submit','offer','enrol']) d=saveJourneyStep(d,goal,step(d,key),today,key);
  const restored=coach(parseBackup(serializeBackup(d),today));
  assert.equal(restored.enrolled,true);
  assert.ok(restored.phases.every(p=>p.complete));
  assert.equal(restored.action,null);
  assert.equal(restored.goal.comparisons.filter(r=>r.confirmed).length,0);
});

test('partial project work advances the next instruction without claiming an outcome',()=>{
  let d=changeJourney(fresh(),{focus:'northstar'});
  const first=coach(d);
  assert.equal(first.action.key,'northstar');
  d=saveJourneyStep(d,first.goal,{key:'northstar-part-0',title:'Test'},today,first.action.steps[0]);
  const next=coach(d);
  assert.equal(next.action.why,first.action.steps[1]);
  assert.equal(next.hasEvidence,false);
  assert.equal(next.booked,true);
  assert.deepEqual(tasks(d),[]);
});

test('budget changes raise an alternative without implying a rejection',()=>{
  const base=fresh();
  const goal=coach(base).goal;
  const costs=saveUniversityGoal(base,{id:goal.id,annualUSD:80000,aidUSD:0});
  costs.universityGoals.budget={annualEUR:50000,usdPerEUR:1};
  assert.equal(coach(costs).action.key,'alternative');
  costs.universityGoals.budget.annualEUR=85000;
  assert.equal(coach(costs).action.key,'interests');
});

test('Future waits if the allocator already filled the day with schoolwork',()=>{
  const base=changeJourney(fresh(),{interests:['tech']});
  base.schedule.weekly.forEach(day=>day.minutes=10);
  const brief=ensureDailyPlan(base,today);
  assert.equal(brief.tasks.filter(t=>t.date===today && !t.skipped).reduce((sum,t)=>sum+t.minutes,0),10);
  assert.equal(tasks(brief).length,0);
  assert.equal(coach(brief).paused,true);
  base.schedule.weekly.forEach(day=>day.minutes=90);
  const longer=ensureDailyPlan(base,today);
  assert.equal(tasks(longer).length,1);
  assert.equal(coach(longer).paused,false);
  assert.equal(coach(longer).action.minutes,tasks(longer)[0].minutes);
});
