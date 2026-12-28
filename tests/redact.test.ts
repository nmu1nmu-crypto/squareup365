import { redact } from '@/lib/redact';

const LETTER = `Riverside Medical Centre
Patient: Jane Q. Example
DOB: 04/07/1981
NHS No: 943 476 5919
Address: 12 Station Road, Leeds, LS1 4DY
Tel: 0113 496 0000

Dear Dr Patel,

I saw Mrs Jane Example on 12th March 2024 at St Mary's Hospital. She can lift 3 x 10 at 42.5 kg.
Email jane@example.com or call +44 7700 900123. Hospital ref AB1234567.
Yours sincerely, Mr A. Jones`;

test('nothing in a letter that says who it is about is left', () => {
  const { text, found } = redact(LETTER);
  for (const gone of ['Jane', 'Example', 'Patel', 'Jones', 'Riverside', 'Mary', '1981', '943', 'Station', 'LS1', '0113', '@', '7700', '1234567', 'March']) expect(text).not.toContain(gone);
  // What is useful for training stays, and a date keeps its year.
  expect(text).toContain('She can lift 3 x 10 at 42.5 kg.');
  expect(text).toContain('2024');
  expect(found.name).toBeGreaterThan(2);
  expect(redact(text).text).toBe(text);
});

test.each([
  'Drop from 19% to 16% by summer, training 3 days a week',
  '5 x 5 at 102.5 kg, rest 90-120 seconds, 10,000 steps a day',
  'I will do Upper Body on Monday and a 10k in May',
  'Bench 100kg x 3, squat 140 kg, 2026 is my year',
  'Ran 5 km in the park, 3 runs on the road, 4 sets of cable row',
  'My way to train: hard at the park run, 20 minutes',
])('leaves ordinary training talk alone: %s', (text) => expect(redact(text).text).toBe(text));

test('takes out the account holder’s names, and only exact matches of short ones', () => {
  expect(redact('Naeem’s push day, will add sets. Will, NAEEM', ['Naeem', 'Will']).text).toBe('[name]’s push day, will add sets. [name], [name]');
});
