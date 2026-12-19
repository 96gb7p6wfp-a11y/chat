import React, { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from './UI.jsx';
import Progress from './Progress.jsx';
import AcademicGrades from './AcademicGrades.jsx';
import CurriculumTopics from './CurriculumTopics.jsx';
import { AbiturDetail } from './HessenAbitur.jsx';
import AbiturTarget from './AbiturTarget.jsx';
import './learning-hub.css';

const VIEWS = { grades: 'Fächer', abitur: 'Abitur', topics: 'Themen', progress: 'Rückblick' };
const normalizeView = value => Object.hasOwn(VIEWS, value) ? value : 'grades';

export default function LearningHub({ data, today, onChange, notify, onPlan, onOpenProfile, onPractice, initialView, initialSubjectId = '', onOpenFuture }) {
  const [view, setView] = useState(initialSubjectId ? 'grades' : normalizeView(initialView));
  const [recordsOpen, setRecordsOpen] = useState(false);
  useEffect(() => { setView(initialSubjectId ? 'grades' : normalizeView(initialView)); }, [initialView, initialSubjectId]);
  const common = { data, today, onChange, notify, onOpenProfile, onPractice };
  const openRecords = () => setRecordsOpen(true);
  const header = action => <>
    <header className="ns-heading"><div><h1>Schule</h1></div>{action}</header>
    <nav className="school-sections" aria-label="Schulbereiche">
      {Object.entries(VIEWS).map(([key, title]) => <button key={key} type="button" aria-current={key === view ? 'page' : undefined} onClick={() => setView(key)}>{title}</button>)}
    </nav>
  </>;
  return <section className="learning-hub" aria-label="Schule">
    {view === 'grades'
      ? <AcademicGrades {...common} renderHeader={header} initialSubjectId={initialSubjectId} onPlan={onPlan}/>
      : header(view === 'abitur' && <Button variant="secondary" onClick={openRecords} aria-label="Abiturplan öffnen"><SlidersHorizontal size={17}/> Kursprofil</Button>)}
    {view === 'topics' && <CurriculumTopics data={data} onChange={onChange} onPractice={onPractice}/>}
    {view === 'abitur' && <AbiturTarget data={data} today={today} onChange={onChange} onOpenRecords={openRecords}/>}
    {view === 'progress' && <Progress {...common} embedded onOpenPlan={key => key === 'roadmap' ? onOpenFuture?.('roadmap') : onPlan?.(key)}/>}
    {recordsOpen && <AbiturDetail {...common} onClose={() => setRecordsOpen(false)}/>}
  </section>;
}
