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

  /* ---------------- Vague-term lexicon (48 terms) ----------------
   * Each term maps to the decision it leaves open. */
  var VAGUE = [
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
    [/web ?site/i, 'Website'],
    [/web ?app(lication)?/i, 'Web application'],
    [/(mobile |android |ios |phone )?app\b/i, 'Mobile app'],
    [/logo/i, 'Logo'],
    [/brand identity/i, 'Brand identity'],
    [/dashboard/i, 'Dashboard'],
    [/portfolio/i, 'Portfolio'],
    [/blog/i, 'Blog'],
    [/brochure/i, 'Brochure'],
    [/poster/i, 'Poster'],
    [/presentation|pitch deck/i, 'Presentation'],
    [/video/i, 'Video'],
    [/social media posts?/i, 'Social media posts']
  ];

  /* ---------------- Features ---------------- */
  var FEATURES = [
    [/customers should be able to order|order(ing)? online|place orders?|customers can order/i, 'Online ordering'],
    [/appointment booking|book(ing)? (an? )?appointments?/i, 'Appointment booking'],
    [/online booking|booking system/i, 'Online booking'],
    [/pay(ment)? (online|gateway)|pay online|online payment/i, 'Online payment'],
    [/shopping cart|cart and checkout|checkout/i, 'Cart and checkout'],
    [/contact form/i, 'Contact form'],
    [/log ?in|sign ?up|user accounts?|registration/i, 'User login / accounts'],
    [/search (bar|function|feature)|site search/i, 'Search'],
    [/gallery/i, 'Gallery'],
    [/menu/i, 'Menu display'],
    [/blog/i, 'Blog'],
    [/live chat|chat support/i, 'Live chat'],
    [/notifications?/i, 'Notifications'],
    [/google map|map(s)? (on|integration)|location map/i, 'Map display'],
    [/delivery tracking|track (their )?orders?/i, 'Order tracking'],
    [/admin panel/i, 'Admin panel']
  ];

  var PLATFORMS = [/wordpress/i, /shopify/i, /webflow/i, /wix/i, /react/i, /android/i, /\bios\b/i, /flutter/i, /hosting/i, /domain/i, /figma/i, /canva/i];

  var MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
  var DATE_RE = new RegExp(
    '(\\b\\d{1,2}(st|nd|rd|th)?\\s+(' + MONTHS + ')(\\s+\\d{4})?\\b' +
    '|\\b(' + MONTHS + ')\\s+\\d{1,2}(st|nd|rd|th)?(,?\\s+\\d{4})?\\b' +
    '|\\b\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}\\b' +
    '|\\bby (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\\b' +
    '|\\bwithin \\d+ (days?|weeks?|months?)\\b' +
    '|\\bin \\d+ (days?|weeks?|months?)\\b)', 'i');

  var MONEY_RE = /(₹\s?[\d,]+|\bRs\.?\s?[\d,]+|\bINR\s?[\d,]+|\$\s?[\d,]+|\b[\d,]+\s?(rupees|dollars)\b|\bbudget (of|is|:)?\s?[₹\w]*\s?[\d,]+)/i;
  var QUANTITY_RE = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*(pages?|screens?|logos?|posts?|designs?|revisions?|sections?|products?|images?|banners?)\b/i;
  var CONTENT_RE = /\b(we|i|our team|the client)\s+(will\s+)?(provide|supply|send|give|share)\b[^.]*\b(text|content|photos?|images?|logo|menu|data|details|write-?ups?|copy)\b/i;
  var CONTENT_RE2 = /\bcontent\s+(will be|is)\s+(provided|given|sent)\b/i;
  var APPROVER_RE = /\b(will approve|i approve|approv(e|al|er)|sign[- ]?off|final say|will review and confirm|point of contact)\b/i;
  var DONE_RE = /\b(done means|definition of done|acceptance criteria|hand ?over|handover|after launch support|support for \d|revisions? (included|and)|sign[- ]?off on)\b/i;
  var BRAND_RE = /\b(brand (colours?|colors?|guidelines?)|our (colours?|colors?) (are|is)|logo|font|reference (site|design|logo)|style guide)\b/i;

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

    if (!text) {
      return buildResult(text, confirmed, unclear, vague, settled);
    }

    /* --- Deliverables --- */
    DELIVERABLES.forEach(function (pair) {
      var hit = firstPositive(findAll(pair[0], text), text);
      if (hit) addConfirmed('Deliverable', pair[1], clauseAt(text, hit.index), 'deliverable');
    });

    /* --- Features --- */
    var featureLabels = [];
    FEATURES.forEach(function (pair) {
      var hit = firstPositive(findAll(pair[0], text), text);
      if (hit) {
        addConfirmed('Feature', pair[1], clauseAt(text, hit.index), 'features');
        featureLabels.push(pair[1]);
      }
    });

    /* --- Quantity --- */
    var q = text.match(QUANTITY_RE);
    if (q) addConfirmed('Quantity', q[0].trim(), clauseAt(text, q.index), 'quantity');

    /* --- Deadline (explicit date / weekday / duration only — never urgency words) --- */
    var d = text.match(DATE_RE);
    if (d) addConfirmed('Deadline', d[0].trim(), clauseAt(text, d.index), 'deadline');

    /* --- Budget / constraint --- */
    var b = text.match(MONEY_RE);
    if (b) addConfirmed('Budget', b[0].trim(), clauseAt(text, b.index), 'budget');

    /* --- Platform / technology / hosting --- */
    PLATFORMS.forEach(function (re) {
      var hit = firstPositive(findAll(re, text), text);
      if (hit) addConfirmed('Platform', hit.match, clauseAt(text, hit.index), 'platform');
    });

    /* --- Content responsibility --- */
    var c = text.match(CONTENT_RE) || text.match(CONTENT_RE2);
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

    /* --- Brand evidence (settles the checklist point, not a style claim) --- */
    var br = text.match(BRAND_RE);
    if (br && /\b(are|is|will send|we have|our logo|existing)\b/i.test(text)) settled.brand = clauseAt(text, br.index);
    if (br && settled.brand) addConfirmed('Brand & assets', 'Brand assets mentioned', settled.brand, null);

    /* --- Vague terms -> Unclear --- */
    var seenTerm = {};
    VAGUE.forEach(function (pair) {
      var re = new RegExp('\\b' + escRe(pair[0]) + '\\b', 'gi');
      var hits = findAll(re, text);
      if (hits.length && !seenTerm[pair[0]]) {
        seenTerm[pair[0]] = 1;
        var quote = clauseAt(text, hits[0].index);
        vague.push({ term: hits[0].match, quote: quote, reason: pair[1], index: hits[0].index });
        unclear.push({ category: 'Unclear wording', label: '"' + hits[0].match + '" — ' + pair[1], quote: quote });
      }
    });

    return buildResult(text, confirmed, unclear, vague, settled, featureLabels);
  }

  function buildResult(text, confirmed, unclear, vague, settled, featureLabels) {
    settled = settled || {}; featureLabels = featureLabels || [];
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
    var business = '';
    var bm = text.match(/\bfor (?:my|our|his|her|their)\s+([a-z][a-z ]{1,30}?)(?=[,.]| and | with |$)/i);
    if (bm) business = bm[1].trim();
    var fields = [
      { key: 'deliverable', label: 'Deliverable', value: confLabels('Deliverable').join(', ') || TBC },
      { key: 'business', label: 'Client / business', value: business ? capitalise(business) : TBC },
      { key: 'quantity', label: 'Quantity', value: confLabels('Quantity')[0] || TBC },
      { key: 'features', label: 'Features', value: confLabels('Feature').join(', ') || TBC },
      { key: 'deadline', label: 'Deadline', value: confLabels('Deadline')[0] || TBC },
      { key: 'content', label: 'Content provided by', value: settled.content ? 'Client (as stated in the request)' : TBC },
      { key: 'budget', label: 'Budget', value: confLabels('Budget')[0] || TBC },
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
    confLabels('Budget').forEach(function (l) { checklist.push({ text: 'Budget agreed: ' + l, done: false }); });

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
