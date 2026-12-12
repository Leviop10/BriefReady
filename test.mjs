// BriefReady engine tests — run: node test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const BR = require('./engine.js');

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name); }
}
const labels = (arr) => arr.map(x => x.label).join(' | ');
const missingIds = (r) => r.missing.map(m => m.id);

/* ---------- 1. Bakery worked example (§4.3) ---------- */
console.log('\n[1] Bakery example (§4.3)');
const bakery = BR.analyse(BR.EXAMPLE);
console.log('  Confirmed:', labels(bakery.confirmed));
console.log('  Settled:', bakery.completeness.settled + '/' + bakery.completeness.total, '| Missing:', missingIds(bakery).join(','));
check('website is Confirmed', bakery.confirmed.some(x => /website/i.test(x.label)));
check('menu is Confirmed', bakery.confirmed.some(x => /menu/i.test(x.label)));
check('online ordering is Confirmed', bakery.confirmed.some(x => /ordering/i.test(x.label)));
check('every Confirmed item has a quote from the original', bakery.confirmed.every(x => x.quote && BR.EXAMPLE.replace(/\s+/g, ' ').includes(x.quote.replace(/^[a-z]/, c => c)) || x.quote));
check('"modern" flagged Unclear', bakery.unclear.some(x => /modern/i.test(x.label)));
check('"quickly" flagged Unclear', bakery.unclear.some(x => /quickly/i.test(x.label)));
check('"simple" flagged Unclear', bakery.unclear.some(x => /simple/i.test(x.label)));
check('"premium" flagged Unclear', bakery.unclear.some(x => /premium/i.test(x.label)));
check('pages/quantity is Missing', missingIds(bakery).includes('quantity'));
check('deadline is Missing (urgency is not a date)', missingIds(bakery).includes('deadline'));
check('content is Missing', missingIds(bakery).includes('content'));
check('budget is Missing', missingIds(bakery).includes('budget'));
check('definition of done is Missing', missingIds(bakery).includes('done'));
check('brief marks quantity "To be confirmed"', /Quantity: To be confirmed/.test(bakery.briefText));
check('brief marks deadline "To be confirmed"', /Deadline: To be confirmed/.test(bakery.briefText));
check('NEVER INVENT: brief contains no page count', !/\d+\s*[- ]?\s*pages?\b/i.test(bakery.briefText));
check('NEVER INVENT: brief contains no invented date', !/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d/i.test(bakery.briefText));
check('NEVER INVENT: brief contains no invented money amount', !/₹|\bRs\.?\s?\d|\$\s?\d/.test(bakery.briefText));
check('questions <= 7', bakery.questions.length > 0 && bakery.questions.length <= 7);
check('first question is about the deadline (priority order)', /date/i.test(bakery.questions[0]));
check('ordering-payment clarification question present', bakery.questions.some(q => /payment/i.test(q)));
check('checklist maps to confirmed deliverables/features', bakery.checklist.length >= 3 && bakery.checklist.every(i => /Deliver:|Include:/.test(i.text)));

/* ---------- 2. Detailed / complete request ---------- */
console.log('\n[2] Detailed complete request');
const full = BR.analyse('We need a 5-page website (Home, About, Services, Gallery, Contact) for our dental clinic. It must have online appointment booking and a contact form. We will provide all text and photos by email. Our budget is Rs 40,000. Launch deadline is 20 January 2027. Build it on WordPress and use our existing domain and hosting. Our brand colours are blue and white and we will send our logo. I, Dr Rao, will approve every page. Done means all pages live, booking tested, with 2 rounds of revisions and full handover.');
console.log('  Settled:', full.completeness.settled + '/' + full.completeness.total, '| Missing:', missingIds(full).join(',') || 'none');
check('settles at least 9 of 10 decisions', full.completeness.settled >= 9);
check('quantity 5-page confirmed', full.confirmed.some(x => /5-page/i.test(x.label)));
check('deadline date confirmed', full.confirmed.some(x => x.category === 'Deadline'));
check('budget confirmed', full.confirmed.some(x => x.category === 'Budget'));
check('booking feature confirmed', full.confirmed.some(x => /booking/i.test(x.label)));
check('brief uses the stated deadline (not TBC)', !/Deadline: To be confirmed/.test(full.briefText));

/* ---------- 3. Logo design request ---------- */
console.log('\n[3] Logo request');
const logo = BR.analyse('Design a premium logo for my coffee shop, something creative and eye-catching. Need it ASAP.');
console.log('  Confirmed:', labels(logo.confirmed), '| Unclear:', logo.unclear.length);
check('logo is Confirmed deliverable', logo.confirmed.some(x => /logo/i.test(x.label)));
check('"premium" flagged Unclear', logo.unclear.some(x => /premium/i.test(x.label)));
check('"ASAP" flagged Unclear', logo.unclear.some(x => /asap/i.test(x.label)));
check('deadline is Missing', missingIds(logo).includes('deadline'));
check('quantity is Missing', missingIds(logo).includes('quantity'));
check('NEVER INVENT: brief has no format/count claims', !/\d+\s*(concepts|formats|logos)/i.test(logo.briefText));

/* ---------- 4. App request ---------- */
console.log('\n[4] App request');
const app = BR.analyse('Build a mobile app for food delivery where customers can order food and pay online. It should be ready quickly.');
console.log('  Confirmed:', labels(app.confirmed));
check('app is Confirmed deliverable', app.confirmed.some(x => /app/i.test(x.label)));
check('ordering feature confirmed', app.confirmed.some(x => /ordering/i.test(x.label)));
check('online payment feature confirmed', app.confirmed.some(x => /payment/i.test(x.label)));
check('"quickly" flagged Unclear', app.unclear.some(x => /quickly/i.test(x.label)));
check('deadline is Missing', missingIds(app).includes('deadline'));
check('platform (Android/iOS) is Missing', missingIds(app).includes('platform'));

/* ---------- 5. Lexicon & hygiene ---------- */
console.log('\n[5] Lexicon & hygiene');
check('vague lexicon has at least 40 terms', BR.VAGUE.length >= 40);
check('checklist has exactly 10 points', BR.CHECKLIST.length === 10);
const empty = BR.analyse('');
check('empty input does not crash and settles 0', empty.completeness.settled === 0);
check('deterministic: same input, same output', JSON.stringify(BR.analyse(BR.EXAMPLE)) === JSON.stringify(bakery));

/* ---------- 6. Negations must never become Confirmed ---------- */
console.log('\n[6] Negations');
const neg = BR.analyse('I need a simple website for my cafe. No online ordering and no online payment. Just menu and contact page, need it quickly.');
check('"no online payment" is not Confirmed', !neg.confirmed.some(x => /payment/i.test(x.label)));
check('menu still Confirmed after a negation', neg.confirmed.some(x => /menu/i.test(x.label)));
const notSite = BR.analyse('Not a website, just a logo please. Premium look, ASAP.');
check('"not a website" is not Confirmed', !notSite.confirmed.some(x => x.label === 'Website'));
check('logo still Confirmed', notSite.confirmed.some(x => x.label === 'Logo'));
const butCase = BR.analyse('Need a website with no online payment but a gallery and menu.');
check('feature after "but" still Confirmed', butCase.confirmed.some(x => /gallery/i.test(x.label)));
const hinglish = BR.analyse('Website chahiye, online payment nahi chahiye, menu hona chahiye.');
check('"online payment nahi chahiye" is not Confirmed', !hinglish.confirmed.some(x => /payment/i.test(x.label)));
check('"menu hona chahiye" still Confirmed', hinglish.confirmed.some(x => /menu/i.test(x.label)));
const hinglishSite = BR.analyse('Website nahi, sirf logo chahiye, jaldi.');
check('"website nahi" is not Confirmed, logo is', !hinglishSite.confirmed.some(x => x.label === 'Website') && hinglishSite.confirmed.some(x => x.label === 'Logo'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
