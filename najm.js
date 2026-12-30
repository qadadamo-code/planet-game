/* ---------- Najm on the planet (preview only) ----------
   The same Najm as asknajm and Planet ON AIR: an ElevenLabs voice agent ("Najm · Planet World") that the
   visitor calls from the HUD. While on the line Najm reads where the visitor is and drives the game for them:
   takes them to a place, puts the guide arrow on it, walks them into a client's building, opens the map,
   flips language, day/night, sound, takes the souvenir photo. WhatsApp is only highlighted, never opened.
   The agent only accepts calls from game.theplanetco.com (and localhost for testing). */
(() => {
  if (typeof NG === 'undefined' || !NG) return;
  const AGENT = 'agent_1901mb4bt5v7f7n9f4cqn5v8kwa9', MAXS = 300;
  const T = (ar, en) => lang === 'ar' ? ar : en;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || '').toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال/, '').replace(/[\s\-_.'’"·]/g, '');
  const nameOf = p => p.name ? `${p.name.ar || ''}${p.name.ar && p.name.en ? ' / ' : ''}${p.name.en || ''}` : String(p.id);

  function findPlace(q){
    const n = norm(q); if (!n) return null; let best = null, bs = 0;
    for (const p of pois){
      const c = p.client || {}, cands = [p.name && p.name.ar, p.name && p.name.en, p.id, c.name && c.name.ar, c.name && c.name.en, p.sign].filter(Boolean).map(norm);
      for (const x of cands){ const s = x === n ? 3 : (x.length > 2 && (x.includes(n) || n.includes(x))) ? 2 : 0; if (s > bs){ bs = s; best = p; } }
    }
    if (best) return best;
    // clients added from the CRM stand next to a building of their district: send the visitor there
    const crm = (window.NG_PREVIEW && window.NG_PREVIEW.crm && window.NG_PREVIEW.crm.placed) || [];
    const hit = crm.find(x => [x.c.name_en, x.c.name_ar].some(v => v && (norm(v).includes(n) || n.includes(norm(v)))));
    if (hit){ let bp = null, bd = 9; for (const p of pois){ const d = p.dir.angleTo(hit.d); if (d < bd){ bd = d; bp = p; } } return bp; }
    return null;
  }
  function nearest(){ if (typeof poiDist !== 'function') return null; const [d, i] = poiDist(pDir); const p = pois.find(x => x.i === i); return p ? { p, d } : null; }
  const inside = () => (typeof inOffice !== 'undefined' && inOffice) ? 'Planet HQ office' : (typeof inBuilding !== 'undefined' && inBuilding) ? nameOf(inBuilding) : '';
  function toPlay(){
    if (state === 'journal') toggleJournal();
    if (state === 'map' && typeof closeBigMap === 'function') closeBigMap();
    if (state === 'talk'){ const d = document.getElementById('dialog'); if (d) d.hidden = true; state = 'play'; }
  }
  function leaveInside(){
    if (typeof inOffice !== 'undefined' && inOffice && typeof exitOffice === 'function') exitOffice();
    else if (typeof inBuilding !== 'undefined' && inBuilding && typeof exitBuilding === 'function') exitBuilding();
  }

  function screen(){
    const out = [`Language: ${lang}. ${typeof isNight === 'function' && isNight() ? 'Night' : 'Day'}. State: ${state}.`];
    const ins = inside(); if (ins) out.push('Inside the building of: ' + ins + '.');
    else { const n = nearest(); if (n) out.push(`Standing near: ${nameOf(n.p)} (about ${Math.round(n.d)} m away)${n.p.client && n.p.client.ind ? ', industry ' + n.p.client.ind.en : ''}.`); }
    if (typeof riding !== 'undefined' && riding) out.push('Driving a Planet car.');
    if (typeof guide !== 'undefined' && guide) out.push('Guide arrow points to: ' + nameOf(guide) + '.');
    const cl = pois.filter(p => p.client).map(p => nameOf(p) + (p.client.ind ? ` [${p.client.ind.en}]` : ''));
    const sv = pois.filter(p => !p.client).map(p => nameOf(p) + (p.kind ? ` (${p.kind})` : ''));
    out.push('Client buildings (each has a room with our real work inside): ' + cl.join('; '));
    out.push('Other places (HQ, services, team studios, landmarks): ' + sv.join('; '));
    const crm = (window.NG_PREVIEW && window.NG_PREVIEW.crm) || {};
    if (crm.placed && crm.placed.length) out.push('Newer clients from the CRM (building on the street, no room inside yet): ' + crm.placed.map(x => x.c.name_en + (x.c.name_ar ? ' / ' + x.c.name_ar : '') + ' [' + x.c.industry + ']').join('; '));
    if (crm.stopped && crm.stopped.length) out.push('Past clients (on the "worked with" wall by HQ): ' + crm.stopped.map(x => x.name_en).join(', '));
    if (typeof TEAM !== 'undefined') out.push('Team: ' + TEAM.map(m => `${m.name.en} / ${m.name.ar} — ${m.title.en}`).join('; '));
    return out.join('\n');
  }

  const hit = id => { const o = document.getElementById(id); if (o && !o.hidden){ o.click(); return true; } return false; };
  const tools = {
    world_read_screen: async () => screen(),
    world_go: async ({ place }) => {
      const p = findPlace(place); if (!p) return 'No such place. Call world_read_screen and use a name from the list.';
      toPlay(); leaveInside(); await wait(250); travelTo(p); await wait(700); return 'Arrived. ' + screen(); },
    world_guide: async ({ place }) => {
      const p = findPlace(place); if (!p) return 'No such place. Call world_read_screen and use a name from the list.';
      toPlay(); guide = p; mini(`${T('🧭 نجم حطّلك سهم لـ', '🧭 Najm set the arrow to')} ${t(p.name)}`); return 'Guide arrow set to ' + nameOf(p) + '.'; },
    world_action: async ({ action }) => {
      toPlay();
      if (action === 'enter_building'){
        if (inside()) return 'Already inside ' + inside() + '.';
        const n = nearest(); if (!n) return 'Not possible right now.';
        if (typeof canEnter === 'function' && !canEnter(n.p)) return nameOf(n.p) + ' has no room to enter. Take them to a client building first.';
        if (n.d > n.p.r + 14){ travelTo(n.p); await wait(700); }
        if (typeof riding !== 'undefined' && riding && typeof dismount === 'function') dismount();
        Sfx.open(); n.p.id === 'hq' ? enterOffice() : enterBuilding(n.p); await wait(600); return 'Inside now. ' + screen(); }
      if (action === 'exit_building'){ if (!inside()) return 'Already outside.'; leaveInside(); await wait(500); return 'Back outside. ' + screen(); }
      if (action === 'open_map'){ if (typeof openBigMap === 'function'){ openBigMap(); return 'Big map open.'; } return 'No map here.'; }
      if (action === 'close_panels') return 'Panels closed.';
      if (action === 'open_journal'){ toggleJournal(); return 'Journal of places open.'; }
      if (action === 'photo') return hit('photobtn') ? 'Photo mode opened.' : 'Photo is not available here.';
      if (action === 'language_ar' || action === 'language_en'){ const want = action.slice(-2); if (lang !== want) hit('lang'); return 'Language: ' + lang + '.'; }
      if (action === 'day_night'){ hit('dn'); return 'Now ' + (isNight() ? 'night' : 'day') + '.'; }
      if (action === 'sound_toggle'){ hit('snd'); return 'Sound ' + (Sfx.on ? 'on' : 'off') + '.'; }
      if (action === 'open_chat') return hit('chatbtn') ? 'Team chat open.' : 'Chat is not available right now.';
      if (action === 'show_whatsapp'){ const w = document.querySelector('#h2-talk .wa'); if (w){ w.classList.add('nj-glow'); setTimeout(() => w.classList.remove('nj-glow'), 6000); } return 'The WhatsApp button is highlighted for the visitor to press.'; }
      return 'Unknown action.'; },
  };

  const css = document.createElement('style'); css.textContent = `
    .nj{position:fixed;z-index:60;left:50%;top:14px;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));display:grid;grid-template-columns:auto auto 1fr auto auto auto;align-items:center;gap:12px;padding:10px 12px 10px 14px;
      background:linear-gradient(180deg,rgba(20,54,89,.96),rgba(9,24,40,.97));border:1px solid rgba(146,197,180,.35);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.06);color:#e9f3ef;
      font-family:Alexandria,"IBM Plex Sans Arabic",system-ui,sans-serif;animation:njIn .45s cubic-bezier(.2,.9,.3,1.2);pointer-events:auto}
    .nj[hidden]{display:none} @keyframes njIn{from{opacity:0;transform:translate(-50%,-20px)}}
    .nj-lamp{display:inline-flex;align-items:center;gap:6px;font:700 11px/1 "IBM Plex Mono",Menlo,monospace;letter-spacing:.12em;padding:6px 8px;border-radius:6px;color:#5a2b31;background:#2a1418;border:1px solid #4a2228}
    .nj-lamp i{width:7px;height:7px;border-radius:50%;background:#5a2b31}
    .nj.live .nj-lamp{color:#fff;background:#d11f35;border-color:#ff5a6e;box-shadow:0 0 18px rgba(255,60,80,.55)} .nj.live .nj-lamp i{background:#fff;animation:njBlink 1.2s infinite}
    @keyframes njBlink{50%{opacity:.25}}
    .nj-vu{display:flex;align-items:flex-end;gap:3px;height:26px} .nj-vu i{width:4px;height:5px;border-radius:2px;background:#92C5B4;opacity:.55}
    .nj.speak .nj-vu i{opacity:1;animation:njVu .5s ease-in-out infinite alternate} .nj.speak .nj-vu i:nth-child(2n){animation-duration:.37s} .nj.speak .nj-vu i:nth-child(3n){animation-duration:.61s} .nj.speak .nj-vu i:nth-child(5){background:#ffcf6b}
    @keyframes njVu{from{height:4px}to{height:24px}}
    .nj-mid{min-width:0} .nj-name{display:block;font-weight:700;font-size:14px} .nj-st{display:block;font-size:12px;color:#92C5B4}
    .nj-cap{margin:3px 0 0;font-size:13px;line-height:1.45;color:#cfe0da;max-height:2.9em;overflow:hidden} .nj-cap:empty{display:none}
    .nj-clock{font:600 13px/1 "IBM Plex Mono",Menlo,monospace;color:#ffcf6b;direction:ltr}
    .nj-btn{appearance:none;border:1px solid rgba(146,197,180,.4);background:rgba(146,197,180,.08);color:#e9f3ef;font:600 12px/1 inherit;padding:9px 12px;border-radius:9px;cursor:pointer}
    .nj-btn:hover{background:rgba(146,197,180,.18)} .nj-end{background:#d11f35;border-color:#ff5a6e;color:#fff}
    #h2-talk .key.najm{color:#0c1a2b;background:linear-gradient(#bfe3d6,#92C5B4);font:800 13px/1 Alexandria,system-ui,sans-serif}
    #h2-talk .key.najm.on{color:#fff;background:linear-gradient(#ff5a6e,#d11f35);box-shadow:0 0 22px rgba(255,60,80,.6)}
    .nj-glow{animation:njGlow .9s ease-in-out infinite;outline:3px solid #92C5B4;outline-offset:3px}
    @keyframes njGlow{50%{box-shadow:0 0 0 10px rgba(146,197,180,.25),0 0 30px rgba(146,197,180,.7)}}
    @media (max-width:760px){.nj{grid-template-columns:auto 1fr auto auto;gap:8px;padding:9px 10px;top:8px}.nj-vu,.nj-clock{display:none}}
    @media (prefers-reduced-motion:reduce){.nj,.nj.speak .nj-vu i,.nj-glow{animation:none}}`;
  document.head.appendChild(css);

  const bar = document.createElement('div'); bar.className = 'nj'; bar.hidden = true; bar.setAttribute('role', 'dialog');
  bar.innerHTML = '<span class="nj-lamp"><i></i>ON AIR</span><span class="nj-vu" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><div class="nj-mid"><b class="nj-name"></b><small class="nj-st"></small><p class="nj-cap" dir="auto"></p></div><em class="nj-clock">05:00</em><button class="nj-btn nj-mute" type="button"></button><button class="nj-btn nj-end" type="button"></button>';
  document.body.appendChild(bar);
  const st = bar.querySelector('.nj-st'), cap = bar.querySelector('.nj-cap'), clk = bar.querySelector('.nj-clock'), mute = bar.querySelector('.nj-mute'), end = bar.querySelector('.nj-end');
  let conv = null, stage = 'idle', left = MAXS, iv = 0, muted = false;
  const label = () => { bar.querySelector('.nj-name').textContent = T('نجم · مرشد الكوكب', 'Najm · your planet guide');
    mute.textContent = muted ? T('شغّل المايك', 'Unmute') : T('كتم', 'Mute'); end.textContent = T('إنهاء', 'End'); bar.setAttribute('aria-label', T('مكالمة صوتية مع نجم', 'Voice call with Najm')); };
  const status = s => { st.textContent = s; };
  const btn = () => document.querySelector('#h2-talk .key.najm');
  const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  function finish(note){ clearInterval(iv); conv = null; stage = 'idle'; bar.classList.remove('live', 'speak'); const b = btn(); if (b) b.classList.remove('on');
    if (typeof Voice !== 'undefined') Voice.stop(); if (typeof Sfx !== 'undefined' && Sfx.duck) Sfx.duck(1);
    if (note){ status(note); cap.textContent = ''; setTimeout(() => { if (stage === 'idle') bar.hidden = true; }, 5000); } else bar.hidden = true; }
  async function hang(note){ const c = conv; conv = null; try { if (c) await c.endSession(); } catch (e) {} finish(note); }
  async function call(){
    if (stage !== 'idle'){ hang(); return; }
    stage = 'connecting'; muted = false; label(); bar.hidden = false; cap.textContent = ''; status(T('بنتصل بنجم…', 'Calling Najm…')); const b = btn(); if (b) b.classList.add('on');
    if (typeof Voice !== 'undefined') Voice.stop(); try { Sfx.click(); } catch (e) {}
    try {
      const { Conversation } = await import('./najm-sdk.js');
      const clientTools = {}; Object.keys(tools).forEach(k => { clientTools[k] = async p => { try { return await tools[k](p || {}); } catch (e) { return 'The action failed in the game.'; } }; });
      let failed = false;
      const c = await Conversation.startSession({ agentId: AGENT, connectionType: 'websocket', clientTools,
        onConnect: () => { stage = 'live'; left = MAXS; bar.classList.add('live'); status(T('بيسمعك', 'Listening')); clk.textContent = clock(left); clearInterval(iv);
          if (typeof Sfx !== 'undefined' && Sfx.duck) Sfx.duck(0.25);
          iv = setInterval(() => { left--; clk.textContent = clock(Math.max(0, left)); if (left <= 0) hang(T('خلص وقت المكالمة. تقدر تكلّمه تاني.', 'Call time is up. You can call again.')); }, 1000);
          if (typeof track === 'function') track('najm_call', {}); },
        onDisconnect: () => { if (conv){ conv = null; finish(); } },
        onModeChange: m => { const sp = m && m.mode === 'speaking'; bar.classList.toggle('speak', sp); if (stage === 'live') status(sp ? T('بيتكلم', 'Speaking') : muted ? T('المايك مقفول', 'Mic off') : T('بيسمعك', 'Listening')); },
        onMessage: m => { if (m && m.message && (m.role === 'agent' || m.source === 'ai')) cap.textContent = m.message; },
        onError: msg => { failed = true; hang(/not authorized|access denied|3000|origin/i.test(String(msg || '')) ? T('نجم مش متاح من العنوان ده.', 'Najm is not available from this address.') : T('الخط وقع. جرّب تاني.', 'The line dropped. Try again.')); } });
      if (failed || stage === 'idle'){ try { await c.endSession(); } catch (e) {} return; }
      conv = c;
    } catch (e) {
      const t2 = e && (e.name + ' ' + e.message) || '';
      finish(/NotAllowed|Permission|denied/i.test(t2) ? T('اسمح بالمايك من إعدادات المتصفح وجرّب تاني.', 'Allow the microphone in your browser settings and try again.')
        : /NotFound|DevicesNotFound|NotReadable/i.test(t2) ? T('مفيش مايك على الجهاز ده.', 'No microphone was found on this device.')
        : T('نجم مشغول دلوقتي. جرّب كمان شوية أو كلّمنا واتساب.', 'Najm is busy right now. Try again shortly or message us on WhatsApp.'));
    }
  }
  mute.onclick = () => { muted = !muted; if (conv) conv.setMicMuted(muted); label(); status(muted ? T('المايك مقفول', 'Mic off') : T('بيسمعك', 'Listening')); };
  end.onclick = () => hang();
  addEventListener('pagehide', () => { if (conv) try { conv.endSession(); } catch (e) {} });
  if (typeof langHooks !== 'undefined') langHooks.push(() => { label(); const b = btn(); if (b) b.title = T('كلّم نجم', 'Talk to Najm'); });

  // the button sits on top of the chat / WhatsApp keys in the retro HUD
  const add = () => { const talk = document.getElementById('h2-talk'); if (!talk){ setTimeout(add, 500); return; }
    if (talk.querySelector('.najm')) return;
    const b = document.createElement('button'); b.className = 'key najm'; b.type = 'button'; b.textContent = T('نجم', 'Najm'); b.title = T('كلّم نجم', 'Talk to Najm'); b.setAttribute('aria-label', 'Najm');
    b.onclick = e => { e.stopPropagation(); call(); }; talk.prepend(b); };
  add(); label();
  window.najmCall = call; window.NAJM_TOOLS = tools;
})();
