import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Button, Field } from './UI.jsx';
import { getUniversityGoalRoadmap, normalizeUniversityGoals } from '../university-goals.js';
import { presetLabel } from './UniversityGoals.jsx';
import './university-goals.css';

export default function GoalRoadmap({ data, today, selectedGoal, onSelect, onGoals }) {
  const goals = normalizeUniversityGoals(data.universityGoals).goals.filter(goal => goal.active);
  const selected = goals.find(goal => goal.id === selectedGoal)?.id || goals.find(goal => goal.priority === 'high')?.id || goals[0]?.id || '';
  const roadmap = getUniversityGoalRoadmap(data, selected, today);
  if (!roadmap) return <div className="stack"><h2>Dein Studiengang gibt den Weg vor.</h2><Button onClick={onGoals}>Studienziel wählen<ArrowRight size={16}/></Button></div>;
  return <section className="goal-roadmap stack" aria-label="Dein Studiengangsweg">
    <Field label="Weg für Studienziel">
      <select value={selected} onChange={event => onSelect(event.target.value)}>
        {goals.map(goal => <option key={goal.id} value={goal.id}>{presetLabel(goal)} · {goal.programme} · {goal.entryYear}</option>)}
      </select>
    </Field>
    <dl className="university-horizons">
      {roadmap.horizons.map(([label, action]) => <div key={label}><dt>{label}</dt><dd>{action}</dd></div>)}
    </dl>
    <Button onClick={onGoals}>Studienziele & Nachweise öffnen<ArrowRight size={16}/></Button>
    <details className="product-details" open={roadmap.past || roadmap.budget?.shortfall > 0}>
      <summary>{roadmap.past ? 'Frist verstrichen' : roadmap.budget?.shortfall > 0 ? 'Alternative bei Finanzierungslücke' : 'Alternative vorbereiten'}</summary>
      <p>{roadmap.fallback}</p>
    </details>
    <details className="product-details"><summary>Quellen & fehlende Nachweise</summary>
      <ol className="goal-route-list">{roadmap.stages.map((stage, index) => <li key={stage.id}>
        <span className="goal-route-index">{stage.checked === stage.total && stage.total > 0 ? <Check size={16}/> : index + 1}</span>
        <div><h2>{stage.title}</h2><small>{stage.checked} von {stage.total} Anforderungen quellengeprüft</small>
          {stage.requirements.filter(item => item.evidence === 'missing').map(item => <p key={item.id}>{item.label} · Nachweis fehlt</p>)}
          <p>{stage.next ? stage.next.label + ' · ' + stage.next.statusLabel.toLocaleLowerCase('de-DE') : 'Anwendbarkeit deiner Nachweise prüfen.'}</p>
        </div>
      </li>)}</ol>
    </details>
  </section>;
}
