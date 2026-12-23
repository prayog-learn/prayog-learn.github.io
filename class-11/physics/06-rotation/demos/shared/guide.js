// Guided mode for a demo (docs/guided-demo-pilot.md).
// Reads ./guide.json next to the page. If the file is missing (a draft script is not built), nothing appears.
// A teacher character speaks each line (audio made once with tools/guide-audio), captions show the words, and
// the demo moves by itself in step. Touching any control or picture hands control back to the student.
(async function () {
  let guide;
  try { const r = await fetch('guide.json'); if (!r.ok) return; guide = await r.json(); } catch (e) { return; }
  for (const sec of guide.sections || []) setup(sec);

  function setup(sec) {
  const panel = document.querySelector(sec.panel)?.closest('.panel');
  if (!panel || !sec.lines?.length) return;

  const teacher = `<svg class="gd-face" viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="14" r="10" fill="#3a2a22"/>
    <path d="M12 80c0-17 12-26 28-26s28 9 28 26z" fill="var(--accent)"/>
    <rect x="34" y="46" width="12" height="10" rx="4" fill="#c98f6a"/>
    <ellipse cx="40" cy="34" rx="19" ry="21" fill="#dca57f"/>
    <path d="M20 32c0-14 8-20 20-20s20 6 20 20c-4-8-10-11-20-11s-16 3-20 11z" fill="#3a2a22"/>
    <g fill="none" stroke="#2b2b2b" stroke-width="1.8"><circle cx="32" cy="34" r="6"/><circle cx="48" cy="34" r="6"/><path d="M38 34h4"/></g>
    <circle class="gd-eye" cx="32" cy="34" r="1.7" fill="#2b2b2b"/><circle class="gd-eye" cx="48" cy="34" r="1.7" fill="#2b2b2b"/>
    <ellipse class="gd-mouth" cx="40" cy="46" rx="4.5" ry="1" fill="#7a2f2f"/>
  </svg>`;
  const box = document.createElement('div');
  box.className = 'gd';
  box.innerHTML = `${teacher}
    <div class="gd-body">
      <div class="gd-cap" aria-live="polite">Want a walk-through? Press <b>Guided</b> and the demo will move by itself. An AI voice explains it.</div>
      <div class="gd-row"><button class="gd-go" type="button">Guided</button><button class="gd-stop" type="button" hidden>Stop</button>
        <span class="gd-dots"></span></div>
    </div>`;
  panel.insertBefore(box, panel.firstChild);
  const cap = box.querySelector('.gd-cap'), go = box.querySelector('.gd-go'), stop = box.querySelector('.gd-stop'),
    dots = box.querySelector('.gd-dots'), mouth = box.querySelector('.gd-mouth');
  dots.innerHTML = sec.lines.map(() => '<i></i>').join('');

  const audio = new Audio(); audio.preload = 'auto';
  let ctx, analyser, buf, state = null, raf = 0, blink = 0;
  const spots = new Set();
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  function level() {            // how loud the voice is right now, 0 to 1, to open the mouth
    if (analyser) { analyser.getByteTimeDomainData(buf); let s = 0; for (const b of buf) s += (b - 128) ** 2; return Math.min(1, Math.sqrt(s / buf.length) / 38); }
    return audio.paused ? 0 : .5 + .5 * Math.sin(performance.now() / 70);   // no analyser: a simple flap
  }
  function hookAudio() {
    if (ctx || !(window.AudioContext || window.webkitAudioContext)) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); const src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser(); analyser.fftSize = 512; buf = new Uint8Array(analyser.fftSize); src.connect(analyser); analyser.connect(ctx.destination); }
    catch (e) { analyser = null; }
  }

  // set a slider, a tick box or a drop-down by its id, and tell the demo, whichever kind of event it listens for
  function setControl(id, v) {
    const el = document.getElementById(id);
    if (el.type === 'checkbox') { el.checked = !!v; el.dispatchEvent(new Event('change')); return; }
    el.value = v; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change'));
  }
  function begin(line) {        // read each action's starting value once, so a glide knows where it starts
    return line.do.map(a => {
      return { ...a, at: a.at ?? 0, done: false };
    });
  }
  function run(acts, f, secs) {
    // highlights go last: a move can redraw the demo, and a redraw drops any highlight put on before it
    for (const a of [...acts.filter(x => x.type !== 'spot'), ...acts.filter(x => x.type === 'spot')]) {
      // a glide or view move reads where it starts only when it begins, and stops once it has arrived
      if ((a.type === 'glide' || a.type === 'view') && f >= a.at && a.from === undefined) a.from = a.type === 'glide' ? +document.getElementById(a.id).value : [views[a.id].az, views[a.id].el];
      if ((a.type === 'glide' || a.type === 'view') && a.done) continue;
      if (a.type === 'set' && f >= a.at && !a.done) { a.done = true; for (const [id, v] of Object.entries(a.values)) setControl(id, v); }
      else if (a.type === 'click' && f >= a.at && !a.done) { a.done = true; const el = a.selector ? document.querySelector(a.selector) : document.getElementById(a.id); if (el && (!a.ifTextStarts || el.textContent.startsWith(a.ifTextStarts))) el.click(); }
      else if (a.type === 'glide' && f >= a.at) { const el = document.getElementById(a.id), r = (f - a.at) / (a.over || .3), t = ease(r); el.value = a.from + (a.to - a.from) * t; el.dispatchEvent(new Event('input')); if (r >= 1) a.done = true; }
      else if (a.type === 'view' && f >= a.at) { const v = views[a.id], r = (f - a.at) / (a.over || .3), t = ease(r), RAD = Math.PI / 180;
        v.az = a.from[0] + (a.az * RAD - a.from[0]) * t; v.el = a.from[1] + (a.el * RAD - a.from[1]) * t; v.draw(); if (r >= 1) a.done = true; }
      else if (a.type === 'spot') { const on = f >= a.at && f < (a.until ?? 1); document.querySelectorAll(a.target).forEach(n => { n.classList.toggle('gd-spot', on); on ? spots.add(n) : spots.delete(n); }); }
    }
  }
  function clearSpots() { spots.forEach(n => n.classList.remove('gd-spot')); spots.clear(); }

  function tick() {
    if (!state) return;
    const line = sec.lines[state.i], f = Math.min(1, audio.currentTime / (audio.duration || line.secs));
    run(state.acts, f, line.secs);
    const m = level(); mouth.setAttribute('ry', (1 + 5 * m).toFixed(2)); mouth.setAttribute('rx', (4.5 - m).toFixed(2));
    blink = (blink + 1) % 200; box.classList.toggle('gd-blink', blink > 194);
    raf = requestAnimationFrame(tick);
  }
  function play(i) {
    if (i >= sec.lines.length) return finish(true);
    const line = sec.lines[i]; state = { i, acts: begin(line) };
    cap.textContent = line.caption || line.say;
    dots.querySelectorAll('i').forEach((d, k) => d.className = k < i ? 'done' : k === i ? 'now' : '');
    audio.src = `guide/${sec.id}-line-${i + 1}.wav`; audio.play().catch(err => err && err.name === 'AbortError' ? null : finish(false,'The sound could not play here. The captions and steps are still below.'));
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }
  // put the demo back as the student found it (the guide's own "start" block)
  function restore() {
    const s = sec.start; if (!s) return;
    // buttons first (a mode or a shape), then the slider and tick values
    for (const c of s.click || []) { const el = c.startsWith('[') ? document.querySelector(c) : document.getElementById(c); if (el) el.click(); }
    for (const [id, v] of Object.entries(s.values || {})) setControl(id, v);
    const sw = s.swap && document.getElementById(s.swap); if (sw && sw.textContent.startsWith('Swap back')) sw.click();
    if (s.view) { const v = views[s.view.id]; v.az = s.view.az * Math.PI / 180; v.el = s.view.el * Math.PI / 180; v.draw(); }
  }
  // done: the guide ran to its end. restoreIt: the Stop button. A touch leaves the demo exactly as the student left it.
  function finish(done, msg, restoreIt) {
    state = null; cancelAnimationFrame(raf); audio.pause(); clearSpots(); if (restoreIt) restore();
    mouth.setAttribute('ry', 1); mouth.setAttribute('rx', 4.5);
    go.hidden = false; go.textContent = done ? 'Watch again' : 'Guided'; stop.hidden = true; panel.classList.remove('gd-on');
    dots.querySelectorAll('i').forEach(d => d.className = done ? 'done' : '');
    if (msg) cap.textContent = msg; else if (done) cap.textContent = 'Your turn. The demo is yours.';
  }
  audio.addEventListener('ended', () => { if (state) { run(state.acts, 1, 0); play(state.i + 1); } });
  // only one guide talks at a time: starting this one stops (and resets) another that is running
  const stopMe = () => { if (state) finish(false, 'Stopped. Press Guided to start again.', true); };
  go.onclick = () => { if (window.__gdStop) window.__gdStop(); window.__gdStop = stopMe; hookAudio(); if (ctx && ctx.state === 'suspended') ctx.resume(); go.hidden = true; stop.hidden = false; panel.classList.add('gd-on'); play(0); };
  stop.onclick = () => finish(false, 'Stopped. Press Guided to start again.', true);
  // the student touches anything in the demo: hand control back at once
  panel.addEventListener('pointerdown', e => { if (state && !box.contains(e.target)) finish(false, 'Over to you. Press Guided to hear it again.'); });
  panel.addEventListener('keydown', e => { if (state && !box.contains(e.target)) finish(false, 'Over to you. Press Guided to hear it again.'); });
  }
})();
