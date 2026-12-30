/* ---------- Phase 3 extras (preview only) ----------
   - live Cairo weather (Open-Meteo, no key): a chip on the HUD, and rain / overcast on the planet when it is
     raining or grey in Cairo (?weather=rain|cloud|clear to try one)
   - a cinematic tour: letterboxed fly-arounds of HQ and our best client buildings, ON AIR captions
   - Planet FM: a ticker of real headlines (clients, team, open jobs, campaign requests this week)
   - "Request your campaign": a short form saved to game_leads (insert only; the public sees only the count)
   - a jobs board at the Careers Office with the roles we are hiring for (game_jobs), applying by WhatsApp
   - the souvenir photo gets the ON AIR frame: REC, timecode, Cairo weather */
(() => {
  if (typeof NG === 'undefined' || !NG) return;
  const T = (ar, en) => lang === 'ar' ? ar : en;
  const sb = (() => { try { return window.supabase.createClient(NET.url, NET.key, { auth: { persistSession: false } }); } catch (e) { return null; } })();
  const DATA = { wx: null, jobs: [], leads: null };
  const css = document.createElement('style'); css.textContent = `
    #p3-wx{display:inline-flex;align-items:center;gap:6px;font:600 12px "IBM Plex Mono",monospace;color:#cfe0da;margin-inline-start:6px;padding-inline-start:10px;border-inline-start:1px solid rgba(146,197,180,.3)}
    #p3-fm{position:fixed;z-index:31;left:18px;top:64px;width:min(420px,calc(100vw - 36px));height:26px;overflow:hidden;border-radius:7px;background:rgba(9,24,40,.82);border:1px solid rgba(146,197,180,.28);display:flex;align-items:center;pointer-events:none}
    #p3-fm b{flex:none;height:100%;display:grid;place-items:center;padding:0 9px;background:#d11f35;color:#fff;font:700 11px "IBM Plex Mono",monospace;letter-spacing:.08em}
    #p3-fm .rail{flex:1;overflow:hidden;white-space:nowrap;mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
    #p3-fm .rail span{display:inline-block;padding-inline-start:100%;color:#e9f3ef;font:600 12.5px Alexandria,"IBM Plex Sans Arabic",sans-serif;animation:p3tick 38s linear infinite}
    @keyframes p3tick{to{transform:translateX(-100%)}} [dir=rtl] #p3-fm .rail span{animation-name:p3tickR} @keyframes p3tickR{to{transform:translateX(100%)}}
    #p3-cine{position:fixed;inset:0;z-index:70;pointer-events:none;display:none}
    body.p3-cine #p3-cine{display:block} body.p3-cine #hud2,body.p3-cine #p3-fm,body.p3-cine .nj{display:none!important}
    #p3-cine .bar{position:absolute;left:0;right:0;height:11vh;background:#000} #p3-cine .bar.t{top:0} #p3-cine .bar.b{bottom:0}
    #p3-cine .cap{position:absolute;bottom:calc(11vh + 26px);inset-inline-start:5vw;color:#fff;font-family:Alexandria,"IBM Plex Sans Arabic",sans-serif;text-shadow:0 2px 12px rgba(0,0,0,.6);opacity:0;transition:opacity .6s}
    #p3-cine .cap.on{opacity:1} #p3-cine .cap small{display:block;font:600 12px "IBM Plex Mono",monospace;letter-spacing:.14em;color:#92C5B4}
    #p3-cine .cap b{display:block;font-size:clamp(26px,4vw,46px);font-weight:800;line-height:1.15} #p3-cine .cap i{display:block;font-style:normal;font-size:15px;color:#e2ede9}
    #p3-cine .fade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .45s} #p3-cine .fade.on{opacity:1}
    #p3-cine .skip{position:absolute;top:calc(11vh + 14px);inset-inline-end:4vw;pointer-events:auto;appearance:none;border:1px solid rgba(255,255,255,.4);background:rgba(0,0,0,.35);color:#fff;font:600 13px Alexandria,sans-serif;padding:8px 14px;border-radius:8px;cursor:pointer}
    #p3-cine .rec{position:absolute;background:rgba(0,0,0,.45);padding:6px 10px;border-radius:6px;top:calc(11vh + 16px);inset-inline-start:4vw;font:700 12px "IBM Plex Mono",monospace;color:#fff;letter-spacing:.14em} #p3-cine .rec i{display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff3b4f;margin-inline-end:6px;animation:p3blink 1.2s infinite}
    @keyframes p3blink{50%{opacity:.2}}
    .p3-modal{position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(5,12,22,.55);backdrop-filter:blur(3px)}
    .p3-modal[hidden]{display:none}
    .p3-card{width:min(440px,calc(100vw - 28px));max-height:calc(100vh - 40px);overflow:auto;background:linear-gradient(180deg,#14365a,#0a1a2c);border:1px solid rgba(146,197,180,.35);border-radius:16px;color:#e9f3ef;padding:20px;font-family:Alexandria,"IBM Plex Sans Arabic",sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.5)}
    .p3-card h3{margin:0 0 4px;font-size:21px} .p3-card p{margin:0 0 14px;color:#b9cfc8;font-size:13.5px;line-height:1.6}
    .p3-card label{display:block;font-size:12.5px;color:#92C5B4;margin:10px 0 5px}
    .p3-card input,.p3-card select,.p3-card textarea{width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid rgba(146,197,180,.35);border-radius:9px;color:#fff;font:15px Alexandria,sans-serif;padding:10px 11px}
    .p3-card select option{color:#000} .p3-card textarea{min-height:70px;resize:vertical}
    .p3-row{display:flex;gap:8px;margin-top:16px} .p3-btn{flex:1;appearance:none;border:0;border-radius:10px;padding:12px;font:700 15px Alexandria,sans-serif;cursor:pointer;background:#92C5B4;color:#0c1a2b}
    .p3-btn.ghost{background:transparent;border:1px solid rgba(146,197,180,.45);color:#e9f3ef} .p3-btn.wa{background:linear-gradient(#2fd06b,#1ea653);color:#fff}
    .p3-count{display:inline-flex;gap:8px;align-items:center;font:600 12px "IBM Plex Mono",monospace;color:#ffcf6b;margin-bottom:10px}
    .p3-job{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 12px;border:1px solid rgba(146,197,180,.25);border-radius:10px;margin-top:8px}
    .p3-job b{font-size:15px} .p3-job small{display:block;color:#92C5B4;font-size:12px}
    .p3-job a{flex:none;text-decoration:none;font-size:13px;padding:8px 11px;border-radius:8px;background:#92C5B4;color:#0c1a2b;font-weight:700}
    .p3-msg{margin-top:12px;font-size:14px;color:#ffcf6b;min-height:1em}
    #h2-talk .key.p3-ask{color:#0c1a2b;background:linear-gradient(#ffe39a,#f2c94c);font:800 11px/1.05 Alexandria,sans-serif;text-align:center}
    @media (max-width:760px){#p3-fm{top:calc(104px + env(safe-area-inset-top,0px));left:10px;width:calc(100vw - 20px)}}
    @media (prefers-reduced-motion:reduce){#p3-fm .rail span{animation-duration:90s}}`;
  document.head.appendChild(css);

  /* ===== 1. Cairo weather ===== */
  const WX = { 0: ['☀️', 'clear'], 1: ['🌤️', 'clear'], 2: ['⛅', 'cloud'], 3: ['☁️', 'cloud'], 45: ['🌫️', 'cloud'], 48: ['🌫️', 'cloud'] };
  const wxOf = c => WX[c] || ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? ['🌧️', 'rain'] : (c >= 71 && c <= 77) ? ['🌨️', 'rain'] : ['🌤️', 'clear']);
  const force = new URLSearchParams(location.search).get('weather');
  function loadWeather(){
    fetch('https://api.open-meteo.com/v1/forecast?latitude=30.04&longitude=31.24&current=temperature_2m,weather_code&timezone=Africa%2FCairo')
      .then(r => r.json()).then(j => { const c = j.current || {}; if (typeof c.temperature_2m !== 'number') throw 0; DATA.wx = { t: Math.round(c.temperature_2m), code: c.weather_code }; applyWeather(); paintFm(); })
      .catch(() => { if (force) { DATA.wx = { t: 22, code: 0 }; applyWeather(); } });
  }
  let rain = null, rainOn = false, cloudOn = false;
  function applyWeather(){
    const w = DATA.wx; if (!w) return; const [ic, kind0] = wxOf(w.code), kind = force || kind0;
    const bug = document.getElementById('h2-bug'); if (bug){ let el = document.getElementById('p3-wx'); if (!el){ el = document.createElement('span'); el.id = 'p3-wx'; bug.appendChild(el); }
      el.textContent = `${force === 'rain' ? '🌧️' : force === 'cloud' ? '☁️' : ic} ${w.t}°`; el.title = T('الجو في القاهرة دلوقتي', 'Cairo weather right now'); }
    rainOn = kind === 'rain'; cloudOn = kind === 'rain' || kind === 'cloud';
    if (rainOn && !rain) makeRain(); if (rain) rain.visible = rainOn;
    greyDay();
  }
  function greyDay(){ if (!cloudOn || (typeof isNight === 'function' && isNight())) return;
    scene.background.lerp(new THREE.Color(0x9AA9B3), 0.55); scene.fog.color.lerp(new THREE.Color(0xA9B5BA), 0.55); scene.fog.near = 60; scene.fog.far = 170; }
  const _adn = applyDayNight; applyDayNight = function(){ _adn.apply(this, arguments); if (!cloudOn){ scene.fog.near = 90; scene.fog.far = 220; } try { greyDay(); } catch (e) {} };
  const N_RAIN = 900, RB = 22;
  function makeRain(){
    const g = new THREE.BufferGeometry(), pos = new Float32Array(N_RAIN * 6); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xBFD3E6, transparent: true, opacity: 0.55, depthWrite: false }));
    rain.frustumCulled = false; rain.userData.p = Array.from({ length: N_RAIN }, () => [(Math.random() - 0.5) * 2 * RB, Math.random() * 18, (Math.random() - 0.5) * 2 * RB]); scene.add(rain);
  }
  const _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _b = new THREE.Vector3();
  function stepRain(dt){
    if (!rain || !rain.visible) return;
    const onP = typeof onPlanet !== 'function' || onPlanet(); if (!onP){ rain.visible = false; return; }
    const up = pDir, base = player.position; _e1.set(0, 1, 0).cross(up); if (_e1.lengthSq() < 1e-6) _e1.set(1, 0, 0); _e1.normalize(); _e2.crossVectors(up, _e1);
    const a = rain.geometry.attributes.position.array, P = rain.userData.p;
    for (let i = 0; i < N_RAIN; i++){ const q = P[i]; q[1] -= dt * 16; if (q[1] < -1){ q[1] = 17; q[0] = (Math.random() - 0.5) * 2 * RB; q[2] = (Math.random() - 0.5) * 2 * RB; }
      _b.copy(base).addScaledVector(_e1, q[0]).addScaledVector(_e2, q[2]).addScaledVector(up, q[1]);
      a[i * 6] = _b.x; a[i * 6 + 1] = _b.y; a[i * 6 + 2] = _b.z; _b.addScaledVector(up, 0.7).addScaledVector(_e1, 0.12);
      a[i * 6 + 3] = _b.x; a[i * 6 + 4] = _b.y; a[i * 6 + 5] = _b.z; }
    rain.geometry.attributes.position.needsUpdate = true;
  }

  /* ===== 2. Cinematic tour ===== */
  const cine = { on: false, i: 0, t: 0, stops: [] };
  const el = document.createElement('div'); el.id = 'p3-cine';
  el.innerHTML = '<div class="bar t"></div><div class="bar b"></div><span class="rec"><i></i>PLANET · ON AIR</span><button class="skip" type="button"></button><div class="cap"><small></small><b></b><i></i></div><div class="fade"></div>';
  document.body.appendChild(el);
  const $c = s => el.querySelector(s);
  $c('.skip').onclick = () => stopCine();
  function cineStops(){
    const hq = pois.find(p => p.kind === 'hq'), want = ['c_qidra', 'c_westeros', 'c_fly29', 'c_value', 'c_tadawa', 'c_alashi', 'c_jagal'];
    let cl = want.map(id => pois.find(p => p.id === id)).filter(Boolean);
    if (cl.length < 4) cl = pois.filter(p => p.client).slice(0, 5);
    return [hq, ...cl.slice(0, 5), hq].filter(Boolean);
  }
  function caption(p, i){
    const c = p.client, ind = c && c.ind ? t(c.ind) : (p.kind === 'hq' ? T('بيت الفريق', 'Home of the team') : '');
    $c('.cap small').textContent = `CH ${String(i + 1).padStart(2, '0')} · ${p.kind === 'hq' ? 'PLANET HQ' : T('شغلنا مع', 'OUR WORK WITH').toUpperCase()}`;
    $c('.cap b').textContent = t(p.name); $c('.cap i').textContent = ind;
    const cap = $c('.cap'); cap.classList.remove('on'); setTimeout(() => cap.classList.add('on'), 300);
  }
  function startCine(){
    if (cine.on || state !== 'play') return;
    if (typeof inBuilding !== 'undefined' && inBuilding) exitBuilding();
    if (typeof inOffice !== 'undefined' && inOffice) exitOffice();
    cine.stops = cineStops(); if (!cine.stops.length) return;
    cine.on = true; cine.i = 0; cine.t = 0; if (typeof releaseAll === 'function') releaseAll();
    $c('.skip').textContent = T('تخطّي ✕', 'Skip ✕'); document.body.classList.add('p3-cine'); caption(cine.stops[0], 0);
    try { Sfx.duck(0.75); } catch (e) {}
  }
  function stopCine(){ if (!cine.on) return; cine.on = false; document.body.classList.remove('p3-cine'); $c('.cap').classList.remove('on'); $c('.fade').classList.remove('on'); try { Sfx.duck(1); } catch (e) {} }
  const STOP_S = 5.2, _l = new THREE.Vector3(), _f1 = new THREE.Vector3(), _f2 = new THREE.Vector3();
  function cineCamera(dt){
    cine.t += dt; if (cine.t > STOP_S){ cine.t = 0; cine.i++; if (cine.i >= cine.stops.length){ stopCine(); return; } caption(cine.stops[cine.i], cine.i); }
    $c('.fade').classList.toggle('on', cine.t > STOP_S - 0.45 && cine.i < cine.stops.length - 1);
    const p = cine.stops[cine.i], up = p.dir; _f1.set(0, 1, 0).cross(up); if (_f1.lengthSq() < 1e-6) _f1.set(1, 0, 0); _f1.normalize(); _f2.crossVectors(up, _f1);
    const k = cine.t / STOP_S, fr = p.doorTan ? Math.atan2(p.doorTan.dot(_f2), p.doorTan.dot(_f1)) : cine.i * 1.7, a = fr - 0.5 + k * 1.0, dist = p.r + (p.kind === 'hq' ? 16 : 11) - k * 3, h = (p.kind === 'hq' ? 9 : 6) - k * 1.5;
    camera.position.copy(up).multiplyScalar(R + h).addScaledVector(_f1, Math.cos(a) * dist).addScaledVector(_f2, Math.sin(a) * dist);
    _l.copy(up).multiplyScalar(R + (p.kind === 'hq' ? 4.5 : 2.6)); camera.up.copy(up); camera.lookAt(_l);
  }
  const _uc = updateCamera;
  let cineLast = 0;
  updateCamera = function(dt){ if (cine.on){ const now = performance.now(), d = cineLast ? Math.min((now - cineLast) / 1000, 0.25) : 0.016; cineLast = now; cineCamera(d); return; } cineLast = 0; return _uc.apply(this, arguments); };
  addEventListener('keydown', e => { if (cine.on && (e.key === 'Escape' || e.key === ' ')){ e.preventDefault(); stopCine(); } }, true);
  let last = performance.now();
  (function loop(){ const now = performance.now(), dt = Math.min((now - last) / 1000, 0.05); last = now; try { stepRain(dt); } catch (e) {} requestAnimationFrame(loop); })();

  /* ===== 3. Planet FM ticker ===== */
  const fm = document.createElement('div'); fm.id = 'p3-fm'; fm.innerHTML = '<b>PLANET FM</b><div class="rail"><span></span></div>'; document.body.appendChild(fm);
  function headlines(){
    const crm = (window.NG_PREVIEW && window.NG_PREVIEW.crm) || {}, out = [];
    const nCl = pois.filter(p => p.client).length + ((crm.placed && crm.placed.length) || 0);
    out.push(T(`🪐 ${nCl} عميل ليهم مبنى على الكوكب`, `🪐 ${nCl} clients have a building on the planet`));
    if (crm.placed && crm.placed.length) out.push(T(`🆕 انضم مؤخراً: ${crm.placed.slice(-3).map(x => x.c.name_ar || x.c.name_en).join('، ')}`, `🆕 Recently joined: ${crm.placed.slice(-3).map(x => x.c.name_en).join(', ')}`));
    if (typeof TEAM !== 'undefined') out.push(T(`👥 فريق بلانيت: ${TEAM.length} شخص`, `👥 Team Planet: ${TEAM.length} people`));
    if (DATA.jobs.length) out.push(T(`💼 بنوظّف: ${DATA.jobs.map(j => j.title_ar).join('، ')} — مكتب الوظايف`, `💼 We're hiring: ${DATA.jobs.map(j => j.title_en).join(', ')} — Careers Office`));
    if (DATA.leads && DATA.leads.week) out.push(T(`📝 ${DATA.leads.week} طلب حملة الأسبوع ده`, `📝 ${DATA.leads.week} campaign requests this week`));
    if (DATA.wx) out.push(T(`🌡️ القاهرة دلوقتي ${DATA.wx.t}°`, `🌡️ Cairo now ${DATA.wx.t}°`));
    out.push(T('📞 كلّم نجم من الزرار اللي تحت', '📞 Talk to Najm from the button below'));
    return out.join('   ·   ');
  }
  const paintFm = () => { fm.querySelector('.rail span').textContent = headlines(); };
  setInterval(() => { const hud = document.getElementById('hud2'); fm.style.display = hud && !hud.hidden ? '' : 'none'; }, 400);

  /* ===== 4. Request your campaign ===== */
  const SERV = [['ads', 'إعلانات ممولة', 'Paid ads'], ['social', 'إدارة سوشيال ميديا', 'Social media'], ['brand', 'هوية بصرية', 'Branding'], ['web', 'موقع أو تطبيق', 'Website or app'], ['video', 'فيديو وتصوير', 'Video & photo'], ['all', 'باقة متكاملة', 'Full package']];
  const ask = document.createElement('div'); ask.className = 'p3-modal'; ask.hidden = true; document.body.appendChild(ask);
  function openAsk(){
    ask.innerHTML = `<form class="p3-card" novalidate><h3>${T('اطلب حملتك', 'Request your campaign')}</h3>
      <p>${T('سيب بياناتك وهنكلّمك خلال يوم عمل. من غير التزام.', 'Leave your details and we will call you within one working day. No commitment.')}</p>
      ${DATA.leads ? `<span class="p3-count">📝 ${DATA.leads.week} ${T('طلب الأسبوع ده', 'requests this week')}</span>` : ''}
      <label>${T('اسمك', 'Your name')}</label><input name="name" maxlength="80" required autocomplete="name">
      <label>${T('واتساب أو إيميل', 'WhatsApp or email')}</label><input name="contact" maxlength="80" required dir="ltr" autocomplete="tel">
      <label>${T('نشاطك', 'Your business')}</label><input name="business" maxlength="120" placeholder="${T('مثلاً: عيادة أسنان في المعادي', 'e.g. a dental clinic in Maadi')}">
      <label>${T('محتاج إيه؟', 'What do you need?')}</label><select name="service">${SERV.map(s => `<option value="${s[0]}">${T(s[1], s[2])}</option>`).join('')}</select>
      <label>${T('تفاصيل (اختياري)', 'Details (optional)')}</label><textarea name="note" maxlength="500"></textarea>
      <div class="p3-row"><button class="p3-btn" type="submit">${T('ابعت الطلب', 'Send request')}</button><button class="p3-btn ghost" type="button" data-x>${T('إلغاء', 'Cancel')}</button></div>
      <div class="p3-msg" aria-live="polite"></div></form>`;
    ask.hidden = false; if (typeof releaseAll === 'function') releaseAll();
    const f = ask.querySelector('form'), msg = ask.querySelector('.p3-msg');
    ask.querySelector('[data-x]').onclick = () => { ask.hidden = true; };
    f.onsubmit = async e => { e.preventDefault();
      const d = Object.fromEntries(new FormData(f).entries()); d.name = String(d.name || '').trim(); d.contact = String(d.contact || '').trim();
      if (d.name.length < 2 || d.contact.length < 5){ msg.textContent = T('اكتب اسمك ورقم واتساب أو إيميل.', 'Please add your name and a WhatsApp number or email.'); return; }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; msg.textContent = T('بنبعت…', 'Sending…');
      const row = { name: d.name, contact: d.contact, business: (d.business || '').trim() || null, service: d.service, note: (d.note || '').trim() || null, lang };
      const { error } = sb ? await sb.from('game_leads').insert(row) : { error: 1 };
      if (error){ btn.disabled = false; msg.textContent = T('معلش، الطلب ما وصلش. جرّب تاني أو كلّمنا واتساب.', 'Sorry, that did not go through. Try again or message us on WhatsApp.'); return; }
      if (typeof track === 'function') track('lead_sent', { service: d.service });
      ask.querySelector('.p3-card').innerHTML = `<h3>${T('وصل طلبك ✅', 'Request received ✅')}</h3><p>${T('هنكلّمك خلال يوم عمل. لو مستعجل كلّمنا واتساب دلوقتي.', 'We will call you within one working day. In a hurry? WhatsApp us now.')}</p>
        <div class="p3-row"><a class="p3-btn wa" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/201203101104">${T('واتساب', 'WhatsApp')}</a><button class="p3-btn ghost" type="button" data-x>${T('تمام', 'Done')}</button></div>`;
      ask.querySelector('[data-x]').onclick = () => { ask.hidden = true; };
      loadCounts(); };
  }
  ask.addEventListener('click', e => { if (e.target === ask) ask.hidden = true; });
  ask.addEventListener('keydown', e => e.stopPropagation(), true); ask.addEventListener('keyup', e => e.stopPropagation(), true);

  /* ===== 5. Jobs board at the Careers Office ===== */
  const jobsBox = document.createElement('div'); jobsBox.className = 'p3-modal'; jobsBox.hidden = true; document.body.appendChild(jobsBox);
  function openJobs(){
    const wa = j => 'https://wa.me/201203101104?text=' + encodeURIComponent(T(`أهلاً Planet 👋 عايز أقدّم على وظيفة ${j.title_ar} — شفتها على الكوكب.`, `Hi Planet 👋 I'd like to apply for ${j.title_en} — I saw it on the planet.`));
    jobsBox.innerHTML = `<div class="p3-card"><h3>${T('بنوظّف دلوقتي', 'We are hiring')}</h3><p>${T('مسؤولية أكتر وشغل متنوّع. ابعتلنا شغلك على واتساب.', 'More responsibility, varied work. Send us your work on WhatsApp.')}</p>
      ${DATA.jobs.map(j => `<div class="p3-job"><div><b>${T(j.title_ar, j.title_en)}</b><small>${T(j.title_en, j.title_ar)}</small></div><a target="_blank" rel="noopener" href="${wa(j)}">${T('قدّم', 'Apply')}</a></div>`).join('') || `<p>${T('مفيش وظايف مفتوحة دلوقتي.', 'No open roles right now.')}</p>`}
      <div class="p3-row"><button class="p3-btn ghost" type="button" data-x>${T('قفل', 'Close')}</button></div></div>`;
    jobsBox.hidden = false; jobsBox.querySelector('[data-x]').onclick = () => { jobsBox.hidden = true; };
  }
  jobsBox.addEventListener('click', e => { if (e.target === jobsBox) jobsBox.hidden = true; });
  let jobBoard = null;
  function buildJobBoard(){
    const c = pois.find(p => p.id === 'careers'); if (!c || jobBoard || !DATA.jobs.length) return;
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 800; const x = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv);
    const paint = () => { x.fillStyle = '#0b1a2e'; x.fillRect(0, 0, 640, 800); x.strokeStyle = '#92C5B4'; x.lineWidth = 10; x.strokeRect(5, 5, 630, 790);
      x.fillStyle = '#d11f35'; x.fillRect(5, 5, 630, 96); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = lang === 'ar' ? 'rtl' : 'ltr';
      x.font = '800 54px Alexandria, IBM Plex Sans Arabic, sans-serif'; x.fillText(T('بنوظّف 💼', "WE'RE HIRING 💼"), 320, 55);
      x.font = '700 38px Alexandria, IBM Plex Sans Arabic, sans-serif'; x.fillStyle = '#e9f3ef';
      DATA.jobs.slice(0, 7).forEach((j, i) => x.fillText('• ' + T(j.title_ar, j.title_en), 320, 160 + i * 88, 590));
      x.font = '600 28px Alexandria, sans-serif'; x.fillStyle = '#ffcf6b'; x.fillText(T('اضغط E أو قرّب تشوف التفاصيل', 'Come closer for details'), 320, 760); tx.needsUpdate = true; };
    paint(); if (typeof langHooks !== 'undefined') langHooks.push(paint);
    const g = new THREE.Group(); const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }));
    board.position.y = 3.1; g.add(board);
    [-1.3, 1.3].forEach(xx => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), toon(0x12153A)); leg.position.set(xx, 0.7, 0); g.add(leg); });
    const d = c.dir.clone().addScaledVector(c.doorTan, (c.r + 5.5) / R).normalize();
    const side = new THREE.Vector3().crossVectors(c.dir, c.doorTan).normalize(); d.addScaledVector(side, -4.2 / R).normalize();
    placeAt(g, d, 0); faceToward(g, c.pos.clone().addScaledVector(c.doorTan, 30)); planet.add(g); addObstacle(d, 1.2);
    jobBoard = { g, d };
  }
  setInterval(() => { if (!jobBoard || state !== 'play' || !jobsBox.hidden) return;
    const near = pDir.angleTo(jobBoard.d) * R < 4.2; if (near && !jobBoard.shown){ jobBoard.shown = true; openJobs(); } if (!near && pDir.angleTo(jobBoard.d) * R > 8) jobBoard.shown = false; }, 300);

  /* ===== 6. ON AIR photo frame ===== */
  if (typeof showPhoto === 'function'){
    const _sp = showPhoto;
    showPhoto = function(cv){ try {
      const x = cv.getContext('2d'), W = cv.width, H = cv.height - 170, m = 34, L = 70;
      x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 6;
      [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([a, b, sx, sy]) => { x.beginPath(); x.moveTo(a, b + sy * L); x.lineTo(a, b); x.lineTo(a + sx * L, b); x.stroke(); });
      x.fillStyle = '#ff3b4f'; x.beginPath(); x.arc(m + 40, m + 44, 11, 0, 7); x.fill();
      x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '700 30px IBM Plex Mono, monospace'; x.fillText('REC', m + 62, m + 54);
      const now = new Date(), tc = now.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo' });
      x.textAlign = 'right'; x.fillText(`CAIRO ${tc}${DATA.wx ? '  ' + DATA.wx.t + '°' : ''}`, W - m - 30, m + 54);
      x.fillText('PLANET · ON AIR', W - m - 30, H - m - 26);
    } catch (e) {} return _sp.apply(this, arguments); };
  }

  /* ===== HUD keys ===== */
  function addKeys(){
    const keys = document.getElementById('h2-keys'), talk = document.getElementById('h2-talk'); if (!keys || !talk){ setTimeout(addKeys, 500); return; }
    if (!keys.querySelector('.p3-cinekey')){ const b = document.createElement('button'); b.type = 'button'; b.className = 'key k-mid p3-cinekey'; b.setAttribute('aria-label', 'Tour');
      b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/></svg>';
      b.title = T('جولة سينمائية', 'Cinematic tour'); b.onclick = e => { e.stopPropagation(); Sfx.click(); startCine(); }; keys.insertBefore(b, keys.lastElementChild); }
    if (!talk.querySelector('.p3-ask')){ const b = document.createElement('button'); b.type = 'button'; b.className = 'key p3-ask'; b.innerHTML = T('اطلب<br>حملة', 'Get a<br>quote');
      b.title = T('اطلب حملتك', 'Request your campaign'); b.onclick = e => { e.stopPropagation(); Sfx.click(); openAsk(); }; talk.insertBefore(b, talk.querySelector('.wa')); }
  }
  if (typeof langHooks !== 'undefined') langHooks.push(() => { const a = document.querySelector('.p3-ask'); if (a) a.innerHTML = T('اطلب<br>حملة', 'Get a<br>quote'); paintFm(); applyWeather(); });

  function loadCounts(){ if (!sb) return; sb.rpc('game_lead_count').then(({ data }) => { if (data) DATA.leads = data; paintFm(); }).catch(() => {}); }
  const boot = () => { if (typeof pois === 'undefined' || !pois.length || state === 'loading'){ setTimeout(boot, 500); return; }
    addKeys(); loadWeather(); loadCounts(); paintFm(); setTimeout(paintFm, 6000); setTimeout(paintFm, 15000);
    if (sb) sb.from('game_jobs').select('*').order('sort').then(({ data }) => { DATA.jobs = data || []; paintFm(); try { buildJobBoard(); } catch (e) {} }).catch(() => {});
    setInterval(loadWeather, 15 * 60 * 1000); setInterval(paintFm, 60 * 1000); };
  boot();
  window.PH3 = { startCine, stopCine, openAsk, openJobs, DATA, cine, get board(){ return jobBoard; } };
})();
