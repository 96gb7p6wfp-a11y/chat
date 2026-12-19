import { semanticCategory } from '../semantic.js';
import React, { useState } from 'react';
import { getUniversityGoalDeadlines } from '../university-goals.js';
import { ArrowRight, ChevronDown, CalendarDays, Check, Edit3, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Field, Modal, SectionHeading, formatDate } from './UI.jsx';
import { EVENT_TYPES, getUpcomingEvents, getEventPlan, saveEvent, removeEvent } from '../events.js';

const TYPE_LABELS = { exam: 'Klausur', internship: 'Praktikum', project: 'Projekt', application: 'Bewerbungsfrist', university: 'Hochschulfrist', test: 'Sprachtest / standardisierter Test', appointment: 'Termin', oral: 'Mündliche Leistung', presentation: 'Präsentation', homework: 'Hausaufgabe / Abgabe' };
const intentFor = (type) => type === 'internship' ? 'start' : ['application', 'university', 'project', 'homework'].includes(type) ? 'deadline' : 'milestone';
const dateLabel = (event) => `${formatDate(event.date, { day: 'numeric', month: 'short', year: 'numeric' })}${event.endDate ? ` – ${formatDate(event.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`;
const timeLabel = (event) => event.daysUntil === 0 ? 'Heute' : event.daysUntil === 1 ? 'Morgen' : event.daysUntil < 0 ? event.daysUntil === -1 ? 'Gestern' : `Vor ${Math.abs(event.daysUntil)} Tagen` : `In ${event.daysUntil} Tagen`;

export function calendarEvents(data, today, history = false) {
  const events = getUpcomingEvents(data, today, { includePast:history, includeCompleted:history });
  const deadlines = getUniversityGoalDeadlines(data, today).filter(item => history || item.date >= today)
    .map(item => ({ ...item, type:'university', intent:'deadline', resource:item.sourceUrl, pathway:'Both' }));
  return [...events, ...deadlines].sort((a,b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

function EventForm({ data, event, today, onSave, onClose }) {
  const [form, setForm] = useState({ title: '', type: 'project', date: '', time: '', subjectId: '', preparation: '', endDate: '', intent: 'deadline', pathway: 'Both', minutes: 20, priority: 'medium', status: 'planned', notes: '', resource: '', createdDate: today, ...event, topics: (event?.topics || []).join('\n') });
  const [error, setError] = useState('');
  const patch = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));
  function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) { setError('Gib dem Termin einen Titel.'); return; }
    if (!form.date) { setError('Trage das tatsächliche Datum ein.'); return; }
    if (form.endDate && form.endDate < form.date) { setError('Das Ende darf nicht vor dem Beginn liegen.'); return; }
    if (!Number.isFinite(Number(form.minutes)) || form.minutes === '' || Number(form.minutes) < 5 || Number(form.minutes) > 120) { setError('Wähle 5–120 Minuten pro Vorbereitungsschritt.'); return; }
    try { onSave({ ...form, title: form.title.trim(), minutes: Number(form.minutes), topics: [...new Set(form.topics.split(/\n|,/).map(value => value.trim()).filter(Boolean))] }); } catch (failure) { setError(failure.message || 'Prüfe die Angaben zum Termin.'); }
  }
  return <Modal title={event ? 'Termin bearbeiten' : 'Termin hinzufügen'} onClose={onClose}><form className="stack" onSubmit={submit}>
    <Field label="Titel"><input value={form.title} onChange={patch('title')} placeholder="Marketingprojekt" maxLength={300} required /></Field>
    <Field label="Terminart"><select value={form.type} onChange={(e) => { const type = e.target.value; setForm((current) => ({ ...current, type, intent: intentFor(type) })); }}>{EVENT_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}</select></Field>
    <div className="form-grid"><Field label="Datum"><input type="date" value={form.date} onChange={patch('date')} required /></Field><Field label="Enddatum · optional"><input type="date" value={form.endDate} onChange={patch('endDate')} min={form.date} /></Field></div>
    <div className="form-grid"><Field label="Uhrzeit · optional"><input type="time" value={form.time} onChange={patch('time')} /></Field><Field label="Fach · optional"><select value={form.subjectId} onChange={patch('subjectId')}><option value="">Kein bestimmtes Fach</option>{data.subjects.map(subject => <option value={subject.id} key={subject.id}>{subject.name}</option>)}</select></Field></div>
    <Field label="Das Datum bezeichnet"><select value={form.intent} onChange={patch('intent')}><option value="deadline">Eine Abgabefrist</option><option value="start">Den Beginn</option><option value="milestone">Einen Prüfungs- oder Terminzeitpunkt</option></select></Field>
    <Field label="Lernzeit pro Schritt" help="Wie lange soll ein Vorbereitungsschritt dauern?"><input type="number" value={form.minutes} onChange={patch('minutes')} min={5} max={120} required /></Field>
    <div className="form-grid"><Field label="Studienweg"><select value={form.pathway} onChange={patch('pathway')}><option value="Both">Beide Studienwege</option><option value="USA">USA</option><option value="Germany">Deutschland</option></select></Field><Field label="Bedeutung"><select value={form.priority} onChange={patch('priority')}><option value="high">Hoch</option><option value="medium">Normal</option><option value="low">Gering</option></select></Field></div>
    <Field label="Status"><select value={form.status} onChange={patch('status')}><option value="planned">Geplant</option><option value="completed">Erledigt</option></select></Field>
    <Field label="Themen · optional"><textarea rows={3} value={form.topics} onChange={patch('topics')} maxLength={2500} /></Field>
    <Field label="Benötigte Vorbereitung"><textarea rows={3} value={form.preparation} onChange={patch('preparation')} maxLength={2500} /></Field>
    <Field label="Notizen" help="Weitere Hinweise zum Termin."><textarea rows={4} value={form.notes} onChange={patch('notes')} maxLength={4000} /></Field>
    <Field label="Offizieller Link · optional"><input type="url" value={form.resource} onChange={patch('resource')} placeholder="https://…" maxLength={1000} /></Field>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="sheet-footer"><Button variant="secondary" onClick={onClose}>Abbrechen</Button><Button type="submit">{event ? 'Termin speichern' : 'Termin hinzufügen'}</Button></div>
  </form></Modal>;
}

export default function Events({ activeEvent, onOpenFuture, data, today, onChange, notify, onEditExam, onAddExam, onOpenProfile }) {
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [showHistory, setShowHistory] = useState(() => !!activeEvent && !calendarEvents(data,today).some(e => e.id === activeEvent));
  const events = calendarEvents(data, today, showHistory);
  const [expanded, setExpanded] = useState(activeEvent);
  React.useEffect(() => {
    if (activeEvent) document.querySelector('.event-line.is-open')?.scrollIntoView({block:'nearest'});
  }, [activeEvent]);
  function edit(event) {
    if (event.dateVerified && onOpenFuture) onOpenFuture('goals');
    else if (event.source === 'custom') setEditing(data.events?.find((item) => item.id === event.sourceId) || null);
    else if (event.source === 'exam') onEditExam?.(event.sourceId);
    else onOpenProfile?.(event.source === 'sat' ? 'SAT' : event.source === 'ielts' ? 'IELTS' : event.source === 'university' ? 'Universities' : 'Goals');
  }
  function save(event) {
    // Validate synchronously so any rejected details remain in the form.
    saveEvent(data, event);
    onChange((current) => saveEvent(current, event));
    setEditing(null); notify?.('Termin gespeichert. Dein Lernplan wurde angepasst.');
  }
  return <div className="stack events-view"><SectionHeading title="Alle Termine" action={events.length ? <Button onClick={() => setEditing({})} aria-label="Termin hinzufügen"><Plus size={17} /> Termin</Button> : undefined} />
    <div className="row spread wrap"><label className="checkbox-row small"><input type="checkbox" checked={showHistory} onChange={(e) => setShowHistory(e.target.checked)} /> Mit vergangenen und erledigten</label></div>
    {!events.length && <EmptyState icon={CalendarDays} title={showHistory ? 'Noch keine gespeicherten Termine' : 'Keine anstehenden Termine'} description="Trage eine Abgabe, ein Praktikum oder eine Bewerbungsfrist ein." action={<Button onClick={() => setEditing({})} aria-label="Termin hinzufügen"><Plus size={17} /> Termin</Button>} />}
    {events.map((event) => {
      const open = expanded === event.id;
      const stages = open && !event.dateVerified ? getEventPlan(data, event.id, today) : [];
      return <section className={`event-line ${open ? 'is-open' : ''}`} data-category={semanticCategory(event)} key={event.id} data-event-id={event.id} data-event-source={event.source}>
        <button type="button" className="calendar-summary" aria-expanded={open} onClick={() => setExpanded(open ? '' : event.id)}>
          <time dateTime={event.date}>{Number(event.date.slice(-2))}<small>{formatDate(event.date,{month:'short'})}</small></time>
          <span><strong>{event.title}</strong><small>{TYPE_LABELS[event.type] || 'Meilenstein'} · {event.status === 'completed' ? 'Erledigt' : timeLabel(event)}{event.time && ' · ' + event.time}</small></span>
          <ChevronDown size={17}/>
        </button>
        {open && <div className="event-body">
          <div className="row spread wrap">
            <p className="muted">{dateLabel(event)} · {event.intent === 'start' ? 'Beginn' : event.intent === 'deadline' ? 'Frist' : 'Meilenstein'}{event.pathway !== 'Both' && ' · ' + event.pathway}</p>
            <div className="row">
              <button className="icon-button" aria-label={`${event.title} bearbeiten`} onClick={() => edit(event)}><Edit3 size={17}/></button>
              {event.source === 'custom' && <button className="icon-button" aria-label={`${event.title} löschen`} onClick={() => setDeleting(event)}><Trash2 size={17}/></button>}
            </div>
          </div>
        {event.preparation && <p className="muted small">{event.preparation}</p>}
        {event.notes && <p className="muted small">{event.notes}</p>}
        {event.pathway !== 'Both' && !data.profile.pathways.includes(event.pathway) && <p className="field-help">Dieser Studienweg ist derzeit inaktiv. Wähle {event.pathway} unter Zukunft → Mein Profil → Ziele, damit die Vorbereitung im Tagesplan erscheint.</p>}
        {!!stages.length && <details className="revision-details"><summary>Vorbereitungsplan · {stages.filter((stage) => stage.completed).length}/{stages.length} Schritte erledigt</summary><div className="revision-timeline">{stages.map((stage) => <div className={`revision-stage ${stage.completed ? 'completed' : ''}`} key={stage.id}><span className="timeline-dot">{stage.completed && <Check size={12} />}</span><div><span className="field-help">{formatDate(stage.date, { day: 'numeric', month: 'short' })} · {stage.minutes} min</span><strong>{stage.title}</strong><p className="muted small">{stage.steps?.join(' ')}</p>{!stage.completed && stage.requiresContiguous && stage.practiceMinutes > 0 ? <span className="field-help">{stage.practiceMinutes} Minuten Teilübung erfasst. Für den Probelauf fehlen noch {stage.requiredMinutes} Minuten am Stück.</span> : stage.completedMinutes > 0 && !stage.completed && <span className="field-help">{stage.completedMinutes} / {stage.minutes} Minuten erledigt</span>}</div></div>)}</div></details>}
        {event.resource && <a className="text-link" href={event.resource} target="_blank" rel="noreferrer">Offizielle Informationen <ArrowRight size={13} /></a>}
        </div>}
      </section>;
    })}
    <button className="text-button" onClick={onAddExam}><Plus size={15}/> Prüfung hinzufügen</button>
    {editing !== null && <EventForm data={data} key={editing.id || 'new'} event={editing.id ? editing : null} today={today} onSave={save} onClose={() => setEditing(null)} />}
    {deleting && <Modal title="Termin entfernen?" onClose={() => setDeleting(null)}><p className="muted">Künftige Vorbereitung entfällt. Deine erledigten Aufgaben bleiben erhalten.</p><div className="sheet-footer"><Button variant="secondary" onClick={() => setDeleting(null)}>Behalten</Button><Button onClick={() => { onChange((current) => removeEvent(current, deleting.sourceId)); setDeleting(null); notify?.('Termin entfernt.'); }}>Termin entfernen</Button></div></Modal>}
  </div>;
}
