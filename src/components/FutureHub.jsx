import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpenCheck, CalendarDays, Compass, FolderOpen, Lightbulb, Map, ChevronDown, ChevronRight, Clock3, FileText, GraduationCap, Landmark, Languages, UserRound, Wallet } from 'lucide-react';
import { Button, formatDate } from './UI.jsx';
import { changeJourney, saveJourneyStep, sameStep } from '../university-goals.js';
import { getAdmissionsCoach, toggleTask } from '../coach.js';
import { finishStudy } from '../study.js';
import { opportunityAction, keyFor } from '../admissions.js';
import { findActivity, recordActivity } from '../activity-journal.js';
import AdmissionsGuide, { Ideas } from './AdmissionsGuide.jsx';
import ActivityJournal, { ActivityEntry } from './ActivityJournal.jsx';
import OpportunityFinder from './OpportunityFinder.jsx';
import { UC_ESTIMATE } from '../university-references.js';
import UniversityGoals, { GoalDialogs, presetLabel } from './UniversityGoals.jsx';
import TestJourney from './TestJourney.jsx';
import Profile from './Profile.jsx';
import Plan from './Plan.jsx';
import GoalRoadmap from './GoalRoadmap.jsx';
import './growth-hubs.css';
import './future.css';

const TITLES = { overview:'Zukunft', funds:'Vorgaben & Kosten', finder:'Chancen finden', ideas:'Projektideen', journal:'Meine Nachweise', goals: 'Studienziele', tests: 'IELTS & SAT', roadmap: 'Bewerbungsweg', activities: 'Erfahrungen & Projekte', profile: 'Dein Profil', settings: 'Einstellungen', universities: 'Gespeicherte Hochschulen' };
const amount = value => value.toLocaleString('de-DE');

function Destination({ plan, onSelect, onOpen }) {
  const {goal, summary:{goals},current,currentIndex,phases} = plan;
  return <section className="journey-destination" aria-label="Studienziel">
    <div><GraduationCap size={19}/>{goal ? [goal.country === 'Germany' ? 'Deutschland' : goal.country, 'Studienbeginn ' + goal.entryYear].join(' · ') : 'Dein Studienziel'}</div>
    <h2><span>{goal ? presetLabel(goal) : 'Wohin möchtest du?'}</span>
      {goals.length > 1 && <><ChevronDown size={25} aria-hidden="true"/>
        <select aria-label="Studienziel anzeigen" value={goal.id} onChange={event => onSelect(event.target.value)}>
          {goals.map(item => <option key={item.id} value={item.id}>{item.label} · {item.entryYear}</option>)}
        </select></>}
    </h2>
    <p>{goal ? goal.programme : 'Vergleiche Studiengänge und plane deine Bewerbung.'}</p>
    <button onClick={onOpen} data-testid="future-roadmap">
      {goal && <span className="coach-track" aria-hidden="true">{phases.map((p,i)=><i key={i} className={p.complete || currentIndex===i?'on':''}/>)}</span>}
      {!goal ? 'Studienziel wählen' : plan.enrolled ? 'Eingeschrieben' : 'Etappe '+(currentIndex+1)+' von '+phases.length+' · '+current.name} <ChevronRight size={16}/>
    </button>
  </section>;
}

function Signal({ icon: Icon, title, action, onClick, warning, children }) {
  return <div className="journey-signal">
    <Icon size={20} aria-hidden="true" className={warning ? 'is-warning' : ''}/>
    <div><h3>{title}</h3><p>{children}</p><button className="text-button" onClick={onClick}>{action} <ArrowRight size={15}/></button></div>
  </div>;
}

function Funding({ budget, onBudget, onGoal }) {
  const cost = budget.netEUR == null ? null : amount(budget.netEUR) + ' €';
  return <Signal icon={Wallet} title={budget.shortfall ? 'Finanzierungslücke' : 'Jahresbudget'} warning={budget.shortfall > 0}
    action={budget.netUSD == null ? 'Kosten eintragen' : !budget.usdPerEUR ? 'Wechselkurs einsetzen' : 'Budget bearbeiten'}
    onClick={budget.netUSD == null ? onGoal : onBudget}>
    {cost ? `Im Szenario ${cost} bei ${amount(budget.annualEUR)} € Budget.${budget.shortfall ? ' Es fehlen ' + amount(budget.shortfall) + ' €.' : ''}` :
      `Dein Limit liegt bei ${amount(budget.annualEUR)} €. ${budget.netUSD == null ? 'Die Jahreskosten fehlen.' : budget.reference ? 'Für Nonresidents auf dem Campus rechnet die UC ' + UC_ESTIMATE.year + ' mit ' + amount(budget.annualUSD) + ' USD.' : 'Nach Förderung sind ' + amount(budget.netUSD) + ' USD eingeplant.'}`}
  </Signal>;
}

function Requirements({plan, setModal, open}) {
  const {goal,route,summary} = plan;
  const deadline=summary.deadlines.filter(row=>row.goalId===goal.id && row.daysUntil>=0).sort((a,b)=>a.daysUntil-b.daysUntil)[0];
  const edit=(type, options={})=>setModal({type,goalId:goal.id,...options});
  const review=req=>req ? edit('requirement',{requirementId:req.id}) : edit('detail');
  return <section className="coach-requirements stack">
    <h2>{goal.label} · {goal.entryYear}</h2>
    <p>Maßgeblich sind die offiziellen Regeln deines Studiengangs für dein Startjahr. Frühere Angaben geben dir Orientierung.</p>
    <div className="journey-checks">
      <Signal icon={CalendarDays} title="Bewerbungsfrist" warning={route.past || deadline?.daysUntil<=7}
        action="Frist prüfen" onClick={()=>review(goal.comparisons.find(item=>item.kind==='deadline' && (!deadline || deadline.date===item.deadlineDate)))}>
        {deadline ? formatDate(deadline.date,{day:'numeric',month:'long',year:'numeric'}) : route.past ? 'Die erfasste Frist ist verstrichen. Prüfe das nächste Verfahren.' : 'Für '+goal.entryYear+' noch offen.'}
      </Signal>
      {route.budget && <Funding budget={route.budget} onBudget={()=>edit('budget')} onGoal={()=>edit('goal')}/>}
      <Signal icon={FileText} title="Unterlagen" action="Liste öffnen" onClick={()=>edit('detail',{portfolio:true})}>
        {goal.documents.length ? goal.documents.filter(d=>d.ready).length+' von '+goal.documents.length+' bereit.' : 'Welche Dokumente musst du einreichen?'}
      </Signal>
    </div>
    <Button onClick={()=>edit('detail')}>Quellen und Vorgaben prüfen <ArrowRight size={16}/></Button>
    {route.stages.map(stage=><details className="product-details" key={stage.id}>
      <summary>{stage.title} · {stage.checked}/{stage.total} geprüft</summary>
      <div className="coach-list">{stage.requirements.map(req=><button key={req.id} onClick={()=>review(req)}><span>{req.label}<small>{req.statusLabel}{req.evidence==='missing'?' · Nachweis fehlt':''}</small></span><ChevronRight size={16}/></button>)}</div>
    </details>)}
    <button className="text-button" onClick={()=>open('goals')}>Studienziele vergleichen <ArrowRight size={16}/></button>
  </section>;
}

function Overview({data,plan,open,show,onSelect,onOpenSchedule}) {
  const {goal,summary,action,upcoming,booked,paused} = plan;
  const links = [
    ...(goal ? [['finder',Compass],['ideas',Lightbulb],['funds',BookOpenCheck]] : []),
    ['journal',FolderOpen],['tests',Languages],['profile',UserRound,'Mein Profil'],
    ...(data.universities.length ? [['universities',Landmark]] : []),
  ];
  return <>
    <header className="ns-heading">
      <div><h1>Zukunft</h1></div>
      <button className="text-button" data-testid="future-goals" onClick={()=>open('goals')}><Landmark size={17}/>Studienziele <span>({summary.goals.length})</span></button>
    </header>
    <Destination plan={plan} onSelect={onSelect} onOpen={()=>open(goal?'roadmap':'goals')}/>
    {goal && <div className="journey-columns">
      <section className="journey-focus" aria-labelledby="future-step">
        {action ? <>
          <div className="journey-current" id="future-step">{action.urgent ? 'Frist beachten' : paused ? 'Im nächsten Lernfenster' : booked ? 'Als Nächstes' : 'Dein nächster Schritt'}<span><Clock3 size={15}/>{action.minutes} Min.</span></div>
          <h2>{action.title}</h2>
          <p>{paused && !action.urgent ? 'Heute hat dein Lernplan Vorrang. Dieser Schritt kann warten.' : action.why}</p>
          <Button data-testid="future-next" onClick={()=>show(action)}>
            {action.type==='interests' ? 'Interessen wählen' : action.type==='focus' ? 'Ideen ansehen' : action.type==='evidence' ? 'Beitrag festhalten' : 'Schritt ansehen'} <ArrowRight size={17}/>
          </Button>
          {paused && <button className="text-button" onClick={onOpenSchedule}>Lernzeiten ansehen</button>}
        </> : <><h2 id="future-step">Dein Studienstart</h2><p>Die Einschreibung ist als erledigt gespeichert. Schau in deinen Notizen nach dem Termin für die Einführung.</p></>}
      </section>
      <section className="coach-upcoming">
        <button className="coach-route" onClick={()=>open('roadmap')}><Map size={19}/>Bewerbungsweg <ChevronRight size={17}/></button>
        {upcoming.map(step=><button key={step.key} onClick={()=>show(step)}><i/>{step.title}</button>)}
      </section>
    </div>}
    <nav className="coach-nav" aria-label="Werkzeuge für dein Studium">
      {links.map(([key,Icon,title])=><button key={key} onClick={()=>open(key)}><Icon size={19}/>{title || TITLES[key]}<ChevronRight size={16}/></button>)}
    </nav>
  </>;
}

export default function FutureHub({ data, today, onChange, notify, initialView='overview', initialSection='Goals', initialTest='sat', onLearn, onApplyAbiturTarget, onPractice, onSelectDay, onOpenTask, onOpenProfile, onOpenProgress, onOpenSchoolImport, onOpenSchedule, onRestartSetup, onExport, onImport, initialPathway }) {
  const profileProps={data,today,onChange,notify,onOpenProfile,onOpenProgress,onOpenSchoolImport,onOpenSchedule,onRestartSetup,onExport,onImport,embedded:true};
  const [path,setPath] = useState(initialView==='overview' || initialView.startsWith('coach-') ? ['overview'] : ['overview',initialView]);
  const [modal,setModal] = useState(null);
  const plan=React.useMemo(()=>getAdmissionsCoach(data,today),[data,today]);
  const {goal,journey} = plan;
  const view=path.at(-1);
  function open(next) {
    setModal(null);
    setPath(prev=>prev.includes(next) ? prev.slice(0,prev.indexOf(next)+1) : [...prev,next]);
    window.scrollTo({top:0,behavior:'instant'});
  }
  const patch=changes=>onChange(current=>changeJourney(current,changes));
  const onSelect=selectedId=>patch({selectedId});
  function record(step) {
    const target=step.type==='evidence' ? plan.project : step;
    setModal({type:'entry',name:target.name,step:target});
  }
  function show(step) {
    if (!step) return;
    if (step.type==='focus') return open('ideas');
    if (step.type==='evidence') return step.done ? open('journal') : record(step);
    const target=step.goal || goal;
    const saved=journey.records.find(row=>sameStep(row,target,step.key));
    setModal({type:'guide',step:{...step,goal:target,record:saved}});
  }
  useEffect(()=>{
    if (initialView.startsWith('coach-')) {
      if (initialView===plan.action?.taskKey) show(plan.action);
      else open('roadmap');
    }
  },[]);
  function save(next,step,note,changes={},checkpoint) {
    const target=step.goal || goal;
    let updated=saveJourneyStep(changeJourney(next,changes),target,checkpoint || step,today,note);
    const task=next.tasks.find(t=>t.date===today && !t.completed && !t.skipped &&
      (t.roadmapStepId===keyFor(target,step.key) || ((step.tags || step.opportunity) && t.roadmapStepId===keyFor(target,'evidence'))));
    if (task && note!=null) {
      const now=new Date();
      if (updated.study?.active?.taskId===task.id) updated=finishStudy(updated,now);
      updated=toggleTask(updated,task.id,now);
    }
    onChange(updated);
    setModal(null);
    if (view!=='roadmap' || step.tags || step.opportunity) open('overview');
    notify?.(note==null ? 'Schritt wieder geöffnet.' : 'Gespeichert. Dein Bewerbungsweg ist aktualisiert.');
  }
  function log(entry) {
    const next=recordActivity(data,goal?.id,entry);
    const step=modal.step || (journey.focus || journey.opportunityId ? plan.project : null);
    if (step && goal && !plan.records.some(r=>r.key===step.key) && (step.name===entry.name || findActivity(data.activities,step.name)?.id===entry.activityId))
      return save(next,step,entry.outcome,step.tags?{focus:step.key,opportunityId:''}:{});
    onChange(next);
    open('journal');
    notify?.('Beitrag gespeichert.');
  }
  function go(destination) {
    const {step}=modal;
    const goalId=step.goal.id;
    if (destination==='requirement') return setModal({type:'requirement',goalId,requirementId:step.requirementId});
    if (destination==='documents') return setModal({type:'detail',goalId,portfolio:true});
    if (destination==='focus') {
      patch({focus:step.key,opportunityId:''});
      notify?.('Dein Schwerpunkt ist gespeichert.');
      return open('overview');
    }
    open(destination);
  }
  const close=()=>setModal(null);
  return <div className="growth-hub future-hub">
    {view==='overview' ? <Overview {...{data,plan,open,show,onSelect,onOpenSchedule}}/> : <>
      <header className="ns-heading"><div><button className="text-button" onClick={()=>open(path.at(-2))}><ArrowLeft size={16}/>{TITLES[path.at(-2)]}</button><h1>{TITLES[view]}</h1></div></header>
      {view==='finder' && <>
        {plan.expired && <p>Die Frist oder der Termin deiner Auswahl ist vorbei. Prüfe eine neue Runde.</p>}
        <OpportunityFinder {...{data,today,goal,journey}} onChoose={item=>{
          patch({opportunityId:item?.id || '',focus:''});
          if (item) show(opportunityAction(item));
        }} onRecord={item=>record(opportunityAction(item))}/>
      </>}
      {view==='ideas' && goal && <Ideas {...{plan,show,open}}/>}
      {view==='funds' && goal && <Requirements {...{plan,setModal,open}}/>}
      {view==='journal' && <ActivityJournal {...{data,today,goal}} onAdd={name=>setModal({type:'entry',name})} onEdit={()=>open('activities')}/>}
      {view==='goals'&&<UniversityGoals embedded data={data} today={today} onChange={onChange} notify={notify} onLearn={onLearn} onApplyAbiturTarget={onApplyAbiturTarget} onChooseGoal={id=>{onSelect(id);open('overview');}}/>}
      {view==='tests'&&<TestJourney embedded data={data} today={today} onChange={onChange} onPractice={onPractice} initialTest={initialTest}/>}
      {view==='roadmap'&&<><GoalRoadmap key={goal?.id+plan.currentIndex} plan={plan} open={open} show={show} onSelect={onSelect} onGoals={()=>open('goals')}/><details className="product-details"><summary>Allgemeine Planung für USA & Deutschland</summary><Plan embedded data={data} today={today} onChange={onChange} notify={notify} initialView="roadmap" initialPathway={initialPathway} onSelectDay={onSelectDay} onOpenTask={onOpenTask} onOpenProfile={onOpenProfile}/></details></>}
      {['activities','profile','settings','universities'].includes(view)&&<Profile {...profileProps} key={`${view}-${initialSection}`} initialSection={view==='activities'?'Activities':view==='settings'?'Settings':view==='universities'?'Universities':initialSection}/>}
    </>}
    {modal?.type==='guide' ? <AdmissionsGuide plan={plan} step={modal.step} onSave={(note,changes,checkpoint)=>save(data,modal.step,note,changes,checkpoint)} onClose={close} {...{go,record,onLearn}}/> :
      modal?.type==='entry' ? <ActivityEntry {...{data,today,goal}} initialName={modal.name} onSave={log} onClose={close}/> :
      <GoalDialogs {...{data,today,onChange,onLearn,onApplyAbiturTarget,modal,setModal}}/>}
  </div>;
}
