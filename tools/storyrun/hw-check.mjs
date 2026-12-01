// Hotel Week: what a shot of the game must not show (the quality loop's UI checks, round 2), evaluated in the page as a
// shot is taken by hw-beats.mjs and hw-slice.mjs. Returns a list of problems (empty: clean).
//   - 'Ockams' anywhere but the publisher's own credit line ('Ockams Inc.', the credits roll)
//   - a video call's window or picture (vcall.js .wg-vc, .wg-vfeed, the phone's call scene) over a step that is not that call
//   - the phone's call device open over a cutscene (fold.js: a pill in the top bar instead)
//   - the countdown pill out of the viewport; the page wider than the screen
//   - on a phone: a key letter or a mouse button on screen (a visible kbd, or RMB / LMB / Esc / SPACE / Click in visible
//     text), the rotate card, a subtitle of more than two lines, the skip prompt with the play controls up
//   (round 3) on a phone: any key or controller button in the open pause menu; a speaker's label naming a masked man
//     (KESSLER before M11, MERCER before M07: the world's labelAs); an author's note on a pass card (authorNote); the
//     play controls up under a pass or result card; an objective's words cut short (scrollWidth over clientWidth); the
//     name card over the subtitle; a subtitle page of more than three lines, one starting in lowercase, or whose first line
//     holds the name and a single word

// (a pass card's line, or a mission's stakes, that is a writer's note to the team, not a line for the player: 'The player
// knows what Jake does not', 'This is the emotional midpoint of the week.')
export const AUTHOR_NOTE = /\b(the player|the audience|the reader|the viewer|players?'s?|midpoint|mid-point|emotional (beat|core|centre|center|turn)|plot|payoff|pay-off|set-?up|foreshadow\w*|this (scene|beat|mission|act|moment) (is|shows|establishes|sets)|we (see|learn|realise|realize)|beat (one|two|three|\d)|act (one|two|three|i{1,3}|\d)|reveal(s|ed)? that|the twist|subtext|spoiler)\b/i;
export const authorNote = (text) => typeof text === 'string' && AUTHOR_NOTE.test(text);
// (the speakers shown under another name until the story names them: Hotel Week's masked robbers. Kessler, Doug's
// task-force man, is unmasked in M11; Mercer is introduced by name in M07 ('Officer Mercer'), his face first seen in M02's
// witness scene, where he is still the masked man the player heard at the counter)
export const LABEL_AS = [{ who: 'Kessler', as: 'Masked man', until: 'M11' }, { who: 'Mercer', as: 'Masked man', until: 'M07' }];

export const CHECK = `(() => {
  const P = [], phone = document.documentElement.classList.contains('mc-phone');
  const vis = (e) => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; o *= +cs.opacity; } return o > 0.05; };
  const W = window.WAGMI, r = W && W.mission && W.mission.run ? W.mission.run() : null, type = r && r.type;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const texts = [];
  for (let n; (n = tw.nextNode()); ) { const t = n.textContent.trim(); if (t && n.parentElement && vis(n.parentElement)) texts.push([t, n.parentElement]); }
  for (const [t] of texts) if (/Ockams/.test(t) && t !== 'Ockams Inc.') P.push('ockams: ' + t.slice(0, 60));
  if (type !== 'vcall') { for (const e of document.querySelectorAll('#wg .wg-vc, #wg .wg-vfeed.on, #wg .wg-fold.on.scene')) if (vis(e)) P.push('call window over ' + (type || 'opening') + ': ' + e.className); }
  const fold = document.querySelector('#wg .wg-fold.on:not(.scene) .dev');
  if (document.body.classList.contains('wg-cine') && phone && fold && vis(fold)) P.push('call device open over a cutscene');
  const chip = document.querySelector('#hw-phone .chip.on'); if (chip && vis(chip)) { const q = chip.getBoundingClientRect(); if (q.left < 0 || q.top < 0 || q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5) P.push('pill out of view ' + [q.left, q.top, q.right, q.bottom].map(Math.round)); }
  { const d = document.documentElement, vw = window.visualViewport ? visualViewport.width : innerWidth;
    if (d.scrollWidth > vw + 1 || d.clientWidth > vw + 1 || innerWidth > vw + 1 || (window.visualViewport && visualViewport.offsetLeft > 0.5)) P.push('page wider than the screen ' + [d.scrollWidth, d.clientWidth, innerWidth, Math.round(vw)].join('/')); }
  // (round 3) a masked man's name on his line before the story gives it (the world's labelAs, else LABEL_AS)
  { const sb = document.querySelector('#wg .wg-sub:not(.hide) b'), def = W && W.pack && W.pack.def;
    if (sb && vis(sb) && def) { const rules = Array.isArray(def.labelAs) && def.labelAs.length ? def.labelAs : ${JSON.stringify(LABEL_AS)}, order = (def.missions || []).map((m) => m.id), at = order.indexOf(W.mission && W.mission.id);
      for (const r of rules) { const u = order.indexOf(r.until); if (sb.textContent.trim().toUpperCase() === r.who.toUpperCase() && (u < 0 || at < u)) P.push('masked label: ' + r.who.toUpperCase() + ' in ' + ((W.mission && W.mission.id) || 'opening')); } } }
  // (round 3) a writer's note on a pass card
  { const AN = ${AUTHOR_NOTE};
    for (const e of document.querySelectorAll('#wg .sr-pass.on .ln, #wg .sr-pass.on .nx .s, #wg .wg-big.on .note, #wg .wg-big.on .tip')) if (vis(e) && AN.test(e.textContent)) P.push('author note on the card: ' + e.textContent.trim().slice(0, 60)); }
  // (round 3) no play controls under a pass or result card
  { const card = [...document.querySelectorAll('#wg .sr-pass.on, #wg .wg-big.on, #wg .sr-card.on')].some(vis);
    if (card) for (const e of document.querySelectorAll('#wg-touch, #touch-controls')) if (vis(e)) P.push('play controls under a card: #' + e.id); }
  // (s2 round 1, 01) a chapter card (DAY TWO) over no play HUD at all: each layer at opacity 0, a phone's too; and the
  // launch clock under it held at the card's countdown
  { const cd = [...document.querySelectorAll('#wg .sr-card.on')].find(vis);
    if (cd) { for (const e of document.querySelectorAll('.hud, #hw-phone .chip.on, #touch-controls, #wg-touch, #wg .wg-ostrip.on, .wg-track:not(.off), #hud-cluster, #minimap-card')) if (vis(e)) P.push('HUD under a chapter card: ' + (e.id ? '#' + e.id : e.className.split(' ')[0]));
      const m = /(\d{1,3}:\d\d:\d\d) to launch/.exec(cd.textContent || ''), c = document.querySelector('#hw-phone .chip .cd');
      if (m && c && c.textContent.trim() && c.textContent.trim() !== m[1]) P.push('card countdown ' + m[1] + ' but the clock reads ' + c.textContent.trim()); } }
  // (s2 round 1, 05 / 06) a held or watched favour: its objective up on a phone the whole step; a hold's timer in view and no
  // GET IN; the horn from the driver's seat, HONK the one button on a phone and with its key on a computer
  if (type === 'favor' && r && !document.body.classList.contains('wg-cine')) {
    const fv = (W.mission.def && W.mission.def.steps && W.mission.def.steps[r.i]) || {};
    if (fv.verb === 'hold' || fv.verb === 'wait' || fv.verb === 'honk') {
      if (phone && fv.verb === 'honk' && !vis(document.querySelector('#wg .wg-ostrip.on'))) P.push('favour objective not shown on the phone');
      if (/^F/.test(W.prompt || '')) P.push('get in offered during the favour: ' + W.prompt);
      const act = document.querySelector('#wg-touch .wgt.on[data-b="act"]'); if (act && vis(act)) P.push('gold action button during the favour: ' + act.textContent.trim());
    }
    if ((fv.verb === 'hold' || fv.verb === 'wait') && !vis(document.querySelector('#wg .wg-htimer.on'))) P.push('hold timer not shown');
    // (s2 round 2, 05 phone) a hold: no JUMP or SPRINT to break it; its time a chip in the top HUD row, not a card over the city
    if (phone && (fv.verb === 'hold' || fv.verb === 'wait')) {
      for (const e of document.querySelectorAll('#wg-touch .wgt.on[data-b="jump"], #wg-touch .wgt.on[data-b="sprint"]')) if (vis(e) && +getComputedStyle(e).opacity > 0.31) P.push('live during the hold: ' + e.textContent.trim());
      const tm = document.querySelector('#wg .wg-htimer.on'), pill = document.querySelector('#hw-phone .chip.on');
      if (tm && vis(tm) && pill && vis(pill)) { const a = tm.getBoundingClientRect(), b = pill.getBoundingClientRect(); if (a.top > b.bottom + 48) P.push('hold timer below the top HUD row'); }
      const st = document.querySelector('#wg .wg-ostrip.on:not(.dock)'); if (st && vis(st) && st.classList.contains('timing')) P.push('hold timer in a card over the city');
    }
    const hb = document.querySelector('.hw-honk.on');
    if (fv.verb === 'honk' && hb && vis(hb)) {
      if (fv.seated !== false && __NYC_APP.controllerManager.activeMode !== 'car') P.push('honk offered on foot');
      if (!phone && !vis(hb.querySelector('.key'))) P.push('honk without its key');
      // (s2 round 2, 06 desktop) HONK clear of the car on screen (it sat on the POLICE lettering), and no DAMAGE row while held
      if (!phone) { const cr = (() => { try { const cam = __NYC_APP.cameraSystem.camera, m = W.car && W.car.mesh; if (!m) return null; cam.updateMatrixWorld(); m.updateMatrixWorld(true);
          const V = cam.matrixWorldInverse.elements, Pm = cam.projectionMatrix.elements, mul = (M, x, y, z, w) => [M[0]*x+M[4]*y+M[8]*z+M[12]*w, M[1]*x+M[5]*y+M[9]*z+M[13]*w, M[2]*x+M[6]*y+M[10]*z+M[14]*w, M[3]*x+M[7]*y+M[11]*z+M[15]*w];
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          m.traverse((o) => { const g = o.geometry; if (!g || !o.visible) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (!b) return; const E = o.matrixWorld.elements;
            for (const X of [b.min.x, b.max.x]) for (const Y of [b.min.y, b.max.y]) for (const Z of [b.min.z, b.max.z]) { const w = mul(E, X, Y, Z, 1), v = mul(V, w[0], w[1], w[2], 1), c = mul(Pm, v[0], v[1], v[2], 1); if (c[3] <= 0.01) continue;
              const sx = (c[0] / c[3] * 0.5 + 0.5) * innerWidth, sy = (0.5 - c[1] / c[3] * 0.5) * innerHeight; x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy); } });
          return x1 > x0 ? { x0, y0, x1, y1 } : null; } catch { return null; } })();
        const hr = hb.getBoundingClientRect();
        if (cr && Math.min(hr.right, cr.x1) - Math.max(hr.left, cr.x0) > 0 && Math.min(hr.bottom, cr.y1) - Math.max(hr.top, cr.y0) > 0) P.push('honk over the car: ' + [cr.x0, cr.y0, cr.x1, cr.y1].map(Math.round).join(',')); }
      if (fv.seated !== false) for (const e of document.querySelectorAll('.wg-dmg.on')) if (vis(e)) P.push('damage row while the car is held');
      if (phone) for (const e of document.querySelectorAll('#wg-touch .wgt.on, #wg-touch .pill.on, #touch-stick')) if (vis(e)) P.push('another button beside HONK: ' + (e.textContent.trim() || e.id));
    }
  }
  // (round 3) an objective's words never cut short, wherever they are shown
  for (const e of document.querySelectorAll('#wg .wg-ostrip span, .wg-track .o, #wg .wg-obj .t, #wg-pause .ob')) if (vis(e) && e.scrollWidth > e.clientWidth + 1) P.push('objective cut short: ' + e.textContent.trim().slice(0, 50));
  if (phone) {
    for (const k of document.querySelectorAll('kbd')) if (vis(k) && parseFloat(getComputedStyle(k).fontSize) > 1) { const a = getComputedStyle(k, '::after').content; P.push('key cap: ' + (k.textContent || '').trim() + (a && a !== 'none' ? ' ' + a : '')); }
    for (const [t] of texts) if (/\\b(RMB|LMB|Esc|SPACE|Click|any key)\\b/i.test(t)) P.push('key words: ' + t.slice(0, 60));
    const rot = document.querySelector('#wg .wg-rot.on'); if (rot && vis(rot)) P.push('rotate card');
    const sub = document.querySelector('#wg .wg-sub:not(.hide)'); if (sub && vis(sub)) { const cs = getComputedStyle(sub), lh = parseFloat(cs.lineHeight) || 25; const n = (sub.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / lh; if (n > (sub.classList.contains('lblk') || sub.querySelector('b') ? 4.15 : 3.15) && !(n <= 5.15 && sub.dataset.long === '1')) P.push('subtitle ' + n.toFixed(1) + ' lines'); }
    // (round 3) the pause menu: a finger's words only
    const pz = document.querySelector('#wg-pause.on');
    if (pz && vis(pz)) {
      const KEYW = /\\b(W A S D|WASD|Shift|Enter|Esc|Escape|Space|Tab|Ctrl|mouse|click|LMB|RMB|LS|RS|LT|RT|LB|RB|L3|R3|D-pad|Start button)\\b|[\\u2190\\u2191\\u2192\\u2193]/;
      const tw2 = document.createTreeWalker(pz, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw2.nextNode()); ) { const t = n.textContent.trim(); if (!t || !vis(n.parentElement)) continue;
        if (KEYW.test(t)) { P.push('pause key words: ' + t.slice(0, 50)); continue; }
        const tok = t.split(/[\\s\\u00b7,()\\[\\]\\/]+/).filter(Boolean);
        for (let i = 0; i < tok.length; i++) if (/^[A-Z]$/.test(tok[i]) && !(/^[AI]$/.test(tok[i]) && (tok[i + 1] || '').length > 1)) { P.push('pause key letter: ' + t.slice(0, 50)); break; } }
      for (const k of pz.querySelectorAll('kbd, .pd')) if (vis(k)) P.push('pause cap: ' + (k.textContent || '').trim());
    }
    // (round 3) the name card clear of the subtitle
    const cap = document.querySelector('#wg .wg-cap.on'), sb = document.querySelector('#wg .wg-sub:not(.hide)');
    if (cap && vis(cap) && sb && vis(sb)) { const a = cap.getBoundingClientRect(), b = sb.getBoundingClientRect(); if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2) P.push('name card over the subtitle'); }
    // (round 3) a subtitle page: its first line the name and one word; a page starting in lowercase
    if (sb && vis(sb) && document.body.classList.contains('wg-cine')) { const t = sb.querySelector('.t'), b = sb.querySelector('b');
      if (t) { const txt = (t.innerText || t.textContent || '').trim(), full = sb.dataset.full || '';
        if (full && txt && !sb.classList.contains('cont') && /^[a-z]/.test(txt) && !full.trim().startsWith(txt.slice(0, 12))) P.push('subtitle page starts in lowercase: ' + txt.slice(0, 30));
        if (b && !sb.classList.contains('lblk')) { const r = document.createRange(); r.selectNodeContents(t); const rs = [...r.getClientRects()].filter((q) => q.width > 1); const top = rs.length ? Math.min(...rs.map((q) => q.top)) : 0;
          if (rs.length > 1) { const words = []; const w2 = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); for (let n; (n = w2.nextNode()); ) { const re = /\\S+/g; let m; while ((m = re.exec(n.textContent))) { const rr = document.createRange(); rr.setStart(n, m.index); rr.setEnd(n, m.index + m[0].length); const q = rr.getBoundingClientRect(); words.push(q.top); } }
            const first = words.filter((y) => Math.abs(y - words[0]) < 4).length; if (words.length > 1 && first === 1 && words.some((y) => Math.abs(y - words[0]) >= 4)) P.push('subtitle first line: the name and one word'); } } } }
    // (s2 round 2) one shape for every phone caption: the name on a line of its own above the words, never inline before them;
    // the words in at most 3 lines (a long sentence's page drawn smaller, subpage.js, may take more: data-long)
    if (sb && vis(sb)) { const t = sb.querySelector('.t'), b = sb.querySelector('b');
      if (b && t && vis(b) && (t.textContent || '').trim()) { const rb = b.getBoundingClientRect(), r0 = document.createRange(); r0.selectNodeContents(t); const rt = [...r0.getClientRects()].filter((q) => q.width > 1);
        if (rt.length && Math.min(...rt.map((q) => q.top)) < rb.bottom - 2) P.push('subtitle name inline'); }
      if (t) { const r1 = document.createRange(); r1.selectNodeContents(t); const tops = []; for (const q of r1.getClientRects()) if (q.width > 1 && !tops.some((y) => Math.abs(y - q.top) < 4)) tops.push(q.top);
        if (tops.length > 3 && sb.dataset.long !== '1') P.push('subtitle words ' + tops.length + ' lines'); } }
    const sk = document.querySelector('#wg .wg-skip.on'), tc = document.querySelector('#wg-touch:not([hidden])'); if (sk && vis(sk) && tc && vis(tc)) P.push('skip under the play controls');
  }
  return P;
})()`;

// Hotel Week round 3, the framing assert (runner.js W.hwFrame, framing.js frameProblems): the speaker's head (else the
// shot's subject's) inside x 10-90% / y 12-65% of the picture, and no one nearer the lens over a fifth of it; a shot with
// no one to frame (the aerial, a ride, a call's tiles) has nothing to assert. { speaker, people, problems }
export const FRAME = `(() => { const W = window.WAGMI; if (!W || !W.hwFrame || !W.shotNow) return { speaker: null, people: [], problems: [] }; return W.hwFrame(); })()`;
