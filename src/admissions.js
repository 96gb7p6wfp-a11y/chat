import { getUniversityGoalRoadmap, getUniversityGoalSummary, normalizeJourney, sameStep, supportsSubject } from './university-goals.js';
import { projectIdeas, stepsForGoal } from './admissions-actions.js';
import { subjectLabel, pointLabel } from './i18n.js';
import { OPPORTUNITIES, opportunityStatus } from './opportunities.js';

const days = (from,to) => Math.round((Date.parse(to)-Date.parse(from))/86400000);
const phase = (name, period, objective, criteria, steps) => ({ name, period, objective, criteria, steps, complete:steps.every(step=>step.done) });
// Generated task IDs also include the plan date and must fit the v2 200-character field.
export function keyFor(goal,key) {
  const full = `coach-${goal.id}-${key}`;
  if (full.length<=180) return full;
  const suffix = Array.from(full).reduce((n,c)=>Math.imul(n,31)+c.codePointAt(0)|0,0);
  return full.slice(0,164)+'-'+suffix.toString(36);
}
const answered = (journey, goal, key) => journey.records.find(row => sameStep(row,goal,key));

export function projectProgress(project, records) {
  const lines=project.instructions || project.steps;
  const completed=lines.filter((_,i)=>records.some(r=>r.key===project.key+'-part-'+i));
  const index=Math.min(completed.length,lines.length-1);
  return {index,current:lines[index],remaining:lines.slice(index+1),completed,
    checkpoint:{key:project.key+'-part-'+index,title:project.title+' · '+(index+1)}};
}

export function opportunityAction(item) {
  return {key:'opportunity-'+item.id, title:item.title, why:item.why, steps:item.steps, name:item.title,
    opportunity:item, result:item.outcome, minutes:15, type:'opportunity',
    source:{url:item.url,title:item.provider,date:item.checked} };
}

function academicAction(data,goal,priorities,exam,today) {
  const relevant = row => supportsSubject(goal,row.subjectId) || row.university.goalIds.includes(goal.id);
  const recent = id => data.tasks.some(t=>t.completed && t.subjectId===id && days(t.date,today)>=0 && days(t.date,today)<4);
  const urgent = exam && exam.days <= 7 && exam.days > 0;
  const weak = priorities.filter(r=>r.current!=null && (r.insufficient || (r.target!=null && r.current<r.target)));
  const ranked = weak.find(r=>!recent(r.subjectId) && (r.insufficient || relevant(r))) || weak[0];
  const row = (urgent && priorities.find(r=>r.subjectId===exam.exam.subjectId)) || ranked
    || priorities.find(relevant) || priorities[0];
  if (!row) return null;
  const subjectId=row.subjectId, name=subjectLabel(data.subjects.find(s=>s.id===subjectId));
  const result = 'Welche Stelle wirst du als Nächstes üben?';
  const review = goal.comparisons.find(r=>r.kind==='subject' && r.subjectId===subjectId && r.confirmed && r.minPoints!=null);
  const useExam = exam?.exam.subjectId===subjectId && exam.days>0;
  const risk = row.current!=null && row.current < 5;
  const target = review ? Math.max(row.target ?? 0,review.minPoints) : row.target;
  const scheduled = data.tasks.find(t=>t.date===today && !t.completed && !t.skipped && t.subjectId===subjectId && !t.ieltsSkill && !t.satSkill);
  const under = row.current!=null && target!=null && row.current < target;
  const confirmed = data.hessen?.semesterResults?.some(r=>r.subjectId===subjectId && r.semester===data.profile.schoolYear && r.status==='confirmed' && r.points!=null);
  const goalHint = review ? `Für dein Studienziel hast du eine Schwelle von ${review.minPoints} P. erfasst. Eine Einzelaufgabe belegt sie noch nicht.`
    : relevant(row) ? `${name} ist eine Grundlage für „${goal.programme}“. Dein Fachziel ist keine Zulassungsschwelle.`
    : `Dein Abitur ist die Grundlage für „${goal.programme}“. Ein Projekt ersetzt keine fehlende Qualifikation.`;
  const start = useExam ? `Prüfung in ${exam.days} ${exam.days===1?'Tag':'Tagen'}. Übungsziel ${exam.realistic} P.` :
    row.current==null ? 'Noch kein belastbarer Punktestand.' :
    `${confirmed?'Bestätigt':'Schätzung'} ${pointLabel(row.current)} P.${target!=null?' · Ziel '+pointLabel(target)+' P.':''}`;
  return {key:'academic',type:'academic',subjectId,exam:useExam?exam:null,
    title:useExam ? `${name} · ${exam.weakestTopic || 'Prüfungsaufgabe'} üben` : `${name} · einen Fehler gezielt verbessern`,
    why:`${start} ${goalHint}`, result,
    priority:urgent || (!recent(subjectId) && (risk || (under && relevant(row)))),
    minutes:scheduled?.minutes || 15, steps:[
      useExam ? exam.action : 'Nimm eine korrigierte Aufgabe oder eine Übung aus deinem aktuellen Thema. Markiere eine unsichere Stelle.',
      'Löse diesen Teil ohne Vorlage. Vergleiche mit der Korrektur oder frage deine Lehrkraft nach einem konkreten Kriterium.',
      'Notiere den Fehler und den nächsten Übungsschritt. Ein Ergebnis trägst du erst ein, wenn es tatsächlich vorliegt.',
    ] };
}

function deadlineAction(summary, journey) {
  for (const due of (summary.deadlines || []).filter(d=>d.daysUntil>=0 && d.daysUntil<=30).sort((a,b)=>a.daysUntil-b.daysUntil)) {
    const goal = summary.goals.find(g=>g.id===due.goalId);
    if (!goal || answered(journey,goal,'submit')) continue;
    const key='due-'+due.date+'-'+(due.daysUntil<=1?'last':due.daysUntil<=7?'week':'month');
    if (answered(journey,goal,key)) continue;
    const missing = goal.documents.find(doc=>!doc.ready);
    const rule=goal.comparisons.find(r=>r.kind==='deadline' && r.confirmed && r.deadlineDate===due.date);
    return {goal, key, urgent:due.daysUntil<=7, priority:true, minutes:10,
      title:`${goal.name} · Abgabe prüfen`,why:`Bestätigte Frist am ${due.date}. ${missing?'Offen ist „'+missing.title+'“.':'Prüfe, was im Portal noch fehlt.'}`,
      steps:['Öffne das offizielle Portal und prüfe die Zeitzone.', 'Vergleiche angeforderte Dokumente mit dem Status deiner Uploads.', 'Sichere den aktuellen Stand. Eine echte Abgabe bestätigst du separat im Bewerbungsweg.'],
      result:'Offene Unterlagen und dein nächster Schritt',source:{url:due.sourceUrl,title:'Bestätigte Bewerbungsfrist',date:rule?.verifiedAt,verified:true},
      destination:'documents'};
  }
  return null;
}

/** One decision for Future and the existing daily allocator. Dates on phases are
 * planning windows only. Only checked programme deadlines can override study. */
export function admissionsPlan(data,today,{priorities,exam,minutes}) {
  const summary = getUniversityGoalSummary(data,today);
  const journey = normalizeJourney(data.universityGoals?.journey);
  const goal = summary.primary;
  if (!goal) return {summary,journey,phases:[],ideas:[],goal:null};
  const route = getUniversityGoalRoadmap(data,goal.id,today);
  const ideas = projectIdeas(goal,journey);
  const records = journey.records.filter(row=>sameStep(row,goal,row.key));
  const done = key => records.find(row=>row.key===key);
  const selectedOffer = OPPORTUNITIES.find(item=>item.id===journey.opportunityId);
  const { expired,checkFirst } = selectedOffer ? opportunityStatus(selectedOffer,today) : {};
  const item = selectedOffer && (!expired || done('opportunity-'+selectedOffer.id)) ? selectedOffer : null;
  const project = item ? opportunityAction(item) : ideas[0];
  if (item && checkFirst) {
    project.why = 'Prüfe zuerst beim Anbieter, ob du noch teilnehmen kannst. '+item.deadline;
    project.steps = [project.why, ...project.steps.slice(1)];
  }
  const academic = data.profile.schoolYear==='Graduated' ? null : academicAction(data,goal,priorities,exam,today);
  const steps = stepsForGoal(goal,journey,data,route);
  const year=goal.entryYear;
  const describe = (step,complete) => ({...step,goal,record:done(step.key),done:complete ?? !!done(step.key)});
  const linked = data.activities.filter(a=>goal.activityIds.includes(a.id));
  const hasEvidence = linked.some(a=>a.evidence?.some(e=>e.label && (e.role || a.responsibilities)));
  const interests = {key:'interests',title:'Was möchtest du im Studium ausprobieren?',type:'interests',minutes:5,
    why:'Deine Auswahl hilft dir, Studiengänge zu vergleichen und ein passendes Projekt zu finden.',
    steps:['Wähle bis zu drei Interessen.','Vergleiche sie mit den Pflichtmodulen deines Ziels.'],result:'Deine Studieninteressen'};
  const evidence = {key:'evidence',type:'evidence',title:'Einen eigenen Beitrag festhalten',minutes:10,name:project.name,
    why:'Ein echtes Ergebnis sagt mehr als eine Teilnahmebescheinigung. Eine Bewerbung braucht konkrete, ehrliche Beispiele.',
    steps:['Wähle eine echte Erfahrung.','Beschreibe deinen Beitrag und das Ergebnis.','Ergänze Zeit und einen Beleg, falls vorhanden.'],result:'Ein datierter Beitrag für deine Bewerbung'};
  const focus = {key:'focus',type:'focus',title:'Eine Erfahrung zum Vertiefen wählen',minutes:5,
    why:'Bleib bei einem Vorhaben, das zu deinem Studienziel passt. Ein zweites Zertifikat ohne eigenen Beitrag hat geringe Priorität.',
    steps:['Wähle einen Schwerpunkt für die nächste Woche.'],result:'Dein Schwerpunkt'};
  const phases = [
    phase('Studienwahl', 'Q1', 'Finde heraus, ob der Studienalltag zu dir passt.', 'Interessen gewählt und zwei Module verglichen.',[
      describe(interests,journey.interests.length>0),describe(steps.programme)]),
    phase('Zugang & Schule','Q1 – Q2','Kläre, welche Schul- und Sprachnachweise du brauchst.', 'Fächer geprüft, Lernschritt festgehalten und Testbedarf geklärt oder als Rückfrage notiert.',[
      describe(steps.eligibility), ...(academic?[describe(academic)]:[]), describe(steps.tests)]),
    phase('Ein eigenes Projekt','Q2 – Q3','Vertiefe eine Erfahrung, die dich wirklich interessiert.', 'Schwerpunkt gewählt, erster Schritt dokumentiert und ein eigener Beitrag belegt.',[
      describe(focus,!!journey.focus || !!item),describe(project),describe(evidence,hasEvidence)]),
    phase('Finanzierung & Plan B',`Bis ${year-1}`,'Vergleiche Kosten und halte einen zweiten Weg offen.', 'Jahreskosten geprüft und eine Alternative mit Entscheidungskriterium festgehalten.',[
      describe(steps.funding),describe(steps.alternative)]),
    phase('Bewerbung',`${year-1} – ${year}`,'Bereite deine Bewerbung vor und kontrolliere die tatsächliche Abgabe.', 'Bewerbungsweg, Unterlagen und Textbedarf geprüft. Eingang im Portal bestätigt.',[
      describe(steps.routeStep),describe(steps.documents),describe(steps.writing),describe(steps.submit)]),
    phase('Studienstart',String(year),'Vergleiche Zusagen und organisiere deinen Studienstart.', 'Zusage und abgeschlossene Einschreibung selbst bestätigt.',[
      describe(steps.offer),describe(steps.enrol)]),
  ];
  const all=phases.flatMap(p=>p.steps);
  const submitted=!!done('submit'), enrolled=!!done('enrol');
  const currentIndex=enrolled || submitted ? phases.length-1 : phases.findIndex(p=>!p.complete);
  const current=phases[currentIndex] || phases.at(-1);
  const due = deadlineAction(summary,journey);
  const openAction = current.steps.find(s=>!s.done);
  const requested = (item || journey.focus) && !done(project.key) ? project : null;
  const shortage = route.budget?.shortfall>0 && !done('alternative');
  const late = today.slice(0,4)>=String(year-1) && !done('route');
  const needsAcademic = academic?.priority && !data.tasks.some(t=>t.completed && t.subjectId===academic.subjectId && t.date===today);
  const reviewed = done('academic');
  const latestReview = records.filter(r=>r.key==='academic' || r.key.startsWith('review-'))
    .filter(r=>r.title===academic?.title).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const highRisk = needsAcademic && latestReview?.date!==today && (academic.exam?.days<=7 ||
    data.grades.some(g=>g.subjectId===academic.subjectId && g.date<=today &&
      (!latestReview || g.date>latestReview.date || days(latestReview.date,today)>=4)));
  const gap = goal.comparisons.find(r=>(r.evidence==='missing' || r.status==='improvement-needed') && !done('gap-'+r.id));
  const gapStep = gap && {key:'gap-'+gap.id,type:'requirement',kind:gap.kind,requirementId:gap.id,priority:true,
    title:`${gap.label} klären`,why:gap.explanation,minutes:10,
    steps:['Lies den genauen Wortlaut der Anforderung.','Frage die Hochschule, welche Nachweise oder Ersatzwege sie akzeptiert.','Notiere die Antwort und aktualisiere die Vorgabe.'],
    source:gap.sourceUrl ? {url:gap.sourceUrl,title:gap.label,text:gap.text,verified:gap.confirmed,date:gap.verifiedAt}:null,
    result:'Kontakt und offene Frage oder Antwort'};
  function recommend() {
    if (enrolled) return null;
    if (due) return due;
    if (submitted) return openAction;
    if (highRisk) return reviewed ? {...academic,key:'review-'+today+'-'+academic.subjectId} : academic;
    if (gapStep) return gapStep;
    if ((route.past || shortage) && !done('alternative')) return steps.alternative;
    if (late && !route.past) return steps.routeStep;
    if (requested) return requested;
    if (needsAcademic && done('fit') && !reviewed) return academic;
    return openAction;
  }
  const next = recommend();
  const chosen = next?.goal || goal;
  const action = next ? { ...next,goal:chosen,taskKey:keyFor(chosen,next.key),minutes:Math.min(next.minutes,Math.max(5,minutes)) } : null;
  if (action?.tags || action?.opportunity) {
    const progress = projectProgress(action,records);
    action.instructions=action.steps;
    action.why = progress.current;
    action.steps = [progress.current, ...progress.remaining];
  }
  const booked=journey.records.some(r=>r.date===today)
    || data.activities.some(a=>a.evidence?.some(e=>e.role && e.date===today))
    || data.tasks.some(t=>t.date===today && t.roadmapStepId?.startsWith('coach-') && (t.completed || t.skipped));
  const paused = minutes<5 || !!(exam && exam.days<=2 && !action?.urgent && !action?.subjectId);
  const upcoming = all.filter(s=>!s.done && s.key!==action?.key && (!submitted || ['offer','enrol'].includes(s.key))).slice(0,2);
  const horizons = [
    [route.horizons[0][0],route.horizons[0][1]],
    ['Dieses Jahr',route.horizons[1][1]],
    ['Diesen Monat',current.steps.filter(s=>!s.done).map(s=>s.title).join(' · ') || 'Studienbeginn vorbereiten'],
    ['Diese Woche',action?.result || 'Einführungswoche planen'],
    ['Heute',paused ? 'Kein zusätzlicher Block. Nutze das nächste freie Lernfenster.' : booked ? 'Dein Schritt für heute ist geschafft oder zurückgestellt.' : action?.steps[0] || 'Keine offene Aufgabe'],
  ];
  return {summary,journey,goal,route:{...route,horizons},current,currentIndex,phases,ideas,records,action,
    upcoming,paused,booked,minutes,expired,enrolled,submitted,hasEvidence,academic,project,interests};
}
