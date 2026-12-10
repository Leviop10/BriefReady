/* BriefReady UI — vanilla JS, no dependencies. All analysis is local (engine.js). */
(function () {
  'use strict';
  var BR = window.BriefReady;
  var LS_KEY = 'briefready-draft-v1';
  var $ = function (id) { return document.getElementById(id); };
  var lastResult = null;

  var input = $('input'), results = $('results'), emptyState = $('emptyState');

  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  function copyText(text, what) {
    function done() { toast(what + ' copied ✓'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed — select the text manually'); }
      document.body.removeChild(ta);
    }
  }

  /* ---------- Original request with vague terms highlighted ---------- */
  function renderOriginal(text, vague) {
    var box = $('original');
    box.textContent = '';
    if (!vague.length) { box.textContent = text; return; }
    var terms = vague.map(function (v) { return v.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    var re = new RegExp('\\b(' + terms.join('|') + ')\\b', 'gi');
    var last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) box.appendChild(document.createTextNode(text.slice(last, m.index)));
      var mark = document.createElement('mark');
      mark.textContent = m[0];
      var v = vague.filter(function (x) { return x.term.toLowerCase() === m[0].toLowerCase(); })[0];
      if (v) mark.title = v.reason;
      box.appendChild(mark);
      last = m.index + m[0].length;
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    if (last < text.length) box.appendChild(document.createTextNode(text.slice(last)));
  }

  function itemLi(tagClass, tagText, label, quote) {
    var li = document.createElement('li');
    var tag = document.createElement('span');
    tag.className = 'tag ' + tagClass; tag.textContent = tagText;
    li.appendChild(tag);
    li.appendChild(document.createTextNode(label));
    if (quote) {
      var q = document.createElement('span');
      q.className = 'quote'; q.textContent = '"' + quote + '"';
      li.appendChild(q);
    }
    return li;
  }

  /* ---------- Render ---------- */
  function render(r) {
    lastResult = r;
    results.classList.remove('hidden');
    emptyState.classList.add('hidden');

    $('scoreBig').textContent = r.completeness.settled + ' of ' + r.completeness.total;
    $('scoreMeter').style.width = (r.completeness.settled / r.completeness.total * 100) + '%';
    $('scoreText').textContent = r.completeness.settled === r.completeness.total
      ? 'All 10 key decisions are settled in the request.'
      : (r.completeness.total - r.completeness.settled) + ' of 10 key decisions are still missing — see the Missing list before you quote.';

    renderOriginal(r.text, r.vague);

    var ul;
    ul = $('confirmedList'); ul.textContent = '';
    r.confirmed.length ? r.confirmed.forEach(function (x) { ul.appendChild(itemLi('ok', '✓ Confirmed', x.label + ' (' + x.category + ')', x.quote)); })
      : ul.appendChild(itemLi('ok', '✓ Confirmed', 'Nothing explicit was found in the request.', null));
    ul = $('unclearList'); ul.textContent = '';
    r.unclear.length ? r.unclear.forEach(function (x) { ul.appendChild(itemLi('warn', '? Unclear', x.label, x.quote)); })
      : ul.appendChild(itemLi('warn', '? Unclear', 'No vague wording detected.', null));
    ul = $('missingList'); ul.textContent = '';
    r.missing.length ? r.missing.forEach(function (x) { ul.appendChild(itemLi('miss', '○ Missing', x.name + ' — ' + x.desc, null)); })
      : ul.appendChild(itemLi('miss', '○ Missing', 'Nothing missing — every checklist point is settled.', null));

    /* Brief fields (editable) */
    var bf = $('briefFields'); bf.textContent = '';
    r.briefFields.forEach(function (f) {
      var row = document.createElement('div'); row.className = 'field' + (f.value === BR.TBC ? ' tbc' : '');
      var lab = document.createElement('label'); lab.textContent = f.label; lab.htmlFor = 'bf-' + f.key;
      var inp = document.createElement('input'); inp.type = 'text'; inp.id = 'bf-' + f.key; inp.value = f.value; inp.dataset.key = f.key;
      inp.addEventListener('input', saveDraft);
      row.appendChild(lab); row.appendChild(inp); bf.appendChild(row);
    });

    renderChecklist(r.checklist);
    renderQuestions(r.questions);
    saveDraft();
  }

  function renderChecklist(items) {
    var box = $('checklist'); box.textContent = '';
    items.forEach(function (it) { box.appendChild(checkRow(it.text, it.done)); });
  }
  function checkRow(text, done) {
    var row = document.createElement('div'); row.className = 'checkrow' + (done ? ' done' : '');
    var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!done;
    var inp = document.createElement('input'); inp.type = 'text'; inp.value = text;
    cb.addEventListener('change', function () { row.classList.toggle('done', cb.checked); saveDraft(); });
    inp.addEventListener('input', saveDraft);
    row.appendChild(cb); row.appendChild(inp);
    return row;
  }

  function renderQuestions(qs) {
    var box = $('questions'); box.textContent = '';
    qs.forEach(function (q, i) {
      var row = document.createElement('div'); row.className = 'qrow';
      var num = document.createElement('span'); num.className = 'num'; num.textContent = (i + 1) + '.';
      var inp = document.createElement('input'); inp.type = 'text'; inp.value = q;
      inp.addEventListener('input', saveDraft);
      row.appendChild(num); row.appendChild(inp); box.appendChild(row);
    });
  }

  /* ---------- Collect edited outputs ---------- */
  function briefText() {
    var lines = ['PROJECT BRIEF — BriefReady'];
    document.querySelectorAll('#briefFields input').forEach(function (inp) {
      var lab = inp.closest('.field').querySelector('label').textContent;
      lines.push(lab + ': ' + inp.value);
    });
    return lines.join('\n');
  }
  function checklistText() {
    var out = [];
    document.querySelectorAll('#checklist .checkrow').forEach(function (row) {
      var cb = row.querySelector('input[type=checkbox]');
      var tx = row.querySelector('input[type=text]');
      out.push((cb.checked ? '[x] ' : '[ ] ') + tx.value);
    });
    return 'DELIVERABLES CHECKLIST\n' + out.join('\n');
  }
  function questionsText() {
    var out = [];
    document.querySelectorAll('#questions input').forEach(function (inp, i) { out.push((i + 1) + '. ' + inp.value); });
    return 'QUESTIONS FOR THE CLIENT\n' + out.join('\n');
  }

  /* ---------- Drafts (localStorage, this browser only) ---------- */
  function saveDraft() {
    try {
      var data = { input: input.value };
      if (lastResult) {
        data.brief = {};
        document.querySelectorAll('#briefFields input').forEach(function (inp) { data.brief[inp.dataset.key] = inp.value; });
        data.checklist = [];
        document.querySelectorAll('#checklist .checkrow').forEach(function (row) {
          data.checklist.push({ text: row.querySelector('input[type=text]').value, done: row.querySelector('input[type=checkbox]').checked });
        });
        data.questions = [];
        document.querySelectorAll('#questions input').forEach(function (inp) { data.questions.push(inp.value); });
      }
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch (e) { /* storage unavailable — app still works */ }
  }

  function restoreDraft() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data.input) {
        input.value = data.input;
        updateCount();
        var r = BR.analyse(data.input);
        render(r);
        if (data.brief) document.querySelectorAll('#briefFields input').forEach(function (inp) { if (data.brief[inp.dataset.key]) inp.value = data.brief[inp.dataset.key]; });
        if (data.checklist) renderChecklist(data.checklist);
        if (data.questions) renderQuestions(data.questions);
      }
    } catch (e) { /* ignore corrupt draft */ }
  }

  /* ---------- Wire up ---------- */
  function updateCount() { $('charCount').textContent = input.value.length + ' characters'; }
  input.addEventListener('input', function () { updateCount(); saveDraft(); });

  $('analyseBtn').addEventListener('click', function () {
    if (!input.value.trim()) { toast('Paste a client request first'); input.focus(); return; }
    render(BR.analyse(input.value));
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('exampleBtn').addEventListener('click', function () {
    input.value = BR.EXAMPLE; updateCount();
    render(BR.analyse(input.value));
  });
  $('clearBtn').addEventListener('click', function () {
    input.value = ''; updateCount(); lastResult = null;
    results.classList.add('hidden'); emptyState.classList.remove('hidden');
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    toast('Cleared');
  });
  $('copyBriefBtn').addEventListener('click', function () { copyText(briefText(), 'Brief'); });
  $('copyChecklistBtn').addEventListener('click', function () { copyText(checklistText(), 'Checklist'); });
  $('copyQuestionsBtn').addEventListener('click', function () { copyText(questionsText(), 'Questions'); });
  $('printBtn').addEventListener('click', function () { window.print(); });
  $('addCheckBtn').addEventListener('click', function () {
    $('checklist').appendChild(checkRow('', false)); saveDraft();
  });

  updateCount();
  restoreDraft();
})();
