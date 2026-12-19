import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, ChevronRight } from 'lucide-react';
import { Button, Field, Modal, formatDate } from './UI.jsx';
import { projectProgress } from '../admissions.js';
import { DIRECTIONS } from '../admissions-actions.js';
import { opportunityFit } from './OpportunityFinder.jsx';
import { presetLabel } from './UniversityGoals.jsx';

const destinations = {goals:'Studienziele vergleichen',tests:'IELTS & SAT',journal:'Meine Nachweise',documents:'Unterlagen öffnen',funds:'Finanzierung prüfen'};

function Interests({ journey, onSave }) {
  const [values,set] = useState(journey.interests);
  const [area,setArea] = useState(journey.area);
  function choose(key) {
    if (values.includes(key)) set(values.filter(k=>k!==key));
    else set(key==='explore' ? [key] : [...values.filter(k=>k!=='explore'),key]);
  }
  return <>
    <p>Wähle bis zu drei Bereiche. Du kannst deine Antwort später im Bewerbungsweg ändern.</p>
    <div className="coach-choices">
      {Object.entries(DIRECTIONS).map(([key,title])=><button key={key} aria-pressed={values.includes(key)}
        disabled={key!=='explore' && !values.includes(key) && values.length>=3} onClick={()=>choose(key)}>
        {title}{values.includes(key) && <Check size={18}/>}
      </button>)}
    </div>
    <Field label="Wo kannst du Angebote wahrnehmen?">
      <select value={area} onChange={event=>setArea(event.target.value)}>
        <option value="">Alle Orte</option>{['Wiesbaden','Frankfurt','Online'].map(place=><option key={place}>{place}</option>)}
      </select>
    </Field>
    <Button disabled={!values.length} onClick={()=>onSave(values.map(k=>DIRECTIONS[k]).join(', '),{interests:values,area})}>Auswahl speichern <ArrowRight size={17}/></Button>
  </>;
}

export function Ideas({ plan, show, open }) {
  return <section className="coach-ideas">
    <p>Wähle ein Vorhaben für {plan.goal.label}. Vertiefe es, bis du ein eigenes Ergebnis zeigen kannst. Für die Zulassung zählen zuerst die fachlichen Voraussetzungen.</p>
    <Button variant="secondary" onClick={()=>open('finder')}>Chancen finden <ArrowRight size={16}/></Button>
    <div className="coach-list">{plan.ideas.map(idea=><button key={idea.key} onClick={()=>show(idea)}>
      <span>{idea.title}<small>{idea.key===plan.journey.focus ? 'Dein Schwerpunkt · ' : ''}{idea.name} · {idea.minutes} Min.</small></span><ChevronRight size={18}/>
    </button>)}</div>
    <details className="product-details"><summary>Was kann ich weglassen?</summary>
      <p>Weitere Zertifikate ohne eigene Aufgabe und Tests ohne Bezug zu deinem Ziel haben wenig Vorrang. Prüfe zuerst, was die Hochschule wirklich verlangt. Freiwilliges Engagement ersetzt keine fehlende Qualifikation.</p>
    </details>
  </section>;
}

export default function AdmissionsGuide({ plan, step, onSave, onClose, go, record, onLearn }) {
  const [note,setNote] = useState(step.record?.note || '');
  const [attested,setAttested] = useState(!!step.record);
  const {source, additional, opportunity, goal, requirementId} = step;
  const {journey,records} = plan;
  const idea = !!step.tags;
  const practical = idea || opportunity;
  const progress = practical && projectProgress(step,records);
  const needs = step.key==='offer' && !plan.submitted ? 'Bestätige zuerst deine Abgabe im Bewerbungsweg.'
    : step.key==='enrol' && !records.some(r=>r.key==='offer') ? 'Bestätige zuerst deine Zusage im Bewerbungsweg.' : '';
  const locked = (step.key==='offer' && plan.enrolled) || (step.key==='submit' && records.some(r=>r.key==='offer'));
  const label = step.type==='requirement' ? 'Vorgabe klären' : idea || opportunity ? 'Freiwillig' : presetLabel(goal);
  const patch = idea ? {focus:step.key,opportunityId:''} : {};
  return <Modal title={step.title} onClose={onClose} className="coach-guide">
    <div className="stack">
      {step.type==='interests' ? <Interests journey={journey} onSave={onSave}/> : <>
        <div><small>{label} · {step.minutes} Min.</small>
          <p>{opportunity ? opportunityFit(opportunity,goal,journey).reason : idea ? plan.ideas.find(i=>i.key===step.key)?.why : step.why}</p>
        </div>
        {source?.url && <div className="coach-source">
          {source.text && <details className="product-details"><summary>Was steht in der Quelle?</summary><p>{source.text}</p></details>}
          <a className="text-button" href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <ArrowUpRight size={16}/></a>
          {source.date && <small>Stand {formatDate(source.date,{day:'numeric',month:'long',year:'numeric'})}</small>}
          {step.type==='requirement' && <small>{source.verified ? 'Von dir für '+goal.entryYear+' geprüft.' : (source.year ? 'Referenz '+source.year+' · ' : '') + 'Für '+goal.entryYear+' noch offen.'}</small>}
        </div>}
        {practical ? <>
          {!step.record && <div className="coach-result"><strong>Jetzt · Schritt {progress.index+1} von {progress.index+progress.remaining.length+1}</strong><p>{progress.current}</p></div>}
          {!step.record && !!progress.remaining.length && <Button variant="secondary" onClick={()=>onSave(progress.current,patch,progress.checkpoint)}>Teilschritt erledigt <Check size={16}/></Button>}
          <details className="product-details"><summary>Alle Schritte ansehen</summary>
            <ol>{(step.instructions || step.steps).map((line,i)=><li key={i}>{line}</li>)}</ol>
          </details>
        </> : <ol>{step.steps.map(line=><li key={line}>{line}</li>)}</ol>}
        {step.key==='tests' && <details className="product-details"><summary>Was bedeuten die Abkürzungen?</summary>
          <p>IELTS ist ein Sprachtest für Englisch mit Hören, Lesen, Schreiben und Sprechen. SAT und ACT sind US-Studierfähigkeitstests mit Aufgaben unter anderem zu Mathematik und Englisch. Sie erfüllen andere Zwecke. Buche nur einen Test, den du für dein Ziel brauchst.</p>
        </details>}
        {additional && <details className="product-details"><summary>{additional.heading}</summary>
          <p>{additional.text}</p>
          <a className="text-button" href={additional.url} target="_blank" rel="noopener noreferrer">{additional.title} <ArrowUpRight size={16}/></a>
          <small>Stand {formatDate(additional.date,{day:'numeric',month:'long',year:'numeric'})} · {additional.verified?'Von dir für '+goal.entryYear+' geprüft':'Für '+goal.entryYear+' noch offen'}</small>
        </details>}
        {step.template && <details className="product-details"><summary>Vorlage zum Anpassen</summary><p className="coach-copy">{step.template}</p></details>}
        {step.example && <details className="product-details"><summary>Beispiel ansehen</summary><p>{step.example}</p></details>}
        {step.subjectId && <Button variant="secondary" onClick={()=>onLearn(step.subjectId)}>Fach üben <ArrowRight size={16}/></Button>}
        {(requirementId || step.destination || step.finder || idea || opportunity) && <div className="coach-links">
          {requirementId && <button className="text-button" onClick={()=>go('requirement')}>{step.kind==='subject' ? 'Fachvorgabe prüfen' : 'Vorgabe prüfen'} <ArrowRight size={15}/></button>}
          {step.destination && <button className="text-button" onClick={()=>go(step.destination)}>{destinations[step.destination]} <ArrowRight size={15}/></button>}
          {step.finder && <button className="text-button" onClick={()=>go('finder')}>Chancen finden <ArrowRight size={15}/></button>}
          {idea && journey.focus!==step.key && <button className="text-button" onClick={()=>go('focus')}>Als Schwerpunkt wählen <ArrowRight size={15}/></button>}
        </div>}
        {practical ? <>
          <div className="coach-result"><strong>Dein Ergebnis</strong><p>{step.result}</p></div>
          <Button onClick={()=>record(step)}>Beitrag festhalten <ArrowRight size={16}/></Button>
          <p className="field-help">Du kannst deinen Beitrag nach der Arbeit mit Ergebnis und Zeit unter „Meine Nachweise“ speichern.</p>
          {step.record && <button className="text-button" onClick={()=>go('journal')}>Meine Nachweise öffnen <ArrowRight size={15}/></button>}
        </> : needs ? <p>{needs}</p> : <>
          <Field label={step.result} help={step.type==='requirement' ? 'Eine Notiz dokumentiert deine Recherche. Sie bestätigt keine Vorgabe.' : undefined}>
            <textarea rows={3} value={note} maxLength={2000} onChange={event=>setNote(event.target.value)} placeholder="Deine Notiz …"/>
          </Field>
          {step.attest && <label className="coach-confirm"><input type="checkbox" checked={attested} onChange={event=>setAttested(event.target.checked)}/>{step.attest}</label>}
          <Button disabled={!note.trim() || (!!step.attest && !attested)} onClick={()=>onSave(note.trim(),patch)}>{step.record?'Notiz aktualisieren':'Schritt abschließen'} <Check size={17}/></Button>
          {step.record && !locked && <button className="text-button" onClick={()=>onSave(null)}>Schritt wieder öffnen und Notiz entfernen</button>}
        </>}
      </>}
    </div>
  </Modal>;
}
