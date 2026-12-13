/*
 * BriefReady analysis engine — deterministic, rule-based, runs 100% in the browser.
 * NO LLM, NO network calls. Principle: Never Invent — every Confirmed/Unclear point
 * cites the exact phrase from the original request; anything not stated is Missing
 * and renders as "To be confirmed" in the brief.
 * Pipeline (§5.2 of the Round 1 plan): Segment -> Extract -> Classify -> Missing check -> Generate.
 * Works as a classic browser script (window.BriefReady) and in Node (module.exports) for tests.
 */
(function (global) {
  'use strict';

  var TBC = 'To be confirmed';

  /* ---------------- Vague-term lexicon ----------------
   * Each term maps to the decision it leaves open. Hinglish phrases come
   * first so a longer phrase ("simple sa") claims its span before the
   * single word inside it ("simple") can double-count. */
  var VAGUE = [
    ['simple sa', 'Hinglish scope hint with no page/feature list — what "simple" includes is still undecided'],
    ['premium type ka', 'Hinglish style hint with no reference or budget signal — the look is still undecided'],
    ['premium type', 'Style hint with no reference or budget signal — the look is still undecided'],
    ['bada sa', 'Hinglish size hint with no dimensions — the actual size is still undecided'],
    ['badi si', 'Hinglish size hint with no dimensions — the actual size is still undecided'],
    ['achha wala', 'Hinglish quality hint with no reference or example — what counts as "achha" is still undecided'],
    ['accha wala', 'Hinglish quality hint with no reference or example — what counts as "accha" is still undecided'],
    ['achhi wali', 'Hinglish quality hint with no reference or example — what counts as "achhi" is still undecided'],
    ['kuch achha', 'Hinglish quality hint with no reference or example — what counts as "achha" is still undecided'],
    ['mehenga nahi', 'Hinglish price hint with no amount — the actual budget ceiling is still undecided'],
    ['sasta sa', 'Hinglish price hint with no amount — the actual budget is still undecided'],
    ['sasta wala', 'Hinglish price hint with no amount — the actual budget is still undecided'],
    ['jald se jald', 'Urgency with no date — the actual deadline is still undecided'],
    ['jaldi se', 'Urgency with no date — the actual deadline is still undecided'],
    ['sundar sa', 'Hinglish style hint with no reference or example — the look is still undecided'],
    ['badhiya', 'Hinglish quality claim with no measure or reference — still undecided'],
    ['zabardast', 'Hinglish quality claim with no measure or reference — still undecided'],
    ['lagbhag', 'An approximate quantity/amount — the exact figure is still undecided'],
    ['type ka', 'A style hint ("... type ka") with no reference example — the look is still undecided'],
    ['asap', 'Urgency with no date — the actual deadline is still undecided'],
    ['as soon as possible', 'Urgency with no date — the actual deadline is still undecided'],
    ['quickly', 'Speed with no date — how fast, exactly, is still undecided'],
    ['fast', 'Speed with no date or scope trade-off — still undecided'],
    ['soon', 'A time hint, not a date — the deadline is still undecided'],
    ['urgent', 'Urgency with no date — the deadline is still undecided'],
    ['urgently', 'Urgency with no date — the deadline is still undecided'],
    ['immediately', 'Urgency with no date — the deadline is still undecided'],
    ['jaldi', 'Urgency with no date — the deadline is still undecided'],
    ['modern', 'A style direction with no reference, brand or example — the look is still undecided'],
    ['simple', 'Could mean few pages, plain design or few features — the scope is still undecided'],
    ['premium', 'A quality/style claim with no reference or budget signal — still undecided'],
    ['attractive', 'A style direction with no reference or example — still undecided'],
    ['user-friendly', 'Usability claimed but not defined — who the users are and what tasks matter is undecided'],
    ['user friendly', 'Usability claimed but not defined — who the users are and what tasks matter is undecided'],
    ['eye-catching', 'A style direction with no reference or example — still undecided'],
    ['eye catching', 'A style direction with no reference or example — still undecided'],
    ['creative', 'A style direction with no reference or example — still undecided'],
    ['unique', 'Different from what, in what way — still undecided'],
    ['clean', 'A style direction with no reference or example — still undecided'],
    ['professional', 'A style direction with no reference, brand or example — still undecided'],
    ['elegant', 'A style direction with no reference or example — still undecided'],
    ['classy', 'A style direction with no reference or example — still undecided'],
    ['trendy', 'A style direction with no reference or example — still undecided'],
    ['sleek', 'A style direction with no reference or example — still undecided'],
    ['beautiful', 'A style direction with no reference or example — still undecided'],
    ['amazing', 'A quality claim with no measure — still undecided'],
    ['best', 'Best by what measure, against what alternatives — still undecided'],
    ['high-quality', 'Quality claimed but not defined or measured — still undecided'],
    ['high quality', 'Quality claimed but not defined or measured — still undecided'],
    ['world-class', 'A quality claim with no measure — still undecided'],
    ['top-notch', 'A quality claim with no measure — still undecided'],
    ['cutting-edge', 'Technology/style claimed but not specified — still undecided'],
    ['cutting edge', 'Technology/style claimed but not specified — still undecided'],
    ['state-of-the-art', 'Technology/style claimed but not specified — still undecided'],
    ['seamless', 'How it should integrate or flow is not specified — still undecided'],
    ['easy', 'Easy for whom, doing what — still undecided'],
    ['easy-to-use', 'Usability claimed but not defined — still undecided'],
    ['basic', 'Could mean minimal scope, but which items are in or out is undecided'],
    ['complete', 'Complete by what list — the full scope is not itemised'],
    ['full', 'Full by what list — the full scope is not itemised'],
    ['everything', 'Everything is not itemised — the exact scope is still undecided'],
    ['and more', 'An open-ended scope addition — what else is included is undecided'],
    ['etc', 'An open-ended list — the remaining items are undecided'],
    ['something', 'The thing itself is not specified — still undecided'],
    ['somehow', 'The method is not specified — still undecided'],
    ['good', 'Good by what measure — still undecided'],
    ['nice', 'A style/quality direction with no reference — still undecided'],
    ['perfect', 'Perfect by what criteria — acceptance is still undecided'],
    ['lots of', 'A quantity hint with no number — the amount is still undecided'],
    ['many', 'A quantity hint with no number — the amount is still undecided']
  ];

  /* ---------------- Deliverables ---------------- */
  var DELIVERABLES = [
    [/e-?commerce (store|website|site)/i, 'E-commerce website'],
    [/online store/i, 'Online store'],
    [/landing page/i, 'Landing page'],
    [/instagram (page|profile|account)/i, 'Instagram page'],
    [/web ?site/i, 'Website'],
    [/web ?app(lication)?/i, 'Web application'],
    [/(mobile |android |ios |iphone |phone )?app\b/i, 'Mobile app'],
    [/logo/i, 'Logo'],
    [/brand identity/i, 'Brand identity'],
    [/dashboard/i, 'Dashboard'],
    [/portfolio/i, 'Portfolio'],
    [/blog/i, 'Blog'],
    [/brochure/i, 'Brochure'],
    [/poster/i, 'Poster'],
    [/visiting card|business card/i, 'Visiting card'],
    [/banner/i, 'Banner'],
    [/flyer|pamphlet/i, 'Flyer / pamphlet'],
    [/presentation|pitch deck/i, 'Presentation'],
    [/video/i, 'Video'],
    [/social media posts?/i, 'Social media posts']
  ];

  /* ---------------- Features ---------------- */
  /* Feature patterns end at the noun where possible, so Hinglish
   * post-negation ("online order nahi chahiye") is still detected. */
  var FEATURES = [
    [/customers should be able to order|order(ing)? online|online order|place orders?|customers can order|order kar(na| sake|sakte|sakta|sakti)?\b|order ho sake/i, 'Online ordering'],
    [/whatsapp (pe|par|se) order|whatsapp order|whatsapp button|whatsapp chat/i, 'WhatsApp ordering / contact'],
    [/home delivery|ghar tak delivery|\bdelivery\b(?=\s+(hona|karna|bhi|chahiye))/i, 'Home delivery'],
    [/appointment booking|book(ing)? (an? )?appointments?|appointment book/i, 'Appointment booking'],
    [/online booking|booking system|booking (hona|karna|ho sake)|book kar(na| sake|sakte)?\b/i, 'Online booking'],
    [/pay(ment)? (online|gateway)|pay online|online payment|payment (bhi )?online|upi payment|online pay|payment kar sake/i, 'Online payment'],
    [/shopping cart|cart and checkout|checkout/i, 'Cart and checkout'],
    [/contact form|enquiry form|inquiry form|form bhar sake/i, 'Contact form'],
    [/log ?in|sign ?up|user accounts?|registration|login hona|account bana(na| sake|sakte)?\b/i, 'User login / accounts'],
    [/search (bar|function|feature|hona|kar sake)|site search|dhundh sake/i, 'Search'],
    [/gallery/i, 'Gallery'],
    [/menu/i, 'Menu display'],
    [/price list|rate list/i, 'Price list'],
    [/blog/i, 'Blog'],
    [/live chat|chat support/i, 'Live chat'],
    [/call button|call kar sake/i, 'Call / phone contact'],
    [/notifications?|notification (aana|bhejna|aaye)/i, 'Notifications'],
    [/google map|map(s)? (on|integration|dikhana)|location map|location dikhana/i, 'Map display'],
    [/delivery tracking|track (their )?orders?|order track kar sake/i, 'Order tracking'],
    [/admin panel/i, 'Admin panel']
  ];

  /* Canonical platform labels: "Android aur iPhone dono pe" must confirm
   * BOTH Android and iOS, not just the first one mentioned. */
  var PLATFORMS = [
    [/wordpress/i, 'WordPress'], [/shopify/i, 'Shopify'], [/webflow/i, 'Webflow'],
    [/wix/i, 'Wix'], [/react/i, 'React'], [/android/i, 'Android'],
    [/\bios\b|iphone/i, 'iOS (iPhone)'], [/flutter/i, 'Flutter'],
    [/hosting/i, 'Hosting'], [/domain/i, 'Domain'], [/figma/i, 'Figma'], [/canva/i, 'Canva']
  ];

  var MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
  var WEEKDAYS = 'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday';
  var DATE_RE = new RegExp(
    '(\\b\\d{1,2}(st|nd|rd|th)?\\s+(' + MONTHS + ')(\\s+\\d{4})?\\b' +
    '|\\b(' + MONTHS + ')\\s+\\d{1,2}(st|nd|rd|th)?(,?\\s+\\d{4})?\\b' +
    '|\\b\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}\\b' +
    '|\\b(by|next|this) (' + WEEKDAYS + ')\\b' +
    '|\\b(' + WEEKDAYS + ') tak\\b' +
    '|\\bwithin \\d+ (days?|weeks?|months?)\\b' +
    '|\\bin \\d+ (days?|weeks?|months?)\\b)', 'i');

  /* Hinglish relative deadlines. A relative phrase is kept as stated
   * (with a gloss) — it is never converted into an invented calendar date.
   * Urgency words alone ("jaldi") are NOT deadlines and stay Unclear. */
  var HINDI_NUM_WORDS = 'ek|do|teen|chaar|char|paanch|panch|chhe|chhah|saat|aath|nau|das';
  var HINGLISH_DEADLINES = [
    [new RegExp('\\b(aaj|kal|parso|parson)(\\s+(subah|shaam|raat))?\\s+tak\\b', 'i'), null],
    [new RegExp('\\b(kal|parso)\\s+(chahiye|ready)\\b', 'i'), null],
    [new RegExp('\\b(\\d+|' + HINDI_NUM_WORDS + ')\\s*[-–]\\s*(\\d+|' + HINDI_NUM_WORDS + ')\\s*(din|hafte|hafta|mahine|mahina|days?|weeks?|months?)\\s+(me|mein|ke andar|tak)\\b', 'i'), 'duration'],
    [new RegExp('\\b(\\d+|' + HINDI_NUM_WORDS + ')\\s*(din|hafte|hafta|mahine|mahina)\\s+(me|mein|ke andar)\\b', 'i'), 'duration'],
    [/\b(agle|agla|agli)\s+(hafte|hafta|mahine|mahina|weekend|somvaar|somwar|mangalvaar|mangalwar|budhvaar|budhwar|guruvaar|guruvar|shukravaar|shukravar|shanivaar|shaniwar|ravivaar|raviwar)(\s+tak)?\b/i, null],
    [/\b(is|isi)\s+(hafte|mahine)\s+(tak|me|mein)\b/i, null],
    [/\b(somvaar|somwar|mangalvaar|mangalwar|budhvaar|budhwar|guruvaar|guruvar|shukravaar|shukravar|shanivaar|shaniwar|ravivaar|raviwar)\s+tak\b/i, null],
    [/\b\d{1,2}\s*(tarikh|tareekh|tarik)\s+(tak|ko)\b/i, null],
    [/\b(mahine|month)\s+ke\s+end\s+tak\b|\bend of (the )?month\b|\bweekend tak\b/i, null]
  ];

  var QUANTITY_RE = new RegExp(
    '\\b(\\d+\\s*[-–]\\s*\\d+|\\d+|one|two|three|four|five|six|seven|eight|nine|ten|' + HINDI_NUM_WORDS + ')' +
    '\\s*[- ]?\\s*(pages?|screens?|logos?|posts?|designs?|revision rounds?|revisions?|sections?|products?|images?|photos?|banners?|items?|concepts?|options?)\\b', 'i');
  var CONTENT_RE = /\b(we|i|our team|the client)\s+(will\s+)?(provide|supply|send|give|share)\b[^.]*\b(text|content|photos?|images?|logo|menu|data|details|write-?ups?|copy)\b/i;
  var CONTENT_RE2 = /\bcontent\s+(will be|is)\s+(provided|given|sent)\b/i;
  /* Hinglish content responsibility, both word orders:
     "hum photo bhej denge" and "photo aur text hum bhej denge". */
  var CONTENT_RE3 = /\b(hum|main|mai)\b[^.,;]{0,40}\b(bhej|de|dunga|dungi|denge|share kar|provide kar)\b[^.,;]{0,40}\b(photo|photos|text|content|logo|menu|details|data|images?)\b/i;
  var CONTENT_RE4 = /\b(photo|photos|text|content|logo|menu|details|data|images?)\b[^.,;]{0,30}\b(hum|main|mai)\b[^.,;]{0,25}\b(bhej|de|denge|dunga|dungi)\b/i;
  var CONTENT_RE5 = /\bcontent\b[^.,;]{0,25}\b(aapko|aap|tumko|tum|you)\b[^.,;]{0,25}\b(banana|likhna|banana hai|likhna hai|write|create)\b/i;
  var APPROVER_RE = /\b(will approve|i approve|approv(e|al|er)|sign[- ]?off|final say|will review and confirm|point of contact|main approve karunga|main approve karungi|approval main dunga|approval main dungi|mere se confirm|mujhse confirm|final decision mera|main final karunga|main final karungi)\b/i;
  var DONE_RE = /\b(done means|definition of done|acceptance criteria|hand ?over|handover|after launch support|support for \d|revisions? (included|and|milenge)|sign[- ]?off on|revision included hai|launch ke baad support|support milega)\b/i;
  var BRAND_RE = /\b(brand (colours?|colors?|guidelines?)|our (colours?|colors?) (are|is)|logo|font|reference (site|design|logo)|style guide)\b/i;
  /* "shop ka naam Sharma Stores" — the stated business name settles Brand. */
  var BUSINESS_NAME_RE = /\b(?:shop|dukan|brand|business|company|cafe|restaurant|salon|store)\s+ka\s+naam\s+(?:hai\s+)?([A-Z][A-Za-z&']+(?:\s+[A-Z][A-Za-z&']+){0,3})/;

  /* ---------------- 10-point checklist (§4.2) ---------------- */
  var CHECKLIST = [
    { id: 'deliverable', name: 'Deliverable', desc: 'What exactly is being made?', question: 'What exactly should we deliver — and is there anything else included in it?' },
    { id: 'quantity', name: 'Quantity', desc: 'How many pages / screens / items / revisions?', question: 'How many pages / items do you need in total?' },
    { id: 'features', name: 'Features & functionality', desc: 'What must it do?', question: 'Which features must it have on day one?' },
    { id: 'content', name: 'Content', desc: 'Who provides text, images and data?', question: 'Who will provide the text, images and other content?' },
    { id: 'deadline', name: 'Deadline', desc: 'A real date, and what drives it?', question: 'By what exact date must this be ready, and what is driving that date?' },
    { id: 'budget', name: 'Budget / payment terms', desc: 'Budget and payment terms stated?', question: 'What budget range have you planned for this?' },
    { id: 'platform', name: 'Platform, technology, hosting & domain', desc: 'Where will it run / be hosted?', question: 'Do you have a platform, domain or hosting preference or already arranged?' },
    { id: 'brand', name: 'Brand & assets', desc: 'Logo, colours, references?', question: 'Do you have a logo, brand colours or reference examples, or should we create them?' },
    { id: 'people', name: 'People', desc: 'Decision-maker, approver, single point of contact?', question: 'Who will approve the work, and who is our single point of contact?' },
    { id: 'done', name: 'Definition of done', desc: 'Acceptance criteria, revisions, handover, support?', question: 'How will we know it is done — how many revision rounds, and what handover/support is expected?' }
  ];

  /* Question priority: deadline -> quantity -> features -> content -> brand -> platform -> budget -> people -> done -> deliverable */
  var QUESTION_ORDER = ['deadline', 'quantity', 'features', 'content', 'brand', 'platform', 'budget', 'people', 'done', 'deliverable'];

  function segment(text) {
    var parts = text.replace(/\s+/g, ' ').match(/[^.!?\n]+[.!?]?/g) || [text];
    return parts.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* Clause containing index idx — an exact substring of the (whitespace-normalised) text. */
  function clauseAt(text, idx) {
    var start = 0, end = text.length;
    var seps = ['. ', ', ', '; ', ' — ', ' - ', '! ', '? ', '\n'];
    for (var i = idx - 1; i >= 0; i--) {
      var two = text.substr(i, 2), three = text.substr(i, 3);
      if (seps.indexOf(two) !== -1) { start = i + two.length; break; }
      if (seps.indexOf(three) !== -1) { start = i + three.length; break; }
      if (i === 0) start = 0;
    }
    for (var j = idx; j < text.length; j++) {
      var t2 = text.substr(j, 2), t3 = text.substr(j, 3);
      if (seps.indexOf(t2) !== -1) { end = j; break; }
      if (seps.indexOf(t3) !== -1) { end = j; break; }
    }
    var c = text.substring(start, end).trim();
    return c.length > 110 ? c.substring(0, 110).trim() : c;
  }

  function findAll(re, text) {
    var out = [], m, r = new RegExp(re.source, re.flags.indexOf('g') === -1 ? re.flags + 'g' : re.flags);
    while ((m = r.exec(text)) !== null) { out.push({ match: m[0], index: m.index }); if (m.index === r.lastIndex) r.lastIndex++; }
    return out;
  }

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* A mention the client explicitly ruled out ("no online payment",
     "not a website, just a logo") must never become Confirmed.
     Look back within the same clause for a negation just before the match,
     and just after it for Hinglish/English post-negation
     ("online payment nahi chahiye", "website nahi, logo chahiye",
     "online payment not needed"). */
  function isNegated(text, idx, matchLen) {
    var after = text.substring(idx + (matchLen || 0), idx + (matchLen || 0) + 30);
    if (/^\s*(nahi|nahin|mat)\b/i.test(after) ||
        /^\s+(is\s+)?not\s+(needed|required|wanted)\b/i.test(after)) return true;
    var before = text.substring(Math.max(0, idx - 45), idx);
    var cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf(', '),
      before.lastIndexOf('; '), before.lastIndexOf('! '), before.lastIndexOf('? '));
    if (cut !== -1) before = before.substring(cut + 2);
    var but = before.toLowerCase().lastIndexOf(' but ');
    if (but !== -1) before = before.substring(but + 5);
    if (/\bnot only\b/i.test(before)) return false;
    /* Replacement after a ruling-out is positive, not negated:
       "website nahi sirf Instagram page chahiye" confirms Instagram. */
    if (/\b(sirf|only|just)\s+(a\s+|an\s+|the\s+)?$/i.test(before)) return false;
    return /\b(no|not|without|never|nahi|nahin)\b[^,;.!?]*$/i.test(before) ||
      /\b(don'?t|do not|doesn'?t)\s+(need|want|require)\b[^,;.!?]*$/i.test(before) ||
      /\b(exclude|excluding|skip)\b[^,;.!?]*$/i.test(before);
  }

  function firstPositive(hits, text) {
    for (var i = 0; i < hits.length; i++) {
      if (!isNegated(text, hits[i].index, hits[i].match.length)) return hits[i];
    }
    return null;
  }

  /* Latest instruction wins: if a deliverable/feature/platform is asked
   * for and later explicitly ruled out ("website chahiye, phir bola
   * website nahi sirf Instagram page chahiye"), the later ruling-out
   * wins and the change is flagged. A ruling-out followed by a later
   * positive mention confirms the later mention. */
  function resolveMentions(hits, text) {
    var positives = [], negatives = [];
    hits.forEach(function (h) {
      if (isNegated(text, h.index, h.match.length)) negatives.push(h);
      else positives.push(h);
    });
    if (!positives.length) return { hit: null, contradiction: null };
    var lastPos = positives[positives.length - 1];
    var lastNeg = negatives.length ? negatives[negatives.length - 1] : null;
    if (lastNeg && lastNeg.index > lastPos.index) {
      return { hit: null, contradiction: lastNeg };
    }
    return { hit: lastPos, contradiction: null };
  }

  /* ---------------- Money (English + Hinglish) ----------------
   * "20 hazar" = ₹20,000 · "1.5 lakh" = ₹1,50,000 · "30k tak" = up to
   * ₹30,000 · "20 hazar ke aas paas" = approximate ~₹20,000 (flagged
   * Unclear, never confirmed as an exact figure). A bare number with no
   * unit, currency or budget context is never read as money. */
  var HINDI_NUM = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, pandrah: 15, bees: 20, pachis: 25, pachees: 25, tees: 30, chalis: 40, pachas: 50, pachaas: 50 };
  var MONEY_UNIT = { k: 1000, hazar: 1000, hazaar: 1000, thousand: 1000, lakh: 100000, lac: 100000, crore: 10000000 };
  var AMOUNT_WORDS = 'ek|do|teen|chaar|char|paanch|panch|chhe|chhah|saat|aath|nau|das|gyarah|barah|pandrah|bees|pachees|pachis|tees|chalis|pachaas|pachas';

  function parseAmount(s) {
    s = String(s).toLowerCase().replace(/,/g, '');
    if (HINDI_NUM.hasOwnProperty(s)) return HINDI_NUM[s];
    var n = parseFloat(s);
    return isNaN(n) ? null : n;
  }
  function formatMoney(n, symbol) {
    var rounded = Math.round(n);
    return symbol + rounded.toLocaleString(symbol === '$' ? 'en-US' : 'en-IN');
  }

  function moneyCandidates(text) {
    var out = [], claimed = [];
    function overlaps(start, end) {
      return claimed.some(function (c) { return start < c[1] && end > c[0]; });
    }
    function contextOf(start, end) {
      var before = text.substring(Math.max(0, start - 35), start);
      var after = text.substring(end, end + 35);
      return {
        approximate: /\b(approx|approximately|around|about|roughly|lagbhag|takreeban)\b[^.,;]*$/i.test(before) ||
          /~\s*$/.test(before) ||
          /^\s*(ke\s+)?(aas[-\s]?paas|kareeb|qareeb|approx)\b/i.test(after),
        cap: /\b(up to|max|maximum|zyada se zyada)\b[^.,;]*$/i.test(before) ||
          /^\s*(tak|se zyada nahi|se upar nahi|ke andar|ke under|max|maximum)\b/i.test(after),
        floor: /\b(at least|kam se kam|minimum)\b[^.,;]*$/i.test(before) ||
          /^\s*(se kam nahi|minimum)\b/i.test(after),
        budgetContext: /\b(budget|price|cost|charge|fees?|rate|quote)\s*(is|hai|:|of|around|approx|lagbhag)?\s*$/i.test(before),
        advance: /\b(advance|token|booking amount)\s*(me|mein|is|hai|:)?\s*$/i.test(before),
        afterPhrase: after
      };
    }
    function push(start, end, low, high, symbol, ctx) {
      var label;
      if (high !== null && high !== low) label = formatMoney(low, symbol) + '–' + formatMoney(high, symbol);
      else if (ctx.approximate) label = '~' + formatMoney(low, symbol) + ' (approximate)';
      else if (ctx.cap) label = 'Up to ' + formatMoney(low, symbol);
      else if (ctx.floor) label = 'At least ' + formatMoney(low, symbol);
      else label = formatMoney(low, symbol);
      out.push({
        index: start, end: end, match: text.substring(start, end),
        low: low, high: high, label: label,
        approximate: ctx.approximate, advance: ctx.advance
      });
      claimed.push([start, end]);
    }

    /* Ranges first: "20-25 hazar", "20 hazar se 25 hazar", "₹20,000-25,000" */
    var rangeRe = new RegExp(
      '(₹|Rs\\.?|INR|\\$)?\\s*(\\d[\\d,]*(?:\\.\\d+)?|' + AMOUNT_WORDS + ')\\s*(hazar|hazaar|thousand|lakh|lac|crore|k)?' +
      '\\s*(?:[-–]|\\bto\\b|\\bse\\b)\\s*(₹|Rs\\.?|INR|\\$)?\\s*(\\d[\\d,]*(?:\\.\\d+)?|' + AMOUNT_WORDS + ')\\s*(hazar|hazaar|thousand|lakh|lac|crore|k)?\\b', 'gi');
    var m;
    while ((m = rangeRe.exec(text)) !== null) {
      var start = m.index, end = m.index + m[0].length;
      var unit1 = m[3] ? MONEY_UNIT[m[3].toLowerCase()] : null;
      var unit2 = m[6] ? MONEY_UNIT[m[6].toLowerCase()] : null;
      var ctx = contextOf(start, end);
      var hasMoneySignal = m[1] || m[4] || unit1 || unit2 || ctx.budgetContext;
      var a = parseAmount(m[2]), b = parseAmount(m[5]);
      if (!hasMoneySignal || a === null || b === null) continue;
      /* "20-25 hazar": the trailing unit applies to both ends. */
      var low = a * (unit1 || unit2 || 1);
      var high = b * (unit2 || unit1 || 1);
      if (high <= low) continue;
      push(start, end, low, high, m[1] === '$' || m[4] === '$' ? '$' : '₹', ctx);
    }

    /* Single amounts */
    var singleRe = new RegExp(
      '(₹|Rs\\.?|INR|\\$)?\\s*(\\d[\\d,]*(?:\\.\\d+)?|' + AMOUNT_WORDS + ')\\s*(hazar|hazaar|thousand|lakh|lac|crore|k)?\\b\\s*(rupees|rupaye|dollars)?', 'gi');
    while ((m = singleRe.exec(text)) !== null) {
      var s2 = m.index, e2 = m.index + m[0].length;
      if (overlaps(s2, e2)) continue;
      var unit = m[3] ? MONEY_UNIT[m[3].toLowerCase()] : null;
      var ctx2 = contextOf(s2, e2);
      var hasSignal = m[1] || unit || m[4] || ctx2.budgetContext ||
        /^\s*(tak chalega|ke aas[-\s]?paas|me ho jayega|me kar do|me ban jayega)\b/i.test(ctx2.afterPhrase);
      if (!hasSignal) continue;
      /* "5k followers" / "20 hazar log" is a headcount, not money. */
      if (!m[1] && /^\s*(followers?|subscribers?|views?|likes?|users?|downloads?|log|people|customers?)\b/i.test(ctx2.afterPhrase)) continue;
      var amt = parseAmount(m[2]);
      if (amt === null) continue;
      /* "budget 20" with no unit is only money if it looks like an amount;
       * a tiny bare number after "budget" is still the stated figure, so
       * keep it — but never invent a unit the client did not state. */
      push(s2, e2, amt * (unit || 1), null, m[1] === '$' || m[4] === 'dollars' ? '$' : '₹', ctx2);
    }
    out.sort(function (x, y) { return x.index - y.index; });
    return out;
  }

  /* Gloss for a Hinglish deadline phrase; the phrase itself stays primary. */
  function deadlineLabel(match) {
    var s = match.trim();
    var low = s.toLowerCase();
    if (/^aaj\b/.test(low)) return s + ' (by today)';
    if (/^kal\b/.test(low)) return s + ' (by tomorrow)';
    if (/^parso|^parson\b/.test(low)) return s + ' (by day after tomorrow)';
    if (/^(agle|agla|agli)\s+(hafte|hafta)\b/.test(low)) return s + ' (next week)';
    if (/^(agle|agla|agli)\s+(mahine|mahina)\b/.test(low)) return s + ' (next month)';
    var dur = low.match(/^(\d+|[a-z]+)(?:\s*[-–]\s*(\d+|[a-z]+))?\s*(din|hafte|hafta|mahine|mahina)\b/);
    if (dur) {
      var unitName = dur[3] === 'din' ? 'days' : (dur[3].indexOf('haft') === 0 ? 'weeks' : 'months');
      var n1 = parseAmount(dur[1]), n2 = dur[2] ? parseAmount(dur[2]) : null;
      if (n1 !== null) {
        return s + ' (in ' + n1 + (n2 !== null ? '–' + n2 : '') + ' ' + unitName + ')';
      }
    }
    return s;
  }

  function analyse(rawText) {
    var text = (rawText || '').replace(/\s+/g, ' ').trim();
    var confirmed = [], unclear = [], vague = [];
    var settled = {};   // checklistId -> evidence quote
    var seen = {};

    function addConfirmed(category, label, quote, checklistId) {
      var key = category + '|' + label;
      if (seen[key]) return;
      seen[key] = 1;
      confirmed.push({ category: category, label: label, quote: quote });
      if (checklistId) settled[checklistId] = quote;
    }
    var seenUnclear = {};
    function addUnclear(category, label, quote) {
      var key = category + '|' + label;
      if (seenUnclear[key]) return;
      seenUnclear[key] = 1;
      unclear.push({ category: category, label: label, quote: quote });
    }
    function flagContradiction(label, hit) {
      addUnclear('Changed / contradicted',
        '"' + label + '" was asked for, then ruled out later — latest instruction wins; confirm this change',
        clauseAt(text, hit.index));
    }

    if (!text) {
      return buildResult(text, confirmed, unclear, vague, settled);
    }

    /* --- Deliverables (latest instruction wins) --- */
    DELIVERABLES.forEach(function (pair) {
      var r = resolveMentions(findAll(pair[0], text), text);
      if (r.hit) addConfirmed('Deliverable', pair[1], clauseAt(text, r.hit.index), 'deliverable');
      else if (r.contradiction) flagContradiction(pair[1], r.contradiction);
    });

    /* --- Features (latest instruction wins) --- */
    var featureLabels = [];
    FEATURES.forEach(function (pair) {
      var r = resolveMentions(findAll(pair[0], text), text);
      if (r.hit) {
        addConfirmed('Feature', pair[1], clauseAt(text, r.hit.index), 'features');
        featureLabels.push(pair[1]);
      } else if (r.contradiction) flagContradiction(pair[1], r.contradiction);
    });

    /* --- Quantity (English + Hinglish numbers, ranges) --- */
    findAll(QUANTITY_RE, text).forEach(function (h) {
      addConfirmed('Quantity', h.match.trim(), clauseAt(text, h.index), 'quantity');
    });

    /* --- Deadline: explicit date / weekday / Hinglish relative phrase.
     * Urgency words alone ("jaldi", "ASAP") are never a deadline.
     * Several different deadlines: latest stated wins, change flagged. --- */
    var deadlineHits = findAll(DATE_RE, text).map(function (h) {
      return { match: h.match, index: h.index, label: h.match.trim() };
    });
    HINGLISH_DEADLINES.forEach(function (pair) {
      findAll(pair[0], text).forEach(function (h) {
        deadlineHits.push({ match: h.match, index: h.index, label: deadlineLabel(h.match) });
      });
    });
    deadlineHits = deadlineHits.filter(function (h) {
      return !isNegated(text, h.index, h.match.length);
    }).sort(function (x, y) { return x.index - y.index || y.match.length - x.match.length; });
    /* Drop hits that overlap an earlier (longer-or-equal) hit. */
    var keptDeadlines = [];
    deadlineHits.forEach(function (h) {
      var overlaps = keptDeadlines.some(function (k) {
        return h.index < k.index + k.match.length && h.index + h.match.length > k.index;
      });
      if (!overlaps) keptDeadlines.push(h);
    });
    if (keptDeadlines.length) {
      var chosenDeadline = keptDeadlines[keptDeadlines.length - 1];
      var distinctDeadlines = {};
      keptDeadlines.forEach(function (h) { distinctDeadlines[h.label.toLowerCase()] = 1; });
      if (Object.keys(distinctDeadlines).length > 1) {
        addUnclear('Changed / contradicted',
          'More than one deadline stated (' + keptDeadlines.map(function (h) { return '"' + h.match.trim() + '"'; }).join(', ') +
          ') — latest used; confirm which one is final',
          clauseAt(text, chosenDeadline.index));
      }
      addConfirmed('Deadline', chosenDeadline.label, clauseAt(text, chosenDeadline.index), 'deadline');
    }

    /* --- Budget: Hinglish money. An approximate amount ("20 hazar ke
     * aas paas") is flagged Unclear and does NOT settle the budget —
     * the exact figure is still to confirm (Never Invent). Several
     * different amounts: latest stated wins, change flagged. --- */
    var extra = {};
    var money = moneyCandidates(text).filter(function (cand) {
      return !isNegated(text, cand.index, cand.match.length);
    });
    var mainMoney = money.filter(function (cand) { return !cand.advance; });
    var advanceMoney = money.filter(function (cand) { return cand.advance; });
    if (mainMoney.length) {
      var chosenMoney = mainMoney[mainMoney.length - 1];
      var distinctMoney = {};
      mainMoney.forEach(function (cand) { distinctMoney[cand.label] = 1; });
      if (Object.keys(distinctMoney).length > 1) {
        addUnclear('Changed / contradicted',
          'More than one budget amount stated (' + mainMoney.map(function (cand) { return '"' + cand.match.trim() + '"'; }).join(', ') +
          ') — latest used; confirm which one is final',
          clauseAt(text, chosenMoney.index));
      }
      if (chosenMoney.approximate) {
        extra.approxBudgetLabel = chosenMoney.label;
        addUnclear('Budget (approximate)',
          '"' + chosenMoney.match.trim() + '" is approximate (' + chosenMoney.label.replace(' (approximate)', '') +
          ') — exact budget still to confirm',
          clauseAt(text, chosenMoney.index));
      } else {
        addConfirmed('Budget', chosenMoney.label, clauseAt(text, chosenMoney.index), 'budget');
      }
    }
    advanceMoney.forEach(function (cand) {
      if (!cand.approximate) {
        addConfirmed('Budget', 'Advance: ' + cand.label, clauseAt(text, cand.index), null);
      }
    });

    /* --- Platform / technology / hosting (latest instruction wins) --- */
    PLATFORMS.forEach(function (pair) {
      var r = resolveMentions(findAll(pair[0], text), text);
      if (r.hit) addConfirmed('Platform', pair[1], clauseAt(text, r.hit.index), 'platform');
      else if (r.contradiction) flagContradiction(pair[1], r.contradiction);
    });

    /* --- Content responsibility (English + Hinglish) --- */
    var c = text.match(CONTENT_RE) || text.match(CONTENT_RE2) ||
      text.match(CONTENT_RE3) || text.match(CONTENT_RE4) || text.match(CONTENT_RE5);
    if (c) addConfirmed('Responsibility', 'Content provided by the client', clauseAt(text, c.index), 'content');

    /* --- Generic responsibilities ("we will provide", "you handle"...) --- */
    findAll(/\b(we|i|our team)\s+(will\s+)?(provide|send|give|supply|share|handle|arrange)\b[^.,;]*/gi, text).forEach(function (h) {
      addConfirmed('Responsibility', h.match.trim(), clauseAt(text, h.index), null);
    });
    findAll(/\byou\s+(will\s+|need to\s+|have to\s+)?(provide|arrange|write|create|design|handle)\b[^.,;]*/gi, text).forEach(function (h) {
      addConfirmed('Responsibility', h.match.trim(), clauseAt(text, h.index), null);
    });

    /* --- Approver --- */
    var a = text.match(APPROVER_RE);
    if (a) { settled.people = clauseAt(text, a.index); addConfirmed('People', 'Approver / contact stated', settled.people, null); }

    /* --- Definition of done --- */
    var dn = text.match(DONE_RE);
    if (dn) { settled.done = clauseAt(text, dn.index); addConfirmed('Definition of done', dn[0].trim(), settled.done, null); }

    /* --- Brand: a stated business name ("shop ka naam Sharma Stores")
     * settles Brand and names the client in the brief. --- */
    var nameMatch = text.match(BUSINESS_NAME_RE);
    if (nameMatch) {
      extra.businessName = nameMatch[1].trim();
      settled.brand = clauseAt(text, nameMatch.index);
      addConfirmed('Brand & assets', 'Business name: ' + extra.businessName, settled.brand, null);
    } else {
      var br = text.match(BRAND_RE);
      if (br && /\b(are|is|will send|we have|our logo|existing|hamare paas|bhej denge|purana logo)\b/i.test(text)) settled.brand = clauseAt(text, br.index);
      if (br && settled.brand) addConfirmed('Brand & assets', 'Brand assets mentioned', settled.brand, null);
    }

    /* --- Vague terms -> Unclear. Longer phrases claim their span first,
     * so "simple sa" is flagged once, not again as "simple". --- */
    var claimedSpans = [];
    VAGUE.forEach(function (pair) {
      var re = new RegExp('\\b' + escRe(pair[0]) + '\\b', 'gi');
      var hits = findAll(re, text);
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i];
        var overlaps = claimedSpans.some(function (sp) {
          return h.index < sp[1] && h.index + h.match.length > sp[0];
        });
        if (overlaps) continue;
        claimedSpans.push([h.index, h.index + h.match.length]);
        var quote = clauseAt(text, h.index);
        vague.push({ term: h.match, quote: quote, reason: pair[1], index: h.index });
        addUnclear('Unclear wording', '"' + h.match + '" — ' + pair[1], quote);
        break;
      }
    });
    vague.sort(function (x, y) { return x.index - y.index; });

    return buildResult(text, confirmed, unclear, vague, settled, featureLabels, extra);
  }

  function buildResult(text, confirmed, unclear, vague, settled, featureLabels, extra) {
    settled = settled || {}; featureLabels = featureLabels || []; extra = extra || {};
    var missing = CHECKLIST.filter(function (c) { return !settled[c.id]; })
      .map(function (c) { return { id: c.id, name: c.name, desc: c.desc, question: c.question }; });
    var settledList = CHECKLIST.filter(function (c) { return !!settled[c.id]; })
      .map(function (c) { return { id: c.id, name: c.name, quote: settled[c.id] }; });

    /* --- Questions (prioritised, max 7) --- */
    var missingIds = {};
    missing.forEach(function (m) { missingIds[m.id] = m; });
    var questions = [];
    /* Special clarification: ordering confirmed but payment method unstated (bakery case, §4.3 Q3) */
    var hasOrdering = featureLabels.indexOf('Online ordering') !== -1;
    var hasPayment = featureLabels.indexOf('Online payment') !== -1;
    QUESTION_ORDER.forEach(function (id) {
      if (questions.length >= 7) return;
      if (id === 'features') {
        if (hasOrdering && !hasPayment) {
          questions.push('Should ordering take online payment, or should the order be sent to you on WhatsApp / by call?');
          return;
        }
        if (missingIds[id]) questions.push(missingIds[id].question);
        return;
      }
      if (missingIds[id]) {
        var q = missingIds[id].question;
        if (id === 'quantity') {
          var del = confirmed.filter(function (x) { return x.category === 'Deliverable'; })[0];
          if (del && /website/i.test(del.label)) q = 'How many pages do you need (e.g. Home, Menu, About, Contact)?';
          if (del && /logo/i.test(del.label)) q = 'How many logo concepts do you want to see, and in which formats (PNG, SVG, print)?';
          if (del && /app/i.test(del.label)) q = 'How many screens does the app need, and for Android, iOS, or both?';
        }
        if (id === 'deadline' && /opening|launch|event/i.test(text)) q = 'By what date must this be live for the opening / launch?';
        questions.push(q);
      }
    });

    /* --- Brief fields: ONLY from confirmed details --- */
    function confLabels(cat) { return confirmed.filter(function (x) { return x.category === cat; }).map(function (x) { return x.label; }); }
    var business = extra.businessName || '';
    if (!business) {
      var bm = text.match(/\bfor (?:my|our|his|her|their)\s+([a-z][a-z ]{1,30}?)(?=[,.]| and | with |$)/i) ||
        text.match(/\b(?:meri|mere|mera|hamari|hamare)\s+(bakery|cafe|shop|dukan|store|restaurant|salon|clinic|school|gym|hotel|business|brand|company)\s+ke liye\b/i);
      if (bm) business = bm[1].trim();
    }
    /* An approximate budget is shown as approximate in the brief — never
     * as an exact agreed figure, and the budget question stays open. */
    var budgetValue = confLabels('Budget').join(', ') ||
      (extra.approxBudgetLabel ? extra.approxBudgetLabel + ' — exact budget to be confirmed' : TBC);
    var fields = [
      { key: 'deliverable', label: 'Deliverable', value: confLabels('Deliverable').join(', ') || TBC },
      { key: 'business', label: 'Client / business', value: business ? capitalise(business) : TBC },
      { key: 'quantity', label: 'Quantity', value: confLabels('Quantity').join(', ') || TBC },
      { key: 'features', label: 'Features', value: confLabels('Feature').join(', ') || TBC },
      { key: 'deadline', label: 'Deadline', value: confLabels('Deadline')[0] || TBC },
      { key: 'content', label: 'Content provided by', value: settled.content ? 'Client (as stated in the request)' : TBC },
      { key: 'budget', label: 'Budget', value: budgetValue },
      { key: 'platform', label: 'Platform / hosting', value: confLabels('Platform').join(', ') || TBC },
      { key: 'brand', label: 'Brand & assets', value: settled.brand || TBC },
      { key: 'approver', label: 'Approver / contact', value: settled.people || TBC },
      { key: 'done', label: 'Definition of done', value: settled.done || TBC }
    ];
    var briefText = 'PROJECT BRIEF — generated by BriefReady (only confirmed details; everything else is marked)\n' +
      fields.map(function (f) { return f.label + ': ' + f.value; }).join('\n') +
      (unclear.length ? '\n\nUnclear wording to clarify:\n' + unclear.map(function (u) { return '- ' + u.label + ' (from: "' + u.quote + '")'; }).join('\n') : '');

    /* --- Deliverables checklist: 1-to-1 with confirmed deliverables + features --- */
    var checklist = [];
    confLabels('Deliverable').forEach(function (l) { checklist.push({ text: 'Deliver: ' + l, done: false }); });
    confLabels('Feature').forEach(function (l) { checklist.push({ text: 'Include: ' + l, done: false }); });
    confLabels('Deadline').forEach(function (l) { checklist.push({ text: 'Deliver by: ' + l, done: false }); });
    confLabels('Budget').forEach(function (l) {
      if (/^Advance:/.test(l)) checklist.push({ text: l + ' (payment term stated)', done: false });
      else checklist.push({ text: 'Budget agreed: ' + l, done: false });
    });

    return {
      text: text,
      confirmed: confirmed,
      unclear: unclear,
      vague: vague,
      missing: missing,
      settled: settledList,
      completeness: { settled: settledList.length, total: CHECKLIST.length },
      questions: questions,
      briefFields: fields,
      briefText: briefText,
      checklist: checklist
    };
  }

  function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var API = { analyse: analyse, CHECKLIST: CHECKLIST, VAGUE: VAGUE, TBC: TBC, EXAMPLE: 'Hi, I need a modern website for my bakery, something simple and premium looking. Please make it quickly, we are opening soon. It should have our menu and customers should be able to order. — Priya' };
  global.BriefReady = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
