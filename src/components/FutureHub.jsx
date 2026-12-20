import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, FileText, GraduationCap, Landmark, Languages, UserRound, Wallet } from 'lucide-react';
import { Button, formatDate } from './UI.jsx';
import { getUniversityGoalSummary } from '../university-goals.js';
import { UC_ESTIMATE } from '../university-references.js';
import UniversityGoals, { GoalDialogs, presetLabel } from './UniversityGoals.jsx';
import TestJourney from './TestJourney.jsx';
import Profile from './Profile.jsx';
import Plan from './Plan.jsx';
import GoalRoadmap from './GoalRoadmap.jsx';
import './growth-hubs.css';
import './future.css';

const TITLES = { goals: 'Studienziele', tests: 'IELTS & SAT', roadmap: 'Bewerbungsweg', activities: 'Erfahrungen & Projekte', profile: 'Dein Profil', settings: 'Einstellungen', universities: 'Gespeicherte Hochschulen' };
const amount = value => value.toLocaleString('de-DE');

function Destination({ goals, goal, onSelect, onOpen }) {
  const checked = goal?.comparisons.filter(item => item.confirmed).length;
  return <section className="journey-destination" aria-label="Studienziel">
    <div><GraduationCap size={19}/>{goal ? [goal.country === 'Germany' ? 'Deutschland' : goal.country, 'Studienbeginn ' + goal.entryYear].join(' · ') : 'Dein Studienziel'}</div>
    <h2><span>{goal ? presetLabel(goal) : 'Wohin möchtest du?'}</span>
      {goals.length > 1 && <><ChevronDown size={25} aria-hidden="true"/>
        <select aria-label="Studienziel anzeigen" value={goal.id} onChange={event => onSelect(event.target.value)}>
          {goals.map(item => <option key={item.id} value={item.id}>{item.label} · {item.entryYear}</option>)}
        </select></>}
    </h2>
    <p>{goal ? goal.programme : 'Vergleiche Studiengänge und plane deine Bewerbung.'}</p>
    <button onClick={onOpen}>{goal ? checked + ' von ' + goal.comparisons.length + ' Vorgaben geprüft' : 'Studienziel wählen'} <ArrowRight size={17}/></button>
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

function Overview({ data, today, onChange, onLearn, onApplyAbiturTarget, open, selected, onSelect }) {
  const [modal, setModal] = useState(null);
  const overall = getUniversityGoalSummary(data, today);
  const goal = overall.goals.find(item => item.id === selected) || overall.primary;
  const summary = goal ? getUniversityGoalSummary({ ...data, universityGoals: { ...data.universityGoals, goals: [goal] } }, today) : overall;
  const { budget, nextAction } = summary;
  const deadline = summary.deadlines?.filter(item => item.daysUntil >= 0).sort((a,b) => a.daysUntil - b.daysUntil)[0];
  const expired = !deadline && summary.deadlines?.length > 0;
  const urgency = deadline && deadline.daysUntil <= 7;
  const showGoal = () => goal ? setModal({ type: 'detail', goalId: goal.id }) : open('goals');
  const review = item => item ? setModal({ type: 'requirement', goalId: goal.id, requirementId: item.id }) : showGoal();
  const focus = goal?.comparisons.find(item => item.id === nextAction.requirementId) || goal?.comparisons.find(item => !item.confirmed);
  const academic = nextAction.type === 'academic' && onLearn;
  const pending = goal?.documents.find(item => !item.ready);
  const linked = data.activities.filter(activity => goal?.activityIds.includes(activity.id));
  const openPortfolio = () => setModal({ type: 'detail', goalId: goal.id, portfolio: true });
  const ready = goal && !pending && goal.comparisons.length > 0 && goal.comparisons.every(item =>
    item.confirmed && (item.evidence === 'ready' || item.status === 'met' || item.status === 'not-applicable'));
  const upcoming = deadline && formatDate(deadline.date, { day: 'numeric', month: 'long', year: 'numeric' });
  return <>
    <header className="ns-heading">
      <div><h1>Zukunft</h1></div>
      <button className="text-button" data-testid="future-goals" onClick={() => open('goals')}><Landmark size={17}/>Studienziele <span>({overall.goals.length})</span></button>
    </header>
    <Destination goals={overall.goals} goal={goal} onSelect={onSelect} onOpen={showGoal}/>
    {goal && <div className="journey-columns">
      <section className="journey-focus" aria-labelledby="future-step">
        <div className="journey-current" id="future-step">Nächster Schritt{!urgency && <span><Clock3 size={15}/> {nextAction.minutes} Min.</span>}</div>
        <h2>{urgency ? 'Unterlagen bis ' + upcoming + ' prüfen' : nextAction.title}</h2>
        <p>{urgency ? pending ? 'Noch offen ist „' + pending.title + '“. Prüfe auch das Bewerbungsportal.' : 'Gleiche die Unterlagen mit der offiziellen Liste ab und prüfe das Bewerbungsportal.' : nextAction.why}</p>
        <Button data-testid="future-next" onClick={urgency ? openPortfolio : academic ? () => onLearn(nextAction.subjectId) : () => review(focus)}>
          {urgency ? 'Unterlagen öffnen' : academic ? 'Fach üben' : focus?.kind === 'subject' ? 'Fachvorgabe prüfen' : 'Vorgaben prüfen'}<ArrowRight size={17}/>
        </Button>
        <button className="journey-roadmap" data-testid="future-roadmap" onClick={() => open('roadmap')}>
          <span>Bewerbungsweg <ChevronRight size={17}/></span>
          <span className="journey-line" aria-hidden="true"><Check size={18}/>{ready ? <Check size={18}/> : <i className="is-current"/>}<i className={ready ? 'is-current' : ''}/></span>
          <span className="journey-stations"><span>Ziel erfasst</span><span aria-current={ready ? undefined : 'step'}>Nachweise</span><span aria-current={ready ? 'step' : undefined}>Einreichung</span></span>
        </button>
      </section>
      <section className="journey-checks" aria-label="Bewerbung vorbereiten">
        {budget && <Funding budget={budget} onBudget={() => setModal({ type: 'budget' })} onGoal={() => setModal({ type: 'goal', goalId: goal.id })}/>}
        <Signal icon={CalendarDays} title="Bewerbungsfrist" warning={expired || urgency}
          action={deadline ? 'Frist ansehen' : 'Frist prüfen'}
          onClick={() => review(goal.comparisons.find(item => item.kind === 'deadline' && (deadline ? item.deadlineDate === deadline.date && item.confirmed : !item.confirmed)))}>
          {deadline ? upcoming + ' · ' + (deadline.daysUntil ? 'noch ' + deadline.daysUntil + (deadline.daysUntil === 1 ? ' Tag' : ' Tage') : 'heute') :
            expired ? 'Die erfasste Frist ist verstrichen. Prüfe das nächste Verfahren.' : 'Für ' + goal.entryYear + ' ist noch keine Frist bestätigt.'}
        </Signal>
        <Signal icon={FileText} title="Unterlagen" action={goal.documents.length ? 'Liste öffnen' : 'Liste anlegen'} onClick={openPortfolio}>
          {goal.documents.length ? goal.documents.filter(item => item.ready).length + ' von ' + goal.documents.length + ' bereit.' + (pending ? ' Offen ist „' + pending.title + '“.' : '') : 'Halte fest, welche Zeugnisse und Texte du brauchst.'}
        </Signal>
      </section>
    </div>}
    <section className="journey-profile">
      <div className="journey-profile-heading"><h2>Dein Profil</h2><button className="text-button" onClick={() => open('profile')}>Mein Profil <ChevronRight size={17}/></button></div>
      <div className="journey-profile-grid">
        <Signal icon={Languages} title="Sprachnachweise" action="IELTS & SAT" onClick={() => open('tests')}>
          {goal?.comparisons.find(item => item.kind === 'english' && item.confirmed)?.statusLabel || 'Prüfe, welche Tests du für dein Ziel brauchst.'}
        </Signal>
        <Signal icon={UserRound} title="Engagement" action="Erfahrungen & Projekte" onClick={() => open('activities')}>
          {linked.length ? linked.length + ' von ' + data.activities.length + ' Erfahrungen diesem Ziel zugeordnet.' : data.activities.length ? 'Wähle passende Erfahrungen aus deinem Profil aus.' : 'Dokumentiere deinen Beitrag zu einem Projekt oder Praktikum.'}
        </Signal>
      </div>
      {data.universities.length > 0 && <button className="text-button" onClick={() => open('universities')}>{data.universities.length} gespeicherte Hochschulen <ChevronRight size={15}/></button>}
    </section>
    <GoalDialogs {...{ data, today, onChange, onLearn, onApplyAbiturTarget, modal, setModal }}/>
  </>;
}

export default function FutureHub({ data, today, onChange, notify, initialView='overview', initialSection='Goals', initialTest='sat', onLearn, onApplyAbiturTarget, onPractice, onSelectDay, onOpenTask, onOpenProfile, onOpenProgress, onOpenSchoolImport, onOpenSchedule, onRestartSetup, onExport, onImport, initialPathway }) {
  const [view,setView]=useState(initialView);
  useEffect(()=>setView(initialView),[initialView,initialSection,initialTest]);
  const [selected, onSelect] = useState('');
  const profileProps={data,today,onChange,notify,onOpenProfile,onOpenProgress,onOpenSchoolImport,onOpenSchedule,onRestartSetup,onExport,onImport,embedded:true};
  const open=next=>{setView(next);window.scrollTo({top:0,behavior:'instant'});};
  return <div className="growth-hub future-hub">
    {view === 'overview' ? <Overview {...{ data, today, onChange, onLearn, onApplyAbiturTarget, open, selected, onSelect }}/> :
    <><header className="ns-heading"><div><button className="text-button" onClick={() => open('overview')}><ArrowLeft size={16}/>Zukunft</button><h1>{TITLES[view] || 'Dein Profil'}</h1></div></header>
      {view==='goals'&&<UniversityGoals embedded data={data} today={today} onChange={onChange} notify={notify} onLearn={onLearn} onApplyAbiturTarget={onApplyAbiturTarget}/>}
      {view==='tests'&&<TestJourney embedded data={data} today={today} onChange={onChange} onPractice={onPractice} initialTest={initialTest}/>}
      {view==='roadmap'&&<><GoalRoadmap data={data} today={today} selectedGoal={selected} onSelect={onSelect} onGoals={()=>open('goals')}/><details className="product-details"><summary>Allgemeine Planung für USA & Deutschland</summary><Plan embedded data={data} today={today} onChange={onChange} notify={notify} initialView="roadmap" initialPathway={initialPathway} onSelectDay={onSelectDay} onOpenTask={onOpenTask} onOpenProfile={onOpenProfile}/></details></>}
      {['activities','profile','settings','universities'].includes(view)&&<Profile {...profileProps} key={`${view}-${initialSection}`} initialSection={view==='activities'?'Activities':view==='settings'?'Settings':view==='universities'?'Universities':initialSection}/>}
    </>}
  </div>;
}
