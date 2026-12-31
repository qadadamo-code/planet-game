/* ---------- Planet people: hand-built chibi characters ----------
   Everyone on the planet (townspeople, the staff in the rooms, visitors who chose a person) is drawn in
   the same family as the astronaut: a big round head, a soft rounded body, sleeves that end in a real
   hand with a thumb, knees, chunky shoes, toon shading. About the astronaut's height, so the two stand
   together without one towering over the other.
   The old builders still make the invisible limbs (armL, elL, legL, knL, head) and every pose in the
   game drives them; each frame their rotations are copied onto the joints here. Loaded before people.js,
   which hands each body to CHIBI.build when it's on. */
(function chibi(){
  const on = !/[?&]chibi=0/.test(location.search);
  if (!on) return;
  const SH = () => typeof SHADOWS !== 'undefined' && SHADOWS;
  const GEO = {};
  const g = (key, make) => GEO[key] || (GEO[key] = make());
  const sphG = (r, ws = 16, hs = 12) => g(`s${r}|${ws}`, () => new THREE.SphereGeometry(r, ws, hs));
  const M = (geo, col, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, toon(col)); m.position.set(x, y, z); m.castShadow = SH(); par.add(m); return m; };
  const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  // a rounded limb hanging down from its joint: a tapered tube with a ball at each end
  function limb(par, r1, r2, len, col, capTop = true){
    const k = `c${r1}|${r2}|${len}`;
    M(g(k, () => new THREE.CylinderGeometry(r1, r2, len, 14, 1, true)), col, par, 0, -len / 2, 0);
    if (capTop) M(sphG(r1, 14, 10), col, par);
    M(sphG(r2, 14, 10), col, par, 0, -len, 0);
  }
  function hand(par, y, skin, sd){
    const h = M(sphG(0.062, 14, 10), skin, par, 0, y, 0.01); h.scale.set(0.95, 1.15, 0.8);
    const th = M(sphG(0.026, 10, 8), skin, par, sd * -0.035, y + 0.02, 0.045); th.scale.set(1, 1.4, 1);
  }

  const LIST = [];
  function build(body, s, drv){
    const root = new THREE.Group(); root.name = 'chibi'; body.add(root);
    const hipY = drv.legL.position.y, hipX = Math.abs(drv.legL.position.x) || 0.11;
    const shY = drv.armL.position.y, shX = Math.abs(drv.armL.position.x) || 0.28;
    const sc = shY / 1.1, R = 0.315 * sc * (s.female ? 0.98 : 1);
    const shirt = s.shirt, pants = s.dress ? s.shirt : s.pants, skin = s.skin, shoes = s.shoes ?? 0x2B2F3A;
    const joints = [];
    const J = (src, x, y, z = 0) => { const j = new THREE.Group(); j.position.set(x, y, z); root.add(j); if (src) joints.push([src, j]); return j; };

    /* legs: hip → knee → shoe */
    const thigh = hipY * 0.48, shin = hipY * 0.52 - 0.1;
    [[-1, drv.legL, drv.knL], [1, drv.legR, drv.knR]].forEach(([sd, L, K]) => {
      const hp = J(L, sd * Math.min(hipX, 0.12), hipY);
      limb(hp, 0.088, 0.078, thigh, pants);
      const kn = new THREE.Group(); kn.position.y = -thigh; hp.add(kn); if (K && K !== L) joints.push([K, kn]);
      limb(kn, 0.078, 0.07, shin, s.dress ? skin : pants, false);
      const shoe = M(sphG(0.1, 16, 10), shoes, kn, 0, -shin - 0.035, 0.045); shoe.scale.set(0.9, 0.62, 1.45);
      const sole = M(g('sole', () => new THREE.BoxGeometry(0.17, 0.03, 0.27)), 0xF4F7FC, kn, 0, -shin - 0.085, 0.05);
    });

    /* body: hips in the trousers' colour, a soft rounded torso, the shirt's details */
    const torsoH = shY - hipY + 0.06, tr = Math.max(0.19, shX - 0.07);
    const hips = M(sphG(0.2, 18, 12), pants, root, 0, hipY - 0.02, 0); hips.scale.set(tr / 0.2 * 0.84, 0.55, 0.64);
    if (!s.dress){ const belt = M(g(`bt${tr.toFixed(2)}`, () => new THREE.TorusGeometry(tr * 0.86, 0.03, 8, 24)), shade(pants, 0.7), root, 0, hipY + 0.07, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.78; }
    const torso = M(g(`t${torsoH.toFixed(2)}|${tr.toFixed(2)}`, () => new THREE.CylinderGeometry(tr * 0.92, tr * 0.84, torsoH, 20)), shirt, root, 0, hipY + torsoH / 2 + 0.02, 0); torso.scale.z = 0.76;
    const chest = M(sphG(tr, 20, 12), shirt, root, 0, shY - 0.02, 0); chest.scale.set(1, 0.42, 0.76);
    if (s.dress){ const sk = M(g(`dr${hipY.toFixed(2)}`, () => new THREE.CylinderGeometry(tr * 0.9, tr * 1.6, hipY * 0.95, 22, 1, true)), shirt, root, 0, hipY * 0.6, 0); sk.material.side = THREE.DoubleSide; sk.scale.z = 0.85; }
    else if (s.skirt){ const sk = M(g(`sk${hipY.toFixed(2)}`, () => new THREE.CylinderGeometry(tr * 0.92, tr * 1.35, hipY * 0.42, 20, 1, true)), pants, root, 0, hipY - hipY * 0.12, 0); sk.material.side = THREE.DoubleSide; sk.scale.z = 0.85; }
    const fz = tr * 0.76 * 0.9 + 0.012;
    const top = s.female && s.top === 'suit' ? 'jacket' : s.top;
    if (top === 'suit'){ M(g('col', () => new THREE.BoxGeometry(0.11, 0.12, 0.02)), 0xF4F7FC, root, 0, shY - 0.05, fz - 0.005);
      M(g('tie', () => new THREE.BoxGeometry(0.045, 0.22, 0.02)), 0xC0392B, root, 0, shY - 0.17, fz + 0.004); }
    else if (top === 'hoodie'){ const hood = M(g('hood', () => new THREE.TorusGeometry(0.13, 0.055, 8, 18)), shirt, root, 0, shY + 0.03, -0.06); hood.rotation.x = Math.PI / 2 - 0.35;
      M(g('pk', () => new THREE.BoxGeometry(0.22, 0.09, 0.02)), shade(shirt, 0.86), root, 0, hipY + 0.14, fz - 0.01); }
    else if (top === 'jacket'){ M(g('tee', () => new THREE.BoxGeometry(0.12, 0.3, 0.02)), 0xF4F7FC, root, 0, shY - 0.17, fz - 0.005); }
    else { const n = M(g('neck', () => new THREE.TorusGeometry(0.07, 0.016, 6, 16)), shade(shirt, 0.85), root, 0, shY + 0.03, 0.02); n.rotation.x = Math.PI / 2; }
    if (s.logo){ const p = new THREE.Mesh(g('logo', () => new THREE.PlaneGeometry(0.2, 0.2)), new THREE.MeshBasicMaterial({ map: s.logo, transparent: true }));
      p.position.set(top === 'suit' ? 0.09 : 0, shY - 0.2, fz + 0.012); if (top === 'suit') p.scale.setScalar(0.55); root.add(p); }

    /* arms: shoulder → elbow → hand, the sleeve stopping where the shirt does */
    const up = 0.27 * sc, fore = 0.22 * sc, long = s.longSleeve;
    [[-1, drv.armL, drv.elL], [1, drv.armR, drv.elR]].forEach(([sd, A, E]) => {
      const sh = J(A, sd * shX, shY - 0.03);
      if (!A) sh.rotation.z = sd * 0.12;
      M(sphG(0.075, 14, 10), shirt, sh);
      limb(sh, 0.072, 0.062, up * (long ? 1 : 0.55), shirt, false);
      if (!long) limb(sh, 0.058, 0.056, up, skin, false);
      const el = new THREE.Group(); el.position.y = -up; sh.add(el); if (E && E !== A) joints.push([E, el]); else el.rotation.x = -0.12;
      limb(el, 0.058, 0.05, fore, long ? shirt : skin);
      if (long){ const cuff = M(g('cuff', () => new THREE.CylinderGeometry(0.056, 0.056, 0.035, 12)), shade(shirt, 0.82), el, 0, -fore + 0.01, 0); }
      hand(el, -fore - 0.06, skin, sd);
    });

    /* head: a neck pivot with a big round head, a friendly face and the hair or hijab */
    const neck = M(g('nk', () => new THREE.CylinderGeometry(0.06, 0.068, 0.12, 12)), skin, root, 0, shY + 0.06, 0);
    const hd = J(drv.head && drv.head !== drv.body ? drv.head : null, 0, shY + 0.1);
    const cy = R * 0.98;
    const skull = M(sphG(R, 28, 20), skin, hd, 0, cy, 0); skull.scale.set(1.04, 0.97, 0.98);
    const jaw = M(sphG(R * 0.82, 20, 14), skin, hd, 0, cy - R * 0.22, R * 0.1); jaw.scale.set(1.12, 0.82, 0.92);
    if (!s.hijab) [-1, 1].forEach(sd => { const e = M(sphG(R * 0.18, 10, 8), skin, hd, sd * R * 1.0, cy - R * 0.02, -R * 0.02); e.scale.set(0.55, 1, 0.8); });
    const front = R * 0.93;
    if (s.face){ const f = new THREE.Mesh(g(`fc${R.toFixed(3)}`, () => new THREE.CircleGeometry(R * 0.74, 28)), new THREE.MeshBasicMaterial({ map: s.face }));
      f.position.set(0, cy - R * 0.05, front + 0.025); hd.add(f); }
    else {
      const eyeM = new THREE.MeshBasicMaterial({ color: 0x1A1422 }), white = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
      [-1, 1].forEach(sd => { const ex = sd * R * 0.36, ey = cy - R * 0.02;
        const e = new THREE.Mesh(sphG(R * 0.15, 14, 10), eyeM); e.position.set(ex, ey, front - R * 0.08); e.scale.set(0.82, 1.3, 0.5); hd.add(e);
        const sh = new THREE.Mesh(sphG(R * 0.05, 8, 6), white); sh.position.set(ex - sd * 0 - R * 0.04, ey + R * 0.08, front - R * 0.0); hd.add(sh);
        const br = M(g(`br${R.toFixed(3)}`, () => new THREE.BoxGeometry(R * 0.26, R * 0.05, R * 0.05)), s.hijab ? 0x3B2416 : shade(s.hair, 0.85), hd, ex, ey + R * 0.3, front - R * 0.1); br.rotation.z = -sd * (s.female ? 0.18 : 0.08);
        if (s.female){ const l = M(g(`ls${R.toFixed(3)}`, () => new THREE.BoxGeometry(R * 0.08, R * 0.03, R * 0.03)), 0x1A1422, hd, ex + sd * R * 0.13, ey + R * 0.15, front - R * 0.1); l.rotation.z = sd * 0.6; }
        const bl = new THREE.Mesh(g(`bl${R.toFixed(3)}`, () => new THREE.CircleGeometry(R * 0.12, 14)), new THREE.MeshBasicMaterial({ color: 0xF08A8A, transparent: true, opacity: 0.42, depthWrite: false }));
        bl.position.set(sd * R * 0.56, cy - R * 0.3, front - R * 0.22); bl.rotation.y = sd * 0.55; hd.add(bl); });
      M(sphG(R * 0.07, 8, 6), shade(skin, 0.9), hd, 0, cy - R * 0.2, front + R * 0.02);
      const sm = new THREE.Mesh(g(`sm${R.toFixed(3)}`, () => new THREE.TorusGeometry(R * 0.12, R * 0.028, 6, 14, Math.PI)), new THREE.MeshBasicMaterial({ color: 0x7A2C24 }));
      sm.position.set(0, cy - R * 0.36, front - R * 0.07); sm.rotation.z = Math.PI; hd.add(sm);
    }
    const hc = s.hair;
    const capH = (r, th, tilt, y = cy + R * 0.04) => { const m = M(new THREE.SphereGeometry(r, 26, 16, 0, Math.PI * 2, 0, Math.PI * th), hc, hd, 0, y, -R * 0.03); m.rotation.x = tilt; return m; };
    if (s.hijab){
      const col = s.scarf ?? 0x2E6BA9;
      const wrap = M(new THREE.SphereGeometry(R * 1.1, 28, 18, Math.PI * 0.66, Math.PI * 1.68, 0, Math.PI * 0.84), col, hd, 0, cy, -R * 0.02); wrap.scale.set(1.02, 1.04, 1);
      const band = M(new THREE.TorusGeometry(R * 0.98, R * 0.08, 8, 26, Math.PI * 1.15), shade(col, 0.84), hd, 0, cy + R * 0.08, R * 0.05); band.rotation.set(-0.15, 0, Math.PI * 1.425);
      const drape = M(g(`dp${R.toFixed(3)}`, () => new THREE.CylinderGeometry(R * 0.78, R * 1.3, R * 1.1, 24, 1, true)), col, root, 0, shY + 0.02, -0.01); drape.material.side = THREE.DoubleSide; drape.scale.z = 0.86;
    } else {
      capH(R * 1.07, 0.5, -0.42, cy + R * 0.03);
      // the back and sides of the head, down to the nape
      const nape = M(g(`np${R.toFixed(3)}`, () => new THREE.SphereGeometry(R * 1.065, 26, 16, Math.PI * 0.92, Math.PI * 1.16, 0, Math.PI * (s.female ? 0.7 : 0.62))), hc, hd, 0, cy + R * 0.02, -R * 0.02);
      if (s.look === 'long' || s.look === 'bun'){
        const back = M(sphG(R * 1.02, 22, 14), hc, hd, 0, cy - R * 0.38, -R * 0.32); back.scale.set(1.02, 1.25, 0.62);
        if (s.look === 'long') [-1, 1].forEach(sd => { const lk = M(sphG(R * 0.32, 12, 10), hc, hd, sd * R * 0.86, cy - R * 0.5, R * 0.1); lk.scale.set(0.6, 1.9, 0.7); });
        if (s.look === 'bun'){ M(sphG(R * 0.36, 14, 10), hc, hd, 0, cy + R * 0.95, -R * 0.45); }
      }
      const fr = M(sphG(R * 0.55, 14, 10), hc, hd, R * 0.2, cy + R * 0.74, R * 0.5); fr.scale.set(1.35, 0.42, 0.62); fr.rotation.z = -0.35;
      if (s.look === 'cap'){ const cp = M(new THREE.SphereGeometry(R * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), s.capC ?? 0x2E6BA9, hd, 0, cy + R * 0.1, 0); cp.rotation.x = -0.15;
        const brim = M(g(`bm${R.toFixed(3)}`, () => new THREE.CylinderGeometry(R * 0.62, R * 0.62, R * 0.06, 20, 1, false, -Math.PI / 2, Math.PI)), s.capC ?? 0x2E6BA9, hd, 0, cy + R * 0.42, R * 0.72); brim.scale.z = 1.1; }
      if (s.look === 'glasses' && !s.face) [-1, 1].forEach(sd => { const ring = M(g(`gl${R.toFixed(3)}`, () => new THREE.TorusGeometry(R * 0.2, R * 0.035, 6, 16)), 0x12153A, hd, sd * R * 0.36, cy - R * 0.02, front + R * 0.02); });
    }
    LIST.push({ root, joints });
    return root;
  }

  /* copy the invisible limbs onto the joints just before each frame is drawn */
  function visibleUp(o){ for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  function tick(){
    for (let i = LIST.length - 1; i >= 0; i--){ const c = LIST[i];
      if (!c.root.parent){ continue; }
      if (!visibleUp(c.root)) continue;
      for (const [src, j] of c.joints) j.quaternion.copy(src.quaternion);
    }
  }
  const _render = renderer.render.bind(renderer);
  renderer.render = function(sc, cam){ try { tick(); } catch (e) {} return _render(sc, cam); };
  // drop people that left the scene for good, now and then
  setInterval(() => { for (let i = LIST.length - 1; i >= 0; i--){ let o = LIST[i].root; while (o.parent) o = o.parent; if (o !== scene && !(typeof iG !== 'undefined' && o === iG) && !(typeof oGroup !== 'undefined' && o === oGroup)) LIST.splice(i, 1); } }, 60000);

  window.CHIBI = { build, LIST };
})();
