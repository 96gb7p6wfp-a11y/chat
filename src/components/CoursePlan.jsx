import React from 'react';
import { TERMS, prerequisiteKey } from '../course-plan.js';
import { subjectLabel } from '../i18n.js';
import { Field } from './UI.jsx';

export default function CoursePlan({ data, result, patch }) {
  const { selection, config, regulatoryValidation } = result;
  const plan = config.plan;
  if (!selection?.rules) return null;
  const { rules, gkCount, unknown, deficits, lkDeficits, religionPossible, excluded } = selection;
  const name = id => subjectLabel(data.subjects.find(s => s.id === id));
  const terms = plan.terms;
  const key = prerequisiteKey(data);
  const setBaseline = (index, change) => patch({ baselines: plan.baselines.map((row,i) => i === index ? {...row, ...change} : row) });
  return <section className="course-plan stack compact">
    <div><h3>{plan.school || 'Mein Kursprofil'}</h3>
      <p className="field-help">Hessen · {gkCount} GK geplant · {result.blockI.gkCount} eingebracht · {result.blockI.lkCount} LK doppelt</p></div>
    <div className="row spread wrap"><strong>{deficits} / {rules.deficits} Unterkurse</strong><span>davon {lkDeficits} / {rules.lkDeficits} LK</span></div>
    <p className="field-help">Gespeicherte Halbjahreswerte ohne laufende Prognosen. {unknown} offen.</p>
    {!regulatoryValidation.risks.length && <p className="field-help" role="status">{regulatoryValidation.message}</p>}
    <details className="product-details"><summary>Einbringung · {plan.automatic ? 'optimiert' : 'manuell'}</summary>
      <div className="stack compact">
        <label className="hessen-check"><input type="checkbox" checked={plan.automatic} onChange={event => patch({automatic:event.target.checked})}/>Punktbeste zulässige Auswahl berechnen</label>
        <p className="field-help">Pflicht und Ausschlüsse aus den Halbjahresnoten bleiben erhalten. {unknown ? `${unknown} Kurse offen. Vorläufige Auswahl nach bekannten Punkten und deiner Annahme für offene Kurse. Ohne Annahme zählen nur bekannte Beiträge für die Sortierung.` : 'Gleichstände werden nach weniger Unterkursen aufgelöst.'}</p>
        <label className="hessen-check"><input type="checkbox" checked={plan.excludeReligion} onChange={event => patch({excludeReligion:event.target.checked})}/>Religion vollständig ausschließen</label>
        <p className="field-help">{religionPossible && !regulatoryValidation.risks.length ? 'Ohne Religion ist eine Auswahl möglich. Alle vier Kurse müssen trotzdem mit mindestens 1 Punkt abgeschlossen werden.' : 'Eine zulässige Kombination ohne Religion ist noch nicht nachgewiesen.'}</p>
        {excluded.length > 0 && <div><strong>Außerhalb von Block I</strong>{Object.keys(terms).map(id => {
          const omitted = excluded.filter(c => c.subjectId === id);
          return omitted.length ? <p className="field-help" key={id}>{name(id)} · {omitted.map(c => c.semester).join(', ')}</p> : null;
        })}</div>}
      </div>
    </details>
    <details className="product-details"><summary>Belegpflicht & Prüfungszulassung</summary>
      <div className="stack compact">
        <Field label="Schule"><input value={plan.school} maxLength={120} onChange={e => patch({school:e.target.value})}/></Field>
        <p className="field-help">OAVO §§ 9, 13, 24, 26 · Fassung ab {rules.from}. {String(data.profile.graduationYear) === rules.cohort ? 'Jahrgang 2028 · Q1 ab 2026/27.' : 'Abweichender Jahrgang. Nur Vergleich, Regelstand mit der Schule prüfen.'} <a href={rules.schoolSource} target="_blank" rel="noreferrer">GMB-Kurstabelle · geprüft am {rules.checked}</a></p>
        <p className="field-help">Dunkel markiert = geplant. Französisch, Biologie und Chemie sind in diesem Profil abgewählt. Die Zusatzpflicht läuft über Informatik. Kunst und Informatik mindestens Q1–Q2. Geschichte und PoWi je mindestens zweimal einbringen, Aufgabenfeld II insgesamt sechsmal.</p>
        {Object.keys(terms).map(id => <div className="term-line" key={id}><span>{name(id)}</span>{TERMS.map(term => {
          const checked = terms[id].includes(term);
          return <button type="button" aria-label={`${name(id)} ${term} belegt`} aria-pressed={checked} key={term} onClick={() => patch({ terms: {...terms, [id]: checked ? terms[id].filter(t => t !== term) : [...terms[id], term]} })}>{term}</button>;
        })}</div>)}
        <label className="hessen-check"><input type="checkbox" checked={plan.prerequisites === key} onChange={event => patch({prerequisites:event.target.checked ? key : ''})}/><span>Mit der Schule geklärt: Prüfungsfächer durchgehend ab E, Englisch fortgeführt, zweite Fremdsprache erfüllt, LK-Voraussetzungen erfüllt und keine Wiederholungen oder Sonderfälle.</span></label>
      </div>
    </details>
    <details className="product-details"><summary>Ausgangswerte · Deutsch & Religion</summary>
      <div className="stack compact"><p className="field-help">Einzelwerte ohne Datum. Neue Noten derselben Art ersetzen sie in der Schätzung. Eine Klausur mit 0 Punkten ist kein Nullkurs.</p>
        {plan.baselines.map((row,i) => <div className="stack compact" key={i}>
          <Field label={name(row.subjectId)}><select value={row.semester} onChange={event => setBaseline(i,{semester:event.target.value})}><option value="">Ohne Zuordnung</option>{TERMS.map(t => <option key={t}>{t}</option>)}</select></Field>
          <div className="form-grid">{['oral','written'].map(type => <Field key={type} label={type === 'written' ? 'Klausur' : 'Mündlich'}><input type="number" min="0" max="15" step="0.1" value={row[type] ?? ''} onChange={e => { if (e.target.validity.valid) setBaseline(i,{[type]: e.target.value === '' ? null : Number(e.target.value)}); }}/></Field>)}</div>
        </div>)}
      </div>
    </details>
  </section>;
}
