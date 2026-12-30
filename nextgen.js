/* ---------- Next look (preview only) ----------
   Everything in this file runs only when the page is opened with ?preview=1 (it then sticks for that
   browser until ?preview=0). The live site is untouched for everyone else.
   What it adds:
   - a HUD in Planet ON AIR's retro-TV look laid out like an open-world game: channel bug, mission line,
     tape-deck keys, a radar whose ring of 8 arcs replaces the "0/8" count, and a channel selector
   - client buildings carry their logo big on the roof, lit at night; HQ gets a spinning Planet mark
   - clients added in the company system (table game_crm_clients) get a building in their district
   - a screen next to each client building that plays our work for them, and a live numbers board
   - a heavier camera: it pulls back and widens with speed, shakes on hard landings and braking,
     and cars lean into turns and dip when braking */
const NG = (() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('preview') === '1') localStorage.setItem('planet_preview', '1');
    if (q.get('preview') === '0') localStorage.removeItem('planet_preview');
    return localStorage.getItem('planet_preview') === '1';
  } catch (e) { return false; }
})();

if (NG) (function nextgen(){
  const AR = () => typeof lang === 'undefined' || lang === 'ar';
  const T = (en, ar) => AR() ? ar : en;

  /* ===== 1. Logos on the roofs ===== */
  const roofLogo = (g, client) => {
    const box = new THREE.Box3().setFromObject(g), top = box.max.y, front = box.max.z;
    const w = THREE.MathUtils.clamp(box.max.x - box.min.x, 2.4, 3.6) * 0.82, y = top + w / 2 + 0.35;
    const back = new THREE.Mesh(RB(w + 0.3, w + 0.3, 0.22), toon(brandColor({ client })));
    back.position.set(0, y, front * 0.35); g.add(back);
    [-w * 0.32, w * 0.32].forEach(x => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 6), toon(0x12153A)); leg.position.set(x, top - 0.5, front * 0.35 - 0.05); g.add(leg); });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: logoTex(client) }));
    face.position.set(0, y, front * 0.35 + 0.12); face.userData.dyn = true; g.add(face);
    const rear = face.clone(); rear.rotation.y = Math.PI; rear.position.z = front * 0.35 - 0.12; rear.userData.dyn = true; g.add(rear);
  };
  /* Blender-built buildings (models/buildings/*.glb): light, shadow and ambient occlusion are baked into
     their textures, so they are drawn unlit. The "brand" mesh is baked in grey and tinted with the client's
     colour; "glow" is the glass, warm by day and lit up at night. Each one is sized to the footprint of the
     building it replaces, so streets, signs and doors keep their places. */
  const BMODELS = {}, BMATS = { body: [], brand: [], glow: [] };
  const BKINDS = ['resto', 'clinic', 'kiosk', 'glass', 'shop', 'office', 'hq', 'room_warm', 'room_clean', 'room_office', 'room_studio', 'plane', 'rocket', 'bus'];
  const bload = Promise.all(BKINDS.map(k => new Promise(res => {
    try { new THREE.GLTFLoader().load(`models/buildings/${k}.glb?v=1`, gl => { BMODELS[k] = gl.scene; res(); }, undefined, () => res()); } catch (e) { res(); }
  })));
  // the Blender HQ replaces the old one before the planet is built (game.js reads hqModel in buildPois)
  window.beforePois = () => Promise.race([Promise.all([bload, cload]), new Promise(r => setTimeout(r, 15000))]).then(() => { try { blenderHq(); } catch (e) {} });
  function unlit(m, bc){
    m.traverse(o => { if (!o.isMesh) return;
      const layer = /brand/.test(o.name) ? 'brand' : /glow/.test(o.name) ? 'glow' : 'body', map = o.material && o.material.map;
      if (map){ map.encoding = THREE.LinearEncoding; map.anisotropy = 4; }
      const mat = layer === 'glow' ? new THREE.MeshBasicMaterial({ color: 0xBFD9E6 })
        : new THREE.MeshBasicMaterial({ map, color: layer === 'brand' && bc ? bc.clone() : 0xffffff });
      mat.userData.base = mat.color.clone(); o.material = mat; o.userData.dyn = true; BMATS[layer].push(mat); });
    return m;
  }
  function blenderHq(){
    const src = BMODELS.hq; if (!src || typeof fitHeight !== 'function') return;
    const root = unlit(src.clone(true)), holder = new THREE.Group(); holder.add(root);
    fitHeight(root, 9.2); holder.userData.dyn = true; hqModel = holder;
  }
  /* interiors: the shell of every room (floor, walls, trims, the low front wall) comes from Blender, baked
     with its own daylight and ceiling lights; the furniture of each theme stays as it was */
  const SHELL = { resto: 'warm', cafe: 'warm', lounge: 'warm', lighthouse: 'warm', careers: 'warm', design: 'warm', academy: 'warm',
    clinic: 'clean', kiosk: 'clean', terminal: 'clean', shop: 'clean', lab: 'clean', gallery: 'clean',
    office: 'office', glass: 'office', war: 'office', ads: 'office', web: 'office', campaign: 'office', content: 'office',
    video: 'studio', observatory: 'studio' };
  if (typeof buildRoom === 'function'){
    const _br = buildRoom;
    buildRoom = function(p){
      _br(p);
      try {
        const kind = SHELL[themeOf(p)] || 'office', src = BMODELS['room_' + kind]; if (!src) return;
        const half = (iW - 1.8) / 2, near = (a, b) => Math.abs(a - b) < 0.02;
        const shell = [[iW, 0.1, iD], [iW + 0.6, 0.3, iD + 0.6], [iW, 2.6, 0.15], [0.15, 2.6, iD], [iW, 0.12, 0.17], [0.17, 0.12, iD], [iW, 0.1, 0.17], [half, 0.5, 0.15]];
        iG.children.slice().forEach(o => { const g = o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && o.geometry.parameters; if (!g) return;
          if (shell.some(([w, h, d]) => near(g.width, w) && near(g.height, h) && near(g.depth, d))) iG.remove(o); });
        const m = src.clone(true); m.traverse(o => { if (o.isMesh){ const map = o.material && o.material.map; if (map) map.encoding = THREE.LinearEncoding; o.material = new THREE.MeshBasicMaterial({ map }); } });
        m.userData.ngShell = true; iG.add(m);
      } catch (e) {}
    };
  }
  function blenderBuilding(p, ref){
    const src = BMODELS[p.kind]; if (!src) return null;
    const m = src.clone(true), g = new THREE.Group(); g.add(m);
    unlit(m, new THREE.Color(brandColor(p)));
    // same width as the building it replaces
    const want = new THREE.Box3().setFromObject(ref.g).getSize(V()), have = new THREE.Box3().setFromObject(m).getSize(V());
    m.scale.setScalar(Math.max(want.x, want.z) / Math.max(have.x, have.z) * 1.05);
    return { g, r: ref.r };
  }
  // night: the baked daylight dims, the glass lights up
  const nightLook = () => { const n = typeof isNight === 'function' && isNight();
    BMATS.body.forEach(mt => mt.color.copy(mt.userData.base).multiplyScalar(n ? 0.42 : 1));
    BMATS.brand.forEach(mt => mt.color.copy(mt.userData.base).multiplyScalar(n ? 0.5 : 1));
    BMATS.glow.forEach(mt => mt.color.set(n ? 0xFFD98A : 0xBFD9E6)); };
  const _adn = applyDayNight; applyDayNight = function(){ _adn.apply(this, arguments); try { nightLook(); } catch (e) {} };
  const _cb = clientBuilding;
  clientBuilding = function(p){ let b = _cb(p); try { b = blenderBuilding(p, b) || b; } catch (e) {} try { roofLogo(b.g, p.client); } catch (e) {} return b; };

  /* Blender-built vehicles (models/buildings/{car,plane,rocket,bus}.glb), baked like the buildings.
     Each keeps the parts the game moves or swaps: wheels (they spin), the Planet mark, the rocket's flame
     and pad, the bus's glass and signs. Everything else is replaced by the baked body. */
  const keepPart = o => o.userData.wheel || o.isSprite || (o.material && (o.material.map || o.material === (typeof BUS_GLASS !== 'undefined' && BUS_GLASS)
    || (o.material.isMeshBasicMaterial && o.material.color && o.material.color.getHex() === 0xBFE3F2)));   // glass: windows and the bus windscreen
  const swapBody = (g, kind, tint) => {
    const src = BMODELS[kind]; if (!src) return false;
    g.children.slice().forEach(o => { if (!keepPart(o)) g.remove(o); });
    const m = unlit(src.clone(true), tint); g.add(m); return m;
  };
  /* cars: Quaternius' set (CC0), one model per car picked from its colour; the paint takes the car's colour
     (the taxi and the police car keep theirs), the model's own wheels are the ones that spin */
  const CARS = ['sedan', 'hatch', 'sport', 'suv', 'sport2', 'taxi', 'police'], CSRC = {};
  const cload = Promise.all(CARS.map(k => new Promise(res => { try { new THREE.GLTFLoader().load(`models/cars/${k}.glb?v=1`, gl => { CSRC[k] = gl.scene; centreWheels(gl.scene); res(); }, undefined, () => res()); } catch (e) { res(); } })));
  // the wheels' pivots sit at the car's origin; move each to its own axle so it spins in place
  function centreWheels(root){ root.traverse(o => { if (!o.isMesh || !/wheel/i.test(o.name)) return;
    o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
    o.geometry.translate(0, -c.y, -c.z); o.position.y += c.y; o.position.z += c.z; }); }
  const NOPAINT = /window|grey|black|light|material/i;
  function carModel(col){
    const h = (col >>> 0) % 97, kind = h % 11 === 0 ? 'taxi' : h % 13 === 0 ? 'police' : ['sedan', 'hatch', 'sport', 'suv', 'sport2'][h % 5];
    const src = CSRC[kind] || CSRC.sedan; if (!src) return null;
    const m = src.clone(true), paint = new THREE.Color(col), tinted = kind !== 'taxi' && kind !== 'police';
    m.traverse(o => { if (!o.isMesh) return; o.castShadow = SHADOWS;
      if (/wheel/i.test(o.name)) o.userData.wheel = true;
      const one = mt => { const n = mt.name || ''; let c = mt.color ? mt.color.clone() : new THREE.Color(0xffffff);
        if (tinted && !NOPAINT.test(n)) c = /dark/i.test(n) ? paint.clone().convertSRGBToLinear().multiplyScalar(0.55) : paint.clone().convertSRGBToLinear();
        const t = /light/i.test(n) ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshToonMaterial({ color: c, gradientMap: grad }); t.name = n; return t; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
    // the same footprint as the car it replaces (1.62 wide), nose to +z
    const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); m.scale.setScalar(1.7 / Math.max(0.01, size.x));
    return m;
  }
  if (typeof modernCarModel === 'function'){ const _mc = modernCarModel;
    modernCarModel = function(col, stripeC){ const g = _mc(col, stripeC);
      try { const m = carModel(col); if (m){ g.children.slice().forEach(o => g.remove(o)); g.add(m); } } catch (e) {} return g; }; }
  if (typeof makeRocket === 'function'){ const _mr = makeRocket;
    makeRocket = function(){ const g = _mr(); try { const m = swapBody(g, 'rocket');
      if (m) m.traverse(o => { if (o.isMesh && /pad/.test(o.name)) o.userData.pad = true; }); } catch (e) {} return g; }; }
  if (typeof makePlane === 'function'){ const _mp = makePlane;
    makePlane = function(){ const g = _mp(); try { swapBody(g, 'plane'); } catch (e) {} return g; }; }
  if (typeof makeBus === 'function'){ const _mb = makeBus;
    makeBus = function(){ const g = _mb(); try { swapBody(g, 'bus'); } catch (e) {} return g; }; }

  /* ===== 2. Clients from the company system ===== */
  const hex = s => parseInt(String(s || '#4f8ad6').replace('#', ''), 16);
  function wordmark(c){ const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const x = cv.getContext('2d');
    x.fillStyle = c.color; x.beginPath(); x.arc(256, 256, 236, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 112px "IBM Plex Sans Arabic", sans-serif'; x.fillText((c.name_ar || c.name_en).split(' ')[0], 256, 222);
    x.font = '700 58px "IBM Plex Sans", sans-serif'; x.fillText(c.name_en.toUpperCase().slice(0, 14), 256, 340); return cv.toDataURL(); }
  function freeSpotNear(anchor){
    const up = anchor.dir.clone(), t1 = V().crossVectors(up, V(0, 1, 0)).normalize(), t2 = V().crossVectors(up, t1).normalize();
    for (const dist of [10, 12, 14, 16, 18, 21]) for (let k = 0; k < 16; k++){
      const a = k / 16 * Math.PI * 2, d = anchor.dir.clone().multiplyScalar(R).addScaledVector(t1, Math.cos(a) * dist).addScaledVector(t2, Math.sin(a) * dist).normalize();
      if (walkable(d) && clearOf(d, 7, 2.5, 2)) return d; }
    return null;
  }
  const crm = { placed: [], stopped: [] };
  /* the team as the company system has it (table game_team, filled from the CRM): names, titles and who is
     on the site follow the system; photos stay the ones published on theplanetco.com/about */
  function syncTeam(rows){
    if (!rows || rows.length < 5 || typeof TEAM === 'undefined') return;
    const old = new Map(TEAM.map(m => [m.id, m]));
    const next = rows.map(r => { const m = old.get(r.id) || {}; const slug = r.name_en.toLowerCase().replace(/\s+/g, '-');
      return { ...m, id: r.id, name: L(r.name_en, r.name_ar), title: L(r.title_en || m.title?.en || '', r.title_ar || r.title_en || ''), dept: r.dept || m.dept || '', lead: !!r.lead,
        photo: m.photo || (typeof TEAM_PHOTOS !== 'undefined' && TEAM_PHOTOS.includes(slug) ? `img/team/${slug}.jpg` : undefined) }; });
    TEAM.length = 0; next.forEach(m => TEAM.push(m)); crm.team = TEAM.length;
  }
  function placeCrm(rows){
    const have = new Set(POIS.filter(p => p.client).map(p => (p.client.name.en || '').toLowerCase()));
    for (const c of rows){
      if (c.stopped){ crm.stopped.push(c); continue; }
      if (have.has(c.name_en.toLowerCase())) continue;
      const anchor = pois.find(x => x.district === c.district && x.client) || pois.find(x => x.client); if (!anchor) continue;
      const d = freeSpotNear(anchor); if (!d) continue;
      const slug = 'crm-' + c.id.replace(/[^a-z0-9]+/gi, '-').toLowerCase(); BRAND[slug] = hex(c.color);
      const client = { name: L(c.name_en, c.name_ar || c.name_en), logo: slug, src: c.logo || wordmark(c) };
      const p = { id: 'crm_' + c.id, kind: c.kind, district: c.district, client, name: client.name, sign: c.name_en.toUpperCase() };
      const built = clientBuilding(p), g = built.g, topY = new THREE.Box3().setFromObject(g).max.y; g.scale.setScalar(1.25); placeAt(g, d, 0);
      { const up = d.clone(), t1 = V().crossVectors(up, V(0, 1, 0)).normalize(), t2 = V().crossVectors(up, t1).normalize();
        let best = null, bd = 1e9; for (let k = 0; k < 24; k++){ const a = k / 24 * Math.PI * 2, q = d.clone().multiplyScalar(R).addScaledVector(t1, Math.cos(a) * 6).addScaledVector(t2, Math.sin(a) * 6); const rd = roadDist(q.clone().normalize()); if (rd < bd){ bd = rd; best = q; } }
        faceToward(g, best); }
      g.updateMatrixWorld(true);
      const sb = propAt(g, signBoard(p), built.r * 0.95 + 0.6, built.r + 1.2, -0.45); planet.add(sb); addObstacle(sb.position.clone().normalize(), 0.5);
      planet.add(g); addObstacle(d, built.r * 1.25);
      crm.placed.push({ c, g, d });
    }
    if (crm.stopped.length) wallOfPast();
  }
  function wallOfPast(){ // clients who stopped stay remembered on a wall by HQ instead of vanishing
    const hq = pois.find(x => x.kind === 'hq'); if (!hq) return;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d');
    x.fillStyle = '#0b1a2e'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#92C5B4'; x.font = '800 54px "IBM Plex Sans Arabic", sans-serif'; x.textAlign = 'center'; x.fillText('اشتغلنا معاهم', 512, 80);
    x.fillStyle = '#f1e9d6'; x.font = '600 36px "IBM Plex Sans Arabic", sans-serif';
    crm.stopped.slice(0, 12).forEach((c, i) => x.fillText(c.name_ar || c.name_en, 200 + (i % 3) * 312, 170 + Math.floor(i / 3) * 80));
    const g = new THREE.Group(); const fr = new THREE.Mesh(RB(4.4, 2.4, 0.2), toon(0x12153A)); fr.position.y = 2.2; g.add(fr);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); pl.position.set(0, 2.2, 0.11); g.add(pl);
    g.scale.setScalar(1.25); propAt(hq.group, g, -(hq.r / 1.25 + 3.4), hq.r / 1.25 + 2.2, 0.5); planet.add(g); addObstacle(g.position.clone().normalize(), 1.6);
  }

  /* ===== 3. Work screens + live board ===== */
  const screens = [];
  function workScreens(){
    const loader = new THREE.TextureLoader();
    for (const poi of pois.filter(x => x.client)){
      const imgs = clientGallery(poi.client).slice(0, 6); if (!imgs.length) continue;
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), toon(0x12153A)); pole.position.y = 1.1; g.add(pole);
      const frame = new THREE.Mesh(RB(2.5, 1.7, 0.16), toon(brandColor(poi))); frame.position.y = 2.95; g.add(frame);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff }); const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.5), mat); scr.position.set(0, 2.95, 0.09); g.add(scr);
      const lab = document.createElement('canvas'); lab.width = 512; lab.height = 96; const lx = lab.getContext('2d'); lx.fillStyle = '#0b1a2e'; lx.fillRect(0, 0, 512, 96);
      lx.fillStyle = '#92C5B4'; lx.font = '700 42px "IBM Plex Sans Arabic", sans-serif'; lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.fillText('شغلنا مع ' + poi.client.name.ar, 256, 50);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.42), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lab) })); tag.position.set(0, 1.95, 0.09); g.add(tag);
      g.scale.setScalar(1.25);
      propAt(poi.group, g, -(poi.r / 1.25) - 1.6, poi.r / 1.25 + 0.4, 0.35); planet.add(g); addObstacle(g.position.clone().normalize(), 0.5);
      screens.push({ g, mat, imgs, texs: [], i: 0, loader });
    }
    setInterval(() => { // only screens near the visitor load and flip pictures
      for (const s of screens){ if (s.g.position.clone().normalize().dot(pDir) < 0.93) continue;
        if (!s.texs.length) s.texs = s.imgs.map((src, k) => s.loader.load('img/' + src, t => { if (k === 0){ s.mat.map = t; s.mat.needsUpdate = true; } }));
        s.i = (s.i + 1) % s.texs.length; const t = s.texs[s.i]; if (t.image){ s.mat.map = t; s.mat.needsUpdate = true; } }
    }, 3500);
  }
  function liveBoard(stats){
    const hq = pois.find(x => x.kind === 'hq'); if (!hq) return;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 560; const x = cv.getContext('2d');
    x.fillStyle = '#0b1a2e'; x.fillRect(0, 0, 1024, 560);
    for (let yy = 0; yy < 560; yy += 4){ x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, yy, 1024, 2); }
    x.strokeStyle = '#92C5B4'; x.lineWidth = 6; [[14, 14, 1, 1], [1010, 546, -1, -1]].forEach(([a, b, sx, sy]) => { x.beginPath(); x.moveTo(a, b + 50 * sy); x.lineTo(a, b); x.lineTo(a + 50 * sx, b); x.stroke(); });
    x.fillStyle = '#d6453d'; x.beginPath(); x.arc(70, 68, 12, 0, 7); x.fill(); x.font = '600 30px "IBM Plex Mono", monospace'; x.textAlign = 'left'; x.fillText('LIVE', 92, 79);
    x.fillStyle = '#cfe5dd'; x.textAlign = 'center'; x.font = '800 52px "IBM Plex Sans Arabic", sans-serif'; x.fillText('بلانت دلوقتي', 512, 92);
    stats.forEach(([n, l], i) => { const cx = 175 + i * 337; x.fillStyle = '#f1e9d6'; x.font = '700 118px "IBM Plex Mono", monospace'; x.fillText(n, cx, 300); x.fillStyle = '#92C5B4'; x.font = '600 36px "IBM Plex Sans Arabic", sans-serif'; x.fillText(l, cx, 372); });
    x.fillStyle = 'rgba(207,229,221,.55)'; x.font = '500 28px "IBM Plex Sans Arabic", sans-serif'; x.fillText('بيتحدّث لوحده من نظام الشركة', 512, 492);
    const g = new THREE.Group(); [-1.9, 1.9].forEach(px => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 8), toon(0x12153A)); l.position.set(px, 1.3, 0); g.add(l); });
    const fr = new THREE.Mesh(RB(4.6, 2.7, 0.2), toon(0x12153A)); fr.position.y = 3.6; g.add(fr);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.36, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); pl.position.set(0, 3.6, 0.11); g.add(pl);
    g.scale.setScalar(1.25); propAt(hq.group, g, hq.r / 1.25 + 3.4, hq.r / 1.25 + 2.2, -0.5); planet.add(g); addObstacle(g.position.clone().normalize(), 1.6);
  }
  const spin = [];
  function hqBeacon(){ // the Planet mark turning high above HQ, seen from across the planet
    const hq = pois.find(x => x.kind === 'hq'); if (!hq) return;
    const g = new THREE.Group(); placeAt(g, hq.dir, 0);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.8, 8), toon(0x12153A)); mast.position.y = 10.4; g.add(mast);
    const head = new THREE.Group(); head.position.y = 15; g.add(head);
    if (BMODELS.hq){ mast.visible = false; head.position.y = 17.5;
      const v = V(); scene.traverse(o => { if (!o.isSprite || !o.parent) return; o.getWorldPosition(v); const alt = v.length() - R;
        if (v.normalize().angleTo(hq.dir) * R < 4 && alt > 8 && alt < 12.5){ const up = hq.dir.clone().multiplyScalar(2.6); o.parent.worldToLocal(up.add(o.getWorldPosition(V()))); o.position.copy(up); } }); }   // HQ's name card clears the taller roof   // the Blender HQ wears its own planet on the roof: float the mark above it
    // the mark itself always faces the viewer (readable from anywhere); a ring orbits it for motion
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv);
    const paintMark = im => { x.clearRect(0, 0, 512, 512); x.fillStyle = '#0b1a2e'; x.beginPath(); x.arc(256, 256, 240, 0, 7); x.fill();
      x.strokeStyle = '#92C5B4'; x.lineWidth = 14; x.stroke(); if (im){ const s2 = 330 / Math.max(im.width, im.height); x.drawImage(im, 256 - im.width * s2 / 2, 256 - im.height * s2 / 2, im.width * s2, im.height * s2); } tx.needsUpdate = true; };
    paintMark(null); { const im = new Image(); im.onload = () => paintMark(im); im.src = 'img/mark.png'; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx })); sp.scale.set(6, 6, 1); head.add(sp);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.12, 8, 64), new THREE.MeshBasicMaterial({ color: 0x92C5B4 })); ring.rotation.x = Math.PI / 2.4; head.add(ring);
    planet.add(g); spin.push(head);
  }

  function boot(){
    try { hqBeacon(); } catch (e) {}
    try { workScreens(); } catch (e) {}
    const rows = [];
    const go = (list, nActive) => {
      try { placeCrm(list); } catch (e) {}
      try { liveBoard([[String(nActive || 21), 'عميل شغّال'], ['24', 'مجال خدمناه'], ['370+', 'علامة اشتغلنا معاها']]); } catch (e) {}
    };
    try {
      const sb = window.supabase.createClient(NET.url, NET.key, { auth: { persistSession: false } });
      Promise.all([sb.from('game_crm_clients').select('*').order('added_at'), sb.from('game_live_stats').select('*'), sb.from('game_team').select('*').order('sort')]).then(([c, s, tm]) => {
        try { syncTeam(tm && tm.data); } catch (e) {}
        const st = {}; (s.data || []).forEach(r => st[r.key] = r.value); go(c.data || rows, st.active_clients);
      }).catch(() => go(rows));
    } catch (e) { go(rows); }
  }

  /* ===== 4. Camera and car feel ===== */
  let baseFov = camera.fov, fovKick = 0, shake = 0, prevSp = 0, prevLand = 0, off = V(), _sh = V(), _rt = V();
  const _resize = resize; resize = function(){ _resize(); baseFov = camera.fov; };
  const _uc = updateCamera;
  updateCamera = function(dt, k){
    camera.position.sub(off); off.set(0, 0, 0);
    _uc(dt, k);
    if (state !== 'play' || !(dt > 0)) return;
    const sp = typeof moveSpeed === 'number' ? moveSpeed : 0;
    // hard braking in a car, or a heavy landing on foot, gives the camera a short knock
    if (riding && (prevSp - sp) / dt > 22) shake = Math.max(shake, 0.12);
    if (typeof pLandT === 'number' && pLandT > 0.2 && prevLand <= 0.2) shake = Math.max(shake, 0.08);
    prevLand = typeof pLandT === 'number' ? pLandT : 0;
    // speed: the view widens and the camera drifts back, more in a car
    const fast = THREE.MathUtils.clamp((sp - 5) / 14, 0, 1);
    fovKick += ((riding ? 10 : 4) * fast - fovKick) * (1 - Math.exp(-3 * dt));
    const want = baseFov + fovKick; if (Math.abs(camera.fov - want) > 0.05){ camera.fov = want; camera.updateProjectionMatrix(); }
    _rt.subVectors(camera.position, look).normalize(); off.copy(_rt).multiplyScalar(fast * (riding ? 1.6 : 0.5));
    if (shake > 0.002){ _sh.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake); off.add(_sh); shake *= Math.exp(-9 * dt); }
    camera.position.add(off); prevSp = sp;
  };
  let lean = 0, dip = 0, pSp2 = 0;
  const _up = updatePlayer;
  updatePlayer = function(dt, now){
    const r = _up(dt, now);
    const sp = typeof moveSpeed === 'number' ? moveSpeed : 0;
    if (riding && car && !car.userData.ship && dt > 0){
      const acc = (sp - pSp2) / dt;
      lean += (THREE.MathUtils.clamp(turnRate * sp * 0.009, -0.08, 0.08) - lean) * (1 - Math.exp(-6 * dt));
      dip += (THREE.MathUtils.clamp(-acc * 0.004, -0.05, 0.06) - dip) * (1 - Math.exp(-7 * dt));
      car.rotation.z = lean; car.rotation.x = dip;
      // tyres smoke when the car is thrown hard round a bend
      if (Math.abs(turnRate) * sp > 14 && Math.random() < dt * 14) burst(player.position.clone().addScaledVector(pFwd, -1.4), 0xE6E9F0, 5, 1.2, 0.6);
    } else { lean = dip = 0; }
    pSp2 = sp;
    for (const h of spin) h.rotation.y += dt * 0.6;
    return r;
  };

  /* ===== 5. The HUD ===== */
  const I = {
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    vol: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    mute: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10a7 7 0 0 1-14 0M12 19v3"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.5 8.5 0 1 1 21 11.5z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    nav: '<path d="m3 11 19-9-9 19-2-8z"/>',
  };
  const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
  const fonts = document.createElement('link'); fonts.rel = 'stylesheet';
  fonts.href = 'https://fonts.googleapis.com/css2?family=Alexandria:wght@500;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap'; document.head.appendChild(fonts);
  const css = document.createElement('style'); css.textContent = `
    :root{--ink:#0b1a2e;--mint:#92C5B4;--mint2:#cfe5dd;--rec:#d6453d;--cream:#f1e9d6}
    #hud .bar,#compass,#keys,#guide,#wa,#chatbtn,#dailychip,#missionchip,#jbtn,#install,#dn,#snd,#voicebtn,#lang,#photobtn{display:none!important}
    .tools{top:calc(66px + env(safe-area-inset-top,0px))!important}
    #hud2{position:fixed;inset:0;pointer-events:none;z-index:38;direction:ltr;font-family:Alexandria,sans-serif;color:var(--cream)}
    #hud2[hidden]{display:none} #hud2>div{position:absolute} #hud2 .mono{font-family:"IBM Plex Mono",monospace;letter-spacing:.08em}
    .h2f{background:rgba(11,26,46,.84);border:1px solid rgba(146,197,180,.28);backdrop-filter:blur(6px)}
    .h2f::before,.h2f::after{content:"";position:absolute;width:12px;height:12px;border:2px solid var(--mint)}
    .h2f::before{top:-2px;left:-2px;border-right:0;border-bottom:0} .h2f::after{bottom:-2px;right:-2px;border-left:0;border-top:0}
    #h2-bug{top:calc(16px + env(safe-area-inset-top,0px));left:16px;padding:8px 14px;display:flex;align-items:center;gap:12px}
    #h2-bug b{font:800 17px Alexandria;color:#fff} #h2-bug .h2rec{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--rec)}
    #h2-bug .h2rec i{width:8px;height:8px;border-radius:50%;background:var(--rec);box-shadow:0 0 8px var(--rec);animation:h2b 1.2s infinite}
    @keyframes h2b{50%{opacity:.25}} #h2-bug .clock{font-size:11px;color:var(--mint2);opacity:.85}
    #h2-keys{top:calc(16px + env(safe-area-inset-top,0px));right:16px;display:flex;gap:6px;pointer-events:auto}
    #hud2 .key{width:42px;height:42px;display:grid;place-items:center;color:var(--cream);background:linear-gradient(#22324d,#15243b);border:1px solid #050c17;border-radius:6px;cursor:pointer;
      box-shadow:inset 1px 1px 0 rgba(255,255,255,.18),inset -1px -1px 0 rgba(0,0,0,.5),0 3px 0 #050c17,0 6px 10px rgba(0,0,0,.35);transition:transform .08s}
    #hud2 .key:active{transform:translateY(2px);box-shadow:inset 1px 1px 0 rgba(255,255,255,.18),0 1px 0 #050c17}
    #hud2 .key.on{color:var(--ink);background:linear-gradient(#a9d6c6,#7fb3a1)} #hud2 .key.lang{font:600 12px "IBM Plex Mono";width:46px}
    #hud2 .key:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    #h2-mission{top:calc(16px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);padding:9px 18px;display:flex;gap:14px;align-items:center;white-space:nowrap;max-width:46vw}
    #h2-mission .ch{font-size:11px;color:var(--mint)} #h2-mission b{direction:rtl;font:700 15px Alexandria;color:#fff;overflow:hidden;text-overflow:ellipsis} #h2-mission .d{font-size:12px;color:var(--mint2)}
    #h2-mission .ar{color:var(--mint);display:grid;transition:transform .2s}
    #h2-radar{left:22px;bottom:22px;width:220px;height:220px;pointer-events:auto;cursor:pointer}
    #h2-radar .ring{position:absolute;inset:0} #h2-radar .map{position:absolute;inset:22px;border-radius:50%;overflow:hidden;background:#3f6d4f;border:2px solid #050c17}
    #h2-radar #minimap{display:block!important;width:100%!important;height:100%!important;max-width:none!important;position:absolute!important;inset:0!important;top:0!important;left:0!important;right:auto!important;bottom:auto!important;border:0!important;border-radius:50%!important;box-shadow:none!important;transform:none!important;margin:0!important}
    #h2-radar .label{position:absolute;left:50%;bottom:-14px;transform:translateX(-50%);padding:3px 10px;font-size:11px;background:var(--ink);border:1px solid var(--mint);color:var(--mint);white-space:nowrap}
    #h2-stats{left:252px;bottom:30px;display:flex;flex-direction:column;gap:8px}
    #h2-stats .row{direction:rtl;display:flex;align-items:center;gap:8px;padding:6px 12px;background:rgba(11,26,46,.84);border-left:3px solid var(--mint);font-size:13px}
    #h2-stats .row svg{color:var(--mint)} #h2-stats .row small{font-size:10px;color:var(--mint2);opacity:.75}
    #h2-chan{bottom:20px;left:50%;transform:translateX(-50%);display:flex;pointer-events:auto}
    #h2-chan button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 18px;background:none;border:0;border-inline-start:1px solid rgba(146,197,180,.2);color:var(--cream);font:700 13px Alexandria;cursor:pointer}
    #h2-chan button:first-child{border:0} #h2-chan button .mono{font-size:10px;color:var(--mint)} #h2-chan button:hover{background:rgba(146,197,180,.12)}
    #h2-chan button.cta{background:var(--mint);color:var(--ink)} #h2-chan button.cta .mono{color:var(--ink)}
    #h2-talk{right:18px;bottom:22px;display:flex;flex-direction:column;gap:8px;pointer-events:auto}
    #h2-talk .key{width:52px;height:52px;position:relative} #h2-talk .key.wa{color:#fff;background:linear-gradient(#2fd06b,#1ea653)}
    #h2-talk .key i{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:9px;background:var(--rec);color:#fff;font:600 11px "IBM Plex Mono";display:grid;place-items:center;font-style:normal}
    #prompt{bottom:calc(96px + env(safe-area-inset-bottom,0px))!important}
    .tbtns{bottom:calc(150px + env(safe-area-inset-bottom,0px))!important}
    @media (max-width:760px){
      #h2-bug{top:calc(10px + env(safe-area-inset-top,0px));left:10px;padding:6px 10px;gap:8px} #h2-bug .clock{display:none} #h2-bug b{font-size:14px}
      #h2-keys{top:calc(10px + env(safe-area-inset-top,0px));right:10px;gap:5px} #h2-keys .key{width:38px;height:38px} #h2-keys .k-mid{display:none}
      #h2-mission{top:calc(60px + env(safe-area-inset-top,0px));padding:7px 14px;gap:10px;max-width:80vw} #h2-mission b{font-size:13px}
      #h2-radar{top:calc(108px + env(safe-area-inset-top,0px));left:10px;bottom:auto;width:132px;height:132px} #h2-radar .map{inset:13px} #h2-radar .label{font-size:9px;bottom:-12px}
      #h2-radar .ring path{stroke-width:11}
      #h2-stats{top:calc(114px + env(safe-area-inset-top,0px));left:152px;bottom:auto;gap:5px} #h2-stats .row{padding:4px 9px;font-size:11px}
      #h2-chan{left:auto;right:10px;bottom:auto;top:50%;transform:translateY(-50%);flex-direction:column}
      #h2-chan button{padding:8px 10px;border-inline-start:0;border-top:1px solid rgba(146,197,180,.2);font-size:11px}
      #h2-talk{right:10px;bottom:calc(16px + env(safe-area-inset-bottom,0px))} #h2-talk .key{width:46px;height:46px}
      .tools{top:calc(250px + env(safe-area-inset-top,0px))!important}
    }
    @media (prefers-reduced-motion:reduce){#h2-bug .h2rec i{animation:none}}
    #h2-scan{position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,transparent 0 2px,rgba(0,0,0,.03) 2px 4px);z-index:37}`;
  document.head.appendChild(css);

  const ring = n => { let s = ''; const Rr = 104, c = 110, gap = 6;
    for (let i = 0; i < 8; i++){ const a0 = (-90 + i * 45 + gap / 2) * Math.PI / 180, a1 = (-90 + (i + 1) * 45 - gap / 2) * Math.PI / 180;
      const p = a => `${(c + Rr * Math.cos(a)).toFixed(1)} ${(c + Rr * Math.sin(a)).toFixed(1)}`;
      s += `<path d="M ${p(a0)} A ${Rr} ${Rr} 0 0 1 ${p(a1)}" stroke="${i < n ? '#92C5B4' : 'rgba(146,197,180,.18)'}" stroke-width="9" fill="none"${i < n ? ' filter="url(#h2gl)"' : ''}/>`; }
    return `<defs><filter id="h2gl"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${s}`; };
  const h = document.createElement('div'); h.id = 'hud2'; h.hidden = true; h.innerHTML = `
    <div id="h2-scan"></div>
    <div id="h2-bug" class="h2f"><b>Planet</b><span class="h2rec mono"><i></i>REC</span><span class="clock mono"></span></div>
    <div id="h2-mission" class="h2f"><span class="ch mono"></span><span class="ar">${ic('nav', 16)}</span><b></b><span class="d mono"></span></div>
    <div id="h2-keys"><button class="key lang" data-k="lang" type="button"></button><button class="key" data-k="snd" type="button" aria-label="Sound"></button><button class="key k-mid" data-k="voicebtn" type="button" aria-label="Voice">${ic('mic')}</button><button class="key k-mid" data-k="dn" type="button" aria-label="Day / night"></button><button class="key k-mid" data-k="photobtn" type="button" aria-label="Photo">${ic('cam')}</button><button class="key" data-k="jbtn" type="button" aria-label="Menu">${ic('menu')}</button></div>
    <div id="h2-radar" aria-label="Map"><svg class="ring" viewBox="0 0 220 220"></svg><div class="map"></div><span class="label mono"></span></div>
    <div id="h2-stats"><div class="row">${ic('star', 15)}<span class="mono s"></span><small></small></div><div class="row">${ic('pin', 15)}<span class="mono p"></span><small></small></div></div>
    <div id="h2-chan" class="h2f"></div>
    <div id="h2-talk"><button class="key" data-k="chatbtn" type="button" aria-label="Chat">${ic('chat', 22)}</button><button class="key wa" data-k="wa" type="button" aria-label="WhatsApp">${ic('phone', 22)}</button></div>`;
  document.body.appendChild(h);
  const $h = s => h.querySelector(s);
  h.querySelectorAll('[data-k]').forEach(b => b.onclick = e => { e.stopPropagation(); const o = document.getElementById(b.dataset.k); if (o) o.click(); setTimeout(paint, 60); });
  $h('#h2-radar').onclick = () => { if (typeof openBigMap === 'function'){ Sfx.click(); openBigMap(); } };
  const CH = [['work', T('Our work', 'أعمالنا')], ['team', T('Team', 'الفريق')], ['services', T('Services', 'خدماتنا')], ['contact', T('Talk to us', 'كلّمنا')]];
  const paintChan = () => { const ch = [['work', 'Our work', 'أعمالنا'], ['team', 'Team', 'الفريق'], ['services', 'Services', 'خدماتنا'], ['contact', 'Talk to us', 'كلّمنا']];
    $h('#h2-chan').innerHTML = ch.map(([k, en, ar], i) => `<button type="button" data-g="${k}"${k === 'contact' ? ' class="cta"' : ''}><span class="mono">0${i + 1}</span>${T(en, ar)}</button>`).join('');
    $h('#h2-chan').querySelectorAll('[data-g]').forEach(b => b.onclick = e => { e.stopPropagation(); const o = document.querySelector(`#guide [data-g="${b.dataset.g}"]`); if (o) o.click(); }); };
  paintChan(); if (typeof langHooks !== 'undefined') langHooks.push(() => { paintChan(); paint(); });
  let lastN = -1;
  function paint(){
    const hud = document.getElementById('hud'); h.hidden = !hud || hud.hidden || !['play', 'talk', 'journal', 'space', 'xmodal'].includes(state);
    if (h.hidden) return;
    const mm = document.getElementById('minimap'); if (mm && mm.parentNode !== $h('.map')) $h('.map').appendChild(mm);
    const n = typeof save !== 'undefined' ? save.d.length : 0;
    if (n !== lastN){ lastN = n; $h('.ring').innerHTML = ring(n); $h('.label').textContent = `BRIEFS ${String(n).padStart(2, '0')} / 08`; }
    const now = new Date(); $h('.clock').textContent = 'CAIRO ' + now.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
    const tg = document.getElementById('target'), ds = document.getElementById('dist'), ar = document.getElementById('arrow');
    $h('#h2-mission .ch').textContent = 'CH ' + String(Math.min(n + 1, 8)).padStart(2, '0');
    $h('#h2-mission b').textContent = (tg ? tg.textContent : '').replace(/^.*?:\s*/, '');
    $h('#h2-mission .d').textContent = ds ? ds.textContent : '';
    $h('#h2-mission').style.display = tg && tg.textContent ? '' : 'none';
    if (ar && ar.style.transform) $h('#h2-mission .ar').style.transform = ar.style.transform;
    $h('#h2-stats .s').textContent = `${String(save.s.length).padStart(2, '0')}/40`; $h('#h2-stats .row:first-child small').textContent = T('stars', 'نجوم');
    $h('#h2-stats .p').textContent = `${String(save.p.length).padStart(2, '0')}/${N_POI}`; $h('#h2-stats .row:last-child small').textContent = T('places', 'أماكن');
    $h('[data-k="lang"]').textContent = (document.getElementById('lang') || {}).textContent || 'EN';
    const muted = typeof Sfx !== 'undefined' ? !Sfx.on : false; $h('[data-k="snd"]').innerHTML = ic(muted ? 'mute' : 'vol');
    const night = typeof isNight === 'function' ? isNight() : false; $h('[data-k="dn"]').innerHTML = ic(night ? 'moon' : 'sun');
    const vb = document.getElementById('voicebtn'); $h('[data-k="voicebtn"]').classList.toggle('on', !!(typeof VOICE !== 'undefined' && VOICE.on)); if (!vb) $h('[data-k="voicebtn"]').hidden = true;
    const pb = document.getElementById('photobtn'); $h('[data-k="photobtn"]').hidden = !pb;
    const cb = document.getElementById('chatbtn'); const ct = $h('[data-k="chatbtn"]'); ct.hidden = !cb || cb.hidden;
    if (cb){ const badge = cb.querySelector('i'); ct.innerHTML = ic('chat', 22) + (badge ? `<i>${badge.textContent}</i>` : ''); }
  }
  setInterval(paint, 300);

  const wait = () => { if (typeof pois !== 'undefined' && pois.length && state !== 'loading' && typeof vehiclesReady !== 'undefined' && vehiclesReady) boot(); else setTimeout(wait, 400); };
  wait();
  window.NG_PREVIEW = { crm, screens };
})();
