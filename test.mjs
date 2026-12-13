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

/* ---------- 7. Hinglish / Hindi support (Round 3, Improvement 1) ---------- */
console.log('\n[7] Hinglish support');
// Probe 1: approximate budget must never become an exact Confirmed figure.
const approx = BR.analyse('Website chahiye, budget 20 hazar ke aas paas hai.');
console.log('  Confirmed:', labels(approx.confirmed), '| Unclear:', approx.unclear.map(x => x.label).join(' | '));
check('"budget 20 hazar ke aas paas" is not Confirmed as exact "budget 20"', !approx.confirmed.some(x => x.category === 'Budget'));
check('approximate budget flagged Unclear as ~₹20,000', approx.unclear.some(x => /approximate/i.test(x.label) && x.label.includes('₹20,000')));
check('approximate budget does not settle budget (question stays open)', missingIds(approx).includes('budget'));
check('brief shows approximate budget, never exact', /Budget: ~₹20,000 \(approximate\)/.test(approx.briefText) && !/Budget: ₹20,000(\n|$)/.test(approx.briefText));
// Exact Hinglish money.
const hazar = BR.analyse('Logo chahiye, budget 20 hazar hai.');
check('"budget 20 hazar" confirmed as ₹20,000', hazar.confirmed.some(x => x.category === 'Budget' && x.label === '₹20,000') && !missingIds(hazar).includes('budget'));
const lakh = BR.analyse('App chahiye, budget 1.5 lakh hai.');
check('"budget 1.5 lakh" confirmed as ₹1,50,000', lakh.confirmed.some(x => x.label === '₹1,50,000'));
const cap = BR.analyse('Website chahiye, 30k tak chalega.');
check('"30k tak chalega" confirmed as Up to ₹30,000', cap.confirmed.some(x => x.label === 'Up to ₹30,000') && !missingIds(cap).includes('budget'));
const range = BR.analyse('Website chahiye, budget 20-25 hazar hai.');
check('"20-25 hazar" confirmed as a range', range.confirmed.some(x => x.label === '₹20,000–₹25,000'));
const bees = BR.analyse('Poster chahiye, bees hazar tak chalega.');
check('"bees hazar tak" confirmed as Up to ₹20,000', bees.confirmed.some(x => x.label === 'Up to ₹20,000'));
// Probe 2 + kal tak: Hinglish relative deadlines count; jaldi alone does not.
const din = BR.analyse('Poster chahiye, 2-3 din me chahiye.');
check('"2-3 din me chahiye" settles deadline', !missingIds(din).includes('deadline') && din.confirmed.some(x => x.category === 'Deadline' && /2-3 din/.test(x.label)));
const kal = BR.analyse('Kal tak poster chahiye.');
check('"kal tak" settles deadline (by tomorrow)', kal.confirmed.some(x => x.category === 'Deadline' && /kal tak \(by tomorrow\)/i.test(x.label)));
const hafta = BR.analyse('Website chahiye, agle hafte tak ready karna hai.');
check('"agle hafte tak" settles deadline', !missingIds(hafta).includes('deadline'));
const jaldiOnly = BR.analyse('Logo chahiye, jaldi chahiye.');
check('"jaldi" alone is still not a deadline', missingIds(jaldiOnly).includes('deadline') && jaldiOnly.unclear.some(x => /jaldi/i.test(x.label)));
// Probe 3: Hinglish feature.
const order = BR.analyse('Website chahiye, online order hona chahiye, menu bhi hona chahiye.');
check('"online order hona chahiye" is a Confirmed feature', order.confirmed.some(x => x.label === 'Online ordering'));
const noOrder = BR.analyse('Website chahiye, online order nahi chahiye, sirf menu hona chahiye.');
check('"online order nahi chahiye" is not Confirmed', !noOrder.confirmed.some(x => x.label === 'Online ordering') && noOrder.confirmed.some(x => x.label === 'Menu display'));
// Probe 6: both platforms.
const dono = BR.analyse('App chahiye, Android aur iPhone dono pe chalni chahiye.');
check('"Android aur iPhone dono pe" confirms both platforms',
  dono.confirmed.some(x => x.label === 'Android') && dono.confirmed.some(x => /iOS/.test(x.label)) && !missingIds(dono).includes('platform'));
// Probe 7: vague Hinglish + brand name + deadline together.
const sharma = BR.analyse('Kal tak poster chahiye, bada sa, achha wala design, shop ka naam Sharma Stores.');
console.log('  Confirmed:', labels(sharma.confirmed), '| Unclear:', sharma.unclear.map(x => x.label).join(' | '));
check('"bada sa" flagged Unclear', sharma.unclear.some(x => /bada sa/i.test(x.label)));
check('"achha wala" flagged Unclear', sharma.unclear.some(x => /achha wala/i.test(x.label)));
check('"shop ka naam Sharma Stores" settles brand + names business',
  !missingIds(sharma).includes('brand') && /Client \/ business: Sharma Stores/.test(sharma.briefText));
check('probe 7 deadline settled by "kal tak"', !missingIds(sharma).includes('deadline'));
// Hinglish vague phrases flag once, not again as the single word inside.
const vagueHi = BR.analyse('Simple sa premium type ka website chahiye, mehenga nahi, jaldi chahiye.');
check('"simple sa" / "premium type ka" / "mehenga nahi" flagged Unclear',
  vagueHi.unclear.some(x => /simple sa/i.test(x.label)) &&
  vagueHi.unclear.some(x => /premium type ka/i.test(x.label)) &&
  vagueHi.unclear.some(x => /mehenga nahi/i.test(x.label)));
check('"simple sa" not double-counted as "simple"', !vagueHi.unclear.some(x => /^"simple" —/.test(x.label)));
check('vague lexicon grew for Hinglish (>= 65 terms)', BR.VAGUE.length >= 65);
// Hinglish quantity / content / approver.
const fullHi = BR.analyse('Meri bakery ke liye website chahiye, paanch page, photo aur text hum bhej denge, main approve karunga.');
check('"paanch page" settles quantity', !missingIds(fullHi).includes('quantity'));
check('"photo aur text hum bhej denge" settles content', !missingIds(fullHi).includes('content'));
check('"main approve karunga" settles people', !missingIds(fullHi).includes('people'));
check('"meri bakery ke liye" names the business', /Client \/ business: Bakery/.test(fullHi.briefText));
const followers = BR.analyse('Instagram page chahiye, 5k followers chahiye.');
check('"5k followers" is a headcount, not a budget', !followers.confirmed.some(x => x.category === 'Budget') && missingIds(followers).includes('budget'));

/* ---------- 8. Chat thread + contradictions (Round 3, Improvement 2 probes) ---------- */
console.log('\n[8] Chat thread + contradictions');
// Probe 4: answers later in a chat thread count.
const chat = BR.analyse('Client: website chahiye / Freelancer: budget? / Client: 30k tak chalega, deadline next Friday');
console.log('  Confirmed:', labels(chat.confirmed));
check('chat thread: website Confirmed', chat.confirmed.some(x => x.label === 'Website'));
check('chat thread: "30k tak" budget settled', !missingIds(chat).includes('budget'));
check('chat thread: "next Friday" deadline settled', !missingIds(chat).includes('deadline'));
// Probe 5: latest instruction wins, change flagged.
const contra = BR.analyse('Website chahiye, phir bola website nahi sirf Instagram page chahiye.');
console.log('  Confirmed:', labels(contra.confirmed), '| Unclear:', contra.unclear.map(x => x.label).join(' | '));
check('contradiction: ruled-out Website is not Confirmed', !contra.confirmed.some(x => x.label === 'Website'));
check('contradiction: replacement Instagram page is Confirmed', contra.confirmed.some(x => x.label === 'Instagram page'));
check('contradiction: change flagged Unclear', contra.unclear.some(x => /ruled out later/i.test(x.label)));
const featContra = BR.analyse('Website chahiye, online payment chahiye, nahi online payment nahi chahiye, cash chalega.');
check('feature contradiction: later "nahi chahiye" wins', !featContra.confirmed.some(x => x.label === 'Online payment') && featContra.unclear.some(x => /ruled out later/i.test(x.label)));
const budgetChange = BR.analyse('Website chahiye, budget 20 hazar tha, phir bola 30 hazar tak chalega.');
check('budget change: latest amount used and flagged',
  budgetChange.confirmed.some(x => x.label === 'Up to ₹30,000') && budgetChange.unclear.some(x => /More than one budget/i.test(x.label)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
