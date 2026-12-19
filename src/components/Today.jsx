import React, { useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, GraduationCap, Play, Plus, SlidersHorizontal, Target, X } from 'lucide-react';
import { getSubjectPriorities } from '../recommendations.js';
import { getUpcomingEvents } from '../events.js';
import { subjectLabel, categoryLabel, pointLabel, taskLabel } from '../i18n.js';
import { Modal, formatDate, formatMinutes } from './UI.jsx';
import ExamRecovery from './ExamRecovery.jsx';
import { getExamReflection } from '../recovery.js';
import { abiturStatus, examFocus } from '../strategy.js';
import { getUniversityGoalSummary, getUniversityGoalDeadlines } from '../university-goals.js';
import './today.css';

const dayDistance = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const countdown = days => days === 0 ? 'Heute' : days === 1 ? 'Morgen' : `In ${days} Tagen`;

function taskPresentation(data, task) {
  const subject = data.subjects.find(item => item.id === task.subjectId);
  const test = task.ieltsSkill || /ielts/i.test(task.title) ? 'IELTS' : task.satSkill || /\bsat\b/i.test(task.title) ? 'SAT' : '';
  const label = test || (subject ? subjectLabel(subject) : categoryLabel(task.category));
  if (task.origin === 'custom') return { title: task.title, label };
  const title = taskLabel(task);
  const short = title.startsWith(label + ': ') ? title.slice(label.length + 2) : title;
  return { label, title: short.charAt(0).toLocaleUpperCase('de-DE') + short.slice(1) };
}

function scoreHint(focus) {
  const { required } = focus;
  if (required.status === 'already-met') return 'Fachziel im Modell erreicht';
  if (required.status === 'impossible') return 'Fachziel rechnerisch nicht erreichbar';
  if (required.minimumWholePoints == null) return 'Mindestpunktzahl offen';
  return required.mean
    ? `Ø ${required.requiredScore.toLocaleString('de-DE',{maximumFractionDigits:4})} P. für das Fachziel`
    : `Mindestens ${required.minimumWholePoints} P. für das Fachziel`;
}

function TaskLine({ data, task, preview, onComplete, onOpenTask }) {
  const { title, label } = taskPresentation(data, task);
  return <article className={`coach-task ${task.completed ? 'is-complete' : ''}`} data-roadmap-id={task.roadmapItemId || undefined}>
    <button className="day-check" aria-label={`${task.completed ? 'Abschluss rückgängig' : 'Aufgabe abschließen'}: ${task.title}`} aria-pressed={task.completed} disabled={preview} onClick={() => onComplete(task)}>
      <span>{task.completed && <Check size={15}/>}</span>
    </button>
    <button className="coach-task-open" aria-label={`Lernaufgabe öffnen: ${task.title}`} onClick={() => onOpenTask(task)}>
      <span><strong>{title}</strong><small>{label} · {task.minutes} Min.</small></span><ChevronRight size={17}/>
    </button>
  </article>;
}

function Signal({ icon: Icon, label, title, children, onClick }) {
  return <button className="day-signal" onClick={onClick}>
    <span className="signal-icon"><Icon size={20} strokeWidth={1.7}/></span>
    <span className="signal-info"><small>{label}</small><strong>{title}</strong>{children && <span>{children}</span>}</span>
    <ChevronRight size={17}/>
  </button>;
}

export default function Today({ data, today, date, plan, onChange, onOpenTask, onComplete, onTime, onAdd, onPlan, onExam, onProgress, onChooseDay, onFuture, onSetup, onDismissSetup }) {
  const [reflectionExamId, setReflectionExamId] = useState('');
  const history = plan.isHistory || date < today, preview = date > today;
  const tasks = plan.tasks || [];
  const completed = tasks.filter(task => task.completed);
  const pending = tasks.filter(task => !task.completed);
  const primary = !history && pending[0];
  const skipped = data.tasks.filter(task => task.date === date && task.skipped);
  const priorities = getSubjectPriorities(data, date);
  const priority = priorities.find(item => item.subjectId === primary?.subjectId) || priorities[0];
  const grade = primary && primary.subjectId === priority?.subjectId && priority?.current != null ? priority : null;
  const confirmed = grade && data.hessen?.semesterResults?.some(result => result.subjectId === grade.subjectId && result.semester === data.profile.schoolYear && result.status === 'confirmed' && result.points != null);
  const university = getUniversityGoalSummary(data, date);
  const focus = !history && examFocus(data, date);
  const focusSubject = focus && subjectLabel(data.subjects.find(item => item.id === focus.exam.subjectId));
  const nextEvent = [...getUpcomingEvents(data, date), ...getUniversityGoalDeadlines(data,date)]
    .filter(event => event.date >= date && event.status !== 'completed').sort((a,b)=>a.date.localeCompare(b.date))[0];
  const nextSubject = nextEvent && data.subjects.find(subject => subject.id === nextEvent.subjectId);
  const recentExam = [...data.exams].filter(exam => exam.date <= today && dayDistance(exam.date, today) <= 14 && !getExamReflection(data, exam.id)?.mood).sort((a,b) => b.date.localeCompare(a.date))[0];
  const reflectionExam = data.exams.find(exam => exam.id === reflectionExamId);
  const view = primary && taskPresentation(data, primary);
  const renderTask = task => <TaskLine key={task.id} {...{ data, task, preview, onComplete, onOpenTask }}/>;
  const rest = history ? tasks.slice(3) : [...pending.slice(3), ...completed];
  const [abiTitle, ...abiDetail] = history ? [] : abiturStatus(data,date).split(' · ');

  return <section className="action-home" aria-label="Dein Tagesplan">
    <header className="ns-heading">
      <h1>{history ? 'Rückblick' : preview ? 'Vorschau' : 'Heute'}</h1>
      <button className="day-date" aria-label="Wochenplan öffnen" onClick={() => onPlan('week')}>
        {formatDate(date,{weekday:'long',day:'numeric',month:'long'})}<ChevronDown size={16}/>
      </button>
    </header>
    {date !== today && <button className="text-button" onClick={() => onChooseDay(today)}>Zurück zu heute <ArrowRight size={14}/></button>}
    <div className="day-layout">
      <section className="next-action" aria-label="Dein wichtigster nächster Schritt">
        {primary ? <>
          <div className="action-subject"><BookOpen size={17}/><span>{view.label}</span><span>{primary.minutes} Min.</span></div>
          <h2>{view.title}</h2>
          {grade ? <button className="action-why" onClick={() => onProgress(grade.subjectId)}>
            {confirmed ? 'Bestätigt' : 'Schätzung'} {pointLabel(grade.current)} P.{grade.target != null && ` · Ziel ${pointLabel(grade.target)} P.`}<ChevronRight size={15}/>
          </button> : primary.examId && primary.examId === focus?.exam.id && <p className="action-why">{countdown(focus.days)} · Übungsziel {focus.realistic} P.</p>}
          <button className="action-start" onClick={() => onOpenTask(primary)} aria-label={`Lernaufgabe öffnen: ${primary.title}`}>
            <Play size={15} fill="currentColor"/>{preview ? 'Ansehen' : 'Jetzt starten'}
          </button>
        </> : <>
          <div className="action-subject"><Check size={17}/>{completed.length} von {tasks.length} erledigt</div>
          <h2>{history ? 'Dein gespeicherter Tag' : !tasks.length ? 'Zeit für dich.' : 'Alles geschafft.'}</h2>
          {!history && <button className="action-start" onClick={onTime}><Clock3 size={16}/> Lernzeit anpassen</button>}
        </>}
      </section>
      {!history && <section className="strategy-rows" aria-label="Prüfungsfokus und Ziele">
        <Signal icon={CalendarDays} label={focus ? `Prüfung · ${countdown(focus.days)}` : 'Nächste Prüfung'}
          title={focus ? `${focusSubject} · Ziel ${focus.realistic} P.` : 'Prüfung eintragen'} onClick={() => onExam(focus ? focus.exam.id : null)}>
          {focus && scoreHint(focus)}{focus?.risk && ' · Unterkursrisiko'}
        </Signal>
        <Signal icon={Target} label={`Abitur ${data.profile.graduationYear}`} title={abiTitle} onClick={() => onPlan('abitur')}>{abiDetail.join(' · ')}</Signal>
        {nextEvent && (!focus || nextEvent.source !== 'exam' || nextEvent.sourceId !== focus.exam.id) &&
          <Signal icon={Clock3} label={`${nextEvent.source === 'exam' ? 'Nächste Klausur' : 'Termin'} · ${formatDate(nextEvent.date)}`}
            title={nextSubject ? subjectLabel(nextSubject) : nextEvent.title} onClick={() => nextEvent.source === 'university' ? onFuture('goals') : nextEvent.source === 'exam' ? onExam(nextEvent.sourceId) : onPlan('events')}/>}
      </section>}
      <section className="home-agenda" aria-label="Deine weiteren Prioritäten">
        <div className="agenda-heading">
          <h2>{history ? 'Verlauf' : primary && pending.length > 1 ? 'Danach' : 'Tagesplan'}</h2>
          <span>{completed.length} / {tasks.length} erledigt</span>
          <button className="icon-button" aria-label="Eigene Aufgabe" onClick={onAdd}><Plus size={19}/></button>
        </div>
        <div className="daily-tasks" data-testid="daily-tasks">{(history ? tasks.slice(0,3) : pending.slice(1,3)).map(renderTask)}</div>
        {!history && pending.length === 1 && <p className="muted">Das ist deine letzte Aufgabe.</p>}
        <details className="full-day">
          <summary>Tagesplan &amp; Verlauf <ChevronDown size={15}/></summary>
          {rest.map(renderTask)}
          {primary && <button className="text-button" disabled={preview} onClick={() => onComplete(primary)}>Wichtigsten Schritt als erledigt markieren <Check size={15}/></button>}
          {priority && <button className="text-button" onClick={() => onProgress(priority.subjectId)}>{subjectLabel(data.subjects.find(subject => subject.id === priority.subjectId))} · Ziel berechnen <ChevronRight size={14}/></button>}
          <button className="text-button" onClick={() => onPlan('progress')}>Wochenrückblick <ChevronRight size={14}/></button>
          {recentExam && onChange && <button className="text-button" onClick={() => setReflectionExamId(recentExam.id)}>Klausur nachbesprechen <ArrowRight size={14}/></button>}
          {plan.adjustment && <p className="field-help">{plan.adjustment}</p>}
          {skipped.length > 0 && <details><summary>Für später gespeichert ({skipped.length})</summary>{skipped.map(task => <button className="saved-task-row" key={task.id} onClick={() => onOpenTask(task)}>{task.title}<ChevronRight size={15}/></button>)}</details>}
        </details>
        <button className="day-time" onClick={onTime} aria-label="Lernzeit ändern"><Clock3 size={16}/>{formatMinutes(plan.availableMinutes)} verfügbar</button>
      </section>
      {!history && <div className="day-destination">
        <Signal icon={GraduationCap} label="Studienziel" title={university.primary ? university.destination : 'Hochschule wählen'} onClick={() => onFuture('overview')}/>
      </div>}
    </div>
    {onSetup && <div className="setup-invite"><button onClick={onSetup}><SlidersHorizontal size={16}/> Profil einrichten</button><button aria-label="Später einrichten" onClick={onDismissSetup}><X size={17}/></button></div>}
    {reflectionExam && onChange && <Modal title="Deine Klausur" onClose={() => setReflectionExamId('')}><ExamRecovery data={data} exam={reflectionExam} today={today} onChange={onChange}/></Modal>}
  </section>;
}
