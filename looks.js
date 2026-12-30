/* ---------- New look for the people of the planet (preview only) ----------
   Same people, same rig (body / arms / legs groups the game animates), drawn with more care:
   a rounded torso with shoulders and a collar, a neck, ears and a nose, eyes with whites and a catch-light,
   brows, cheeks, hands and rounded shoes, softer hair with a fringe. Faces that are real team photos and
   logos printed on shirts stay exactly where they were. */
(() => {
  let on = false; try { const q = new URLSearchParams(location.search); on = q.get('preview') === '1' || (q.get('preview') !== '0' && localStorage.getItem('planet_preview') === '1'); } catch (e) {}
  if (!on || typeof person !== 'function') return;
  const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); };
  const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  // torso profile: hips, waist, chest, rounded shoulders, neckline (y from 0.55 to 1.17)
  const TORSO = lathe([[0.001, 0.55], [0.22, 0.56], [0.25, 0.62], [0.235, 0.78], [0.255, 0.96], [0.25, 1.06], [0.21, 1.13], [0.13, 1.17], [0.001, 1.17]]);
  const TORSO_F = lathe([[0.001, 0.55], [0.23, 0.56], [0.26, 0.64], [0.225, 0.8], [0.245, 0.96], [0.24, 1.06], [0.2, 1.13], [0.12, 1.17], [0.001, 1.17]]);
  const SHOE = (() => { const g = new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(0.85, 0.7, 1.35); return g; })();
  const WHITE = new THREE.MeshBasicMaterial({ color: 0xFFFFFF }), PUPIL = new THREE.MeshBasicMaterial({ color: 0x1B1412 });
  const BLUSH = new THREE.MeshBasicMaterial({ color: 0xF08A8A, transparent: true, opacity: 0.32, depthWrite: false });

  person = function(k, opt = {}){
    const p = new THREE.Group(), body = new THREE.Group(); p.add(body); const pick = (a, o) => a[(k * 7 + o) % a.length];
    const look = opt.look ?? (k % 6), hairC = pick(HAIR, 2), skin = pick(SKIN, 1), shirt = opt.shirt ?? pick(SHIRT, 0);
    const pants = pick([0x23284D, 0x2F3A5C, 0x3B3F4A, 0x1F4F6A, 0x5A4636], 4), shoeC = pick([0x2B1B12, 0x12153A, 0xF4F7FC, 0x7A3E2B], 6);
    const female = look === 2 || look === 3 || look === 5;
    // legs: tapered trousers, a little knee, rounded shoes
    const legL = new THREE.Group(), legR = new THREE.Group();
    [legL, legR].forEach((l, i) => { l.position.set(i ? 0.11 : -0.11, 0.57, 0);
      const m = mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.5, 12), pants, 0); m.position.y = -0.25; l.add(m);
      const cuff = mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.05, 12), shade(pants, 0.8), 0); cuff.position.y = -0.49; l.add(cuff);
      const sh = mesh(SHOE, shoeC, 0); sh.position.set(0, -0.57, 0.05); l.add(sh);
      const sole = mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.03, 14), 0xEDE6DA, 0); sole.scale.set(1, 1, 1.4); sole.position.set(0, -0.57, 0.05); l.add(sole);
      body.add(l); });
    // torso with a collar and a belt line
    const tor = mesh(female ? TORSO_F : TORSO, shirt); body.add(tor);
    const belt = mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.05, 18), shade(pants, 0.75), 0); belt.position.y = 0.6; body.add(belt);
    const collar = mesh(new THREE.TorusGeometry(0.12, 0.028, 8, 18), look === 2 ? shirt : shade(shirt, 0.82), 0); collar.rotation.x = Math.PI / 2; collar.position.y = 1.16; body.add(collar);
    const neck = mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 12), skin, 0); neck.position.y = 1.2; body.add(neck);
    // head
    const hd = mesh(new THREE.SphereGeometry(0.26, 22, 16), skin); hd.scale.set(1, 1.04, 0.97); hd.position.y = 1.4; body.add(hd);
    if (look !== 2) [-1, 1].forEach(s => { const ear = mesh(new THREE.SphereGeometry(0.055, 10, 8), skin, 0); ear.scale.set(0.6, 1, 0.8); ear.position.set(s * 0.255, 1.39, 0); body.add(ear); });
    if (look === 2){ // hijab: a soft hood that frames the face, falling to the shoulders
      const hc = pick([0x2E6BA9, 0x8E6BC2, 0xE9A0B8, 0x3E8E7E, 0x12153A, 0xF2C94C], 5);
      const hj = mesh(new THREE.SphereGeometry(0.305, 22, 16, Math.PI * 0.64, Math.PI * 1.72, 0, Math.PI * 0.8), hc, 0); hj.scale.set(1, 1.04, 1); hj.position.y = 1.4; body.add(hj);
      const dr = mesh(lathe([[0.15, 1.27], [0.2, 1.2], [0.27, 1.1], [0.3, 1.03], [0.001, 1.03]].map(([x, y]) => [x, y - 1.03]), 18), hc, 0); dr.position.y = 1.03; body.add(dr);
      const rim = mesh(new THREE.TorusGeometry(0.235, 0.018, 8, 26, Math.PI * 1.2), shade(hc, 1.15), 0); rim.position.set(0, 1.4, 0.07); rim.rotation.z = -Math.PI * 0.1; body.add(rim);
    } else {
      const hr = mesh(new THREE.SphereGeometry(0.278, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairC, 0); hr.scale.set(1, 1.04, 1); hr.position.y = 1.43; hr.rotation.x = -0.22; body.add(hr);
      const fr = mesh(new THREE.SphereGeometry(0.27, 18, 8, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.28, Math.PI * 0.14), hairC, 0); fr.position.y = 1.44; fr.rotation.x = 0.1; body.add(fr);
      if (look === 3 || look === 5){ const lh = mesh(lathe([[0.001, 0.0], [0.2, 0.02], [0.24, 0.2], [0.25, 0.45], [0.001, 0.47]], 16), hairC, 0); lh.scale.set(1, 1, 0.62); lh.position.set(0, 1.08, -0.08); body.add(lh); }
      if (look === 5){ const bun = mesh(new THREE.SphereGeometry(0.12, 14, 10), hairC, 0); bun.position.set(0, 1.69, -0.1); body.add(bun); }
    }
    if (look === 1){ const capC = pick(SHIRT, 3); const cap = mesh(new THREE.SphereGeometry(0.285, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), capC); cap.position.y = 1.47; body.add(cap);
      const brim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 18, 1, false, -Math.PI / 2, Math.PI), capC, 0); brim.scale.set(1, 1, 1.15); brim.position.set(0, 1.48, 0.12); body.add(brim);
      const btn = mesh(new THREE.SphereGeometry(0.03, 8, 6), shade(capC, 0.7), 0); btn.position.y = 1.76; body.add(btn); }
    if (opt.face){ // a real photo as the face, for the Planet crew
      const f = new THREE.Mesh(new THREE.CircleGeometry(0.235, 28), new THREE.MeshBasicMaterial({ map: opt.face })); f.position.set(0, 1.4, 0.262); body.add(f);
    } else {
      const fz = 0.248;
      [-0.092, 0.092].forEach(x => {
        const w = new THREE.Mesh(new THREE.CircleGeometry(0.046, 14), WHITE); w.position.set(x, 1.42, fz); body.add(w);
        const pu = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), PUPIL); pu.position.set(x, 1.415, fz + 0.002); body.add(pu);
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.01, 8), WHITE); hl.position.set(x + 0.011, 1.427, fz + 0.004); body.add(hl);
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.01), basic(look === 2 ? 0x2B1B12 : shade(hairC, 0.9))); br.position.set(x, 1.49, fz - 0.004); br.rotation.z = x > 0 ? -0.12 : 0.12; body.add(br);
        const ch = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), BLUSH); ch.position.set(x * 1.45, 1.35, fz - 0.012); ch.rotation.y = x > 0 ? 0.35 : -0.35; body.add(ch); });
      const nose = mesh(new THREE.SphereGeometry(0.028, 10, 8), shade(skin, 0.94), 0); nose.position.set(0, 1.37, 0.26); body.add(nose);
      const sm = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 6, 14, Math.PI), basic(0x7A2F24)); sm.position.set(0, 1.31, 0.247); sm.rotation.z = Math.PI; body.add(sm);
      if (look === 4) [-0.092, 0.092].forEach(x => { const gl = mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 16), 0x12153A, 0); gl.position.set(x, 1.42, 0.255); body.add(gl); });
      if (look === 4){ const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.01, 0.01), basic(0x12153A)); bridge.position.set(0, 1.43, 0.258); body.add(bridge); }
    }
    if (opt.logo){ // the company this person represents, printed on the shirt
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ map: opt.logo })); patch.position.set(0, 0.88, 0.25); body.add(patch); }
    // arms: sleeve, forearm, hand
    const armL = new THREE.Group(), armR = new THREE.Group();
    [armL, armR].forEach((a, i) => { a.position.set(i ? 0.3 : -0.3, 1.07, 0);
      const sh = mesh(new THREE.SphereGeometry(0.085, 12, 10), shirt, 0); a.add(sh);
      const sl = mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.26, 12), shirt, 0); sl.position.y = -0.13; a.add(sl);
      const fa = mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.24, 12), female || look === 2 ? shirt : skin, 0); fa.position.y = -0.37; a.add(fa);
      const h = mesh(new THREE.SphereGeometry(0.068, 12, 10), skin, 0); h.scale.set(0.9, 1.1, 0.8); h.position.y = -0.52; a.add(h); body.add(a); });
    p.userData = { dyn: true, body, armL, armR, legL, legR, k };
    return p;
  };
  window.NG_LOOKS = true;
})();
