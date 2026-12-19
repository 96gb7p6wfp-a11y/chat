import React, { useState } from 'react';
import { getExamStrategy } from '../exam-strategy.js';
import { getAbiturTargetPlan, pointsToReferenceGrade } from '../abitur-target.js';
import { HESSEN_OAVO_URL } from '../hessen.js';
import { pointLabel as fmt } from '../i18n.js';
import './exam-strategy.css';

const precise = value => value.toLocaleString('de-DE', { maximumFractionDigits: 4 });

export function scoreLabel(required) {
  if (required.status === 'impossible') return 'Unmöglich';
  if (required.status === 'already-met') return 'Erfüllt';
  if (required.minimumWholePoints == null) return 'Offen';
  return required.mean ? `Ø ${precise(required.requiredScore)}` : String(required.minimumWholePoints);
}

export function ProjectionDetails({ model }) {
  const { required, target, share, written, oral, recovery, confirmed } = model;
  return <>
    {confirmed ? <p>Bestätigte Halbjahresnote. Prüfe die Zuordnung der Prüfung.</p> : <>
      {share != null && <p>{model.suggestedShare ? share === 1/3 ? <a href={HESSEN_OAVO_URL} target="_blank" rel="noreferrer">Eine Klausur, etwa ⅓ nach OAVO § 9</a> : 'Vergleichsmodell mit 50 % bei mehreren Leistungen' : model.teacherConfirmed ? 'Gewichtung laut Lehrkraft' : 'Dein Gewichtsmodell'} · schriftlich {fmt(written)} × {fmt(100 * share)} % + Mitarbeit {fmt(oral)} × {fmt(100 * (1-share))} %. {model.weighted ? 'Einzelgewichte gelten.' : 'Klausuren zählen untereinander gleich.'}</p>}
      {share > .5 && <p className="grade-caution">Klausurbereich über 50 %. Kläre die Abweichung von § 9 mit der Lehrkraft.</p>}
      {model.custom && <p>Die Gewichtung aus „Noten und Ziele“ gilt. Die Klausur zählt schriftlich, die mündliche Prüfung mündlich, Test und Praxis als weitere Leistung.</p>}
      {model.baseline && <p>Enthält undatierte Ausgangswerte für dieses Halbjahr. Erfasste Noten derselben Art ersetzen sie.</p>}
      {model.automaticOral && <p>Mitarbeit geschätzt aus dem Mittel der mündlichen Beiträge und Mitarbeitseinträge.</p>}
      {model.forecast != null && <p>Prognose mit festgelegten Annahmen und dem bisherigen Schnitt je Bereich für offene Leistungen. Die Lehrkraft entscheidet über die Kursnote.</p>}
      {model.outstanding > 0 && <p>Noch {model.outstanding} Leistungsnachweis(e) ohne Zuordnung im Modell.</p>}
      {required.mean && <p>{model.openCount} Ergebnisse offen. Das Ziel verlangt einen gemeinsamen gewichteten Schnitt. Für ein eindeutiges Minimum hier die übrigen Ergebnisse im Szenario festlegen.</p>}
      {required.range && <p>Bei jeweils 15 Punkten in allen anderen offenen Klausuren wären hier mindestens {required.range.minWholePoints} Punkte nötig.</p>}
      {required.status === 'missing-data' ? <p>{required.explanation}</p> : <>
        {required.coefficient > 0 && <p className="semester-equation">Fachziel {fmt(target)} ≤ {precise(required.constant)} + {precise(required.coefficient)} × {required.mean ? 'offener Schnitt' : 'Prüfungspunkte'}. Rechnerische Grenze {precise(required.requiredScore)}. Angezeigt sind Näherungswerte, die Rechnung nutzt volle Genauigkeit.</p>}
        {required.coefficient === 0 && <p>Diese Leistung verändert das Fachziel im gewählten Modell nicht.</p>}
        {required.status === 'impossible' && <p className="grade-caution">Selbst mit 15 Punkten {required.mean ? 'in allen offenen Leistungen' : 'in dieser Prüfung'} erreichst du höchstens {precise(required.maxPossible)} von angestrebten {fmt(target)} Punkten. {recovery?.achievable && recovery.requiredScore != null ? `Dafür bräuchtest du zusätzlich mindestens ${precise(recovery.requiredScore)} Punkte Mitarbeit.` : 'Besprich eine mögliche weitere Leistungsbewertung und plane einen Ausgleich in späteren Halbjahren.'}</p>}
      </>}
    </>}
  </>;
}

function Impact({ data, model, today }) {
  const { university, factor, mandatory, semester, exam, risk } = model;
  const { projected, semesters } = getAbiturTargetPlan(data, today);
  const included = semesters.find(row => row.subjectId === exam.subjectId && row.semester === semester);
  const after = included && !included.actualConfirmed && (included.value ?? data.abiturTarget?.semesterAverage) < 15 && projected.total != null ? pointsToReferenceGrade(projected.total + factor) : null;
  return <>
    <p>{semester ? mandatory ? 'Einbringpflicht' : included ? 'Im Szenario eingebracht' : model.requiredAttendance ? 'Belegpflicht' : 'Einbringung offen' : 'Halbjahr offen'} · Ein Punkt mehr in einer eingebrachten Halbjahresnote ergibt +{factor} in Block I. {projected.grade != null && after != null ? `Abiturszenario bei sonst gleichen Ergebnissen: ${fmt(projected.grade)} → ${fmt(after)}.` : 'Der genaue Einfluss auf die Abiturnote bleibt offen.'}</p>
    {model.required.coefficient > 0 && !model.required.mean && <p>Mit {model.realistic} Punkten ergäbe das Modell {fmt(model.required.constant + model.required.coefficient * model.realistic)} Halbjahrespunkte, mit {model.ambitious} wären es {fmt(model.required.constant + model.required.coefficient * model.ambitious)}.</p>}
    <p>{risk && 'Unterkursrisiko. '}Unter 5 Halbjahrespunkten entsteht bei Einbringung ein Unterkurs. Eine einzelne Klausur mit 0 Punkten ist kein Nullkurs.</p>
    <p>{university.reason || 'Für dieses Fach ist kein konkretes Hochschulminimum belegt. Einzelleistungen beeinflussen das Zeugnis über die Kursnote.'}</p>
  </>;
}

export default function ExamStrategy({ data, exam, today, stages, onEditGrades }) {
  const [open, setOpen] = useState(false);
  const model = getExamStrategy(data, exam, today, stages);
  const { current, required, forecast, previous, realistic, ambitious, windowDays, budgetMinutes, completed, missed, action } = model;
  const topics = exam.topics || [];
  return <div className="exam-strategy">
    <div className="exam-targets">
      <span>{model.confirmed ? 'Bestätigt' : 'Stand*'}<strong>{fmt(current)}</strong></span>
      <span>{model.semester || 'Q'}-Prognose<strong>{fmt(forecast)}</strong></span>
      <span className={required.status === 'impossible' ? 'grade-caution' : ''}>{model.target == null ? 'Ziel offen' : `Für ${fmt(model.target)} nötig`}<strong>{scoreLabel(required)}</strong></span>
      <span>Übungsziel<strong>{realistic}</strong></span>
    </div>
    <p>{completed}/{stages.length} Schritte · {model.remaining} Min. offen{windowDays > 0 && ` · ${budgetMinutes} Min. frei für alle Fächer ${windowDays === 1 ? 'heute' : 'in ' + windowDays + ' Tagen'}`}</p>
    {!!topics.length && <p>{topics.join(' · ')}</p>}
    <details className="revision-details" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Ziel {realistic} · ambitioniert {ambitious} · Rechnung & Wirkung</summary>
      {open && <div className="stack compact">
        <p>{previous != null ? `Orientierung an ${fmt(previous)} bisherigen Punkten. ${model.prepared ? `Deine Vorbereitung erlaubt ein Übungsziel um ${model.improvement} Punkt(e) über dem auf ganze Punkte angehobenen Stand.` : 'Sichere zunächst den bisherigen Stand.'}` : 'Ohne Ausgangsleistung dient dein Prüfungsziel, sonst dein Fachziel oder die 5-Punkte-Schwelle als vorläufiges Übungsziel.'} Das ambitionierte Ziel erhöht den Übungswert um zwei bis drei Punkte bis maximal 15. {missed > 0 && `${missed} Lernschritt(e) verpasst.`}</p>
        <p>{action}</p>
        {!model.confirmed && <p>* {model.currentLabel || 'Keine Note vorhanden'}. Übungsziele garantieren keine Halbjahresnote.</p>}
        <ProjectionDetails model={model}/>
        <Impact data={data} model={model} today={today}/>
        {onEditGrades && <button className="text-button" onClick={onEditGrades}>Noten und Gewichtung bearbeiten</button>}
      </div>}
    </details>
  </div>;
}
