import React, { useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronRight } from 'lucide-react';
import { Button, Field, formatDate } from './UI.jsx';
import { presetLabel } from './UniversityGoals.jsx';
import './university-goals.css';

export default function GoalRoadmap({ plan, onSelect, onGoals, show, open }) {
  const {goal,summary,currentIndex,route,phases,records} = plan;
  const [expanded,setExpanded] = useState(currentIndex);
  if (!goal) return <div className="stack"><h2>Dein Studiengang gibt den Weg vor.</h2><Button onClick={onGoals}>Studienziel wählen<ArrowRight size={16}/></Button></div>;
  const outstanding = goal.comparisons.filter(r=>!r.confirmed || r.evidence==='missing' || r.status==='improvement-needed');
  return <section className="goal-roadmap stack" aria-label="Dein Studiengangsweg">
    <Field label="Weg für Studienziel" help={goal.programme}>
      <select value={goal.id} onChange={event => onSelect(event.target.value)}>
        {summary.goals.map(item => <option key={item.id} value={item.id}>{presetLabel(item)} · {item.entryYear}{summary.goals.some(g=>g.id!==item.id && g.name===item.name) ? ' · '+item.programme : ''}</option>)}
      </select>
    </Field>
    <div className="coach-phases">{phases.map((phase,i)=>{
      const active=i===currentIndex, expandedHere=expanded===i;
      return <section key={phase.name} aria-current={active?'step':undefined}>
        <button className="coach-phase" aria-expanded={expandedHere} onClick={()=>setExpanded(expandedHere?-1:i)}>
          <span>{phase.complete?<Check size={16}/>:i+1}</span>
          <div>{phase.name}<small>{active && !plan.enrolled ? 'Hier bist du · ' : ''}{phase.period}</small></div>
          <ChevronDown size={18}/>
        </button>
        {expandedHere && <div className="coach-phase-body">
          <p>{phase.objective}</p>
          <div className="coach-list">{phase.steps.map(step=><button key={step.key} onClick={()=>show(step)} data-testid={'step-'+step.key}>
            {step.done ? <Check size={18} aria-label="Erledigt"/> : <i/>}
            <span>{step.title}{step.record && <small>{step.record.note}</small>}</span><ChevronRight size={16}/>
          </button>)}</div>
          <p className="field-help"><strong>Etappenziel</strong> · {phase.criteria}</p>
        </div>}
      </section>;
    })}</div>
    <button className="text-button" onClick={()=>open('funds')}>{outstanding.length ? outstanding.length+' Vorgaben noch zu klären' : 'Vorgaben und Nachweise prüfen'} <ArrowRight size={16}/></button>
    <details className="product-details"><summary>Vom Studienstart bis heute</summary>
      <dl className="university-horizons">{route.horizons.map(([label,action])=><div key={label}><dt>{label}</dt><dd>{action}</dd></div>)}</dl>
      <p className="field-help">Die Etappen sind Planungshilfen. Eine abgeschlossene Etappe bestätigt keine Zulassung.</p>
    </details>
    <details className="product-details" open={route.past || route.budget?.shortfall > 0}>
      <summary>{route.past ? 'Frist verstrichen' : route.budget?.shortfall > 0 ? 'Alternative bei Finanzierungslücke' : 'Alternative vorbereiten'}</summary>
      <p>{route.fallback}</p>
      <button className="text-button" onClick={onGoals}>Studienziele vergleichen <ArrowRight size={15}/></button>
    </details>
    {!!records.length && <details className="product-details"><summary>Meine Notizen ({records.length})</summary>
      {records.slice().reverse().map(row=><div key={row.key} className="coach-note"><strong>{row.title} · {formatDate(row.date)}</strong><p>{row.note}</p></div>)}
    </details>}
  </section>;
}
