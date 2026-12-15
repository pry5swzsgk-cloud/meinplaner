import type { Sprache } from '../../i18n';

/**
 * Plannys Sprachverständnis (verstehen.ts) arbeitet auf Deutsch. Englische und spanische Nachrichten werden vorher
 * in diese Form gebracht: Zeiten, Tage, Fristen, Arten und Befehlswörter werden übersetzt, alles andere bleibt, wie
 * es getippt wurde. So landet „Dentist“ als „Dentist“ im Kalender und nicht als „Zahnarzt“.
 *
 * Die Regeln laufen der Reihe nach. Spätere Regeln dürfen sich auf deutsche Wörter verlassen, die frühere erzeugt haben
 * (z. B. „bis“ vor „Freitag“).
 */

const A = '(?<![\\p{L}\\p{N}])';
const Z = '(?![\\p{L}\\p{N}])';
const w = (woerter: string) => `${A}(?:${woerter})${Z}`;

type Ersatz = string | ((m: string, ...g: string[]) => string);
type Regel = [RegExp, Ersatz];
const r = (muster: string, ersatz: Ersatz): Regel => [new RegExp(muster, 'giu'), ersatz];

function anwenden(text: string, regeln: Regel[]): string {
  let s = text;
  for (const [re, e] of regeln) s = typeof e === 'string' ? s.replace(re, e) : s.replace(re, e);
  return s.replace(/\s+/g, ' ').trim();
}

const zwei = (n: number) => String(n).padStart(2, '0');
/** Zeiten mit Minuten gelten in verstehen.ts als eindeutig: „3pm“ wird „15:00 Uhr“, nicht „15 Uhr“ oder „3 Uhr“. */
const uhrzeit = (h: number, min = 0) => `${zwei(((h % 24) + 24) % 24)}:${zwei(min)} Uhr`;

/** Deutsche Wörter, mit denen nach der Übersetzung eine Tagesangabe beginnt. */
const TAGESWORT =
  '(?:\\d|heute|morgen|übermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|nächste|diese|kommende|ende|anfang|mitte|' +
  'jahresende|wochenende|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)';

const WT_DE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MONATE_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Nimmt Ganz-Satz-Antworten („yes“, „gracias“) vorweg: Sie werden zu einem deutschen Wort, das verstehen.ts kennt. */
function ganzerSatz(text: string, tabelle: [RegExp, string][]): string | null {
  const kurz = text.toLowerCase().replace(/^[¿¡\s]+|[\s.!?¡¿]+$/g, '');
  for (const [re, ziel] of tabelle) if (re.test(kurz)) return ziel;
  return null;
}

// ---------- Englisch ----------

const EN_ZAHL: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const EN_TAGESZEIT: Record<string, string> = { morning: 'morgens', afternoon: 'nachmittags', evening: 'abends', night: 'nachts' };
const EN_ZAHLWORT = Object.keys(EN_ZAHL).join('|');
const EN_WT = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const EN_MONATE: [string, number][] = [
  ['january|jan', 1],
  ['february|feb', 2],
  ['march|mar', 3],
  ['april|apr', 4],
  ['may', 5],
  ['june|jun', 6],
  ['july|jul', 7],
  ['august|aug', 8],
  ['september|sept|sep', 9],
  ['october|oct', 10],
  ['november|nov', 11],
  ['december|dec', 12],
];
const EN_MONAT = EN_MONATE.map(([m]) => m).join('|');
/** Ohne Zahl daneben nur volle Namen, und „May“ gar nicht: „may“ ist sonst ein Hilfsverb. */
const EN_MONAT_VOLL = 'january|february|march|april|june|july|august|september|october|november|december';
const enMonat = (s: string) => MONATE_DE[(EN_MONATE.find(([m]) => new RegExp(`^(?:${m})$`, 'i').test(s))?.[1] ?? 1) - 1];
const enWt = (s: string) => WT_DE[EN_WT.indexOf(s.toLowerCase().replace(/s$/, ''))];

const EN_GANZ: [RegExp, string][] = [
  [/^(no thanks|no thank you|cancel|stop|never ?mind|forget it|abort)$/, 'abbrechen'],
  [/^(yes|yeah|yep|yup|sure|of course|ok|okay|do it|go ahead|please do|yes please|correct|right)$/, 'ja'],
  [/^(no|nope|nah|not now|rather not|none|never|no deadline)$/, 'nein'],
  [/^(hello|hi|hey|hiya|good (morning|afternoon|evening))( planny)?$/, 'hallo'],
  [/^(thanks|thank you|thx|ty|great|perfect|awesome|cool|nice|thanks a lot|thank you very much|great thanks)$/, 'danke'],
  [/^(help|what can you do|how does this work|how do you work)$/, 'hilfe'],
];

const EN: Regel[] = [
  // Gruß am Anfang einer längeren Nachricht.
  r(`^(?:hello|hi|hey|good\\s+(?:morning|afternoon|evening))(?:\\s+planny)?\\s*[,!.:]?\\s+(?=\\S)`, ''),
  // Wo es hingehört, fällt es weg: „in my calendar“, „to my list“.
  r(`${A}(?:in|to|on|into|onto)\\s+(?:my|the)\\s+(?:calendar|planner|list|to-?do\\s+list|schedule)${Z}`, ' '),
  // Fragen.
  r(`^(?:what'?s|what\\s+is|what\\s+are)${Z}`, 'was'),
  r(`^(?:when'?s|when\\s+is|when\\s+are)${Z}`, 'wann ist'),
  r(`^when${Z}`, 'wann'),
  r(`^which${Z}`, 'welche'),
  r(`^what${Z}`, 'was'),
  r(`^(?:do\\s+i\\s+have|have\\s+i\\s+got|is\\s+there|are\\s+there|anything)${Z}`, 'habe ich'),
  // Zahlwörter neben Uhrzeiten und Mengen: „three pm“, „at five“, „two days“.
  r(`${A}(${EN_ZAHLWORT})(?=\\s*(?:a\\.?m\\.?|p\\.?m\\.?|o'?clock|hours?|hrs?|minutes?|mins?|days?|weeks?|months?)${Z})`, (_m, n) => String(EN_ZAHL[n.toLowerCase()])),
  r(`${A}(at|around|about)\\s+(${EN_ZAHLWORT})${Z}`, (_m, p, n) => `${p} ${EN_ZAHL[n.toLowerCase()]}`),
  r(`${A}(in|for)\\s+(?:a|an|one)\\s+(?=(?:hours?|days?|weeks?|months?)${Z})`, '$1 1 '),
  // Uhrzeiten.
  r(`${A}half\\s+past\\s+(\\d{1,2})${Z}`, (_m, h) => `${h}:30`),
  r(`${A}quarter\\s+past\\s+(\\d{1,2})${Z}`, (_m, h) => `${h}:15`),
  r(`${A}quarter\\s+to\\s+(\\d{1,2})${Z}`, (_m, h) => `${Number(h) === 0 ? 23 : Number(h) - 1}:45`),
  r(`${A}(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)(?![\\p{L}])`, (_m, h, min, ap) =>
    uhrzeit((Number(h) % 12) + (/^p/i.test(ap) ? 12 : 0), min ? Number(min) : 0),
  ),
  r(w('noon|midday'), '12:00 Uhr'),
  r(w('midnight'), '00:00 Uhr'),
  r(`${A}o'?clock${Z}`, 'Uhr'),
  r(`${A}(?:from)\\s+(?=\\d)`, 'von '),
  r(`${A}(?:between)\\s+(?=\\d)`, 'zwischen '),
  r(`(?<=\\d(?:\\s*Uhr)?)\\s+(?:to|until|till|-)\\s+(?=\\d)`, ' bis '),
  r(`(?<=\\d(?:\\s*Uhr)?)\\s+and\\s+(?=\\d)`, ' und '),
  r(`${A}(?:around|about|approximately)\\s+(?=\\d)`, 'gegen '),
  r(`${A}at\\s+(?=\\d)`, 'um '),
  // Dauer und Abstand.
  r(`${A}in\\s+half\\s+an\\s+hour${Z}`, 'in einer halben Stunde'),
  r(`${A}(?:for\\s+)?half\\s+an\\s+hour${Z}`, 'eine halbe Stunde'),
  r(`${A}(?:for\\s+)?(?:an?\\s+)?hour\\s+and\\s+a\\s+half${Z}`, 'anderthalb Stunden'),
  r(`(\\d+(?:[.,]\\d+)?)\\s*(?:hours?|hrs?)${Z}`, '$1 Stunden'),
  r(`(\\d+)\\s*(?:minutes?|mins?)${Z}`, '$1 Minuten'),
  r(`(\\d+)\\s*days?${Z}`, '$1 Tagen'),
  r(`(\\d+)\\s*weeks?${Z}`, '$1 Wochen'),
  r(`(\\d+)\\s*months?${Z}`, '$1 Monaten'),
  r(`${A}for\\s+(?=\\d|eine|anderthalb)`, 'für '),
  // Tage.
  r(w('(?:the\\s+)?day\\s+after\\s+tomorrow'), 'übermorgen'),
  r(w('tomorrow'), 'morgen'),
  r(w('today'), 'heute'),
  r(w('tonight'), 'heute abends'),
  r(w('this\\s+morning'), 'heute morgens'),
  r(w('this\\s+afternoon'), 'heute nachmittags'),
  r(w('this\\s+evening'), 'heute abends'),
  r(`${A}(?:(next|this|coming)\\s+)?(${EN_WT.join('|')})s?${Z}`, (_m, zusatz, tag) => {
    const z = zusatz?.toLowerCase();
    return `${z === 'next' ? 'nächsten ' : z === 'this' ? 'diesen ' : z === 'coming' ? 'kommenden ' : ''}${enWt(tag)}`;
  }),
  // Tageszeit nur, wo sie sicher eine ist: „in the evening“, „Friday evening“. „Game night“ bleibt ein Titel.
  r(w('in\\s+the\\s+morning'), 'morgens'),
  r(w('in\\s+the\\s+afternoon'), 'nachmittags'),
  r(w('in\\s+the\\s+evening'), 'abends'),
  r(w('at\\s+night'), 'nachts'),
  r(w('(?:at\\s+)?lunchtime'), 'mittags'),
  r(`(?<=${A}(?:morgen|heute|${WT_DE.join('|')})\\s+)(morning|afternoon|evening|night)${Z}`, (m) => EN_TAGESZEIT[m.toLowerCase()] ?? m,
  ),
  r(w('next\\s+week'), 'nächste Woche'),
  r(w('this\\s+week'), 'diese Woche'),
  r(w('(?:by\\s+)?(?:the\\s+)?end\\s+of\\s+(?:the\\s+)?week'), (m) => `${/^by/i.test(m) ? 'bis ' : ''}Ende der Woche`),
  r(w('(?:by\\s+)?(?:the\\s+)?end\\s+of\\s+(?:the\\s+)?month'), (m) => `${/^by/i.test(m) ? 'bis ' : ''}Ende des Monats`),
  r(w('(?:by\\s+)?(?:the\\s+)?end\\s+of\\s+(?:the\\s+)?year'), (m) => `${/^by/i.test(m) ? 'bis ' : ''}Jahresende`),
  r(w('(?:on|at)\\s+the\\s+weekend'), 'am Wochenende'),
  r(w('(?:by\\s+)?(?:the\\s+)?weekend'), (m) => (/^by/i.test(m) ? 'bis zum Wochenende' : 'Wochenende')),
  r(w('this\\s+Wochenende'), 'dieses Wochenende'),
  r(w('next\\s+Wochenende'), 'nächstes Wochenende'),
  // Daten: „18 December“, „December 18th“, „the 18th of Dec“, „18/12“.
  r(`${A}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${EN_MONAT})\\.?(?:,?\\s+(\\d{4}))?${Z}`, (_m, d, mo, j) => `${d}. ${enMonat(mo)}${j ? ` ${j}` : ''}`),
  r(`${A}(${EN_MONAT})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${Z}`, (_m, mo, d, j) => `${d}. ${enMonat(mo)}${j ? ` ${j}` : ''}`),
  r(`${A}(beginning|start|middle|mid|end)\\s+of\\s+(${EN_MONAT_VOLL})${Z}`, (_m, wann, mo) => {
    const x = wann.toLowerCase();
    return `${x === 'end' ? 'Ende' : x.startsWith('mid') ? 'Mitte' : 'Anfang'} ${enMonat(mo)}`;
  }),
  r(`${A}(${EN_MONAT_VOLL})${Z}`, (m) => enMonat(m)),
  r(`(?<![\\d/])(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])`, (_m, d, mo, j) => `${d}.${mo}.${j ?? ''}`),
  // Vorwörter vor Tagen: Frist, neuer Tag, alter Tag.
  r(`${A}the\\s+(?=\\d)`, ''),
  r(`${A}(?:by|until|till|due(?:\\s+(?:by|on))?|before)\\s+(?=${TAGESWORT})`, 'bis '),
  r(`${A}on\\s+(?=${TAGESWORT})`, 'am '),
  r(`${A}to\\s+(?=${TAGESWORT})`, 'auf '),
  r(`${A}in\\s+(?=(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)${Z})`, 'im '),
  // Priorität und Frist.
  r(w('not\\s+(?:so\\s+|very\\s+)?important|low\\s+priority|unimportant'), 'unwichtig'),
  r(w('very\\s+important|important|urgent|high\\s+priority'), 'wichtig'),
  r(w('(?:no|without(?:\\s+a)?)\\s+(?:deadline|due\\s+date|date)|someday|anytime|whenever'), 'ohne Frist'),
  // Was es ist.
  r(`${A}remind\\s+me(?:\\s+(?:to|about|of|that))?${Z}`, 'erinnere mich an'),
  r(w('my\\s+to-?dos'), 'meine To-dos'),
  r(w('my\\s+goals'), 'meine Ziele'),
  r(w('to-?do\\s+list|task\\s+list'), 'To-do-Liste'),
  r(w('my\\s+tasks'), 'meine To-dos'),
  r(`${A}(?:a|an)\\s+(?=(?:reminder|appointment|task|goal|event|to-?do)${Z})`, ''),
  r(w('new\\s+(?=(?:reminder|appointment|task|goal|event|to-?do))'), 'neuer '),
  r(w('appointments?|events?'), 'Termin'),
  // Mehrere Aufgaben sind die To-do-Liste, eine Aufgabe mit Uhrzeit steht im Kalender (sonst macht verstehen.ts ein To-do daraus).
  r(w('tasks'), 'To-dos'),
  r(w('task'), 'Aufgabe'),
  r(w('goals?'), 'Ziel'),
  // Befehle.
  r(`^(?:please\\s+|can\\s+you\\s+|could\\s+you\\s+|would\\s+you\\s+)*(?:rename)\\s+(?:the\\s+|my\\s+)?(.+?)\\s+(?:to|as)\\s+(.+)$`, 'benenne $1 in $2 um'),
  r(`${A}(?:call\\s+it|it\\s+should\\s+be\\s+called|name\\s+it)\\s+(.+)$`, 'neuer Titel: $1'),
  r(
    `^(?:please\\s+|can\\s+you\\s+|could\\s+you\\s+|would\\s+you\\s+)*(?:add|create|schedule|put|note(?:\\s+down)?|set\\s+up|set|make|plan|book|enter|write\\s+down|save)${Z}(?:\\s+(?:a|an|the|my|new)${Z})*`,
    'erstelle ',
  ),
  r(
    `${A}(?:move|reschedule|change|shift|push(?:\\s+back)?|postpone|update|edit|modify)${Z}(?:\\s+(?:the|my)${Z})?(?:\\s+(it|that|this)${Z})?`,
    (_m, es) => (es ? 'verschiebe es' : 'verschiebe'),
  ),
  r(`${A}(?:delete|remove|cancel|erase|clear|drop|scrap)${Z}(?:\\s+(?:the|my)${Z})?(?:\\s+(it|that|this(?:\\s+one)?)${Z})?`, (_m, es) =>
    es ? 'lösche es' : 'lösche',
  ),
  r(w('instead|actually'), 'doch'),
  r(w('please'), 'bitte'),
  // „I have / I need to …“ am Anfang sagt nichts über den Eintrag.
  r(`^(?:i\\s+(?:have\\s+to|have|need\\s+to|want\\s+to|must|should)|i've\\s+got|i\\s+got|there\\s+is|there's)\\s+`, ''),
  // Nach der Art: „appointment with the dentist“ → „Termin dentist“.
  r(`(Termin|Erinnerung|Aufgabe|Ziel|To-do)\\s*:?\\s+(?:with|at|for|of)\\s+(?:the\\s+|my\\s+|a\\s+)?`, '$1 '),
  r(`^(?:a|an|the)\\s+`, ''),
];

/** Füllwörter in englischen Fragen, die nach der Übersetzung keinen Sinn mehr tragen. */
const EN_FRAGE_FUELL = w(
  "do|does|did|i|have|has|got|is|are|the|my|on|for|any|there|planned|scheduled|happening|coming|up|anything|something|due|left|open|what's|there's",
);

// ---------- Spanisch ----------

const ES_ZAHL: Record<string, number> = { una: 1, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const ES_ZAHLWORT = Object.keys(ES_ZAHL).join('|');
const ES_WT = ['lunes', 'martes', 'mi[eé]rcoles', 'jueves', 'viernes', 's[aá]bado', 'domingo'];
const ES_WT_MUSTER = ES_WT.join('|');
const ES_MONATE = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 's[e]?ptiembre|setiembre', 'octubre', 'noviembre', 'diciembre'];
const ES_MONAT = ES_MONATE.join('|');
const esWt = (s: string) => WT_DE[ES_WT.findIndex((x) => new RegExp(`^(?:${x})$`, 'i').test(s))];
const esMonat = (s: string) => MONATE_DE[ES_MONATE.findIndex((x) => new RegExp(`^(?:${x})$`, 'i').test(s))];

const ES_GANZ: [RegExp, string][] = [
  [/^(no,? gracias|cancela|cancelar|para|olv[ií]dalo|d[eé]jalo|da igual)$/, 'abbrechen'],
  [/^(s[ií]|claro|vale|de acuerdo|ok|okay|hazlo|adelante|por supuesto|s[ií],? por favor|correcto|exacto)$/, 'ja'],
  [/^(no|nop|mejor no|ninguna|nunca|sin fecha)$/, 'nein'],
  [/^(hola|buenas|buenos d[ií]as|buenas tardes|buenas noches)( planny)?$/, 'hallo'],
  [/^(gracias|muchas gracias|genial|perfecto|estupendo|vale,? gracias)$/, 'danke'],
  [/^(ayuda|qu[eé] puedes hacer|c[oó]mo funcionas)$/, 'hilfe'],
];

const ES: Regel[] = [
  r(`[¿¡]`, ''),
  r(`^(?:hola|buenas|buenos\\s+d[ií]as|buenas\\s+tardes)(?:\\s+planny)?\\s*[,!.:]?\\s+(?=\\S)`, ''),
  r(`${A}(?:en|a)\\s+(?:mi|el|la)\\s+(?:calendario|agenda|lista(?:\\s+de\\s+tareas)?|planificador)${Z}`, ' '),
  // Fragen.
  r(`^(?:qu[eé])\\s+(?:tengo|hay|tienes)${Z}`, 'was habe ich'),
  r(`^(?:cu[aá]ndo)\\s+(?:es|son|tengo|ser[aá])${Z}`, 'wann ist'),
  r(`^(?:cu[aá]ndo)${Z}`, 'wann'),
  r(`^(?:cu[aá]les|qu[eé])${Z}`, 'was'),
  r(`^(?:tengo|hay)${Z}`, 'habe ich'),
  // Uhrzeiten.
  r(`${A}(?:a|para)\\s+la\\s+una${Z}`, 'um 1'),
  r(`${A}(a\\s+las|para\\s+las|sobre\\s+las|hacia\\s+las|desde\\s+las|hasta\\s+las|de\\s+las)\\s+(${ES_ZAHLWORT})${Z}`, (_m, p, n) => `${p} ${ES_ZAHL[n.toLowerCase()]}`),
  r(`${A}(\\d{1,2})\\s+y\\s+media${Z}`, '$1:30'),
  r(`${A}(\\d{1,2})\\s+y\\s+cuarto${Z}`, '$1:15'),
  r(`${A}(\\d{1,2})\\s+menos\\s+cuarto${Z}`, (_m, h) => `${Number(h) === 0 ? 23 : Number(h) - 1}:45`),
  r(w('en\\s+punto'), ''),
  r(`${A}de\\s+las\\s+(\\d{1,2}(?::\\d{2})?)\\s+a\\s+las\\s+(?=\\d)`, 'von $1 bis '),
  r(`${A}desde\\s+las\\s+(?=\\d)`, 'von '),
  r(`${A}hasta\\s+las\\s+(?=\\d)`, 'bis '),
  r(`${A}(?:a|para)\\s+las\\s+(?=\\d)`, 'um '),
  r(`${A}(?:sobre|hacia|alrededor\\s+de)\\s+las\\s+(?=\\d)`, 'gegen '),
  r(`${A}de\\s+(?=\\d{1,2}(?::\\d{2})?\\s+a\\s+\\d)`, 'von '),
  r(`(?<=\\d)\\s+a\\s+(?=\\d)`, ' bis '),
  r(w('(?:al\\s+)?mediod[ií]a'), 'mittags'),
  r(w('(?:a\\s+)?medianoche'), '00:00 Uhr'),
  // Tageszeit vor „mañana“: „por la mañana“ ist morgens, „mañana“ allein ist der nächste Tag.
  r(w('esta\\s+ma[nñ]ana'), 'heute morgens'),
  r(w('esta\\s+tarde'), 'heute nachmittags'),
  r(w('esta\\s+noche'), 'heute abends'),
  r(w('(?:de|por)\\s+la\\s+ma[nñ]ana'), 'morgens'),
  r(w('(?:de|por)\\s+la\\s+tarde'), 'nachmittags'),
  r(w('(?:de|por)\\s+la\\s+noche'), 'abends'),
  r(w('de\\s+madrugada'), 'nachts'),
  // Dauer und Abstand.
  r(w('dentro\\s+de'), 'en'),
  r(`${A}en\\s+media\\s+hora${Z}`, 'in einer halben Stunde'),
  r(`${A}en\\s+un\\s+cuarto\\s+de\\s+hora${Z}`, 'in einer Viertelstunde'),
  r(`${A}(?:durante\\s+|por\\s+)?(?:una\\s+)?hora\\s+y\\s+media${Z}`, 'anderthalb Stunden'),
  r(`${A}(?:durante\\s+|por\\s+)?media\\s+hora${Z}`, 'eine halbe Stunde'),
  r(`${A}(${ES_ZAHLWORT})\\s+(?=(?:horas?|minutos?|d[ií]as?|semanas?|mes(?:es)?)${Z})`, (_m, n) => `${ES_ZAHL[n.toLowerCase()]} `),
  r(`(\\d+(?:[.,]\\d+)?)\\s*horas?${Z}`, '$1 Stunden'),
  r(`(\\d+)\\s*minutos?${Z}`, '$1 Minuten'),
  r(`(\\d+)\\s*d[ií]as?${Z}`, '$1 Tagen'),
  r(`(\\d+)\\s*semanas?${Z}`, '$1 Wochen'),
  r(`(\\d+)\\s*mes(?:es)?${Z}`, '$1 Monaten'),
  r(`${A}en\\s+(?=\\d+\\s+(?:Stunden|Minuten|Tagen|Wochen|Monaten)${Z})`, 'in '),
  r(`${A}(?:durante|por)\\s+(?=\\d|eine|anderthalb)`, 'für '),
  // Tage.
  r(w('pasado\\s+ma[nñ]ana'), 'übermorgen'),
  r(w('ma[nñ]ana'), 'morgen'),
  r(w('hoy'), 'heute'),
  r(`${A}(?:hasta|para|antes\\s+del?)\\s+el\\s+(${ES_WT_MUSTER})${Z}`, (_m, tag) => `bis ${esWt(tag)}`),
  r(`${A}(?:el\\s+)?pr[oó]ximo\\s+(${ES_WT_MUSTER})${Z}`, (_m, tag) => `nächsten ${esWt(tag)}`),
  r(`${A}(?:el\\s+)?(${ES_WT_MUSTER})\\s+(?:que\\s+viene|pr[oó]ximo)${Z}`, (_m, tag) => `nächsten ${esWt(tag)}`),
  r(`${A}este\\s+(${ES_WT_MUSTER})${Z}`, (_m, tag) => `diesen ${esWt(tag)}`),
  r(`${A}el\\s+(${ES_WT_MUSTER})${Z}`, (_m, tag) => `am ${esWt(tag)}`),
  r(`${A}(${ES_WT_MUSTER})${Z}`, (_m, tag) => esWt(tag)),
  r(w('(?:la\\s+)?(?:pr[oó]xima\\s+semana|semana\\s+que\\s+viene)'), 'nächste Woche'),
  r(w('esta\\s+semana'), 'diese Woche'),
  r(w('(?:a\\s+|al\\s+)?(?:fin|final)\\s+de\\s+la\\s+semana'), 'Ende der Woche'),
  r(w('(?:este\\s+)?fin\\s+de\\s+semana'), 'Wochenende'),
  r(w('(?:a\\s+)?(?:fin|final|finales)\\s+del?\\s+mes'), 'Ende des Monats'),
  r(w('(?:a\\s+)?(?:fin|final|finales)\\s+del?\\s+a[nñ]o'), 'Jahresende'),
  // Daten: „18 de diciembre (de 2026)“, „a finales de junio“, „en marzo“, „18/12“.
  r(`${A}(?:el\\s+)?(\\d{1,2})\\s+de\\s+(${ES_MONAT})(?:\\s+(?:de\\s+)?(\\d{4}))?${Z}`, (_m, d, mo, j) => `${d}. ${esMonat(mo)}${j ? ` ${j}` : ''}`),
  r(`${A}(?:a\\s+)?(principios|mediados|finales|fin|final)\\s+de\\s+(${ES_MONAT})${Z}`, (_m, wann, mo) => {
    const x = wann.toLowerCase();
    return `${x === 'principios' ? 'Anfang' : x === 'mediados' ? 'Mitte' : 'Ende'} ${esMonat(mo)}`;
  }),
  r(`${A}en\\s+(${ES_MONAT})${Z}`, (_m, mo) => `im ${esMonat(mo)}`),
  r(`${A}(${ES_MONAT})${Z}`, (m) => esMonat(m)),
  r(`(?<![\\d/])(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])`, (_m, d, mo, j) => `${d}.${mo}.${j ?? ''}`),
  r(`${A}(?:el|del)\\s+(?=\\d{1,2}\\.)`, 'am '),
  // Vorwörter vor Tagen.
  r(`${A}(?:hasta|para|antes\\s+del?)\\s+(?:el\\s+|la\\s+)?(?=${TAGESWORT})`, 'bis '),
  r(`${A}(?:al|a)\\s+(?=${TAGESWORT})`, 'auf '),
  // Priorität und Frist.
  r(w('no\\s+es\\s+importante|poco\\s+importante|baja\\s+prioridad|prioridad\\s+baja|sin\\s+importancia'), 'unwichtig'),
  r(w('muy\\s+importante|importante|urgente|alta\\s+prioridad|prioridad\\s+alta'), 'wichtig'),
  r(w('sin\\s+(?:fecha(?:\\s+l[ií]mite)?|plazo|fecha\\s+tope)|alg[uú]n\\s+d[ií]a|cuando\\s+sea'), 'ohne Frist'),
  // Was es ist.
  r(`${A}(?:recu[eé]rdame|recordarme|acu[eé]rdame)(?:\\s+(?:que|de|el|la))?${Z}`, 'erinnere mich an'),
  r(w('mis\\s+(?:tareas|pendientes|to-?dos)'), 'meine To-dos'),
  r(w('mis\\s+(?:objetivos|metas)'), 'meine Ziele'),
  r(w('lista\\s+de\\s+tareas'), 'To-do-Liste'),
  r(w('(?:un\\s+|una\\s+|el\\s+|la\\s+)?recordatorio'), 'Erinnerung'),
  r(w('(?:una\\s+|la\\s+)?cita|(?:un\\s+|el\\s+)?evento'), 'Termin'),
  r(w('(?:las\\s+)?tareas'), 'To-dos'),
  r(w('(?:una\\s+|la\\s+)?tarea'), 'Aufgabe'),
  r(w('(?:un\\s+|una\\s+|el\\s+|la\\s+)?(?:objetivo|meta)'), 'Ziel'),
  r(w('(?:nuevo|nueva)\\s+(?=(?:Erinnerung|Termin|Aufgabe|Ziel|To-do))'), 'neuer '),
  // Befehle.
  r(`^(?:por\\s+favor\\s+)?(?:renombra|cambia\\s+el\\s+nombre\\s+de)\\s+(?:el\\s+|la\\s+)?(.+?)\\s+(?:a|como|por)\\s+(.+)$`, 'benenne $1 in $2 um'),
  r(`${A}(?:ll[aá]malo|ll[aá]mala|que\\s+se\\s+llame)\\s+(.+)$`, 'neuer Titel: $1'),
  r(
    `^(?:por\\s+favor\\s+|puedes\\s+|podr[ií]as\\s+)*(?:a[nñ]ade|a[nñ]adir|agrega|agregar|crea|crear|apunta|apuntar|anota|anotar|pon|poner|programa|programar|agenda|agendar|guarda|mete)(?:me)?${Z}(?:\\s+(?:un|una|el|la|en|nuevo|nueva)${Z})*`,
    'erstelle ',
  ),
  r(`${A}(?:mu[eé]velo|mu[eé]vela|c[aá]mbialo|c[aá]mbiala|p[aá]salo|p[aá]sala|apl[aá]zalo|apl[aá]zala)${Z}`, 'verschiebe es'),
  r(`${A}(?:mueve|cambia|pasa|aplaza|pospon|pos[pó]n|reprograma|traslada|mover|cambiar|modifica|actualiza)${Z}(?:\\s+(?:el|la|mi)${Z})?`, 'verschiebe'),
  r(`${A}(?:b[oó]rralo|b[oó]rrala|elim[ií]nalo|elim[ií]nala|qu[ií]talo|qu[ií]tala|canc[eé]lalo|canc[eé]lala)${Z}`, 'lösche es'),
  r(`${A}(?:borra|elimina|quita|cancela|borrar|eliminar|cancelar|quitar)${Z}(?:\\s+(?:el|la|mi)${Z})?`, 'lösche'),
  r(w('en\\s+su\\s+lugar|en\\s+lugar\\s+de\\s+eso|mejor'), 'doch'),
  r(w('por\\s+favor'), 'bitte'),
  r(`^(?:tengo\\s+que|necesito|quiero|debo)\\s+`, ''),
  r(`(Termin|Erinnerung|Aufgabe|Ziel|To-do)\\s*:?\\s+(?:con|de|del|para|en)\\s+(?:el\\s+|la\\s+|los\\s+|las\\s+|mi\\s+)?`, '$1 '),
  r(`^(?:un|una|el|la)\\s+`, ''),
];

const ES_FRAGE_FUELL = w('el|la|los|las|es|son|tengo|tienes|hay|mi|mis|de|del|para|que|qué|a|en|algo|planeado|programado|pendiente|pendientes');

/**
 * Bringt eine Nachricht in die Form, die verstehen.ts kennt. Deutsch bleibt unverändert, ebenso Knopf-Werte wie „@wahl:1“.
 */
export function aufDeutsch(text: string, sprache: Sprache): string {
  if (sprache === 'de' || !text || text.startsWith('@')) return text;
  const en = sprache === 'en';
  const glatt = text.replace(/[’‘`´]/g, "'");
  const ganz = ganzerSatz(glatt, en ? EN_GANZ : ES_GANZ);
  if (ganz) return ganz;
  const s = anwenden(glatt, en ? EN : ES);
  // In Fragen tragen die übrigen Füllwörter nichts zum gesuchten Thema bei.
  const kopf = /^(?:was|wann ist|wann|welche|habe ich)(?![\p{L}])/iu.exec(s)?.[0];
  if (!kopf) return s;
  const rest = s.slice(kopf.length).replace(new RegExp(en ? EN_FRAGE_FUELL : ES_FRAGE_FUELL, 'giu'), ' ');
  return `${kopf} ${rest}`.replace(/\s+/g, ' ').replace(/\s+([?!.,])/g, '$1').trim();
}
