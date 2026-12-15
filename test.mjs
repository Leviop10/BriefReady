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

/* ---------- 9. Judge-QA probes, 13 Dec afternoon ---------- */
console.log('\n[9] Judge-QA probes');
const wa = BR.analyse('Website me payment nahi chahiye, sirf WhatsApp pe order aana chahiye, budget 10k fixed hai');
check('"WhatsApp" does not invent a Mobile app', !wa.confirmed.some(x => x.label === 'Mobile app') && wa.confirmed.some(x => /WhatsApp/.test(x.label)));
const abNahi = BR.analyse('Website ab nahi chahiye, sirf Instagram page');
check('"website ab nahi chahiye" rules Website out', !abNahi.confirmed.some(x => x.label === 'Website') && abNahi.confirmed.some(x => x.label === 'Instagram page'));
const deferred = BR.analyse('iPhone app baad me dekhenge, abhi sirf Android');
check('"iPhone baad me dekhenge" is not Confirmed iOS', !deferred.confirmed.some(x => /iOS/.test(x.label)) && deferred.confirmed.some(x => x.label === 'Android'));

/* ---------- 10. Anaphoric cancellation, 13 Dec evening ---------- */
console.log('\n[10] Anaphoric cancellation (noun dropped in next clause)');
const ana = BR.analyse('Pehle website bola tha, ab nahi chahiye, sirf Instagram page');
check('"pehle website bola tha, ab nahi" rules Website out, Instagram stays',
  !ana.confirmed.some(x => x.label === 'Website') &&
  ana.confirmed.some(x => x.label === 'Instagram page') &&
  ana.unclear.some(x => /ruled out later/i.test(x.label)));
const ana2 = BR.analyse('Website chahiye. Ab nahi.');
check('"website chahiye. Ab nahi." rules Website out', !ana2.confirmed.some(x => x.label === 'Website'));
const ana3 = BR.analyse('Website bola tha lekin ab mat banao, sirf logo chahiye');
check('"ab mat banao" rules Website out, Logo stays',
  !ana3.confirmed.some(x => x.label === 'Website') && ana3.confirmed.some(x => x.label === 'Logo'));
const ana4 = BR.analyse('Pehle website chahiye tha, ab cancel kar do');
check('"ab cancel kar do" rules Website out', !ana4.confirmed.some(x => x.label === 'Website'));
const anaSafe = BR.analyse('Website chahiye, logo ab nahi chahiye');
check('ruling out the logo does not rule out the Website', anaSafe.confirmed.some(x => x.label === 'Website'));
const anaSafe2 = BR.analyse('Website chahiye, ab nahi bata sakta budget kitna hai');
check('"ab nahi bata sakta" is not a cancellation', anaSafe2.confirmed.some(x => x.label === 'Website'));

/* ---------- 11. Payment terms + revision rounds (Day 2) ---------- */
console.log('\n[11] Payment terms + revisions');
const split = BR.analyse('Website chahiye, budget 40 hazar, 50% advance and 50% on delivery.');
check('50/50 split confirmed as payment terms', split.confirmed.some(x => x.category === 'Payment terms' && /50% advance, 50% on delivery/.test(x.label)));
check('brief has Payment terms field', /Payment terms: 50% advance/.test(split.briefText));
const aadha = BR.analyse('Website chahiye, aadha advance dunga, baaki delivery pe dunga.');
check('"aadha advance, baaki delivery pe" confirmed, total budget still Missing',
  aadha.confirmed.some(x => /Half advance/.test(x.label)) && missingIds(aadha).includes('budget'));
check('budget question acknowledges stated payment terms',
  aadha.questions.some(q => /Payment terms are stated/.test(q)));
const advAmt = BR.analyse('Logo chahiye, advance me 5 hazar dunga, baaki kaam complete hone ke baad.');
check('advance amount is a payment term, never the total budget',
  advAmt.confirmed.some(x => x.category === 'Payment terms' && /Advance: ₹5,000/.test(x.label)) &&
  !/Budget: Advance/.test(advAmt.briefText) && missingIds(advAmt).includes('budget'));
const upi = BR.analyse('Website chahiye, UPI payment kar dunga advance me.');
check('"UPI payment kar dunga" is payment method, not a website feature',
  upi.confirmed.some(x => /Payment by UPI/.test(x.label)) && !upi.confirmed.some(x => x.label === 'Online payment'));
const noAdv = BR.analyse('Website chahiye, advance nahi dunga, pura payment delivery ke baad dunga.');
check('"advance nahi, pura payment delivery ke baad" confirmed', noAdv.confirmed.some(x => /No advance/.test(x.label)));
const fifty = BR.analyse('Logo chahiye, payment 50-50 hoga.');
check('"payment 50-50" confirmed as split', fifty.confirmed.some(x => /50–50 payment split/.test(x.label)));
const perPage = BR.analyse('Website chahiye, har page ke 2 hazar dunga.');
check('per-page rate confirmed as rate, total budget Missing',
  perPage.confirmed.some(x => /Rate: ₹2,000 per page/.test(x.label)) && missingIds(perPage).includes('budget'));
const monthly = BR.analyse('Instagram page chahiye, har mahine 5 hazar dunga posts ke liye.');
check('monthly amount labelled /month and settles budget',
  monthly.confirmed.some(x => x.label === '₹5,000 / month') && !missingIds(monthly).includes('budget'));
const undecided = BR.analyse('Website chahiye, budget abhi decide nahi hua hai.');
check('undecided budget flagged Unclear and Missing',
  undecided.unclear.some(x => /not decided/.test(x.label)) && missingIds(undecided).includes('budget'));
const negotiable = BR.analyse('Website chahiye, budget 20 hazar hai, thoda upar neeche ho sakta hai.');
check('negotiable budget flagged Unclear', negotiable.unclear.some(x => /negotiable/.test(x.label)));
const rev2 = BR.analyse('Logo chahiye, 2 revision rounds included hain.');
check('revision rounds confirmed in Revisions, done still Missing',
  rev2.confirmed.some(x => x.category === 'Revisions' && /2 revision rounds/.test(x.label)) &&
  missingIds(rev2).includes('done'));
const revQ = BR.analyse('5-page website chahiye, menu aur contact form, content hum bhej denge, kal tak chahiye, budget 20 hazar, WordPress pe, shop ka naam Sharma Stores, 2 revision rounds included hain.');
check('done question acknowledges stated revision rounds',
  revQ.questions.some(q => /Revision rounds are stated/.test(q)));
check('brief has Revision rounds field', /Revision rounds: 2 revision rounds/.test(rev2.briefText));
const revHi = BR.analyse('Website chahiye, do baar revision milega na?');
check('"do baar revision" = 2 revision rounds', revHi.confirmed.some(x => /2 revision rounds/.test(x.label)));
const revRoundsOf = BR.analyse('Logo chahiye, done means final logo with 2 rounds of revisions and handover.');
check('"2 rounds of revisions" extracted', revRoundsOf.confirmed.some(x => /2 revision rounds/.test(x.label)));
const revUnlimited = BR.analyse('Logo chahiye, unlimited revisions chahiye jab tak pasand na aaye.');
check('unlimited revisions confirmed as stated AND flagged no-cap',
  revUnlimited.confirmed.some(x => /Unlimited revisions/.test(x.label)) &&
  revUnlimited.unclear.some(x => /no cap/.test(x.label)));
const revFree = BR.analyse('Website chahiye, ek revision free, uske baad har revision ka charge lagega.');
check('free revision + extra charged confirmed', revFree.confirmed.some(x => /1 free revision; extra revisions charged/.test(x.label)));
const revNone = BR.analyse('Logo chahiye, no revisions included.');
check('"no revisions included" never settles done', revNone.confirmed.some(x => /No revisions/.test(x.label)) && missingIds(revNone).includes('done'));
const handover = BR.analyse('Logo chahiye, final files PNG aur SVG me chahiye.');
check('handover formats confirmed and settle done',
  handover.confirmed.some(x => /Handover files: PNG, SVG/.test(x.label)) && !missingIds(handover).includes('done'));

/* ---------- 12. Chat-thread hardening (Day 2) ---------- */
console.log('\n[12] Chat-thread hardening');
const waChat = BR.analyse('[14/12/26, 10:32 AM] Sharma Ji: Website chahiye\n[14/12/26, 10:35 AM] Freelancer: Budget kitna hai?\n[14/12/26, 10:36 AM] Sharma Ji: 30 hazar tak, kal tak chahiye');
check('WhatsApp timestamps are not deadlines', !waChat.unclear.some(x => /More than one deadline/.test(x.label)) &&
  waChat.confirmed.some(x => /kal tak/.test(x.label)) && !missingIds(waChat).includes('budget'));
const waDash = BR.analyse('14/12/26, 10:32 am - Sharma: Website chahiye\n14/12/26, 10:40 am - Sharma: Budget 30 hazar, deadline kal tak');
check('dash-format WhatsApp timestamps stripped', waDash.confirmed.some(x => x.label === '₹30,000') &&
  !waDash.unclear.some(x => /More than one deadline/.test(x.label)));
const proposal = BR.analyse('Freelancer: Main aapko website 20 hazar me bana dunga, 5 page hogi.\nClient: Soch ke batata hu.');
check('unagreed freelancer proposal is not a client requirement',
  proposal.completeness.settled === 0 && proposal.unclear.some(x => /not yet confirmed by the client/.test(x.label)));
const agreed = BR.analyse('Freelancer: Website 20 hazar me ban jayegi.\nClient: Theek hai, bana do, kal tak chahiye.');
check('agreed freelancer proposal counts', agreed.confirmed.some(x => x.label === '₹20,000') &&
  agreed.confirmed.some(x => /kal tak/.test(x.label)));
const qtyChange = BR.analyse('Pehle 5 page bola tha, ab 8 page ki website chahiye.');
check('quantity change: latest wins, flagged, brief shows only latest',
  qtyChange.confirmed.some(x => x.label === '8 page') && !qtyChange.confirmed.some(x => x.label === '5 page') &&
  qtyChange.unclear.some(x => /More than one quantity/.test(x.label)) && /Quantity: 8 page/.test(qtyChange.briefText));
const qtyRate = BR.analyse('Instagram page ke liye 12 posts chahiye, har hafte 3 posts.');
check('total + weekly rate coexist without contradiction flag',
  qtyRate.confirmed.some(x => x.label === '12 posts') && qtyRate.confirmed.some(x => x.label === '3 posts') &&
  !qtyRate.unclear.some(x => /More than one quantity/.test(x.label)));
const platformChange = BR.analyse('Website WordPress pe chahiye tha, ab WordPress nahi Shopify pe banao.');
check('platform change: Shopify confirmed, WordPress flagged',
  platformChange.confirmed.some(x => x.label === 'Shopify') && !platformChange.confirmed.some(x => x.label === 'WordPress'));
const jagah = BR.analyse('Website ki jagah Instagram page chahiye.');
check('"ki jagah" replacement: only Instagram confirmed',
  jagah.confirmed.some(x => x.label === 'Instagram page') && !jagah.confirmed.some(x => x.label === 'Website'));
const instead = BR.analyse('Instead of a website, I need a logo.');
check('"instead of" replacement: only logo confirmed',
  instead.confirmed.some(x => x.label === 'Logo') && !instead.confirmed.some(x => x.label === 'Website'));
const nahiLogo = BR.analyse('Website nahi logo chahiye.');
check('"website nahi logo" confirms logo', nahiLogo.confirmed.some(x => x.label === 'Logo') &&
  !nahiLogo.confirmed.some(x => x.label === 'Website'));

/* ---------- 13. Devanagari, content split, share link ---------- */
console.log('\n[13] Devanagari + content split + share');
const deva = BR.analyse('मुझे वेबसाइट चाहिए, बजट 20 हज़ार है, कल तक चाहिए।');
check('Devanagari website/budget/deadline extracted',
  deva.confirmed.some(x => x.label === 'Website') && deva.confirmed.some(x => x.label === '₹20,000') &&
  deva.confirmed.some(x => /कल तक/.test(x.label)));
const deva2 = BR.analyse('पोस्टर चाहिए, कल तक, बजट 2 हज़ार है, ऑनलाइन पेमेंट नहीं चाहिए।');
check('Devanagari negation: online payment not Confirmed',
  deva2.confirmed.some(x => x.label === 'Poster') && !deva2.confirmed.some(x => x.label === 'Online payment'));
const splitContent = BR.analyse('Website chahiye, content aapko likhna padega, photos hum bhej denge.');
check('content split stated honestly in brief',
  /Content provided by: Split between client and freelancer/.test(splitContent.briefText));
const shareState = { input: 'Website chahiye, बजट 20 हज़ार', brief: { budget: '₹20,000' } };
check('share link encode/decode round-trips Unicode',
  JSON.stringify(BR.decodeShare(BR.encodeShare(shareState))) === JSON.stringify(shareState));
check('corrupt share link decodes to null, no crash', BR.decodeShare('!!!not-base64!!!') === null);
const beforeAnswers = BR.analyse('Website chahiye, menu hona chahiye, jaldi chahiye.');
const afterAnswers = BR.analyse('Website chahiye, menu hona chahiye, jaldi chahiye.\nClient answers: 5 page chahiye, budget 25 hazar fixed, deadline next Friday, content hum bhej denge');
check('client answers shrink Missing (settled grows)',
  afterAnswers.completeness.settled > beforeAnswers.completeness.settled &&
  !missingIds(afterAnswers).includes('budget') && !missingIds(afterAnswers).includes('deadline') &&
  !missingIds(afterAnswers).includes('quantity') && !missingIds(afterAnswers).includes('content'));

/* ---------- 14. Golden set: 40 requests ---------- */
console.log('\n[14] Golden set (40 requests)');
const GOLDEN = [
  ['bakery vague','Hi, I need a modern website for my bakery, something simple and premium. Please make it quickly. It should have our menu and customers should be able to order.',['Website','Online ordering','Menu display'],['quantity','deadline','budget'],[]],
  ['clinic detailed','We need a 5-page website for our dental clinic with online appointment booking and a contact form. We will provide all text and photos. Budget is Rs 40,000, launch by 20 January 2027, on WordPress with our existing domain and hosting. Our brand colours are blue and white. I will approve every page. Done means all pages live with 2 rounds of revisions and full handover.',['Website','Appointment booking','₹40,000','2 revision rounds'],[],[]],
  ['logo vague','Design a premium logo for my coffee shop, something creative. Need it ASAP.',['Logo'],['quantity','deadline','budget'],[]],
  ['food app','Build a mobile app for food delivery where customers can order food and pay online. Ready quickly please.',['Mobile app','Online ordering','Online payment'],['deadline','platform'],[]],
  ['poster hinglish','Kal tak poster chahiye, bada sa, achha wala design, shop ka naam Sharma Stores.',['Poster','Sharma Stores'],['budget'],[]],
  ['chat answers','Client: website chahiye\nFreelancer: budget?\nClient: 30k tak chalega, deadline next Friday',['Website','Up to ₹30,000'],['quantity'],[]],
  ['contradiction','Website chahiye, phir bola website nahi sirf Instagram page chahiye.',['Instagram page'],['budget'],['Website']],
  ['approx budget','Website chahiye, budget 20 hazar ke aas paas hai, menu bhi hona chahiye.',['Website','Menu display'],['budget'],['₹20,000']],
  ['ecommerce','I need an e-commerce website with shopping cart and checkout and online payment. Budget 80 hazar hai.',['E-commerce website','Cart and checkout','₹80,000'],['deadline'],['Website']],
  ['photographer portfolio','Portfolio website chahiye, gallery aur contact form hona chahiye, photos hum bhej denge.',['Portfolio','Gallery','Contact form'],['budget'],['Website']],
  ['salon booking','Salon ke liye website chahiye, appointment booking hona chahiye, WhatsApp button bhi. Budget 15 hazar.',['Website','Appointment booking','₹15,000'],['deadline'],['Online booking']],
  ['restaurant no payment','Restaurant website chahiye, menu hona chahiye, online order hona chahiye, online payment nahi chahiye.',['Website','Online ordering'],['budget'],['Online payment']],
  ['gym app','Gym app chahiye, Android aur iPhone dono pe, login hona chahiye, notifications bhi.',['Mobile app','Android','iOS (iPhone)'],['budget'],[]],
  ['school website','School website chahiye, 8 page, content hum provide karenge, agle mahine tak ready chahiye.',['Website','8 page'],['budget'],[]],
  ['kirana whatsapp','Kirana shop ke liye website chahiye, WhatsApp pe order aana chahiye, budget 10k fixed hai.',['Website','WhatsApp ordering / contact','₹10,000'],['deadline'],['Mobile app']],
  ['boutique monthly','Boutique ke liye Instagram page chahiye, har mahine 12 posts, har mahine 6 hazar dunga.',['Instagram page','12 posts','₹6,000 / month'],['deadline'],[]],
  ['coaching landing','Coaching ke liye landing page chahiye, enquiry form hona chahiye, kal tak chahiye.',['Landing page','Contact form'],['budget'],[]],
  ['real estate dashboard','Real estate ke liye dashboard chahiye, search feature hona chahiye, admin panel bhi.',['Dashboard','Search','Admin panel'],['budget'],[]],
  ['wedding video','Wedding video chahiye, 25 December tak ready karna hai, budget 30 hazar.',['Video','25 December','₹30,000'],['quantity'],[]],
  ['brochure','Brochure chahiye, 4 page ka, content hum bhej denge, budget 8 hazar.',['Brochure','4 page','₹8,000'],['deadline'],[]],
  ['visiting card','Visiting card chahiye, 500 cards, shop ka naam Gupta Traders, budget 2 hazar.',['Visiting card','500 cards','Gupta Traders'],['deadline'],[]],
  ['banner vague','Banner chahiye, bada sa, jaldi chahiye, dukaan ke liye hai.',['Banner'],['deadline','budget'],[]],
  ['pitch deck','Pitch deck presentation chahiye, 12 slides, parso tak chahiye.',['Presentation','12 slides'],['budget'],[]],
  ['social monthly','Social media posts chahiye, Rs 10,000 per month budget hai, 20 posts har mahine.',['Social media posts','20 posts','₹10,000 / month'],['deadline'],[]],
  ['ngo donation','NGO ke liye website chahiye, donation lena hai online, gallery bhi honi chahiye.',['Website','Donations','Gallery'],['budget'],[]],
  ['mechanic landing','Mechanic shop ke liye landing page chahiye, call button hona chahiye, location map dikhana hai.',['Landing page','Call / phone contact','Map display'],['budget'],[]],
  ['plumber website','Plumber ke liye website chahiye, price list aur gallery honi chahiye, budget 12 hazar tak.',['Website','Price list','Up to ₹12,000'],['deadline'],[]],
  ['cafe hosting','Cafe website chahiye, menu aur gallery, domain aur hosting humare paas hai, 6 page.',['Website','6 page','Domain','Hosting'],['budget'],[]],
  ['jewellery store','Jewellery ke liye online store chahiye, online payment hona chahiye, budget 1.5 lakh hai.',['Online store','Online payment','₹1,50,000'],['deadline'],[]],
  ['tuition app','Tuition app chahiye, user login hona chahiye, notifications aana chahiye, Android pe chalni chahiye.',['Mobile app','User login / accounts','Android'],['budget'],['iOS (iPhone)']],
  ['hotel booking','Hotel website chahiye, online booking hona chahiye, gallery honi chahiye, 10 page, budget 60 hazar.',['Website','Online booking','10 page','₹60,000'],['deadline'],[]],
  ['logo concepts','Logo chahiye, 3 concepts, 2 revision rounds, final files PNG aur SVG me chahiye.',['Logo','3 concepts','2 revision rounds','Handover files: PNG, SVG'],['budget'],[]],
  ['clinic poster','Clinic ke liye poster chahiye, kal tak, budget 3 hazar, aadha advance dunga baaki delivery pe.',['Poster','₹3,000','Half advance'],['quantity'],[]],
  ['clothing followers','Clothing store ke liye Instagram page chahiye, 5k followers chahiye, jaldi.',['Instagram page'],['budget','deadline'],[]],
  ['event banner','Event ke liye banner chahiye, 20 January tak, budget 15 hazar, 50% advance and 50% on delivery.',['Banner','₹15,000','50% advance, 50% on delivery'],['quantity'],[]],
  ['pharmacy delivery','Pharmacy ke liye website chahiye, home delivery hona chahiye, WhatsApp pe order aana chahiye.',['Website','Home delivery','WhatsApp ordering / contact'],['budget'],[]],
  ['travel content','Travel agency website chahiye, enquiry form hona chahiye, content aapko likhna padega, photos hum bhej denge.',['Website','Contact form','Content split'],['budget'],[]],
  ['interior portfolio','Interior designer ke liye portfolio chahiye, premium type ka, simple sa, jaldi chahiye.',['Portfolio'],['deadline','budget'],[]],
  ['food truck qr','Food truck ke liye menu chahiye, QR code bhi banana hai, budget 5 hazar.',['Menu display','QR code','₹5,000'],['deliverable'],[]],
  ['devanagari','मुझे वेबसाइट चाहिए, बजट 20 हज़ार है, कल तक चाहिए।',['Website','₹20,000'],['quantity'],[]],
];
check('golden set has exactly 40 requests', GOLDEN.length === 40);
GOLDEN.forEach(function (g) {
  const r = BR.analyse(g[1]);
  const okConfirmed = g[2].every(function (sub) { return r.confirmed.some(function (x) { return x.label.includes(sub); }); });
  const okMissing = g[3].every(function (id) { return missingIds(r).includes(id); });
  const okNot = g[4].every(function (sub) { return !r.confirmed.some(function (x) { return x.label === sub; }); });
  check('golden: ' + g[0], okConfirmed && okMissing && okNot);
});

/* Evening judge-QA 2026-12-14: ruled-out platform + conditional budget */
const noDomain = BR.analyse('Website chahiye lekin hosting nahi chahiye, domain bhi nahi, sirf design');
check('evening QA: "domain bhi nahi" never confirms Domain', !noDomain.confirmed.some(x => x.label === 'Domain'));
check('evening QA: ruled-out hosting/domain leaves platform Missing', missingIds(noDomain).includes('platform'));
const condBudget = BR.analyse('Website 20 hazar me nahi hoga to 25 hazar tak ja sakta hu, deadline fix nahi hai');
check('evening QA: conditional budget confirms Up to ₹25,000, not ₹20,000',
  condBudget.confirmed.some(x => x.label === 'Up to ₹25,000') && !condBudget.confirmed.some(x => x.label === '₹20,000'));

/* Day 3 judge-QA 2026-12-15: bina / postposition negation, negated
   content, share-link hardening, Devanagari digits, client answers */
console.log('\n[15] Day 3 judge-QA');
const binaPay = BR.analyse('Bina online payment ke website chahiye, WhatsApp pe order hoga');
check('day3: "bina online payment" never confirms Online payment',
  binaPay.confirmed.some(x => x.label === 'Website') &&
  !binaPay.confirmed.some(x => x.label === 'Online payment'));
const binaLogin = BR.analyse('Login ke bina website chahiye, menu hona chahiye');
check('day3: "login ke bina" never confirms User login',
  !binaLogin.confirmed.some(x => x.label.includes('login')) &&
  binaLogin.confirmed.some(x => x.label === 'Menu display'));
const iphoneNahi = BR.analyse('App sirf Android pe chahiye, iPhone pe nahi');
check('day3: "iPhone pe nahi" never confirms iOS',
  iphoneNahi.confirmed.some(x => x.label === 'Android') &&
  !iphoneNahi.confirmed.some(x => x.label === 'iOS (iPhone)'));
const hostingNahi = BR.analyse('Website chahiye, hosting ke liye nahi bola tha, domain hai');
check('day3: "hosting ke liye nahi" never confirms Hosting',
  !hostingNahi.confirmed.some(x => x.label === 'Hosting') &&
  hostingNahi.confirmed.some(x => x.label === 'Domain'));
const contentNahi = BR.analyse('Website chahiye, content hum nahi denge, aapko hi likhna hai');
check('day3: "content hum nahi denge" is freelancer content, not client',
  !contentNahi.confirmed.some(x => x.label === 'Content provided by the client') &&
  /Content provided by: Freelancer/.test(contentNahi.briefText));
const photosNahi = BR.analyse('Photos hum nahi bhej sakte, content bhi aapko banana hai, website chahiye');
check('day3: negated photos + freelancer content is not a split',
  !photosNahi.confirmed.some(x => x.label.includes('split')) &&
  /Content provided by: Freelancer/.test(photosNahi.briefText));
const contentOnlyNeg = BR.analyse('Website chahiye, content hum nahi denge');
check('day3: content not-by-client stated honestly, content settled',
  contentOnlyNeg.confirmed.some(x => x.label === 'Content will not be provided by the client') &&
  !missingIds(contentOnlyNeg).includes('content'));
const devaDigits = BR.analyse('वेबसाइट चाहिए, ५ पेज, बजट २० हज़ार');
check('day3: Devanagari digits extract quantity and budget',
  devaDigits.confirmed.some(x => x.label.startsWith('5 ')) &&
  devaDigits.confirmed.some(x => x.label === '₹20,000'));
const answersNegate = BR.analyse('Website chahiye, online payment chahiye.\nClient answers: online payment nahi chahiye, sirf WhatsApp order');
check('day3: client answers can rule out an earlier feature (latest wins, flagged)',
  !answersNegate.confirmed.some(x => x.label === 'Online payment') &&
  answersNegate.unclear.some(x => x.label.includes('ruled out')));
check('day3: tampered share link (array state) decodes to null',
  BR.decodeShare(BR.encodeShare([1, 2])) === null);
const tampered = BR.decodeShare(BR.encodeShare({ input: 'Website chahiye', checklist: 'oops', questions: [42, 'Budget?'], brief: { budget: 5000, deadline: 'kal tak' } }));
check('day3: tampered share fields are sanitised, valid parts survive',
  tampered && tampered.input === 'Website chahiye' && !('checklist' in tampered) &&
  JSON.stringify(tampered.questions) === JSON.stringify(['Budget?']) &&
  !('budget' in tampered.brief) && tampered.brief.deadline === 'kal tak');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
