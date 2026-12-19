import React, { useState } from 'react';
import { ArrowUpRight, ChevronRight, Copy, Search } from 'lucide-react';
import { OPPORTUNITIES, opportunityStatus } from '../opportunities.js';
import { Button, Modal, formatDate } from './UI.jsx';
import './opportunity-finder.css';

const kinds = [...new Set(OPPORTUNITIES.map(item => item.kind))].sort((a,b) => a.localeCompare(b, 'de'));
const areas = [...new Set(OPPORTUNITIES.map(item => item.area))];
const dates = [...new Set(OPPORTUNITIES.map(item => item.checked))];
const dateLabel = value => formatDate(value, {day:'numeric', month:'long', year:'numeric'});

const fields = {
  engineering: /engineering|ingenieur|maschinenbau|elektrotechnik|physik/i,
  tech: /informatik|informatics|computer science|technology|technologie|digital|data science|software/i,
  business: /business|economics|wirtschaft|management|bwl|vwl/i,
  community: /sozial|sport|pädagog|engagement|gemein/i,
};
const matches = name => Object.keys(fields).filter(key => fields[key].test(name));
const questions = {
  engineering: 'Welche technische Entscheidung würdest du mit einem Versuch überprüfen?',
  tech: 'Welches konkrete Problem könnte eine neue Funktion in North Star lösen?',
  business: 'Wie würdest du Kosten und Nutzen einer Idee vergleichen?',
  community: 'Wer braucht Unterstützung und welche Aufgabe kannst du regelmäßig übernehmen?',
};

export function opportunityFit(item, goal, journey = {}) {
  const relevant = matches(goal?.programme || '').filter(key => item.interests.includes(key));
  const interests = (journey.interests || []).filter(key => item.interests.includes(key));
  const question = questions[relevant.find(key => interests.includes(key)) || relevant[0] || interests[0]] || 'Welche Aufgabe würdest du gern selbst ausprobieren?';
  const reason = goal?.programme && relevant.length
    ? `Nimm für „${goal.label || goal.programme}“ eine Frage mit. ${question}`
    : `${item.why} ${question}`;
  // Rank by the learner’s interests and programme, never by admission odds.
  return { score: (interests.length ? 6 : 0) + interests.length + relevant.length * 3, reason };
}

function ContactTemplate({ item, name }) {
  const [message, setMessage] = useState('');
  const text = `Guten Tag,

ich besuche die Oberstufe und interessiere mich für „${item.title}“. Besonders gern würde ich [konkrete Aufgabe] ausprobieren. Erste Erfahrung bringe ich durch [eigenes Beispiel] mit.

Ist eine Teilnahme für mich im Zeitraum [Datum] möglich? Welche Unterlagen benötigen Sie?

Freundliche Grüße
${name || '[Name]'}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Kopiert. Ergänze die Stellen in Klammern.');
    } catch {
      setMessage('Markiere den Text und kopiere ihn selbst.');
    }
  }
  return <details className="product-details">
    <summary>Vorlage für eine Anfrage</summary>
    <p>Ergänze deine Angaben und nutze den Kontaktweg des Anbieters.</p>
    <p className="finder-template">{text}</p>
    <button className="text-button" onClick={copy}><Copy size={16}/> Text kopieren</button>
    <p role="status">{message}</p>
  </details>;
}

function OpportunityDetail({ choice, name, selected, replacing, onChoose, onRecord, onClose }) {
  const { item, reason, notice, expired } = choice;
  return <Modal title={item.title} onClose={onClose}>
    <div className="finder-detail">
      <div>
        <p className="finder-meta">{item.kind} · {item.provider}</p>
        <p>{item.what}</p>
      </div>
      {notice && <p className="finder-notice">{expired ? `${notice}. Prüfe beim Anbieter die nächste Runde.` : notice==='Frist heute' ? item.deadline+' Prüfe jetzt die Uhrzeit beim Anbieter.' : 'Der Stand ist älter als vier Monate oder unbekannt. Prüfe die Angaben beim Anbieter.'}</p>}
      <div>
        <h3>Erster Schritt</h3>
        <p>{expired ? 'Suche auf der offiziellen Seite nach einem neuen Termin.' : item.steps[0]}</p>
        <a className="text-link" href={item.url} target="_blank" rel="noopener noreferrer">Offizielle Seite öffnen <ArrowUpRight size={16}/></a>
        <small>Quelle geprüft am {dateLabel(item.checked)} · Link braucht Internet</small>
      </div>
      <div className="finder-actions">
        {selected ? <>
          <Button data-testid="opportunity-record" onClick={() => onRecord(item)}>Ergebnis festhalten</Button>
          <Button data-testid="opportunity-clear" variant="ghost" onClick={() => onChoose(null)}>Auswahl aufheben</Button>
        </> : !expired && <>
          <Button data-testid="opportunity-choose" onClick={() => onChoose(item)}>{replacing ? 'Bisherige Auswahl ersetzen' : 'Für meinen Weg auswählen'}</Button>
          <small>Für die Anmeldung nutze die offizielle Seite.</small>
        </>}
      </div>
      <dl>
        {[['Teilnahme', item.eligibility], ['Ort', item.location], ['Kosten', item.cost], ['Frist', item.deadline]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value || 'Beim Anbieter prüfen'}</dd></div>)}
      </dl>
      {!expired && <div>
        <h3>So geht es weiter</h3>
        <ol start="2">{item.steps.slice(1).map(step => <li key={step}>{step}</li>)}</ol>
        <p><strong>Dein Ergebnis</strong> · {item.outcome}</p>
      </div>}
      {['Praktikum','Engagement','Veranstaltung','Workshop'].includes(item.kind) && <ContactTemplate item={item} name={name}/>}
      <details className="product-details">
        <summary>Was bringt mir das fürs Studium?</summary>
        {!reason.startsWith(item.why) && <p>{item.why}</p>}
        <p>{reason}</p>
        <p>Die Teilnahme ist freiwillig. Fachliche Zugangsvoraussetzungen gelten weiterhin.</p>
      </details>
    </div>
  </Modal>;
}

export default function OpportunityFinder({ data, today, goal, journey, onChoose, onRecord }) {
  const [area, setArea] = useState(journey.area || '');
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const [openedId, setOpenedId] = useState('');
  const selected = journey?.opportunityId;
  const profile = journey?.interests?.length ? journey : { interests: matches(data.profile.targetFields?.join(' ') || '') };
  const keywords = query.trim().toLocaleLowerCase('de-DE').split(/\s+/);
  const results = OPPORTUNITIES.filter(item => {
    if ((area && area !== item.area) || (kind && kind !== item.kind)) return false;
    const searchable = [item.title,item.provider,item.kind,item.area,item.what,item.why].join(' ').toLocaleLowerCase('de-DE');
    return keywords.every(word => searchable.includes(word));
  }).map(item => ({ item, ...opportunityFit(item, goal, profile), ...opportunityStatus(item,today) }))
    .sort((a,b) => Number(a.expired) - Number(b.expired)
      || Number(b.item.id === selected) - Number(a.item.id === selected)
      || Number(!!a.notice) - Number(!!b.notice) || b.score - a.score);
  const highlighted = results[0] && !results[0].expired && !results[0].checkFirst
    && (results[0].item.id === selected || (!results[0].notice && results[0].score > 0));
  const clear = () => { setArea(''); setKind(''); setQuery(''); };
  const detail = results.find(result => result.item.id === openedId);
  const close = () => setOpenedId('');
  return <section className="opportunity-finder" data-testid="opportunity-finder" aria-label="Angebote">
    <div className="finder-filters" role="search">
      <label><Search size={17} aria-hidden="true"/><input type="search" aria-label="Angebote durchsuchen" placeholder="Thema oder Anbieter" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <select aria-label="Ort" value={area} onChange={event => setArea(event.target.value)}>
        <option value="">Alle Orte</option>{areas.map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Art des Angebots" value={kind} onChange={event => setKind(event.target.value)}>
        <option value="">Alle Arten</option>{kinds.map(value => <option key={value}>{value}</option>)}
      </select>
    </div>
    <div className="finder-count">
      <span role="status">{results.length === 1 ? '1 Angebot' : `${results.length} Angebote`}{dates.length === 1 && ` · Stand ${dateLabel(dates[0])}`}</span>
      {(area || kind || query) && <button className="text-button" onClick={clear}>Filter löschen</button>}
    </div>
    {!results.length && <p>Versuche ein anderes Stichwort oder erweitere den Ort.</p>}
    <div className="finder-list">
      {results.map((result,index) => {
        const { item, reason, notice } = result;
        const top = index === 0 && highlighted;
        return <button type="button" className={top ? 'finder-pick' : 'finder-row'} key={item.id} data-testid="opportunity-result"
          data-recommended={!!top} onClick={() => setOpenedId(item.id)}>
          <span>
            {(top || selected === item.id) && <span className="finder-meta">{selected === item.id ? 'Deine Auswahl' : 'Passt zu dir'}</span>}
            <strong>{item.title}</strong>
            <small>{item.area} · {item.kind}{notice && <span className="finder-notice"> · {notice}</span>}</small>
            {top && !notice && <span>{reason}</span>}
            {top && <span className="finder-link">Angebot ansehen <ChevronRight size={16}/></span>}
          </span>
          {!top && <ChevronRight size={17}/>}
        </button>;
      })}
    </div>
    <p className="finder-footnote">Dieser Katalog wird von Hand gepflegt. Das Prüfdatum steht im Angebot. Kläre Termine und freie Plätze direkt beim Anbieter.</p>
    {detail && <OpportunityDetail choice={detail} name={data.profile.name} selected={selected === detail.item.id} replacing={!!selected}
      onClose={close} onChoose={item => {close(); onChoose(item);}} onRecord={item => {close(); onRecord(item);}}/>}
  </section>;
}
