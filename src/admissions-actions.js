import { PROGRAMMES, UC_IDS, getOfficialUniversityReference } from './university-references.js';

export const DIRECTIONS = {
  business:'Wirtschaft & Märkte', engineering:'Technik & Konstruktion',
  tech:'Digitale Produkte', community:'Menschen & Teamarbeit', explore:'Noch offen',
};

const course = (goal, id) => goal.institutionId === id && goal.programme === PROGRAMMES[id]?.name;
export function degreeLens(goal, interests) {
  const technical = /technik|engineering|ingenieur/i.test(goal.programme);
  const business = /business|economics|wirtschaft/i.test(goal.programme);
  const digital = /informatik|computer science|technology|digital/i.test(goal.programme);
  const angle = technical && business ? 'technische Lösungen mit Kosten und Nutzen abzuwägen'
    : digital && business ? 'betriebliche Abläufe mit digitalen Werkzeugen zu verbessern'
    : business ? 'Entscheidungen mit Zahlen und Nutzerfeedback zu begründen'
    : technical ? 'technische Annahmen mit Messungen zu prüfen'
    : digital ? 'ein Problem in kleine, überprüfbare Lösungen zu zerlegen'
    : 'eigene Interessen mit den Inhalten des ersten Studienjahres abzugleichen';
  const fit = (technical && interests.includes('engineering')) || (digital && interests.includes('tech')) ||
    (business && interests.includes('business'));
  const question = interests.includes('engineering') && !technical
    ? 'Wie viel Konstruktion steckt wirklich im Studium? Vergleiche ein Ingenieurfach.'
    : interests.includes('business') && !business
      ? 'Wo lernst du, betriebliche Entscheidungen zu treffen? Vergleiche ein Wirtschaftsmodul.'
      : interests.includes('tech') ? 'Wie viel Zeit möchtest du mit Programmieren verbringen? Vergleiche zwei Pflichtmodule.'
      : interests.includes('community') ? 'Suche ein Modul, in dem du mit anderen ein echtes Problem löst.'
      : 'Würdest du gern eine Woche lang an einer Aufgabe aus diesem Modul arbeiten?';
  return { angle, question, fit, technical, business, digital };
}

function make(key,title,minutes,why,steps,result,extra={}) {
  return { key,title,minutes,why,steps,result,...extra };
}

function requirement(goal, kind, opts) {
  const req = goal.comparisons.find(item => item.kind === kind && (item.status === 'improvement-needed' || item.evidence === 'missing'))
    || goal.comparisons.find(item => item.kind === kind);
  const ref = getOfficialUniversityReference(goal.institutionId, goal.programme);
  const fact = ref?.facts.find(item => item.kind === kind);
  const verified = req?.confirmed;
  const url = verified ? req.sourceUrl : fact?.sourceUrl || req?.sourceUrl || goal.sourceUrl;
  return { ...opts, requirementId:req?.id, kind, type:'requirement',
    source:url ? { url, title:verified ? req.label : fact?.label || goal.name,
      text: verified ? req.text : fact?.text, date:verified ? req.verifiedAt : fact?.verifiedAt,
      year:verified ? goal.entryYear : fact?.referenceYear || ref?.referenceYear, verified } : null };
}

export function projectIdeas(goal, journey) {
  const { angle, technical, business } = degreeLens(goal,journey.interests);
  const intro = `Bei ${goal.programme} kannst du ausprobieren, ${angle}.`;
  const ideas = [
    make('northstar','Eine Hürde in North Star testen',15,
      `Du hast North Star selbst entwickelt. ${intro}`,[
        'Wähle eine Funktion wie die Prüfungseingabe. Nutze ein leeres Testprofil ohne echte Noten.',
        'Bitte eine Person, ohne Hilfe eine Prüfung anzulegen. Notiere, wo sie stockt und wie lange sie braucht.',
        'Skizziere eine kleine Änderung. Wiederhole später denselben Test und vergleiche die Ergebnisse.',
      ],'Getestete Funktion, Beobachtung und geplante Änderung',{ name:'North Star', tags:['tech','business'], template:'Aufgabe: …\nBeobachtet: …\nMeine Änderung: …\nErneuter Test: …' }),
    make('volleyball','Eine Trainingsübung mitgestalten',15,
      `Im Volleyball kannst du Verantwortung übernehmen. ${technical ? 'Vergleiche etwa die Streuung von Aufschlägen.' : 'Eine kurze Auswertung macht sichtbar, wie du Entscheidungen im Team triffst.'}`,[
        'Frage die Trainerin oder den Trainer, ob du eine kurze Aufschlagübung planen darfst.',
        'Definiere eine Zielzone und eine feste Zahl von Versuchen. Erfasse nur anonyme Teamwerte.',
        'Bitte um Feedback. Notiere deinen Anteil und was ihr beim nächsten Mal anders macht.',
      ],'Übungsplan, eigener Beitrag und Rückmeldung',{name:'Volleyball',tags:['community','engineering']}),
    make('internship','Eine Praktikumsanfrage vorbereiten',20,
      `Ein Einblick in ${technical ? 'Entwicklung und Produktion' : business ? 'Produktmanagement oder Controlling' : 'ein Projektteam'} hilft dir zu beurteilen, ob der Berufsalltag zu ${goal.programme} passt.`,[
        'Kläre mit der Schule den Zeitraum. Suche über „Chancen finden“ einen Betrieb und prüfe auf dessen Website den Bewerbungsweg.',
        'Erstelle einen einseitigen Lebenslauf mit Schulphase, Leistungskursen, North Star und deinem persönlichen Beitrag.',
        'Passe den Entwurf an den Betrieb an. Nutze nur den dort vorgesehenen Kontaktweg und notiere den Stand.',
      ],'Betrieb, möglicher Zeitraum und Stand der Anfrage',{name:'Schülerpraktikum',tags:['business','tech','engineering'],finder:true,
        template:'Guten Tag,\nich besuche die Oberstufe in Hessen mit den Leistungskursen Mathematik und Physik. Für den Zeitraum […] suche ich ein Schülerpraktikum. Bei meinem Projekt North Star habe ich […] gelernt. Mich interessiert, wie Ihr Team […]. Welche Aufgaben könnte ich kennenlernen und wie bewerbe ich mich?\nVielen Dank und freundliche Grüße\n[Name]'}),
    make('volunteer','Eine kleine Aufgabe im Verein übernehmen',15,
      `Für ${goal.programme} kannst du üben, einen Bedarf zu erkennen und eine Lösung gemeinsam umzusetzen.`,[
        'Frage im Verein oder in der Schule, wo regelmäßig Unterstützung fehlt.',
        'Schlage eine begrenzte Aufgabe vor, etwa eine Einführung für neue Teammitglieder.',
        'Vereinbare einen Termin und bitte nach dem ersten Versuch um eine konkrete Rückmeldung.',
      ],'Bedarf, Zusage oder offene Frage und nächster Termin',{name:'Engagement im Verein',tags:['community','business']}),
    make('competition','Eine messbare Projektfrage entwickeln',20,
      `Mit Mathe und Physik kannst du testen, ob dir wissenschaftliches Arbeiten liegt. ${intro}`,[
        'Formuliere eine Frage mit zwei vergleichbaren Varianten, etwa zur Genauigkeit einer Zeitmessung.',
        'Notiere Messgröße, Material und eine mögliche Fehlerquelle. Bitte deine Fachlehrkraft um eine Einschätzung.',
        'Prüfe für einen passenden Wettbewerb Alter, Termin und Regeln auf der offiziellen Seite, bevor du dich festlegst.',
      ],'Forschungsfrage, Messplan und offene Frage',{name:'Forschungsprojekt',tags:['engineering','tech'],finder:true}),
    make('network','Ein Fachgespräch vorbereiten',10,
      `Ein Gespräch kann dir zeigen, welche Aufgaben aus ${goal.programme} im Arbeitsalltag vorkommen.`,[
        'Suche eine Veranstaltung oder einen Workshop und lies das Programm.',
        'Wähle einen Vortrag oder Stand. Schreibe zwei Fragen auf, die du auf der Website nicht beantworten konntest.',
        'Notiere nach dem Gespräch eine Erkenntnis und wie sie deine Studienwahl beeinflusst.',
      ],'Anlass, zwei konkrete Fragen und später das wichtigste Ergebnis',{name:'Fachgespräch',tags:['community','business','tech'],finder:true,
        template:'Was haben Sie in Ihrer letzten Arbeitswoche konkret gelöst? Welches Modul hat Ihnen dabei geholfen?'}),
  ];
  const score = item => item.tags.filter(tag => journey.interests.includes(tag)).length + Number(item.key === journey.focus) * 10;
  return ideas.sort((a,b)=>score(b)-score(a));
}

export function stepsForGoal(goal, journey, data, route) {
  const { question, angle, fit } = degreeLens(goal,journey.interests);
  const name = goal.name, year = goal.entryYear;
  const uc = UC_IDS.includes(goal.institutionId);
  const abroad = goal.country !== 'Germany';
  const programLink = goal.sourceUrl ? {url:goal.sourceUrl,title:goal.name} : null;
  const choices = data.universityGoals.goals.filter(item => item.active && item.id !== goal.id);
  const other = choices.find(item => item.country === 'Germany' && (!abroad || !/dual/i.test(item.programme))) || choices[0];
  const subject = uc ? 'subject' : 'qualification';
  const context = uc ? 'Physik ist ein Anfang. Für die UC zählt auch der frühere Unterricht, selbst wenn du Biologie und Chemie abgewählt hast.'
    : course(goal,'mainz') ? 'Beim dualen Studium lernst du an der Hochschule und im Betrieb. Der Betrieb kann eigene Fristen haben.'
    : course(goal,'goethe') ? 'Ein früherer NC zeigt, wo im letzten Verfahren die Grenze lag. Er garantiert dir keinen Platz.'
    : 'Prüfe, wie dein hessisches Abitur und deine Leistungskurse für diesen Studiengang bewertet werden.';
  const gap = route.budget?.shortfall;
  const due = goal.comparisons.find(r=>r.kind==='deadline' && r.confirmed && r.deadlineDate);
  const comparison = choices.find(item=>degreeLens(item,journey.interests).fit && !fit);
  const programme = make('fit','Zwei Pflichtmodule vergleichen',10,
    `${fit ? 'Das passt zu deiner Auswahl. ' : ''}In ${goal.programme} könntest du lernen, ${angle}.`,[
      'Öffne den Studienplan des Studiengangs. Ein Modul ist eine Lerneinheit, etwa Statistik, oft mit einer Prüfung.',
      'Suche zwei Pflichtmodule im ersten Jahr und lies jeweils die Lernziele.', question,
      ...(comparison ? [`Vergleiche danach „${comparison.programme}“ an der ${comparison.name}. Dieser Studiengang greift eines deiner Interessen auf.`] : []),
    ],'Ein Modul, das dich reizt, und eines, bei dem du unsicher bist',{source:programLink,destination:comparison?'goals':undefined,example:'Statistik interessiert mich, weil ich Nutzertests auswerten will. Beim zweiten Modul möchte ich den Programmieranteil klären.'});
  const alternative = make('alternative','Einen zweiten Studienweg vergleichen',15,
    gap > 0 ? `Dein Kostenszenario liegt ${gap.toLocaleString('de-DE')} € pro Jahr über deinem Limit. Plane einen finanzierbaren zweiten Weg.` : route.fallback,[
      other ? `Vergleiche ${goal.programme} mit ${other.programme} an der Hochschule ${other.name}.` : 'Füge unter Studienziele eine zweite Hochschule mit einem verwandten Fach hinzu.',
      'Notiere je einen Unterschied bei Pflichtmodulen, Kosten und Zugang. Prüfe auch die Frist der Alternative.',
      'Lege fest, wann du die Alternative verfolgst, etwa wenn die Finanzierung im Frühjahr ungeklärt bleibt.',
    ],'Alternative und dein Entscheidungskriterium',{destination:'goals',source:other?.sourceUrl ? {url:other.sourceUrl,title:other.name}:null});
  const eligibility = requirement(goal,subject,make('eligibility',uc ? 'Frühere Naturwissenschaften prüfen' : 'Den Zugang mit deinem Abitur klären',10,context,[
    uc ? 'Lege die Zeugnisse ab Klasse 9 bereit. Notiere für Physik, Biologie und Chemie jeweils Klasse und Zeitraum.' : 'Suche auf der Studiengangsseite nach „Zulassung“ oder „Entry requirements“ und dem deutschen Abitur.',
    uc ? 'Vergleiche deine Liste mit der offiziellen Fächerregel. Lass die Zuordnung deiner Kurse von der Hochschule prüfen.' : 'Vergleiche die Bedingungen mit deinem Abschluss und deinen LKs. Markiere Zusatzbedingungen wie einen Praxisvertrag.',
    'Halte eine offene Frage fest. Ist dein Jahrgang schon veröffentlicht, kannst du die offizielle Vorgabe separat bestätigen.',
  ],'Was kannst du belegen und was musst du noch klären?',{template:`Guten Tag, ich plane ${year} den Studienbeginn in ${goal.programme}. Mit dem Abitur in Hessen belege ich […]. Wie werden meine Kurse aus […] für die Voraussetzung […] gewertet? Welche Unterlagen benötigen Sie?\nVielen Dank!\n[Name]`}));
  const tests = requirement(goal,'english',make('tests','Sprach- und Testpflicht klären',10,
    uc ? 'Ein Nachweis für Englisch kann nötig sein. Die US-Studierfähigkeitstests SAT und ACT hat die UC bisher bei der Zulassung nicht berücksichtigt.' :
    'Ein Sprachtest prüft deine Sprachkenntnisse. Ein fachlicher Aufnahmetest kann zusätzlich verlangt werden.',[
      'Suche zuerst nach der Unterrichtssprache und Ausnahmen für deinen Schulabschluss.',
      'Prüfe separat, ob der Studiengang einen Fachtest, ein Gespräch oder ein Auswahlverfahren nennt.',
      'Notiere akzeptierte Nachweise und die Anmeldefrist. Buche erst, wenn die Regel für dich klar ist.',
    ],'Welcher Nachweis ist nötig oder noch offen?',{destination:'tests'}));
  const additional = (kind,title) => {
    const {source} = requirement(goal,kind,{});
    return source?.text ? {...source,heading:title} : null;
  };
  tests.additional = additional('admissions-test','Gibt es ein weiteres Auswahlverfahren?');
  const funding = requirement(goal,'cost',make('funding','Ein Studienjahr durchrechnen',15,
    route.budget ? `Dein US-Limit liegt bei ${route.budget.annualEUR.toLocaleString('de-DE')} € im Jahr. Rechne nur fest zugesagte Förderung ein.` : 'Studienbeiträge sind nur ein Teil der Kosten. Auch Miete und Versicherung müssen gedeckt sein.',[
      'Notiere Gebühren, Wohnung, Essen, Versicherung, Reisen und sonstige Kosten für ein Jahr.',
      route.budget ? 'Gib unter Finanzierung einen Wechselkurs in USD je Euro und die Beträge deiner Hochschule ein.' : 'Ziehe gesicherte Unterstützung und eigene Mittel ab. Prüfe Förderbedingungen und Fristen separat.',
      'Besprich den offenen Betrag und eine bezahlbare Alternative mit deiner Familie.',
    ],'Betrag pro Jahr, offene Kosten und nächster Finanzschritt',{destination:'funds'}));
  funding.additional = additional('aid','Welche Förderung kann ich prüfen?');
  const routeStep = requirement(goal,'deadline',make('route',due ? 'Den Abgabetermin rückwärts planen' : 'Das richtige Bewerbungsportal finden',10,
    due ? `Du hast den ${due.deadlineDate} als Frist für ${year} geprüft.` : `Deine Bewerbungsfrist für ${year} ist offen. Eine ältere Frist dient nur der Orientierung.`,[
      'Folge dem Link von der Hochschule zum Portal. Prüfe Studiengang, Bewerbergruppe und Startjahr.',
      'Suche nach Anmeldefrist, Abgabe, Nachreichfrist und Zeitzone. Prüfe zusätzliche Schritte beim Studiengang.',
      'Trage bestätigte Daten unter Vorgaben ein. Fehlt dein Jahr, notiere einen Termin zum Nachsehen.',
    ],'Portal und bestätigte Frist oder Datum zum Nachsehen'));
  routeStep.additional = additional('route','Was gilt für diesen Studiengang?');
  const writing = requirement(goal,'profile',make('writing','Ein eigenes Beispiel für deinen Text finden',20,
    'Prüfe zuerst, ob eine persönliche Antwort, ein Motivationsschreiben oder ein Gespräch verlangt wird. Ohne solche Vorgabe reicht eine Notiz für dich.',[
      'Lies die genaue Frage im Portal. Wähle eine echte Situation aus deinen Nachweisen, etwa eine Entscheidung bei North Star.',
      'Schreibe in eigenen Worten, welches Problem du erkannt hast und was du selbst getan hast.',
      'Ergänze das Ergebnis und was du heute anders machen würdest. Prüfe Umfang und Vorgaben vor dem Einreichen.',
    ],'Dein Entwurf oder weshalb kein Text verlangt ist',{destination:'journal',template:'Die Situation war …\nIch habe mich für … entschieden, weil …\nDas Ergebnis war …\nGelernt habe ich …'}));
  const documents = requirement(goal,'documents',make('documents','Die Unterlagen abgleichen',15,
    'Die Hochschule legt fest, was du selbst hochlädst und was deine Schule einreichen muss.',[
      'Übernimm die offizielle Checkliste in deine Unterlagen. Prüfe die Sprache, Übersetzungen und das verlangte Format.',
      'Frage die Schule, wer Zeugnisse oder Empfehlungen ausstellen und übermitteln kann.',
      'Hake vorhandene Unterlagen ab und notiere, was bei wem noch aussteht.',
    ],'Was fehlt noch und wer kümmert sich darum?',{destination:'documents'}));
  const submit = make('submit','Die Abgabe im Portal bestätigen',15,
    'Nur die Bestätigung der Hochschule belegt deine Abgabe. North Star verschickt keine Bewerbung.',[
      'Prüfe die aktuellen Regeln, Fristen, Pflichtfelder, Unterlagen und gegebenenfalls Gebühren im offiziellen Portal.',
      'Sende erst ab, wenn du alle Angaben selbst geprüft hast. Speichere den Eingangsbeleg privat.',
      'Notiere hier nur das Abgabedatum und wo du den Beleg findest. Gib keine Zugangsdaten ein.',
    ],'Abgabedatum und Ablageort des Eingangsbelegs',{source:programLink,attest:'Ich habe die Bewerbung tatsächlich eingereicht.'});
  const offer = make('offer','Die Entscheidung im Portal prüfen',10,
    'Bis zur schriftlichen Zusage bleibt deine Alternative offen.',[
      'Prüfe im Portal, ob die Bewerbung vollständig ist. Sieh auch im Spam-Ordner nach.',
      'Lies bei einer Zusage alle Bedingungen, Kosten und die Annahmefrist. Vergleiche deine anderen Angebote.',
      'Bei einer Absage oder Warteliste wechselst du zur Alternative. Bestätige hier nur ein echtes Angebot.',
    ],'Bedingungen und Annahmefrist',{source:programLink,destination:'goals',attest:'Mir liegt eine Zusage vor.'});
  const enrol = make('enrol','Die Einschreibung abschließen',20,
    'Die Einschreibung macht dich offiziell zum Studierenden. Eine Zusage allein reicht dafür nicht.',[
      'Prüfe die Annahmefrist und alle Bedingungen deines Angebots. Folge der Checkliste der Hochschule.',
      abroad ? 'Kläre bei offiziellen Stellen Visum, Finanzierungsnachweis, Krankenversicherung und Wohnraum. Plane ausreichend Vorlauf ein.' : 'Kläre Krankenversicherung, Semesterbeitrag, Wohnraum und die Übermittlung deines Abiturzeugnisses.',
      'Kontrolliere die Einschreibebestätigung und notiere den Termin der Einführungswoche.',
    ],'Wo liegt die Bestätigung und wann beginnt die Einführung?',{source:programLink,attest:'Die Hochschule hat meine Einschreibung bestätigt.'});
  return {programme,alternative,eligibility,tests,funding,routeStep,writing,documents,submit,offer,enrol};
}
