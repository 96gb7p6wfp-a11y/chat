/** Read-only official references. A checked older source is not a confirmed 2028 rule. */
export const UNIVERSITY_REFERENCE_VERIFIED_AT = '2026-10-26';
const uclCourse = 'https://www.ucl.ac.uk/study/prospective-students/undergraduate/courses/computer-science-bsc';
const uclGermany = 'https://www.ucl.ac.uk/study/prospectus/international-equivalency/undergraduate/2027/a_star_a_star_a/DE';
const uclEnglish = 'https://www.ucl.ac.uk/study/prospective-students/undergraduate/how-apply/english-language-requirements';
const uclaInternational = 'https://admission.ucla.edu/apply/international-applicants';
const berkeleyPolicy = 'https://admissions.berkeley.edu/apply-to-berkeley/first-year-applicants-uc-berkeley/first-year-policy-changes/';
const berkeleyInternational = 'https://admissions.berkeley.edu/apply-to-berkeley/international-students/requirements-for-international-students/';
const fact = (kind, label, text, sourceUrl, extra = {}) => ({ kind, label, text, sourceUrl, verifiedAt: UNIVERSITY_REFERENCE_VERIFIED_AT, status: 'provisional', ...extra });
const references = {
  ucl: {
    institutionId: 'ucl', institution: 'University College London', programme: 'Computer Science BSc', programmeSpecific: true, referenceYear: 2027, sourceUrl: uclCourse,
    note: 'Offiziell geprüft für Studienbeginn 2027. Für 2028 nur eine vorläufige Orientierung; keine bestätigte 2028-Vorgabe und keine Zulassungszusage.',
    facts: [
      fact('qualification', 'Deutsches Abitur', 'Die Deutschland-Äquivalenz zum geforderten A*A*A nennt das Abitur mit 1,4 insgesamt und zwei Fachnoten von 14 Punkten. Das ist keine Garantie auf einen Studienplatz.', uclGermany, { maxAbiturGrade: 1.4 }),
      fact('subject', 'Mathematik', 'Der Studiengang verlangt A* in Mathematics oder Further Mathematics. Die Deutschland-Äquivalenz ordnet einem verlangten A* 14 Punkte im betreffenden Fach zu; LK/Advanced Level wird bevorzugt, wenn angeboten. Die genaue Nachweisart mit UCL klären.', uclCourse, { supplementarySourceUrl: uclGermany, subjectId: 'mathematics', minPoints: 14, evidenceScope: 'unknown' }),
      fact('admissions-test', 'TARA', 'Für 2027/28 müssen alle Bewerber den Test of Academic Reasoning for Admissions (TARA) zusätzlich zur UCAS-Bewerbung absolvieren. Termine und Registrierung beim offiziellen Testanbieter prüfen. Für 2028 ist diese Regel noch nicht bestätigt.', uclCourse),
      fact('english', 'Englisch · Level 1', 'Der Studiengang nennt Level 1. UCL nennt dafür IELTS Academic 6,5 insgesamt und mindestens 6,0 in jedem Bereich. Andere akzeptierte Nachweise und deren Bedingungen direkt prüfen.', uclEnglish, { supplementarySourceUrl: uclCourse, minimumBand: 6.5, minimumComponentBand: 6 }),
      fact('route', 'Bewerbung über UCAS', 'Bewerbung über UCAS, Studiengangscode G400. Fachspezifische Kriterien, persönliche Angaben und benötigte Nachweise für dein tatsächliches Eintrittsjahr prüfen.', uclCourse),
      fact('deadline', 'Referenzfrist · nur 2027', 'Die Programmseite nennt 13. Januar 2027, 18:00 Uhr britischer Zeit, für Studienbeginn 2027. Diese Frist wird nicht als Bewerbungstermin für 2028 übernommen.', uclCourse, { referenceDeadline: '2027-01-13', referenceTime: '18:00 Europe/London' }),
      fact('cost', 'Gebühren · nur 2027/28', 'Veröffentlichte internationale Studiengebühr für Studienbeginn 2027/28: £48.600 pro Jahr. Lebenshaltungskosten kommen hinzu. Gebührenstatus, spätere Jahre und 2028-Betrag separat prüfen.', uclCourse, { annualTuitionGBP: 48600 }),
    ],
  },
  ucla: {
    institutionId: 'ucla', institution: 'University of California, Los Angeles', programme: '', programmeSpecific: false, referenceYear: null, sourceUrl: uclaInternational,
    note: 'Aktuelle allgemeine Regeln für internationale Bewerber, geprüft am 26.10.2026. Keine gesonderte Bestätigung für Studienbeginn 2028 oder einen bestimmten Studiengang.',
    facts: [
      fact('sat', 'SAT / ACT · nicht berücksichtigt', 'UCLA berücksichtigt SAT/ACT weder für die Zulassung noch für Stipendien. Die aktuelle Seite empfiehlt SAT/ACT auch nicht als Englischnachweis. Für den tatsächlichen Bewerbungsjahrgang erneut prüfen.', uclaInternational, { testPolicy: 'not-used' }),
      fact('english', 'Englisch · Wettbewerbsorientierung', 'UCLA nennt IELTS 7,5 oder höher als konkurrenzfähigen Wert. Das ist eine Empfehlung, keine alleinige Zulassungsschwelle. Ob ein Englischnachweis nötig ist, hängt unter anderem von der bisherigen Unterrichtssprache ab.', uclaInternational, { recommendedBand: 7.5 }),
      fact('qualification', 'Schulabschluss & Länderregeln', 'UCLA verweist internationale Bewerber auf die UC-Länderanforderungen und verlangt eine vollständige, korrekte Schulbiografie. Hier ist keine feste deutsche Abiturnotengrenze für 2028 belegt; UC-GPA nicht selbst aus 15-Punkte-Noten ableiten.', uclaInternational),
    ],
  },
  berkeley: {
    institutionId: 'berkeley', institution: 'University of California, Berkeley', programme: '', programmeSpecific: false, referenceYear: null, sourceUrl: berkeleyPolicy,
    note: 'Aktuelle allgemeine Hochschulregeln, geprüft am 26.10.2026. Für Studienbeginn 2028 und die genaue Fakultät erneut prüfen.',
    facts: [
      fact('sat', 'SAT / ACT · test-free', 'UC Berkeley verwendet SAT/ACT nicht im Zulassungsverfahren. Eingereichte Ergebnisse können nach einer Zulassung für Einstufung oder Anrechnung genutzt werden; das macht SAT nicht zum Zulassungstest.', berkeleyPolicy, { testPolicy: 'not-used' }),
      fact('english', 'Englisch · veröffentlichter Mindestwert', 'Die aktuelle internationale Zulassungsseite nennt IELTS mindestens 6,5 als eine mögliche Form des Englischnachweises. Andere akzeptierte Nachweise und Befreiungen sind gesondert zu prüfen. Dies garantiert keine Zulassung.', berkeleyInternational, { minimumBand: 6.5 }),
      fact('documents', 'Empfehlungen nur nach Einladung', 'Nur ausgewählte Bewerber werden gebeten, zwei Empfehlungsschreiben einzureichen. Berkeley akzeptiert keine unaufgefordert eingesandten Empfehlungsschreiben; die konkrete Einladung beachten.', berkeleyPolicy),
    ],
  },
};

// These are editable options, never a declaration of the applicant's major.
// Keep dated examples out of the verified-deadline and automatic-target paths.
export const PROGRAMMES = {
  ucla: { name: 'Business Economics B.A.', url: 'https://economics.ucla.edu/undergraduate/current-students/majors-and-minors/business-economics' },
  berkeley: { name: 'M.E.T. · Mechanical Engineering + Business', url: 'https://met.berkeley.edu/admissions/freshman-admissions/' },
  ucsd: { name: 'Business Economics B.S.', url: 'https://rady.ucsd.edu/programs/undergraduate/majors/business-economics/' },
  goethe: { name: 'Wirtschaftswissenschaften B.Sc.', url: 'https://www.uni-frankfurt.de/de/studium/studiengaenge/wirtschaftswissenschaften-bachelor' },
  mainz: { name: 'Wirtschaftsinformatik dual B.Sc.', url: 'https://www.hs-mainz.de/studium/studiengaenge/wirtschaft/wirtschaftsinformatik-dual-bsc/uebersicht/' },
};
export const UC_IDS = ['ucla', 'berkeley', 'ucsd'];
export const UC_ESTIMATE = { annualUSD: 90100, year: '2027/28', sourceUrl: 'https://admission.universityofcalifornia.edu/tuition-financial-aid/tuition-cost-of-attendance/' };
const checked = '2026-12-18';
const snapshot = (kind, label, text, sourceUrl, extra) => fact(kind, label, text, sourceUrl, { verifiedAt: checked, ...extra });
const international = 'https://admission.universityofcalifornia.edu/admission-requirements/international-applicants/applying-for-admission/';
const application = 'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/filling-out-the-application.html';
const ucFacts = [
  snapshot('overall', 'Internationaler Schulabschluss', 'Für Erstbewerber nennt die UC eine Hochschulzugangsberechtigung und 15 Jahreskurse mit GPA 3,4. Originalnoten angeben. Die UC beurteilt die Gleichwertigkeit.', international),
  snapshot('subject', 'Fächer im gesamten Schulverlauf', '2 Jahre Geschichte, 4 Jahre Literatur und Schreiben in der Unterrichtssprache, 3 Jahre Mathematik, 2 Jahre Naturwissenschaften mit Inhalten aus zwei Bereichen (Bio, Chemie, Physik), 2 Jahre zweite Sprache, 1 Jahr Kunst und 1 weiterer Kurs. Ausnahmen und Zuordnung prüfen. Informatik zählt erst als zusätzliche Naturwissenschaft.', international),
  snapshot('documents', 'Zeugnisse', 'Alle Kurse und Noten exakt erfassen. Bei Zulassung müssen die Schulen offizielle Unterlagen ab Klasse 9 direkt übermitteln.', international),
  snapshot('profile', 'Engagement und Texte', 'Wichtige Aktivitäten und Auszeichnungen auswählen. Vier von acht persönlichen Fragen beantworten.', application),
  snapshot('deadline', 'UC Application · Herbst 2027', 'Einreichung vom 1. Oktober bis 30. November 2026. Zusatzfristen der Studiengänge gesondert prüfen.', 'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/dates-and-deadlines.html', { referenceYear: 2027 }),
  snapshot('cost', 'UC-Durchschnitt · 2027/28', '90.100 USD pro Jahr mit Campuswohnung als neuer Nonresident, einschließlich indirekter Kosten. Campus und Lebensstil verändern den Betrag.', UC_ESTIMATE.sourceUrl, { referenceYear: 2027 }),
  snapshot('aid', 'Finanzierung', 'Für internationale Studierende sind Darlehen meist ausgeschlossen und nur wenige Stipendien zugänglich. Für das Visum ist ein Finanzierungsnachweis nötig.', 'https://admission.universityofcalifornia.edu/tuition-financial-aid/who-can-get-financial-aid/'),
];
const sdRequirements = 'https://admissions.ucsd.edu/first-year/application-requirements.html';
const frankfurtDates = 'https://www.uni-frankfurt.de/de/studium/bewerbung-einschreibung/grundstaendige-studiengaenge/termine-fristen';
const mainzEntry = 'https://www.hs-mainz.de/studium/studiengaenge/wirtschaft/wirtschaftsinformatik-dual-bsc/uebersicht/zugaenge/';
const campusFacts = {
  ucsd: [
    snapshot('qualification', 'Deutschland', 'UC San Diego nennt für Deutschland das Abitur. Das Zeugnis soll direkt von der Schule kommen.', 'https://admissions.ucsd.edu/international/index.html'),
    snapshot('english', 'Englischnachweis', 'Bei Nachweispflicht ist IELTS ab 7,0 eine Option. Unterrichtssprache und akzeptierte Alternativen prüfen.', sdRequirements, { minimumBand: 7 }),
    snapshot('sat', 'SAT / ACT', 'Für Zulassung und Stipendien nicht berücksichtigt.', sdRequirements, { testPolicy: 'not-used' }),
  ],
  goethe: [
    snapshot('documents', 'Abiturzeugnis', 'Bei direkter Bewerbung muss die Hochschulzugangsberechtigung bis Fristende vollständig vorliegen. Vorläufige Zeugnisse reichen nicht.', frankfurtDates),
    snapshot('cost', 'Sommersemester 2027', '409,30 € Semesterbeitrag. Lebenshaltung separat kalkulieren.', 'https://www.uni-frankfurt.de/de/studium/studienorganisation/studierendenservice/studium-weiterfuehren-beenden'),
    snapshot('aid', 'Förderung', 'BAföG-Anspruch und Stipendien mit dem Studierendenwerk prüfen.', 'https://www.wiwi.uni-frankfurt.de/studium/service-beratung/studienfinanzierung'),
  ],
  mainz: [
    snapshot('cost', 'Sommersemester 2027', '363 € Semesterbeitrag. Lebenshaltung und mögliche Zusatzkosten separat kalkulieren.', 'https://www.hs-mainz.de/fileadmin/Hochschule/Studierendenbuero/Zusammensetzung_Semesterbeitrag_Sommersemester_2027.pdf'),
    snapshot('aid', 'Förderung', 'BAföG und Studienstarthilfe auf persönliche Anwendbarkeit prüfen.', 'https://www.hs-mainz.de/studium/im-studium/finanzierung-und-stipendien/'),
  ],
};
const programmeFacts = {
  ucla: [
    snapshot('route', 'Business Economics', 'Nach der Aufnahme sind die Pre-Major-Vorgaben zu erfüllen. Für Nicht-Transferstudierende muss der Major bis Ende des 8. regulären Quartals erklärt sein.', PROGRAMMES.ucla.url),
  ],
  berkeley: [
    snapshot('route', 'M.E.T.', 'Maschinenbau und Business sind als Doppelabschluss möglich. In der UC-Bewerbung einen M.E.T.-Track wählen.', PROGRAMMES.berkeley.url),
    snapshot('admissions-test', 'M.E.T. · Zusatzbewerbung 2026', 'Essay und Video im MAP@Berkeley-Portal waren bis 14. Dezember 2026, 23:59 Uhr Pazifikzeit einzureichen. Für spätere Zyklen erneut prüfen.', PROGRAMMES.berkeley.url),
  ],
  ucsd: [
    snapshot('route', 'Business Economics', 'Gemeinsamer Studiengang der Rady School und des Department of Economics. Die Module verbinden betriebliche Entscheidungen mit Marktanalyse.', PROGRAMMES.ucsd.url),
  ],
  goethe: [
    snapshot('qualification', 'Wirtschaftswissenschaften', 'Örtlich zulassungsbeschränkt, Start im Winter oder Sommer. Frühere NC-Werte sind keine festen Schwellen für spätere Verfahren.', PROGRAMMES.goethe.url, { supplementarySourceUrl: 'https://www.uni-frankfurt.de/de/studium/bewerbung-einschreibung/grundstaendige-studiengaenge/auswahlverfahren-nc' }),
    snapshot('english', 'Sprache', 'Unterrichtssprache Deutsch. Etwaige Nachweispflichten für das eigene Zeugnis klären.', PROGRAMMES.goethe.url),
    snapshot('deadline', 'Wintersemester · örtlicher NC', 'Allgemeiner Zeitraum 1. Juni bis 15. Juli. DoSV-Fristen und den konkreten Jahrgang prüfen.', frankfurtDates),
  ],
  mainz: [
    snapshot('qualification', 'Duales Studium', 'Die allgemeine Hochschulreife ist ein möglicher Zugang. Je nach Variante sind Ausbildung, Berufstätigkeit oder Praktika nachzuweisen.', mainzEntry),
    snapshot('documents', 'Praxisintegrierte Variante', 'Unterzeichneter Kooperationsvertrag und Bestätigung über 30 Wochen fachbezogenes Praktikum an vier Tagen pro Woche im ersten Jahr. Weitere Praktika einplanen.', mainzEntry),
    snapshot('english', 'Sprachen', 'Deutsch und Englisch. Der Englisch-Nachweis ist laut Zugangsseite keine Zulassungsvoraussetzung für die ersten beiden Semester. Späteren Termin klären.', mainzEntry),
    snapshot('deadline', 'Wintersemester 2026/27', 'Voraussichtlich Mitte Mai bis 15. Juli 2026. Betriebe können deutlich früher auswählen.', PROGRAMMES.mainz.url, { referenceYear: 2026 }),
  ],
};

/** Omit programme-specific facts as soon as the learner changes programmes. */
export function programmeReferences(goal) {
  const id = goal.institutionId, programme = PROGRAMMES[id];
  if (!programme) return [];
  return [
    ...(goal.programme === programme.name ? programmeFacts[id] : []),
    ...(campusFacts[id] || []),
    ...(UC_IDS.includes(id) ? ucFacts : []),
  ].map(item => ({ ...item }));
}

/** Keep the original institutional snapshots accessible independently of a programme. */
export function getOfficialUniversityReference(institutionId, programme) {
  const historical = references[institutionId];
  if (historical && (programme === undefined || historical.programmeSpecific)) {
    if (historical.programmeSpecific && programme !== undefined && !/^(computer science|informatik)( b\.?sc\.?)?( · .*)?$/i.test(programme)) return null;
    return structuredClone({ ...historical, verifiedAt: UNIVERSITY_REFERENCE_VERIFIED_AT, status: 'provisional' });
  }
  if (!Object.hasOwn(PROGRAMMES, institutionId)) return null;
  const preset = PROGRAMMES[institutionId];
  const selected = programme ?? preset.name;
  return {
    institutionId, programme: selected, programmeSpecific: selected === preset.name,
    referenceYear: null, status: 'provisional', verifiedAt: checked,
    facts: [...programmeReferences({ institutionId, programme: selected }), ...structuredClone(historical?.facts || [])],
  };
}
