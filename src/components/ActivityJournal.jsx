import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ExternalLink, Plus } from 'lucide-react';
import { findActivity, parseHours } from '../activity-journal.js';
import { safeEvidenceUrl } from '../profile-evidence.js';
import { Button, Field, Modal, formatDate } from './UI.jsx';
import './activity-journal.css';

const dateLabel = day => formatDate(day, { day: 'numeric', month: 'short', year: 'numeric' });
const duration = hours => hours.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Std.';
const count = n => n === 1 ? '1 Eintrag' : n + ' Einträge';
const displayName = item => item.name === 'Volleyball club' ? 'Volleyball im Verein' : item.name;

export function ActivityEntry({ data, today, goal, initialName = '', onSave, onClose }) {
  const [detail, setDetail] = useState(false);
  const formRef = useRef(null);
  useEffect(() => {
    const sheet = formRef.current.closest('[role="dialog"]');
    sheet.focus({ preventScroll: true });
    sheet.scrollTop = 0;
  }, [detail]);
  const [error, setError] = useState('');
  const [form, setForm] = useState(() => ({
    activityId: findActivity(data.activities, initialName)?.id || '', name: initialName,
    date: today, hours: '', role: '', outcome: '', note: '', url: '',
  }));
  const activity = data.activities.find(item => item.id === form.activityId);
  const name = activity?.name || form.name.trim();
  const change = field => event => {
    setError('');
    setForm({ ...form, [field]: event.target.value });
  };
  const sport = /volleyball/i.test(name);
  const project = /north\s*star/i.test(name);
  function submit(event) {
    event.preventDefault();
    if (!detail) {
      if (!name || !form.role.trim() || !form.outcome.trim()) return setError('Ergänze deine Erfahrung, deinen Beitrag und das Ergebnis.');
      if (!activity && findActivity(data.activities, name)) return setError('Wähle die vorhandene Erfahrung oben aus, damit deine Beiträge zusammenbleiben.');
      if ((activity?.evidence.length || 0) >= 100) return setError('Für diese Erfahrung sind bereits 100 Nachweise gespeichert.');
      setDetail(true);
      return;
    }
    if (form.url.trim() && !safeEvidenceUrl(form.url)) return setError('Nutze einen vollständigen Link mit https:// oder http://.');
    try {
      onSave({ ...form, name, hours: parseHours(form.hours) });
    } catch (reason) { setError(reason.message); }
  }
  return <Modal title="Beitrag festhalten" onClose={onClose} className="journal-entry">
    <form ref={formRef} className="stack" onSubmit={submit}>
      {!detail ? <>
        <p>Beschreibe eine Aufgabe, die du wirklich erledigt hast. Ein kleines Ergebnis reicht.</p>
        <Field label="Erfahrung">
          <select value={form.activityId} onChange={change('activityId')}>
            <option value="">Neue Erfahrung</option>
            {data.activities.map(item => <option value={item.id} key={item.id}>{displayName(item)}</option>)}
          </select>
        </Field>
        {!activity && <Field label="Name der Erfahrung">
          <input required value={form.name} onChange={change('name')} maxLength={120} placeholder="z. B. North Star"/>
        </Field>}
        <Field label="Was hast du selbst gemacht?">
          <textarea required rows="2" maxLength={500} value={form.role} onChange={change('role')}
            placeholder={sport ? 'Ich habe beim Training …' : project ? 'Ich habe in der App …' : 'Meine Aufgabe war …'}/>
        </Field>
        <Field label="Was ist dabei herausgekommen?" help="Nenne Zahlen nur, wenn du sie belegen kannst.">
          <textarea required rows="2" maxLength={300} value={form.outcome} onChange={change('outcome')}
            placeholder={sport ? 'Das Team konnte danach …' : project ? 'Beim Test hat sich gezeigt …' : 'Ich habe erreicht oder gelernt …'}/>
        </Field>
      </> : <>
        <div><h3>{name}</h3><p className="muted">{form.outcome}</p></div>
        <div className="journal-time">
          <Field label="Datum"><input type="date" min="1900-01-01" max={today} required value={form.date} onChange={change('date')}/></Field>
          <Field label="Stunden (optional)">
            <input inputMode="decimal" value={form.hours} onChange={change('hours')} placeholder="z. B. 1,5"/>
          </Field>
        </div>
        <Field label="Link zum Beleg (optional)"><input type="url" maxLength={1200} placeholder="https://…" value={form.url} onChange={change('url')}/></Field>
        <Field label="Notiz zum Beleg (optional)" help="Lass private Daten anderer Personen weg.">
          <textarea rows="2" maxLength={2000} placeholder="Wo finde ich die Bestätigung oder das Ergebnis?" value={form.note} onChange={change('note')}/>
        </Field>
        {goal && <p className="muted">Für „{goal.label || goal.name}“ auf diesem Gerät gespeichert.</p>}
      </>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="sheet-footer">
        {detail && <Button variant="secondary" onClick={() => { setError(''); setDetail(false); }}>Zurück</Button>}
        <Button type="submit">{detail ? 'Beitrag speichern' : 'Weiter'}<ArrowRight size={16}/></Button>
      </div>
    </form>
  </Modal>;
}

function Record({ item }) {
  const href = safeEvidenceUrl(item.url);
  return <li>
    <small>{[item.date && dateLabel(item.date), item.hours != null && duration(item.hours)].filter(Boolean).join(' · ') || 'Früherer Nachweis'}</small>
    {item.role && <p>{item.role}</p>}
    {item.label && <strong>{item.label}</strong>}
    {item.note && <p className="muted">{item.note}</p>}
    {href && <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">Beleg öffnen <ExternalLink size={15}/></a>}
  </li>;
}

export default function ActivityJournal({ data, goal, onAdd, onEdit }) {
  const included = activity => goal?.activityIds.includes(activity.id);
  const items = data.activities.filter(a => a.evidence.length || a.responsibilities || a.achievements || a.impact || a.projectUrl)
    .sort((a,b) => Number(!!included(b)) - Number(!!included(a)) || b.updatedDate.localeCompare(a.updatedDate));
  const records = items.flatMap(item => item.evidence);
  const logged = records.filter(record => record.hours != null);
  const total = logged.reduce((sum, item) => sum + item.hours, 0);
  return <div className="activity-journal">
    <div className="journal-intro">
      {items.length > 0 ? <div>
        <h2>{records.length ? count(records.length) : 'Aus deinem Profil'}{logged.length > 0 && ' · ' + duration(total)}</h2>
        <p>Hier zählen nur eingetragene Stunden. Deine Angaben prüfst du selbst.</p>
      </div> : <div>
        <h2>Fang mit einem Beispiel an.</h2>
        <p>Welche Funktion hast du in North Star entwickelt? Oder welche Aufgabe hast du im Volleyballteam übernommen?</p>
      </div>}
      <Button icon={Plus} onClick={() => onAdd(items.length ? '' : 'North Star')}>Beitrag festhalten</Button>
    </div>
    {items.map(item => <details key={item.id}>
      <summary><span><strong>{displayName(item)}</strong>
        <small>{item.evidence.length ? count(item.evidence.length) : 'Aus dem Profil'}{included(item) && ' · Für dieses Studienziel'}</small></span><ChevronDown size={17}/></summary>
      {!!item.evidence.length && <ol>{[...item.evidence].sort((a,b) => (b.date || '').localeCompare(a.date || '')).map(record => <Record item={record} key={record.id}/>)}</ol>}
      {item.responsibilities && !item.evidence.some(r => r.role === item.responsibilities) && <p>{item.responsibilities}</p>}
      {item.achievements && <p>{item.achievements}</p>}
      {item.impact && !item.evidence.some(r => r.label === item.impact) && <p>{item.impact}</p>}
      {safeEvidenceUrl(item.projectUrl) && <a href={item.projectUrl} target="_blank" rel="noopener noreferrer" className="text-link">Projekt öffnen <ExternalLink size={14}/></a>}
      <button className="text-button" onClick={() => onAdd(item.name)}><Plus size={16}/> Weiteren Beitrag eintragen</button>
    </details>)}
    <button className="text-button" onClick={() => onEdit()}>Erfahrungen im Profil bearbeiten <ArrowRight size={15}/></button>
  </div>;
}
