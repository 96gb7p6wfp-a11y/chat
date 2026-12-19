import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, Clock3, Languages, Table2, Check, ChevronLeft, ChevronRight, Edit3, Plus, Trash2, X } from 'lucide-react';
import { Modal, Button, Segmented, SectionHeading, formatDate, formatMinutes } from './UI.jsx';
import {
  getDailyPlan, getAvailability, getGoals, getExamPlan, getRoadmap,
  saveExam, removeExam, saveSchedule, toggleRoadmapItem, shiftDate, startOfWeek, uid,
} from '../coach.js';
import Events, { calendarEvents } from './Events.jsx';

import Timetable from './Timetable.jsx';
import { subjectLabel, taskLabel } from '../i18n.js';
import { getGuidedSession } from '../guided-learning.js';
import './plan.css';
import { CONFIRMED_Q1_EXAMS, SCHOOL_IMPORT_ID } from '../school-import.js';
import ExamStrategy from './ExamStrategy.jsx';
import ExamRecovery from './ExamRecovery.jsx';
import { getExamReflection } from '../recovery.js';
import CurriculumTopics from './CurriculumTopics.jsx';
import HessenAbitur from './HessenAbitur.jsx';

const DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DATE_OPTIONS = { month: 'short', day: 'numeric' };
const timeMinutes = (time) => { const [h, m] = String(time || '').split(':').map(Number); return h * 60 + m; };
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
const countdownLabel = (from, to) => { const days = daysBetween(from, to); return days === 0 ? 'Heute' : days === 1 ? 'Morgen' : days > 0 ? `In ${days} Tagen` : 'Vergangen'; };
const inputDate = (date) => new Date(`${date}T12:00:00`);
const numberOrNull = (value) => value === '' ? null : Number(value);
const percent = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
const topicList = (value) => [...new Set((Array.isArray(value) ? value : String(value || '').split(/\n|,/)).map((item) => String(item).trim()).filter(Boolean))];

function FormField({ label, help, children }) {
  const id = React.useId();
  return <label className="field"><span id={`${id}-label`} className="field-label">{label}</span>{React.cloneElement(children, { 'aria-labelledby': `${id}-label`, 'aria-describedby': help ? `${id}-help` : undefined })}{help && <span id={`${id}-help`} className="field-help">{help}</span>}</label>;
}

function GoalContent({ value, onOpenRoadmap }) {
  const render = (goal, index) => <div className="goal-item" key={goal.id || index}><p><strong>{typeof goal === 'string' ? goal : goal.title || goal.label}</strong></p>{goal.description && <p className="muted small">{goal.description}</p>}{typeof goal.progress === 'number' && <div className="row spread small"><span className="field-help">{goal.completed || 0} / {goal.target || 0} Lernschritte</span><span className="muted">{percent(goal.progress)}%</span></div>}{goal.roadmapItemIds?.length > 0 && onOpenRoadmap && <button className="text-button" onClick={() => onOpenRoadmap(goal)}>Verknüpfte Studienziele <ArrowRight size={13} /></button>}</div>;
  if (Array.isArray(value)) return <>{value.slice(0, 2).map(render)}{value.length > 2 && <details><summary>{value.length - 2} weitere Ziele</summary>{value.slice(2).map(render)}</details>}</>;
  return <p><strong>{typeof value === 'string' ? value : value?.title || value?.label || 'Baue eine realistische Lernroutine auf und bereite dein Studium Schritt für Schritt vor.'}</strong>{value?.description && <span className="muted"> {value.description}</span>}</p>;
}

function RoadmapPhase({ phase, onToggle, onOpenToday }) {
  const items = phase.items || [];
  const complete = items.filter((item) => item.completed).length;
  const totalSteps = items.reduce((total, item) => total + (item.totalSteps || item.steps?.length || 0), 0);
  const completedSteps = items.reduce((total, item) => total + (item.completedSteps || 0), 0);
  const progress = totalSteps ? completedSteps / totalSteps * 100 : items.length ? complete / items.length * 100 : 0;
  return <details open={phase.status === 'current' || phase.status === 'active' || phase.key === 'now' || undefined} className={`card roadmap-phase ${phase.status === 'current' || phase.status === 'active' ? 'is-current' : ''}`} data-phase-id={phase.id} data-phase-start={phase.start} data-phase-end={phase.end}>
    <summary className="roadmap-phase-summary"><div className="row spread"><div><span className="page-kicker">{phase.start ? `${formatDate(phase.start, { month: 'short', year: 'numeric' })}${phase.end ? ` – ${formatDate(phase.end, { month: 'short', year: 'numeric' })}` : ''}` : 'DEIN STUDIENWEG'}</span><h2>{phase.label}</h2></div><span className="muted small">{complete}/{items.length}</span></div></summary>
    <div className="progress-track" role="progressbar" aria-label={`${phase.label} action progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(progress)}><span style={{ width: `${percent(progress)}%` }} /></div>
    {!!totalSteps && <p className="field-help">{completedSteps}/{totalSteps} Schritte erledigt · {complete}/{items.length} Meilensteine erreicht</p>}
    <div className="stack compact">{items.map((item) => {
      const confirmed = item.confirmed ?? item.completed;
      const steps = item.steps || [];
      const actionProgress = item.actionProgress ?? (item.totalSteps ? item.completedSteps / item.totalSteps * 100 : item.completed ? 100 : 0);
      return <div className="roadmap-item list-row align-start" key={item.id} data-milestone-id={item.id}>
        <button className={`task-check ${confirmed ? 'completed' : ''}`} aria-label={`${confirmed ? 'Meilenstein wieder öffnen' : 'Meilenstein abschließen'}: ${item.title}`} aria-pressed={!!confirmed} onClick={() => onToggle(item.id)}>{confirmed && <Check size={16} />}</button>
        <div className="grow"><strong>{item.title}</strong><p className="muted small">{item.description}</p>
          <div className="event-meta row wrap">{item.category && <span className="field-help">{item.category}</span>}{item.dueDate && <span className="field-help">{item.dateVerified ? 'Gespeicherte Frist' : 'Planungsziel'}: {formatDate(item.dueDate, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}</div>
          {!!steps.length && <><div className="row spread small milestone-step-progress"><span className="field-help">{item.completedSteps || 0}/{item.totalSteps || steps.length} Lernschritte</span><span className="muted">{percent(actionProgress)}%</span></div><div className="progress-track" role="progressbar" aria-label={`${item.title} Lernschritte`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(actionProgress)}><span style={{ width: `${percent(actionProgress)}%` }} /></div></>}
          {!!steps.length && <details className="milestone-details"><summary>{item.nextStep ? `Nächster Schritt: ${item.nextStep.title}` : 'Erledigte Schritte'}</summary><div className="stack compact milestone-next-step">{item.nextStep && <><p><strong>{item.nextStep.title}</strong></p><p className="muted small">{item.nextStep.minutes} min</p>{(item.nextStep.instructions || item.nextStep.steps)?.length > 0 && <ol className="muted small">{(item.nextStep.instructions || item.nextStep.steps).map((instruction, index) => <li key={index}>{instruction}</li>)}</ol>}<Button variant="secondary" onClick={onOpenToday}>Heutige Aufgaben öffnen <ArrowRight size={15} /></Button></>}{steps.map((step) => <div className="list-row" key={step.id}><span className={`preview-check ${step.completed ? 'completed' : ''}`}>{step.completed && <Check size={12} />}</span><div className="grow"><p className="small">{step.title}</p></div><span className="muted small nowrap">{step.minutes} min</span></div>)}</div></details>}
          {item.link && <a className="text-link" href={item.link} target="_blank" rel="noreferrer">Offizielle Anforderungen <ArrowRight size={13} /></a>}
        </div>
      </div>;
    })}</div>
  </details>;
}

function ExamForm({ data, exam, today, onSave, onClose }) {
  const [form, setForm] = useState({ ...exam, id: exam?.id, createdDate: exam ? exam.createdDate || data.createdDate || today : today, subjectId: exam?.subjectId || data.subjects.find((s) => s.enabled)?.id || data.subjects[0]?.id || '', title: exam?.title || '', date: exam?.date || '', time: exam?.time || '', room: exam?.room || '', semester: exam?.semester || '', topics: topicList(exam?.topics).join('\n'), format: exam?.format || 'written', target: exam?.target ?? '', importance: exam?.importance || 'normal', preparation: exam?.preparation || '', notes: exam?.notes || '' });
  const [error, setError] = useState('');
  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }));
  if (!data.subjects.length) return <Modal title="Zuerst ein Fach hinzufügen" onClose={onClose}><EmptyState title="Ein Lernplan braucht ein Fach" description="Füge unter Zukunft → Mein Profil → Fächer ein Fach hinzu. Danach kannst du die Prüfung planen." action={<Button onClick={onClose}>Verstanden</Button>} /></Modal>;
  function submit(event) {
    event.preventDefault();
    if (!form.subjectId || !form.title.trim() || !form.date) { setError('Wähle ein Fach, einen Titel und das tatsächliche Prüfungsdatum.'); return; }
    if (form.target !== '' && (!Number.isFinite(Number(form.target)) || Number(form.target) < 0 || Number(form.target) > 15)) { setError('Das Ziel muss zwischen 0 und 15 Punkten liegen.'); return; }
    try { onSave({ ...form, title: form.title.trim(), topics: topicList(form.topics), target: numberOrNull(form.target) }); }
    catch { setError('Die Prüfung konnte nicht gespeichert werden. Prüfe Datum und Angaben.'); }
  }
  return <Modal title={exam ? 'Prüfung bearbeiten' : 'Prüfung hinzufügen'} onClose={onClose}><form className="stack exam-editor" onSubmit={submit}>
    <div className="form-grid">
      <FormField label="Fach"><select value={form.subjectId} onChange={set('subjectId')} required>{data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subjectLabel(subject)}{subject.level === 'LK' ? ' · LK' : ''}</option>)}</select></FormField>
      <FormField label="Halbjahr · optional"><select value={form.semester} onChange={set('semester')}><option value="">Offen</option>{['Q1', 'Q2', 'Q3', 'Q4'].map(value => <option key={value}>{value}</option>)}</select></FormField>
    </div>
    <FormField label="Prüfungstitel"><input value={form.title} onChange={set('title')} placeholder="Mathematik-Klausur" maxLength={150} required /></FormField>
    <div className="form-grid">
      <FormField label="Prüfungsdatum"><input type="date" value={form.date} onChange={set('date')} required /></FormField>
      <FormField label="Prüfungsform"><select value={form.format} onChange={set('format')}><option value="written">Klausur</option><option value="oral">Mündliche Prüfung</option><option value="test">Test</option><option value="practical">Praktische Prüfung / Projekt</option></select></FormField>
    </div>
    <FormField label="Prüfungsthemen" help="Ein Thema pro Zeile. Ohne bekannte Themen bleibt der Lernplan vorläufig."><textarea rows="2" value={form.topics} onChange={set('topics')} maxLength={2500} /></FormField>
    <details className="product-details">
      <summary>Uhrzeit, Raum und Zielpunkte</summary>
      <div className="stack">
        <div className="form-grid">
          <FormField label="Uhrzeit · optional"><input type="time" value={form.time} onChange={set('time')} /></FormField>
          <FormField label="Raum · optional"><input value={form.room} onChange={set('room')} maxLength={100} placeholder="Noch nicht bekannt" /></FormField>
        </div>
        <div className="form-grid"><FormField label="Zielpunkte · optional"><input type="number" value={form.target} onChange={set('target')} min="0" max="15" step="0.5" /></FormField><FormField label="Bedeutung"><select value={form.importance} onChange={set('importance')}><option value="normal">Normal</option><option value="high">Besonders wichtig</option><option value="low">Geringer Umfang</option></select></FormField></div>
      </div>
    </details>
    <details className="product-details"><summary>Vorbereitung und Notizen</summary><div className="stack"><FormField label="Was musst du vorbereiten?"><textarea value={form.preparation} onChange={set('preparation')} rows="3" maxLength={2500} /></FormField><FormField label="Notizen"><textarea value={form.notes} onChange={set('notes')} rows="3" maxLength={4000} /></FormField></div></details>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="sheet-footer"><Button type="button" variant="secondary" onClick={onClose}>Abbrechen</Button><Button type="submit">{exam ? 'Prüfung speichern' : 'Lernplan erstellen'}</Button></div>
  </form></Modal>;
}

function examPreparation(data, exam, today) {
  const stages = getExamPlan(data, exam.id, today);
  const remaining = stages.filter(stage => !stage.completed);
  const tasks = getDailyPlan(data, today, today).tasks || [];
  const scheduled = tasks.find(task => task.examId === exam.id && !task.completed);
  const next = (scheduled && remaining.find(stage => stage.id === scheduled.revisionPlanId)) || remaining[0];
  const topics = topicList(exam.topics);
  return { stages, remaining, scheduled, next, topics, readiness: percent(stages.length ? stages.filter(stage => stage.completed).length / stages.length * 100 : 0) };
}

function RevisionTimeline({ stages }) {
  return <div className="revision-timeline">{stages.map((stage, index) => <div className={`revision-stage ${stage.completed ? 'completed' : ''}`} key={stage.id || `${stage.date}-${index}`}><span className="timeline-dot">{stage.completed && <Check size={12} />}</span><div className="grow"><span className="field-help">{stage.date ? formatDate(stage.date, DATE_OPTIONS) : `Schritt ${index + 1}`}</span><strong>{stage.title || stage.label}</strong>{(stage.description || stage.reason) && <p className="muted small">{stage.description || stage.reason}</p>}{stage.minutes > 0 && <span className="field-help">{stage.remainingMinutes ?? stage.minutes} min{stage.completed ? ' · erledigt' : ' offen'}</span>}</div></div>)}</div>;
}

function ExamPreparation({ data, exam, today, onClose, onEdit, onToday, onLearn }) {
  const subject = data.subjects.find(item => item.id === exam.subjectId);
  const { stages, remaining, scheduled, next, topics, readiness } = examPreparation(data, exam, today);
  const task = scheduled || (next && { id: `preview-${next.id}`, examId: exam.id, subjectId: exam.subjectId, title: next.title, date: today, minutes: next.remainingMinutes || next.minutes, reason: next.reason, revisionStage: next.stage, category: 'academics', steps: [next.reason] });
  const session = task && topics.length ? getGuidedSession(data, task, today) : null;
  const tutor = session?.tutor;
  const completed = stages.filter(stage => stage.completed).length;
  const weakTopics = subject?.weakTopics || [];
  const isPast = exam.date < today;
  return <Modal title={exam.title} onClose={onClose}><div className="stack exam-coach">
    <div className="exam-coach-heading"><span className="chip category-exam">{subjectLabel(subject)}{subject?.level === 'LK' ? ' · LK' : ''}</span><strong>{countdownLabel(today, exam.date)}</strong><p>{formatDate(exam.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}{exam.time ? ` · ${exam.time}` : ''}{exam.room ? ` · Raum ${exam.room}` : ''}</p></div>
    <p className="field-help">{completed} von {stages.length} Bausteinen erledigt · {readiness}% Vorbereitung. Das bewertet deine Lernschritte, nicht dein Können.</p>
    {!topics.length ? <section className="exam-coach-next"><span className="field-help">ZUERST KLÄREN</span><h3>Welche Themen werden geprüft?</h3><p>Übernimm die Themen und das Prüfungsformat aus deinem Kurs oder frage deine Lehrkraft. Bis dahin bleibt die Vorbereitung vorläufig.</p><Button onClick={onEdit}>Prüfungsthemen ergänzen</Button></section> : <>
      <div className="topic-tags" aria-label="Bestätigte Prüfungsthemen">{topics.map(topic => <span className="chip" key={topic}>{topic}</span>)}</div>
      {session && !isPast && <section className="exam-coach-next"><span className="field-help">{scheduled ? 'HEUTE EINGEPLANT' : 'NÄCHSTER BAUSTEIN'}</span>{tutor?.status === 'ready' ? <><h3>{tutor.title}</h3><p>{tutor.firstExercise || tutor.questions?.[0]?.prompt}</p><span className="field-help">{task.minutes} Min. · Aufgaben mit Lösungen und Selbstprüfung</span>{scheduled && onLearn ? <Button onClick={() => onLearn(scheduled)}>Lerneinheit öffnen <ArrowRight size={15}/></Button> : <Button onClick={onToday}>Im Tagesplan einordnen <ArrowRight size={15}/></Button>}</> : <><h3>{tutor?.status === 'unsupported' ? 'Interaktive Übung noch nicht verfügbar' : 'Ein konkretes Übungsmodul wählen'}</h3><p>{tutor?.unavailableReason || 'Öffne die Aufgabe im Tagesplan und wähle ein passendes Thema.'}</p>{scheduled && onLearn ? <Button onClick={() => onLearn(scheduled)}>Thema wählen <ArrowRight size={15}/></Button> : <Button onClick={onToday}>Tagesplan öffnen <ArrowRight size={15}/></Button>}</>}</section>}
    </>}
    {!!weakTopics.length && <details className="product-details"><summary>Persönliche Schwächen im Blick</summary><p className="muted small">{weakTopics.join(' · ')}</p><p className="field-help">Deine eingetragenen Schwächen sind keine bestätigte Themenliste für diese Prüfung. Übe sie, wenn sie tatsächlich geprüft werden.</p></details>}
    <details className="product-details"><summary>Gesamter Vorbereitungsplan</summary><p className="field-help">{remaining.reduce((sum, stage) => sum + (stage.remainingMinutes ?? stage.minutes), 0)} min offene Bausteine. Die Daten sind Lernziele; dein Tagesplan berücksichtigt die tatsächlich verfügbare Zeit.</p><RevisionTimeline stages={stages} /></details>
    {(exam.preparation || exam.notes) && <details className="product-details"><summary>Deine Prüfungsnotizen</summary>{exam.preparation && <p className="muted small">{exam.preparation}</p>}{exam.notes && <p className="muted small">{exam.notes}</p>}</details>}
    <Button variant="secondary" onClick={onEdit}>Prüfung bearbeiten</Button>
  </div></Modal>;
}

function ActivityForm({ activity, today, onSave, onClose }) {
  const [form, setForm] = useState({ id: activity?.id || uid(), title: activity?.title || '', recurrence: activity?.date ? 'once' : 'weekly', days: activity?.days || [1], date: activity?.date || today, start: activity?.start || '17:00', end: activity?.end || '18:00', category: activity?.category || 'activity' });
  const [error, setError] = useState('');
  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }));
  function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) { setError('Gib dem Termin einen Namen.'); return; }
    if (!(timeMinutes(form.end) > timeMinutes(form.start))) { setError('Das Ende muss nach dem Beginn liegen.'); return; }
    if (form.recurrence === 'weekly' && !form.days.length) { setError('Wähle mindestens einen Tag.'); return; }
    if (form.recurrence === 'once' && !form.date) { setError('Wähle ein Datum.'); return; }
    const { recurrence, ...activityData } = form;
    onSave({ ...activityData, title: form.title.trim(), days: recurrence === 'weekly' ? form.days : [], date: recurrence === 'once' ? form.date : '' });
  }
  return <Modal title={activity ? 'Termin bearbeiten' : 'Festen Termin hinzufügen'} onClose={onClose}><form className="stack" onSubmit={submit}>
    <FormField label="Terminname"><input value={form.title} onChange={set('title')} placeholder="Volleyballtraining" required maxLength={150} /></FormField>
    <FormField label="Wiederholung"><select value={form.recurrence} onChange={set('recurrence')}><option value="weekly">Jede Woche</option><option value="once">Einmalig</option></select></FormField>
    {form.recurrence === 'weekly' ? <fieldset className="field"><legend className="field-label">Wochentage</legend><div className="day-selector">{DAY_ORDER.map((day) => <button key={day} type="button" className={`button button-secondary ${form.days.includes(day) ? 'is-selected' : ''}`} aria-pressed={form.days.includes(day)} aria-label={DAYS[day]} onClick={() => setForm((current) => ({ ...current, days: current.days.includes(day) ? current.days.filter((d) => d !== day) : [...current.days, day] }))}>{DAYS[day].slice(0, 3)}</button>)}</div></fieldset> : <FormField label="Datum"><input type="date" value={form.date} onChange={set('date')} required /></FormField>}
    <div className="form-grid"><FormField label="Beginn"><input type="time" value={form.start} onChange={set('start')} required /></FormField><FormField label="Ende"><input type="time" value={form.end} onChange={set('end')} required /></FormField></div>
    <FormField label="Art"><select value={form.category} onChange={set('category')}><option value="school">Schule</option><option value="sport">Sport / Fitness</option><option value="work">Arbeit</option><option value="appointment">Termin</option><option value="activity">Sonstiges</option></select></FormField>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="sheet-footer"><Button type="button" variant="secondary" onClick={onClose}>Abbrechen</Button><Button type="submit">Termin speichern</Button></div>
  </form></Modal>;
}

const PLAN_TABS = [
  ['week', 'Kalender', 'Wochenplan'],
  ['exams', 'Prüfungen'],
  ['events', 'Termine'],
];

function Calendar({ today, selected, select, events, tasks, onEvent }) {
  const [monthMode, setMonthMode] = useState(() => window.matchMedia('(min-width: 760px)').matches);
  const month = selected.slice(0, 7);
  const first = month + '-01';
  const start = startOfWeek(monthMode ? first : selected);
  const nextMonth = shiftDate(first, 31).slice(0, 7) + '-01';
  const count = monthMode ? Math.ceil(daysBetween(start, nextMonth) / 7) * 7 : 7;
  const dates = Array.from({ length: count }, (_, index) => shiftDate(start, index));
  function step(direction) {
    if (!monthMode) select(shiftDate(selected, 7 * direction));
    else select(direction === 1 ? nextMonth : shiftDate(first, -1).slice(0, 7) + '-01');
  }
  const markers = new Set(events.map(item => item.date));
  const history = new Set(tasks.filter(t => t.completed).map(t => t.date));
  const upcoming = events.filter(e => e.date > selected && e.date >= today && e.status !== 'completed').slice(0, 2);
  return <>
    <section className="calendar-pane" aria-label="Kalender">
      <div className="calendar-title">
        <button type="button" className="calendar-scale" onClick={() => setMonthMode(!monthMode)} aria-expanded={monthMode}
          aria-label={monthMode ? 'Woche anzeigen' : 'Monat anzeigen'}>
          {formatDate(selected, { month: 'long', year: 'numeric' })}<ChevronDown size={16}/>
        </button>
        <div>
          {selected !== today && <button className="text-button" onClick={() => select(today)}>Heute</button>}
          <button className="icon-button" aria-label={monthMode ? 'Vorheriger Monat' : 'Vorherige Woche'} onClick={() => step(-1)}><ChevronLeft size={18}/></button>
          <button className="icon-button" aria-label={monthMode ? 'Nächster Monat' : 'Nächste Woche'} onClick={() => step(1)}><ChevronRight size={18}/></button>
        </div>
      </div>
      <div className="calendar-dates" aria-label="Tag auswählen">
        {DAY_ORDER.map(day => <span key={day}>{DAYS[day].slice(0, 2)}</span>)}
        {dates.map(date => <button key={date} type="button" onClick={() => select(date)} aria-pressed={selected === date}
          className={date.slice(0, 7) !== month ? 'outside-month' : undefined}
          aria-label={formatDate(date, { weekday:'long', day:'numeric', month:'long' })}
          aria-current={date === today ? 'date' : undefined}>
          {Number(date.slice(-2))}
          {markers.has(date) ? <i title="Termin"/> : history.has(date) ? <i className="studied" title="Gelernt"/> : null}
        </button>)}
      </div>
    </section>
    {upcoming.length > 0 && <section className="calendar-ahead"><h2>Demnächst</h2>
      {upcoming.map(event => <button key={event.id} onClick={() => onEvent(event)}>
        <span>{formatDate(event.date)}</span><strong>{event.title}</strong><ChevronRight size={15}/>
      </button>)}
    </section>}
  </>;
}

function Agenda({ data, today, selected, tasks, isHistory, availability, completedMinutes, events, onEvent, onTask, onSelectDay, onTab }) {
  const blocks = availability?.blocks || [];
  const lessons = blocks.filter(b => b.source === 'lesson');
  const items = [
    ...events.filter(event => event.date === selected).map(event => ({
      id:event.id, start:event.time, title:event.title, completed:event.status === 'completed',
      meta:event.source === 'exam' ? 'Prüfung' : event.intent === 'deadline' ? 'Frist' : 'Termin',
      action:() => onEvent(event), type:'event',
    })),
    ...blocks.filter(b => b.source !== 'lesson').map(block => ({
      ...block, id:'fixed-' + block.id, meta:'Fester Termin', action:() => onTab('schedule'), type:'fixed',
    })),
    ...tasks.filter(t => !t.skipped).map(task => ({
      ...task, title:taskLabel(task), id:'study-' + task.id, type:'study', start: task.sessions?.[0]?.start || task.start,
      meta: formatMinutes(task.minutes), action: () => onTask(task),
    })),
  ].sort((a,b) => (a.start || '').localeCompare(b.start || ''));
  const time = formatMinutes(tasks.filter(t => !t.skipped).reduce((sum,t) => sum + t.minutes, 0));
  return <section className="day-agenda">
    <div className="agenda-title">
      <div><h2>{selected === today ? 'Heute' : formatDate(selected,{weekday:'long'})}, {formatDate(selected, {month:'long',day:'numeric'})}</h2>
        <p>{isHistory ? `${tasks.filter(t => t.completed).length}/${tasks.length} erledigt · ${formatMinutes(completedMinutes)} gelernt` : `${time} von ${formatMinutes(availability.availableMinutes)} geplant`}</p>
      </div>
      <button className="icon-button" onClick={() => onSelectDay(selected)} aria-label="Tag öffnen"><ArrowUpRight size={19}/></button>
    </div>
    {lessons.length > 0 && <details className="agenda-lessons">
      <summary><BookOpen size={16}/>{lessons.length} {lessons.length === 1 ? 'Unterrichtsblock' : 'Unterrichtsblöcke'}<ChevronDown size={16}/></summary>
      {lessons.map(lesson => <p key={lesson.id}>{lesson.start}–{lesson.end} · {lesson.title || subjectLabel(data.subjects.find(s => s.id === lesson.subjectId))}</p>)}
      <button className="text-button" onClick={() => onTab('timetable')}>Zum Stundenplan <ArrowRight size={14}/></button>
    </details>}
    {items.map(item => <button key={item.id} className={`agenda-row ${item.type} ${item.completed ? 'is-complete' : ''}`} onClick={item.action}>
      <time>{item.start || 'Flexibel'}{item.completed && <Check size={14}/>}</time>
      <span className="agenda-description">
        <strong>{item.title}</strong>
        <small>{item.meta}{item.end && !item.sessions?.length ? ' · bis ' + item.end : ''}
          {item.sessions?.length > 1 && ' · ' + item.sessions.map(s => s.start + '–' + s.end).join(' / ')}</small>
      </span>
      <ChevronRight className="agenda-open" size={16}/>
    </button>)}
    {!tasks.length && <div className="agenda-clear">
      <p>{isHistory ? 'Keine Lernschritte gespeichert.' : 'Keine Lernschritte eingeplant.'}</p>
      {!isHistory && <button className="text-button" onClick={() => onTab('window')}>Lernzeit anpassen <ArrowRight size={16}/></button>}
    </div>}
    {!!availability?.freeWindows?.length && <details className="agenda-time">
      <summary>Freie Lernfenster<ChevronDown size={16}/></summary>
      <p>{availability.freeWindows.map(w => w.start + '–' + w.end).join(' · ')}</p>
      <button className="text-button" onClick={() => onTab('window')}>Lernzeiten ändern <ArrowRight size={14}/></button>
    </details>}
  </section>;
}

export default function Plan({ initialExamId, hub = false, onOpenFuture, onEditGrades, onPractice, data, today, onChange, notify, onSelectDay, onOpenProfile, initialView = 'week', initialPathway, onOpenSchoolImport, onOpenTask, embedded = false, onViewChange }) {
  const [tab, setTab] = useState(initialView);
  const [activeEvent, setActiveEvent] = useState('');
  const [activeExam, setActiveExam] = useState(initialExamId ?? null);
  const [selectedDay, setSelectedDay] = useState(today);
  const [country, setCountry] = useState(initialPathway || (data.profile.pathways?.[0] === 'Germany' ? 'Germany' : 'USA'));
  const [modal, setModal] = useState(initialView === 'exams' && initialExamId === null ? { type: 'exam' } : null);
  const [deleteExamId, setDeleteExamId] = useState(null);
  const [weeklyDraft, setWeeklyDraft] = useState(null);
  const [scheduleSection, setScheduleSection] = useState('week');
  const [scheduleError, setScheduleError] = useState('');
  const [overrideDate, setOverrideDate] = useState(today);
  const [overrideMinutes, setOverrideMinutes] = useState('');
  useEffect(() => { setTab(initialView); }, [initialView]);
  useEffect(() => { if (embedded) onViewChange?.(tab); }, [tab, embedded, onViewChange]);
  useEffect(() => { if (initialPathway) setCountry(initialPathway); }, [initialPathway]);
  const exams = [...data.exams].sort((a, b) => Number(a.date < today) - Number(b.date < today) || a.date.localeCompare(b.date));
  const importedExamCount = exams.filter(exam => exam.importKey?.startsWith(`${SCHOOL_IMPORT_ID}-exam-`)).length;
  const events = tab === 'week' ? calendarEvents(data, today, true) : [];
  const preview = tab === 'week' ? getDailyPlan(data, selectedDay, today) : [];
  const isHistory = preview.isHistory || selectedDay < today;
  const previewTasks = Array.isArray(preview) ? preview : preview.tasks || [];
  const availability = isHistory ? null : getAvailability(data, selectedDay);
  const completedMinutes = previewTasks.filter((task) => task.completed).reduce((total, task) => total + task.minutes, 0);
  const goals = tab === 'week' ? getGoals(data, selectedDay < today ? today : selectedDay) : null;
  const roadmap = tab === 'roadmap' ? getRoadmap(data, country, today) : [];
  const phases = Array.isArray(roadmap) ? roadmap : roadmap.phases || [];
  const activeWeekly = weeklyDraft || data.schedule.weekly;

  useEffect(() => {
    if (tab === 'exams' && activeExam) document.querySelector('.exam-card.is-open')?.scrollIntoView({block:'nearest'});
  }, [tab]);
  function openAgendaTab(next) {
    if (next === 'window') {
      setOverrideDate(selectedDay);
      setScheduleSection('day');
      setTab('schedule');
    } else {
      if (next === 'schedule') setScheduleSection('fixed');
      setTab(next);
    }
  }
  function openEvent(event) {
    if (event.source === 'exam') { setActiveExam(event.sourceId); setTab('exams'); }
    else if (event.goalId && event.dateVerified && onOpenFuture) onOpenFuture('goals');
    else { setActiveEvent(event.id); setTab('events'); }
  }
  function openRoadmapGoal(goal) {
    const pathway = goal?.pathway || goal?.roadmapItemIds?.[0]?.split('-')[0];
    if (['USA', 'Germany'].includes(pathway)) setCountry(pathway);
    if (onOpenFuture) onOpenFuture('roadmap'); else setTab('roadmap');
  }
  function saveWeekly(event) {
    event.preventDefault();
    for (const day of activeWeekly) {
      if (!Number.isFinite(Number(day.minutes)) || Number(day.minutes) < 0 || Number(day.minutes) > 720) { setScheduleError('Die tägliche Lernzeit muss zwischen 0 und 720 Minuten liegen.'); return; }
      if (!(timeMinutes(day.windowEnd) > timeMinutes(day.windowStart))) { setScheduleError('Das Lernfenster muss nach dem Beginn enden.'); return; }
    }
    onChange((current) => saveSchedule(current, { ...current.schedule, weekly: activeWeekly.map((day) => ({ ...day, minutes: Number(day.minutes) })) }));
    setWeeklyDraft(null); setScheduleError(''); notify?.('Lernzeiten gespeichert. Dein Plan wurde angepasst.');
  }
  function saveOverride(event) {
    event.preventDefault();
    const minutes = Number(overrideMinutes);
    if (!overrideDate || overrideMinutes === '' || !Number.isFinite(minutes) || minutes < 0 || minutes > 720) { setScheduleError('Wähle ein Datum und 0–720 Minuten. 0 Minuten bedeutet Pause.'); return; }
    onChange((current) => saveSchedule(current, { ...current.schedule, timeOverrides: [...current.schedule.timeOverrides.filter((entry) => entry.date !== overrideDate), { date: overrideDate, minutes }] }));
    setOverrideMinutes(''); setScheduleError(''); notify?.('Lernzeit für den Tag aktualisiert.');
  }
  function saveFixedActivity(activity) {
    onChange((current) => saveSchedule(current, { ...current.schedule, fixedActivities: [...current.schedule.fixedActivities.filter((entry) => entry.id !== activity.id), activity] }));
    setModal(null); notify?.('Termin gespeichert. Dein Lernplan berücksichtigt ihn.');
  }

  return <div className="screen plan-screen">
    {!embedded && <header className="page-header"><p className="page-kicker">DEINE NÄCHSTEN SCHRITTE</p><h1 className="page-title">Lernplan</h1></header>}
    {!embedded && <div className="tabs-scroll"><Segmented value={tab} onChange={setTab} options={[{ value: 'week', label: 'Woche' }, { value: 'timetable', label: 'Stundenplan' }, { value: 'exams', label: 'Prüfungen' }, { value: 'events', label: 'Termine' }, { value: 'roadmap', label: 'Studienweg' }, { value: 'schedule', label: 'Lernzeiten' }]} /></div>}

    {hub && <>
      <header className="ns-heading">
        <div><h1>Plan</h1></div>
        <div className="plan-tools">
          <button onClick={() => setTab('timetable')} aria-pressed={tab === 'timetable'}><Table2 size={17}/>Stundenplan</button>
          <button aria-label="Lernzeiten" title="Lernzeiten" onClick={() => {setTab('schedule'); setScheduleSection('week'); setScheduleError('');}} aria-pressed={tab === 'schedule'}><Clock3 size={19}/></button>
        </div>
      </header>
      <nav className="plan-tabs" aria-label="Planbereiche">
        {PLAN_TABS.map(([id,label,accessible]) => <button key={id} type="button" aria-label={accessible} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </nav>
    </>}
    {tab === 'week' && <div className="plan-calendar">
      <Calendar today={today} selected={selectedDay} select={setSelectedDay} events={events} tasks={data.tasks} onEvent={openEvent}/>
      <Agenda data={data} today={today} selected={selectedDay} tasks={previewTasks} isHistory={isHistory} availability={availability} events={events}
        completedMinutes={completedMinutes} onSelectDay={onSelectDay} onTab={openAgendaTab} onEvent={openEvent} onTask={task => {
          if (selectedDay === today && onOpenTask && data.tasks.some(t => t.id === task.id)) onOpenTask(task);
          else onSelectDay(selectedDay);
        }}/>
      <div className="plan-links">
        <button type="button" onClick={() => onOpenProfile?.('IELTS')}><Languages size={17}/>IELTS & SAT<ChevronRight size={16}/></button>
      <details className="goal-hierarchy product-details"><summary>Dein Weg zum Ziel</summary><div className="goal-ladder">
        <div className="goal-step"><span className="chip">Langfristig</span><GoalContent value={goals.longTerm} /></div>
        <details className="goal-period-details"><summary>Jahres- und Semesterziele</summary><div className="goal-ladder">{[{ label: 'Dieses Jahr', value: goals.yearly }, { label: 'Dieses Semester', value: goals.semester }].filter(({ value }) => value?.length).map(({ label, value }) => <div className="goal-step" key={label}><span className="chip">{label}</span><GoalContent value={value} onOpenRoadmap={openRoadmapGoal} /></div>)}</div></details>
        {[{ label: 'Diesen Monat', value: goals.monthly }, { label: 'Diese Woche', value: goals.weekly }].map(({ label, value }) => <div className="goal-step" key={label}><span className="chip">{label}</span><GoalContent value={value} onOpenRoadmap={openRoadmapGoal} /></div>)}
        <div className="goal-step"><span className="chip">{selectedDay === today ? 'Heute' : 'Gewählter Tag'}</span><p><strong>{preview.goal || previewTasks.find((task) => !task.completed)?.title || 'Schaffe Zeit für deine nächsten Schritte'}</strong></p><p className="muted small">{previewTasks.length} konkrete Schritte · {formatMinutes(previewTasks.reduce((total, task) => total + task.minutes, 0))}</p><button className="text-button" onClick={() => onSelectDay(selectedDay)}>Aufgaben öffnen <ArrowRight size={13} /></button></div>
      </div><Button variant="ghost" onClick={() => onOpenFuture ? onOpenFuture('roadmap') : setTab('roadmap')}>Studienweg ansehen <ArrowRight size={15} /></Button></details>
      </div>
    </div>}

    {tab === 'timetable' && <><Timetable data={data} today={today} onChange={onChange} notify={notify} onOpenSchoolImport={onOpenSchoolImport} /><details className="product-details"><summary>Meine Unterrichtsthemen</summary><CurriculumTopics onPractice={onPractice} data={data} onChange={onChange}/></details></>}

    {tab === 'events' && <Events activeEvent={activeEvent} onOpenFuture={onOpenFuture} data={data} today={today} onChange={onChange} notify={notify} onAddExam={() => setModal({ type: 'exam' })} onEditExam={(id) => { const exam = data.exams.find((item) => item.id === id); if (exam) setModal({ type: 'exam', exam }); }} onOpenProfile={onOpenProfile} />}

    {tab === 'exams' && <section className="calendar-exams">
      <SectionHeading title={exams.length ? 'Prüfungstermine' : 'Noch keine Prüfungen'} action={<Button onClick={() => setModal({ type: 'exam' })} aria-label="Prüfung hinzufügen"><Plus size={17}/> Prüfung</Button>}/>
      {onOpenSchoolImport && <button className="text-button calendar-import" onClick={() => onOpenSchoolImport('exams')}>{importedExamCount >= CONFIRMED_Q1_EXAMS.length ? 'Q1-Import erneut prüfen' : 'Q1-Prüfungen importieren'}<ArrowRight size={15}/></button>}
      {exams.map((exam, index) => {
        const subject = data.subjects.find(item => item.id === exam.subjectId);
        const isPast = exam.date < today;
        const open = activeExam == null ? !isPast && index === 0 : activeExam === exam.id;
        const stages = getExamPlan(data, exam.id, today);
        const completed = stages.filter(s => s.completed).length;
        const recovery = <button className="text-button" onClick={() => setModal({ type:'recovery', exam })}>{getExamReflection(data, exam.id)?.mood ? 'Nachbesprechung öffnen' : 'Wie lief deine Klausur?'}<ArrowRight size={14}/></button>;
        return <section className={`exam-card ${isPast ? 'exam-past' : ''} ${open ? 'is-open' : ''}`} key={exam.id}>
          {isPast && (index === 0 || exams[index - 1].date >= today) && <h3 className="past-heading">Rückblick</h3>}
          <button type="button" className="calendar-summary" aria-expanded={open} onClick={() => setActiveExam(open ? '' : exam.id)}>
            <time dateTime={exam.date}>{Number(exam.date.slice(-2))}<small>{formatDate(exam.date,{month:'short'})}</small></time>
            <span>
              <strong>{exam.title}</strong>
              <small>{subjectLabel(subject)}{subject?.level === 'LK' ? ' LK' : ''} · {countdownLabel(today, exam.date)}</small>
              {!isPast && !open && <span className="exam-progress-line" aria-label={`${completed} von ${stages.length} Bausteinen erledigt`}><i style={{width:`${stages.length ? completed / stages.length * 100 : 0}%`}}/></span>}
            </span>
            <ChevronDown size={17}/>
          </button>
          {isPast && recovery}
          {open && <div className="exam-body">
            <div className="exam-card-actions">
              <p>{formatDate(exam.date, {weekday:'short',day:'numeric', month:'long',year:'numeric'})}{exam.time && ' · ' + exam.time}{exam.room && ' · ' + exam.room}</p>
              <button className="icon-button" aria-label={`${exam.title} bearbeiten`} onClick={() => setModal({ type: 'exam', exam })}><Edit3 size={17}/></button>
              <button className="icon-button" aria-label={`${exam.title} löschen`} onClick={() => setDeleteExamId(exam.id)}><Trash2 size={17}/></button>
            </div>
            {!isPast && <>
              <ExamStrategy data={data} exam={exam} today={today} stages={stages} onEditGrades={onEditGrades && (() => onEditGrades(exam.subjectId))}/>
              {exam.date === today ? recovery : <Button onClick={() => setModal({ type:'preparation', exam })}>Vorbereitung öffnen <ArrowRight size={15}/></Button>}
            </>}
            <details className="revision-details">
              <summary>Vorbereitungsplan · {completed}/{stages.length} erledigt</summary>
              {!exam.topics?.length && <p className="field-help">Deine Prüfungsthemen sind noch offen.</p>}
              <RevisionTimeline stages={stages}/>
              {!stages.length && <p className="muted">Noch keine Vorbereitungsschritte vorhanden.</p>}
            </details>
          </div>}
        </section>;
      })}
    </section>}

    {tab === 'roadmap' && <div className="stack"><Segmented value={country} onChange={setCountry} options={[{ value: 'USA', label: 'USA' }, { value: 'Germany', label: 'Deutschland' }]} /><p className="muted">{country === 'USA' ? 'Stärke deine Noten, dokumentiere Erfahrungen und recherchiere passende Hochschulen. Zulassung und Testanforderungen unterscheiden sich je Hochschule.' : 'Bereite dein Abitur vor und prüfe Studiengänge, Zulassungsregeln und Unterlagen für jede Hochschule.'}</p>
      {country === 'Germany' && <HessenAbitur data={data} today={today} onChange={onChange} notify={notify}/>}
      <p className="field-help">Deine täglichen Schritte bauen aufeinander auf. Bestätige einen Meilenstein, wenn du ihn erreicht hast.</p>
      <div className="roadmap-timeline">{phases.map((phase) => <RoadmapPhase key={phase.id} phase={phase} onToggle={(id) => onChange((current) => toggleRoadmapItem(current, id))} onOpenToday={() => onSelectDay(today)} />)}</div>
      <details className="product-details"><summary>Termine und Anforderungen</summary><p className="field-help">Die Zeitachse enthält Planungsziele. Prüfe Fristen und Anforderungen auf den offiziellen Hochschulseiten. UCLA und UC Berkeley berücksichtigen SAT/ACT nicht für die Zulassung. NC und Hochschulstart hängen vom Studiengang ab.</p></details>
    </div>}

    {tab === 'schedule' && <div className="stack schedule-controls">
      <Segmented label="Lernzeiten einstellen" options={[{value:'week',label:'Woche'},{value:'fixed',label:'Feste Termine'},{value:'day',label:'Einzeltag'}]} value={scheduleSection} onChange={next => { setScheduleSection(next); setScheduleError(''); }}/>
      {scheduleSection === 'week' && <section>
        <SectionHeading title="Wöchentliche Lernzeit"/>
        <p className="muted">Die Minuten gelten im jeweiligen Zeitfenster. Unterricht und feste Termine bleiben frei.</p>
        <form className="stack" onSubmit={saveWeekly}>
          <div className="learning-week">
            <div className="learning-window" aria-hidden="true"><span>Tag</span><span>Min.</span><span>Beginn</span><span>Ende</span></div>
            {DAY_ORDER.map(dayNumber => {
              const day = activeWeekly.find(item => item.day === dayNumber);
              if (!day) return null;
              const name = DAYS[dayNumber];
              const update = (key, value) => setWeeklyDraft(current => (current || data.schedule.weekly).map(item =>
                item.day === dayNumber ? { ...item, [key]: value } : item));
              return <div key={dayNumber} className="learning-window">
                <strong>{name.slice(0, 2)}</strong>
                <input aria-label={name + ' Lernminuten'} type="number" min="0" max="720" value={day.minutes} onChange={event => update('minutes', event.target.value)} required/>
                <input aria-label={name + ' Lernbeginn'} type="time" value={day.windowStart} onChange={event => update('windowStart', event.target.value)} required/>
                <input aria-label={name + ' Lernende'} type="time" value={day.windowEnd} onChange={event => update('windowEnd', event.target.value)} required/>
              </div>;
            })}
          </div>
          <Button type="submit" disabled={!weeklyDraft}>Lernzeiten speichern</Button>
        </form>
      </section>}
      {scheduleSection === 'fixed' && <section><SectionHeading title="Feste Termine" action={<Button variant="secondary" onClick={() => setModal({ type: 'activity' })}><Plus size={17} /> Termin hinzufügen</Button>} /><p className="muted">Training, Arbeit und persönliche Termine werden freigehalten.</p>{data.schedule.fixedActivities.length ? <div className="stack compact">{data.schedule.fixedActivities.map((activity) => <div className={`list-row commitment-row commitment-${activity.category || 'activity'}`} key={activity.id}><div className="grow"><strong>{activity.title}</strong><p className="muted small">{activity.date ? formatDate(activity.date, DATE_OPTIONS) : (activity.days || []).slice().sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)).map((day) => DAYS[day].slice(0, 3)).join(', ')} · {activity.start}–{activity.end}</p></div><button className="icon-button" aria-label={`${activity.title} bearbeiten`} onClick={() => setModal({ type: 'activity', activity })}><Edit3 size={17} /></button><button className="icon-button" aria-label={`${activity.title} löschen`} onClick={() => { onChange((current) => saveSchedule(current, { ...current.schedule, fixedActivities: current.schedule.fixedActivities.filter((entry) => entry.id !== activity.id) })); notify?.('Termin entfernt.'); }}><Trash2 size={17} /></button></div>)}</div> : <p className="muted">Noch keine festen Termine.</p>}</section>}
      {scheduleSection === 'day' && <section><SectionHeading title="Ein anderer Tagesrhythmus" /><p className="muted">Passe deine Lernzeit für einzelne Tage an. 0 Minuten bedeutet Pause.</p><form className="stack" onSubmit={saveOverride}><div className="form-grid"><FormField label="Datum"><input type="date" value={overrideDate} onChange={(event) => setOverrideDate(event.target.value)} required /></FormField><FormField label="Verfügbare Minuten"><input type="number" value={overrideMinutes} onChange={(event) => setOverrideMinutes(event.target.value)} min="0" max="720" placeholder="85" required /></FormField></div><Button type="submit" variant="secondary">Lernzeit für den Tag speichern</Button></form>{!!data.schedule.timeOverrides.length && <div className="stack compact">{[...data.schedule.timeOverrides].sort((a, b) => a.date.localeCompare(b.date)).map((entry) => <div className="list-row" key={entry.date}><div className="grow"><strong>{formatDate(entry.date, { month: 'short', day: 'numeric', year: 'numeric' })}</strong><p className="muted small">{entry.minutes === 0 ? 'Pausentag' : formatMinutes(entry.minutes)}</p></div><button className="icon-button" aria-label={`Tageslernzeit vom ${entry.date} entfernen`} onClick={() => onChange((current) => saveSchedule(current, { ...current.schedule, timeOverrides: current.schedule.timeOverrides.filter((item) => item.date !== entry.date) }))}><X size={17} /></button></div>)}</div>}</section>}
      {scheduleError && <p className="form-error" role="alert">{scheduleError}</p>}
    </div>}

    {modal?.type === 'recovery' && <Modal title="Deine Klausur" onClose={() => setModal(null)}><ExamRecovery data={data} exam={data.exams.find(exam => exam.id === modal.exam.id) || modal.exam} today={today} onChange={onChange}/></Modal>}
    {modal?.type === 'preparation' && <ExamPreparation data={data} exam={modal.exam} today={today} onClose={() => setModal(null)} onEdit={() => setModal({ type: 'exam', exam: modal.exam })} onToday={() => { setModal(null); onSelectDay(today); }} onLearn={onOpenTask ? task => { setModal(null); onOpenTask(task); } : undefined} />}
    {modal?.type === 'exam' && <ExamForm key={modal.exam?.id || 'new'} data={data} exam={modal.exam} today={today} onClose={() => setModal(null)} onSave={(exam) => { onChange((current) => saveExam(current, exam)); setActiveExam(null); setModal(null); notify?.('Prüfung gespeichert. Dein Lernplan wurde angepasst.'); }} />}
    {modal?.type === 'activity' && <ActivityForm activity={modal.activity} today={today} onClose={() => setModal(null)} onSave={saveFixedActivity} />}
    {deleteExamId && <Modal title="Prüfung entfernen?" onClose={() => setDeleteExamId(null)}><p className="muted">Künftige Vorbereitung entfällt. Bereits erledigte Aufgaben bleiben erhalten.</p><div className="sheet-footer"><Button variant="secondary" onClick={() => setDeleteExamId(null)}>Behalten</Button><Button onClick={() => { onChange((current) => removeExam(current, deleteExamId)); setActiveExam(null); setDeleteExamId(null); notify?.('Prüfung entfernt.'); }}>Prüfung entfernen</Button></div></Modal>}
  </div>;
}
