// Takes out what says who someone is from anything people wrote themselves. The app runs it on the phone before sending,
// and the coach function runs it again on what arrives. Rules can miss an unusual name, so the app also asks people not to
// type personal or medical details.
// No imports, so both the app and Deno can use it.

export type Found = 'name' | 'contact' | 'address' | 'number' | 'date' | 'place';
export type Redacted = { text: string; found: Partial<Record<Found, number>> };

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const NAME = "[A-Z][\\p{L}'’-]+";
/** Horizontal space only, so a match never runs on to the next line. */
const GAP = '[^\\S\\r\\n]';
/** What a letter prints before something that identifies the person. The rest of that line goes. */
const LABELS: [Found, string][] = [
  ['date', 'd\\.?o\\.?b\\.?|date of birth|born(?: on)?'],
  ['contact', 'e-?mail|tel(?:ephone)?|phone|mobile|fax|contact(?: number)?'],
  ['number', 'nhs(?: (?:no|number))?|hospital (?:no|number|id)|chi(?: (?:no|number))?|mrn|patient (?:id|no|number)|(?:our|your) ref(?:erence)?|ref(?:erence)?(?: (?:no|number))?|policy(?: (?:no|number))?|passport(?: (?:no|number))?|national insurance(?: (?:no|number))?|ni (?:no|number)|ssn'],
  ['address', '(?:home )?address|post ?code|zip(?: code)?'],
  ['name', '(?:(?:patient|full|first|last|middle|family)(?:[’\']s)? )?name|patient|surname|forenames?|next of kin|emergency contact|consultant|gp|doctor|physio(?:therapist)?|referred by|signed(?: by)?|cc|re|dear|employer'],
];

const RULES: [Found, RegExp, string?][] = [
  ...LABELS.map(([kind, words]): [Found, RegExp, string] => [kind, new RegExp(`^(${GAP}*(?:${words})${GAP}*(?:[:#=]|\\.:)${GAP}*)\\S.*$`, 'gimu'), '$1']),
  ['name', new RegExp(`^(${GAP}*(?:dear|yours sincerely,?|yours faithfully,?|kind regards,?)${GAP}+)\\S.*$`, 'gimu'), '$1'],
  ['contact', /[\w.+%-]+@[\w-]+(?:\.[\w-]+)+/gu],
  ['contact', /\b(?:https?:\/\/|www\.)\S+/giu],
  ['contact', /(?<![\w@])@[a-z]\w{2,}/giu],
  ['date', new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)?[ \\-/.]${MONTH}[ \\-/.,]+(?:19|20)?\\d{2}\\b`, 'giu')],
  ['date', new RegExp(`\\b${MONTH} \\d{1,2}(?:st|nd|rd|th)?,? (?:19|20)\\d{2}\\b`, 'giu')],
  ['date', /\b(?:19|20)\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/gu],
  ['date', /\b\d{1,2}([-/.])\d{1,2}\1(?:19|20)?\d{2}\b/gu],
  // UK postcodes, then US state and ZIP.
  ['address', /\b(?:GIR ?0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[ABD-HJLNP-UW-Z]{2})\b/giu],
  ['address', /\b[A-Z]{2} \d{5}(?:-\d{4})?\b/gu],
  ['address', new RegExp(`\\b(?:flat|apartment|apt|unit)\\.?${GAP}+\\d+[a-z]?\\b,?`, 'giu')],
  // "12 station road" in any case, but not "3 runs on the road". Words that mean other things too need their capitals.
  ['address', new RegExp(`\\b\\d{1,5}[a-z]?,?${GAP}+(?:(?!(?:a|at|by|for|in|my|of|on|per|the|to|with)${GAP})[\\p{L}'’.-]+${GAP}+){1,4}(?:street|road|rd|avenue|ave|lane|crescent|gardens|grove|terrace|boulevard|blvd|mews)\\b`, 'giu')],
  ['address', new RegExp(`\\b\\d{1,5}[a-zA-Z]?,?${GAP}+(?:${NAME}${GAP}+){1,4}(?:St|Ln|Drive|Close|Court|Way|Place|Square|Hill|Park)\\b`, 'gu')],
  ['number', /\b[A-CEGHJ-PR-TW-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/giu],
  ['contact', /(?<![\d.])(?:\+|00)\d[\d ()-]{7,}\d/gu],
  ['contact', /(?<![\d.])\(?0\d{2,5}\)?[ -]?\d{3,4}[ -]?\d{3,4}\b/gu],
  ['number', /(?<![\d.])\d{3}[ -]\d{3}[ -]\d{4}\b/gu],
  ['number', /(?<![\d.])\d{3}-\d{2}-\d{4}\b/gu],
  ['number', /(?<![\d.])\d{6,}\b/gu],
  ['number', /\b[A-Z]{1,3}\d{5,}[A-Z]?\b/gu],
  ['place', new RegExp(`\\b(?:${NAME}${GAP}+|(?:of|and|the)${GAP}+)*${NAME}${GAP}+(?:Hospitals?|Infirmary|Surgery|Clinic|(?:Medical|Health)${GAP}(?:Centre|Center|Practice)|(?:NHS${GAP})?(?:Foundation${GAP})?Trust|University|School|College)\\b`, 'gu')],
  ['name', new RegExp(`\\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Professor|Sir|Dame|Lord|Lady|Rev|Doctor|Nurse|Sister)\\.?${GAP}+(?:[A-Z]\\.?${GAP}+)*${NAME}(?:${GAP}+${NAME}){0,2}`, 'gu')],
  ['name', new RegExp(`((?:[Mm]y|[Tt]he patient[’']s) name(?: is|[’']s)?|[Ii] am called|[Cc]alled me)${GAP}+${NAME}(?:${GAP}+${NAME}){0,2}`, 'gu'), '$1 '],
];

const TAG: Record<Found, string> = { name: '[name]', contact: '[contact]', address: '[address]', number: '[number]', date: '[date]', place: '[place]' };
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * `known` are names to take out wherever they appear, such as the account holder's own. Short ones must match exactly,
 * so that "Will" goes but "I will" stays.
 * A date becomes its year, because "2024" is useful for judging how old an injury is and points at nobody.
 */
export function redact(text: string, known: string[] = []): Redacted {
  const found: Redacted['found'] = {};
  const count = (kind: Found) => { found[kind] = (found[kind] ?? 0) + 1; };
  let out = text.normalize('NFKC');
  for (const [kind, rule, keep] of RULES)
    out = out.replace(rule, (match, first) => {
      const lead = keep === undefined ? '' : `${first}${keep.slice(2)}`;
      // A line that has already been cleaned, by an earlier rule or on an earlier run.
      if (/^\s*\[\w+\][\s.,]*$/.test(match.slice(lead.length))) return match;
      count(kind);
      const year = kind === 'date' && keep === undefined ? /(?:19|20)\d{2}/.exec(match)?.[0] : undefined;
      return lead + (year ?? TAG[kind]);
    });
  // Longest first, so a full name goes in one piece.
  const names = [...new Set(known.map((n) => n.trim().normalize('NFKC')).filter((n) => n.length > 1))].sort((a, b) => b.length - a.length);
  for (const name of names)
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(name)}(?![\\p{L}\\p{N}])`, name.length > 4 ? 'giu' : 'gu'), () => {
      count('name');
      return TAG.name;
    });
  return { text: out, found };
}
