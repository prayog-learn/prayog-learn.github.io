/* Prayog Learn draft demo: tabs, practice, chapter test, progress. No libraries, no network.
   Progress lives only in this browser (localStorage). */
(function () {
  'use strict';
  var KEY = 'prayog:v1:progress';
  var main = document.querySelector('main');
  if (!main) return;
  var mode = main.getAttribute('data-mode');
  var dataEl = document.getElementById('data');
  var data = dataEl ? JSON.parse(dataEl.textContent) : null;

  // ---- storage (works even if the browser blocks it) ----
  var mem = {};
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return mem[k] !== undefined ? mem[k] : d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  function progress() { return load(KEY, {}); }
  function record(id, ok) { var p = progress(); p[id] = { c: ok ? 1 : 0, t: Date.now() }; save(KEY, p); }

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var LETTERS = ['A', 'B', 'C', 'D'];
  var DIFF = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

  // ---- report a problem (no feedback channel chosen yet) ----
  function reportBox(q) {
    var wrap = el('div', 'tools');
    var b = el('button', '', 'Report a problem with this question');
    var note = el('div', '');
    note.hidden = true;
    b.addEventListener('click', function () {
      note.hidden = !note.hidden;
      if (!note.hidden) {
        note.textContent = 'Draft demo: tell your team the question id ' + q.id + ' and what looks wrong. ';
        var c = el('button', '', 'Copy the id');
        c.addEventListener('click', function () { try { navigator.clipboard.writeText(q.id); c.textContent = 'Copied'; } catch (e) { c.textContent = q.id; } });
        note.appendChild(c);
      }
    });
    wrap.appendChild(b); wrap.appendChild(note);
    return wrap;
  }

  // ---- one question card (practice) ----
  function questionCard(q, index, onAnswer) {
    var card = el('article', 'q');
    card.id = q.id;
    var head = el('div', 'qhead');
    head.appendChild(el('span', '', 'Question ' + (index + 1) + ' · ' + DIFF[q.difficulty]));
    head.appendChild(el('span', '', q.id));
    card.appendChild(head);
    card.appendChild(el('div', 'qtext', q.q));
    var opts = el('div', 'opts');
    var order = shuffle(q.options);
    var buttons = [];
    var done = false;
    var result = el('div');
    order.forEach(function (o, i) {
      var b = el('button', 'opt');
      b.type = 'button';
      b.appendChild(el('span', 'letter', LETTERS[i]));
      b.appendChild(el('div', '', o.html));
      buttons.push({ b: b, o: o });
      b.addEventListener('click', function () {
        if (done) return;
        done = true;
        var ok = o.correct;
        record(q.id, ok);
        buttons.forEach(function (x) {
          x.b.disabled = true;
          if (x.o.correct) x.b.classList.add('right');
          else if (x === buttons.filter(function (y) { return y.b === b; })[0]) x.b.classList.add('wrong');
        });
        if (!ok) {
          var why = el('div', 'why', '<strong>Why this is tempting but wrong:</strong> ' + o.why);
          b.parentNode.insertBefore(why, b.nextSibling);
        }
        result.appendChild(el('div', 'verdict ' + (ok ? 'ok' : 'no'), ok ? 'Correct' : 'Not quite'));
        var sol = el('div', 'solution', '<strong>Solution</strong>' + q.solution);
        result.appendChild(sol);
        var others = buttons.filter(function (x) { return !x.o.correct && x.b !== b; });
        if (others.length) {
          var det = el('details', 'tools');
          det.appendChild(el('summary', '', 'Why the other wrong options are tempting'));
          others.forEach(function (x) { det.appendChild(el('p', '', '<strong>' + x.b.firstChild.textContent + '.</strong> ' + x.o.why)); });
          result.appendChild(det);
        }
        if (onAnswer) onAnswer();
      });
      opts.appendChild(b);
    });
    card.appendChild(opts);
    card.appendChild(result);
    card.appendChild(reportBox(q));
    // restore a previous answer as a hint, but let the student try again
    var prev = progress()[q.id];
    if (prev) head.appendChild(el('span', 'pill' + (prev.c ? '' : ' weak'), prev.c ? 'Got it last time' : 'Missed last time'));
    return card;
  }

  // ---- section page ----
  function initSection() {
    var tabs = [].slice.call(document.querySelectorAll('.tabs button'));
    var panels = [].slice.call(document.querySelectorAll('.panel'));
    function show(name) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-tab') === name)); });
      panels.forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== name; });
      if (name === 'demo') { var f = document.querySelector('.demo-frame'); if (f && !f.getAttribute('src')) f.setAttribute('src', f.getAttribute('data-src')); }
      if (location.hash !== '#' + name) { try { history.replaceState(null, '', '#' + name); } catch (e) {} }
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { show(t.getAttribute('data-tab')); window.scrollTo(0, 0); }); });
    var start = (location.hash || '').replace('#', '');
    show(['teach', 'demo', 'practice'].indexOf(start) >= 0 ? start : 'teach');

    var root = document.getElementById('practice-root');
    if (!root || !data) return;
    var qs = data.questions;
    root.innerHTML = '';
    var summary = el('div', 'card');
    var bar = el('div', 'bar', '<i style="width:0"></i>');
    function refresh() {
      var p = progress(), done = 0, right = 0;
      qs.forEach(function (q) { if (p[q.id]) { done++; right += p[q.id].c; } });
      summary.innerHTML = '<strong>' + done + ' of ' + qs.length + ' answered</strong>' + (done ? ', ' + right + ' right' : '') + '.';
      summary.appendChild(bar);
      bar.firstChild.style.width = (qs.length ? Math.round(100 * done / qs.length) : 0) + '%';
    }
    root.appendChild(summary);
    var list = el('div');
    root.appendChild(list);
    function draw(onlyNew) {
      list.innerHTML = '';
      var p = progress();
      qs.forEach(function (q, i) { if (!onlyNew || !p[q.id]) list.appendChild(questionCard(q, i, refresh)); });
      if (!list.children.length) list.appendChild(el('p', '', 'You have answered every question here. Use "Start again" to practise them again.'));
    }
    var actions = el('div', 'row-actions');
    var again = el('button', 'btn secondary', 'Start again');
    again.addEventListener('click', function () { var p = progress(); qs.forEach(function (q) { delete p[q.id]; }); save(KEY, p); refresh(); draw(false); });
    var fresh = el('button', 'btn secondary', 'Show only new questions');
    fresh.addEventListener('click', function () { draw(true); });
    actions.appendChild(fresh); actions.appendChild(again);
    root.appendChild(actions);
    refresh(); draw(false);
    window.MathJax = undefined;
  }

  // ---- chapter page: progress per section, weak topics, last test ----
  function initChapter() {
    if (!data) return;
    var p = progress(), bySection = {}, byTopic = {};
    data.questions.forEach(function (q) {
      var a = p[q.id];
      bySection[q.section] = bySection[q.section] || { n: 0, d: 0, r: 0 };
      byTopic[q.topic] = byTopic[q.topic] || { d: 0, r: 0 };
      bySection[q.section].n++;
      if (a) { bySection[q.section].d++; bySection[q.section].r += a.c; byTopic[q.topic].d++; byTopic[q.topic].r += a.c; }
    });
    [].forEach.call(document.querySelectorAll('[data-progress]'), function (s) {
      var x = bySection[s.getAttribute('data-progress')];
      if (x && x.d) s.textContent = x.d + ' of ' + x.n + ' answered, ' + x.r + ' right';
    });
    var weak = Object.keys(byTopic).filter(function (t) { var x = byTopic[t]; return x.d >= 2 && x.r / x.d < 0.7; });
    var root = document.getElementById('weak-root');
    if (root && weak.length) {
      var c = el('div', 'card', '<strong>Topics to practise more</strong>');
      weak.sort().forEach(function (t) { var x = byTopic[t]; c.appendChild(el('div', '', '<span class="pill weak">' + Math.round(100 * x.r / x.d) + '%</span> ' + (data.topics[t] || t) + ' (' + x.r + ' of ' + x.d + ')')); });
      root.appendChild(c);
    }
    [].forEach.call(document.querySelectorAll('[data-test]'), function (s) {
      var r = load('prayog:v1:test:' + s.getAttribute('data-test'), null);
      if (r) s.textContent = ' · last score ' + r.score + ' of ' + r.max;
    });
  }

  // ---- chapter test ----
  function initTest() {
    var root = document.getElementById('test-root');
    if (!root || !data) return;
    var qs = data.questions, M = data.marking, secs = data.minutes * 60;
    var state = null;
    function intro() {
      root.innerHTML = '';
      var c = el('div', 'card');
      c.innerHTML = '<p><strong>' + qs.length + ' questions, ' + data.minutes + ' minutes.</strong> ' + M.correct + ' marks for each right answer, ' + Math.abs(M.wrong) + ' lost for each wrong answer, nothing for a question you skip. The options are shuffled.</p><p>You can change an answer until you submit. The test ends by itself when the time is up.</p>';
      var last = load('prayog:v1:test:' + data.id, null);
      if (last) c.appendChild(el('p', '', 'Last time: ' + last.score + ' of ' + last.max + ' (' + last.right + ' right, ' + last.wrong + ' wrong, ' + last.skipped + ' skipped).'));
      var b = el('button', 'btn', 'Start the test');
      b.addEventListener('click', start);
      c.appendChild(b);
      root.appendChild(c);
    }
    function start() {
      state = { i: 0, ans: {}, end: Date.now() + secs * 1000, order: qs.map(function (q) { return shuffle(q.options); }), done: false };
      run();
      tick();
    }
    var timerEl;
    function fmt(s) { var m = Math.floor(s / 60), r = s % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
    function tick() {
      if (!state || state.done) return;
      var left = Math.max(0, Math.round((state.end - Date.now()) / 1000));
      if (timerEl) { timerEl.textContent = fmt(left); timerEl.className = 'timer' + (left < 300 ? ' low' : ''); }
      if (left <= 0) { finish(); return; }
      setTimeout(tick, 500);
    }
    function run() {
      root.innerHTML = '';
      var q = qs[state.i];
      var top = el('div', 'card');
      top.innerHTML = 'Question <strong>' + (state.i + 1) + '</strong> of ' + qs.length + ' · time left ';
      timerEl = el('span', 'timer', '');
      top.appendChild(timerEl);
      root.appendChild(top);
      var card = el('article', 'q');
      card.appendChild(el('div', 'qtext', q.q));
      var opts = el('div', 'opts');
      state.order[state.i].forEach(function (o, k) {
        var b = el('button', 'opt');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(state.ans[q.id] === o.k));
        b.appendChild(el('span', 'letter', LETTERS[k]));
        b.appendChild(el('div', '', o.html));
        b.addEventListener('click', function () { state.ans[q.id] = o.k; run(); tick(); });
        opts.appendChild(b);
      });
      card.appendChild(opts);
      var tools = el('div', 'tools');
      var clr = el('button', '', 'Clear my answer');
      clr.addEventListener('click', function () { delete state.ans[q.id]; run(); tick(); });
      tools.appendChild(clr);
      card.appendChild(tools);
      root.appendChild(card);
      var nav = el('div', 'row-actions');
      var pv = el('button', 'btn secondary', 'Previous'); pv.disabled = state.i === 0;
      pv.addEventListener('click', function () { state.i--; run(); tick(); });
      var nx = el('button', 'btn secondary', 'Next'); nx.disabled = state.i === qs.length - 1;
      nx.addEventListener('click', function () { state.i++; run(); tick(); });
      var sb = el('button', 'btn', 'Submit test');
      sb.addEventListener('click', function () {
        var left = qs.length - Object.keys(state.ans).length;
        if (left && !window.confirm(left + ' question' + (left === 1 ? ' is' : 's are') + ' not answered. Submit anyway?')) return;
        finish();
      });
      nav.appendChild(pv); nav.appendChild(nx); nav.appendChild(sb);
      root.appendChild(nav);
      var pal = el('div', 'palette');
      qs.forEach(function (x, n) {
        var b = el('button', (state.ans[x.id] ? 'answered ' : '') + (n === state.i ? 'current' : ''), String(n + 1));
        b.type = 'button';
        b.addEventListener('click', function () { state.i = n; run(); tick(); });
        pal.appendChild(b);
      });
      root.appendChild(pal);
    }
    function finish() {
      if (state.done) return;
      state.done = true;
      var right = 0, wrong = 0, skipped = 0, p = progress();
      qs.forEach(function (q) {
        var a = state.ans[q.id];
        if (!a) { skipped++; return; }
        var ok = q.options.filter(function (o) { return o.k === a; })[0].correct;
        if (ok) right++; else wrong++;
        p[q.id] = { c: ok ? 1 : 0, t: Date.now() };
      });
      save(KEY, p);
      var score = right * M.correct + wrong * M.wrong, max = qs.length * M.correct;
      save('prayog:v1:test:' + data.id, { score: score, max: max, right: right, wrong: wrong, skipped: skipped, t: Date.now() });
      root.innerHTML = '';
      var c = el('div', 'card');
      c.innerHTML = '<h2>Your score: ' + score + ' of ' + max + '</h2><p>' + right + ' right, ' + wrong + ' wrong, ' + skipped + ' skipped. Time used: ' + fmt(Math.min(secs, Math.round((Date.now() - (state.end - secs * 1000)) / 1000))) + '.</p>';
      var again = el('button', 'btn', 'Take it again');
      again.addEventListener('click', start);
      c.appendChild(again);
      root.appendChild(c);
      root.appendChild(el('h2', '', 'Review'));
      qs.forEach(function (q, n) {
        var a = state.ans[q.id];
        var card = el('article', 'q');
        card.appendChild(el('div', 'qhead', '<span>Question ' + (n + 1) + ' · ' + DIFF[q.difficulty] + '</span><span>' + q.id + '</span>'));
        card.appendChild(el('div', 'qtext', q.q));
        var okOpt = q.options.filter(function (o) { return o.correct; })[0];
        var mine = q.options.filter(function (o) { return o.k === a; })[0];
        var verdict = !a ? ['no', 'Skipped'] : mine.correct ? ['ok', 'Right'] : ['no', 'Wrong'];
        card.appendChild(el('div', 'verdict ' + verdict[0], verdict[1]));
        if (mine && !mine.correct) card.appendChild(el('p', '', '<strong>You chose:</strong> ' + mine.html + '<div class="why">' + mine.why + '</div>'));
        card.appendChild(el('p', '', '<strong>Right answer:</strong> ' + okOpt.html));
        card.appendChild(el('div', 'solution', '<strong>Solution</strong>' + q.solution));
        card.appendChild(reportBox(q));
        root.appendChild(card);
      });
    }
    intro();
  }

  if (mode === 'section') initSection();
  else if (mode === 'chapter') initChapter();
  else if (mode === 'test') initTest();
})();
