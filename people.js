/* ---------- People and cars (live for everyone) ----------
   Everyone on the planet — townspeople, staff in the rooms, visitors who chose "me, my way" — gets a real
   rigged character (Quaternius, CC0) in place of the primitive body.
   Nothing about how people move changes: every builder still makes its invisible limbs (armL, elL, legL,
   knL, head…) and every pose in the game (walk, sit, type, ride, wave) still drives them. Each frame the
   limbs' rotations are copied onto the skeleton's bones, and the model's own Idle clip runs underneath for
   the breathing. The model sits inside the body group, so turns, bobs, seats and visibility carry over. */
(function people(){
  const KINDS = { male: ['casual', 'hoodie', 'worker', 'suit', 'farmer', 'adventurer'], female: ['woman', 'formal', 'beach', 'explorer'] };
  const ALL = [...KINDS.male, ...KINDS.female], SRC = {}, PENDING = [], RIGS = [];
  const loader = new THREE.GLTFLoader();
  if (!window.CHIBI) ALL.forEach(k => loader.load(`models/people/${k}.glb?v=1`, gl => { SRC[k] = gl;
    for (let i = PENDING.length - 1; i >= 0; i--) if (PENDING[i].spec.model === k){ const p = PENDING.splice(i, 1)[0]; try { attach(p.body, p.spec, p.drv); } catch (e) {} } }, undefined, () => {}));

  const TMPQ = new THREE.Quaternion(), TMPQ2 = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
  const isSkin = n => /^skin/i.test(n), isHair = n => /hair|eyebrow|moustache/i.test(n);

  function hideOld(body){ body.traverse(o => { if (o.isMesh || o.isSprite) o.visible = false; }); }
  function toonMats(root, spec){
    root.traverse(o => { if (!o.isMesh) return; o.castShadow = typeof SHADOWS !== 'undefined' && SHADOWS; o.frustumCulled = false;
      const one = m => { const n = m.name || '', c = m.color ? m.color.clone() : new THREE.Color(0xffffff);
        if (isSkin(n) && spec.skin != null) c.set(spec.skin).convertSRGBToLinear().multiplyScalar(/darker/i.test(n) ? 0.86 : 1);
        else if (/^hair/i.test(n) && spec.hair != null) c.set(spec.hair).convertSRGBToLinear();
        else if (spec.top != null && spec.topMat && spec.topMat.test(n)) c.set(spec.top);
        const t = new THREE.MeshToonMaterial({ color: c, gradientMap: grad, skinning: true }); t.name = n;
        if (spec.hijab && /^hair/i.test(n)) t.visible = false;
        return t; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  }
  // GLTFLoader drops the dots from node names ("UpperArm.L" arrives as "UpperArmL")
  const bone = (root, n) => { const k = n.replace(/\./g, ''); let b = null; root.traverse(o => { if (!b && o.isBone && (o.name === n || o.name === k)) b = o; }); return b; };

  /* the hijab and other things worn on the head ride on the Head bone */
  function headWear(clone, head, spec, unit){
    const g = new THREE.Group(), r = unit * 1.02;
    if (spec.hijab){ const col = spec.scarf ?? 0x2E6BA9;
      const wrap = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 18, Math.PI * 0.66, Math.PI * 1.68, 0, Math.PI * 0.82), toon(col)); wrap.scale.set(1, 1.08, 1.02); wrap.position.y = r * 0.9; g.add(wrap);
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 1.25, r * 1.1, 22, 1, true), toon(col)); drape.material.side = THREE.DoubleSide; drape.position.y = -r * 0.05; drape.scale.z = 0.9; g.add(drape);
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, r * 0.07, 8, 26, Math.PI * 1.2), toon(new THREE.Color(col).multiplyScalar(0.82).getHex()));
      band.rotation.set(-0.12, 0, Math.PI * 1.4); band.position.set(0, r * 0.95, r * 0.06); g.add(band); }
    if (spec.face){ const f = new THREE.Mesh(new THREE.CircleGeometry(r * 0.78, 26), new THREE.MeshBasicMaterial({ map: spec.face })); f.position.set(0, r * 0.85, r * 1.02); g.add(f); }
    if (!g.children.length) return;
    // build it in the model's space at the head, then hand it to the bone keeping where it is
    clone.updateMatrixWorld(true); head.getWorldPosition(V); g.position.copy(clone.worldToLocal(V.clone()));
    g.scale.setScalar(1); clone.add(g); g.updateMatrixWorld(true); head.attach(g);
  }
  function chestPatch(clone, chest, spec, unit){
    if (!spec.logo || !chest) return;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(unit * 1.2, unit * 1.2), new THREE.MeshBasicMaterial({ map: spec.logo, transparent: true }));
    clone.updateMatrixWorld(true); chest.getWorldPosition(V); p.position.copy(clone.worldToLocal(V.clone())); p.position.z += unit * 1.05; p.position.y += unit * 0.1;
    clone.add(p); p.updateMatrixWorld(true); chest.attach(p);
  }

  /* put the model into a body built by one of the old builders */
  function attach(body, spec, drv){
    const gl = SRC[spec.model]; if (!gl){ PENDING.push({ body, spec, drv }); return; }
    const clone = THREE.SkeletonUtils.clone(gl.scene); toonMats(clone, spec);
    const cont = new THREE.Group(); cont.add(clone); cont.userData.dyn = true; body.add(cont);
    // size: the base of the head where the builder put its neck
    const head = bone(clone, 'Head'), chest = bone(clone, 'Chest') || bone(clone, 'Torso');
    const mixer = new THREE.AnimationMixer(clone), idle = gl.animations.find(a => /Idle$/.test(a.name));
    if (idle){ const a = mixer.clipAction(idle); a.play(); mixer.update(0); }
    cont.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(cont.matrixWorld).invert();
    const hy = head.getWorldPosition(V).applyMatrix4(inv).y; clone.scale.multiplyScalar(spec.neckY / hy);
    cont.updateMatrixWorld(true); inv.copy(cont.matrixWorld).invert();
    const unit = spec.neckY * 0.115;
    // pair each invisible limb with the bone on the same side (the builders' "L" limbs sit at -x)
    const side = n => { const b = bone(clone, n); return b ? Math.sign(b.getWorldPosition(V).applyMatrix4(inv).x) : 0; };
    const sideL = side('UpperArm.L') < 0 ? 'L' : 'R', sideR = sideL === 'L' ? 'R' : 'L';
    const contQ = cont.getWorldQuaternion(new THREE.Quaternion()).invert();
    const map = [];
    const add = (bn, chain) => { const b = bone(clone, bn); if (!b || chain.some(k => !k)) return;
      map.push({ b, chain, w0: contQ.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())) }); };
    add(`UpperArm.${sideL}`, [drv.armL]); add(`LowerArm.${sideL}`, [drv.armL, drv.elL || drv.armL]);
    add(`UpperArm.${sideR}`, [drv.armR]); add(`LowerArm.${sideR}`, [drv.armR, drv.elR || drv.armR]);
    add(`UpperLeg.${sideL}`, [drv.legL]); add(`LowerLeg.${sideL}`, [drv.legL, drv.knL || drv.legL]);
    add(`UpperLeg.${sideR}`, [drv.legR]); add(`LowerLeg.${sideR}`, [drv.legR, drv.knR || drv.legR]);
    if (drv.head) add('Head', [drv.head]);
    // a lower limb with no joint of its own follows its upper limb only once
    map.forEach(m => { if (m.chain[0] === m.chain[1]) m.chain = [m.chain[0]]; });
    // the feet hang off the root (an IK rig), so carry each one at the end of its shin as in the rest pose
    const follow = [];
    ['L', 'R'].forEach(sd => { const f = bone(clone, `Foot.${sd}`), lo = bone(clone, `LowerLeg.${sd}`);
      if (f && lo && f.parent !== lo) follow.push({ f, lo, rel: new THREE.Matrix4().copy(lo.matrixWorld).invert().multiply(f.matrixWorld) }); });
    headWear(clone, head, spec, unit); chestPatch(clone, chest, spec, unit);
    RIGS.push({ cont, clone, mixer, map, follow, skip: 0, acc: 0 });
    mixer.update(Math.random() * 2);
  }

  function visibleUp(o){ for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  const D = new THREE.Quaternion();
  function pose(r){
    r.cont.getWorldQuaternion(TMPQ);
    for (const m of r.map){
      D.identity(); for (const k of m.chain) D.multiply(k.quaternion);
      TMPQ2.copy(TMPQ).multiply(D).multiply(m.w0);                      // where the bone must point, in the world
      m.b.parent.getWorldQuaternion(D); m.b.quaternion.copy(D.invert().multiply(TMPQ2));
      m.b.updateMatrixWorld(true);
    }
    for (const t of r.follow){
      M4.copy(t.lo.matrixWorld).multiply(t.rel); M4b.copy(t.f.parent.matrixWorld).invert().multiply(M4);
      M4b.decompose(t.f.position, t.f.quaternion, t.f.scale); t.f.updateMatrixWorld(true);
    }
  }
  const M4 = new THREE.Matrix4(), M4b = new THREE.Matrix4();
  let last = 0;
  function tick(cam){
    const now = performance.now(); if (now - last < 4) return; const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now;
    const cp = cam && cam.isCamera ? cam.getWorldPosition(V2) : null;
    for (let i = RIGS.length - 1; i >= 0; i--){ const r = RIGS[i];
      if (!r.cont.parent){ continue; }
      if (!visibleUp(r.cont)) continue;
      const dist = cp ? r.cont.getWorldPosition(V).distanceTo(cp) : 0; if (dist > 70) continue;
      r.acc = (r.acc || 0) + dt; if (dist > 28 && ++r.skip % 3) continue;   // far away: every third frame is plenty
      r.mixer.update(r.acc); r.acc = 0; r.clone.updateMatrixWorld(true); pose(r);
    }
  }
  const _render = renderer.render.bind(renderer);
  renderer.render = function(s, c){ try { tick(c); } catch (e) {} return _render(s, c); };

  /* ---- what each builder asks for ---- */
  const pickOf = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];
  // townspeople: person(k, opt) — looks 2 (hijab), 3 and 5 (long hair, bun) are women
  if (typeof person === 'function'){ const _p = person;
    person = function(k, opt = {}){
      const p = _p(k, opt), u = p.userData, look = opt.look ?? (k % 6), female = look === 2 || look === 3 || look === 5;
      try { hideOld(u.body);
        const spec = { model: pickOf(female ? KINDS.female : KINDS.male, k * 3 + (opt.face ? 1 : 0)), neckY: 1.2, hijab: look === 2,
          skin: pickOf(typeof SKIN !== 'undefined' ? SKIN : [0xF1C9A5], k * 7 + 1), hair: pickOf(typeof HAIR !== 'undefined' ? HAIR : [0x2B1B12], k * 7 + 2),
          scarf: pickOf([0x2E6BA9, 0x8E6BC2, 0xE9A0B8, 0x3E8E7E, 0x12153A, 0xF2C94C], k * 7 + 5), face: opt.face, logo: opt.logo };
        if (window.CHIBI){ const sh = opt.shirt ?? pickOf(typeof SHIRT !== 'undefined' ? SHIRT : [0x2E6BA9], k * 7);
          const LOOKS = ['short', 'cap', 'hijab', 'long', 'glasses', 'bun'];
          CHIBI.build(u.body, { female, hijab: look === 2, look: LOOKS[look] || 'short', skin: spec.skin, hair: spec.hair, scarf: spec.scarf, face: opt.face, logo: opt.logo,
            shirt: sh, pants: pickOf([0x23284D, 0x3A3F55, 0x5B4636, 0x2E3557, 0x6B7A8F], k * 5 + 3), shoes: pickOf([0x2B2F3A, 0xF4F7FC, 0x6B4227, 0xE76F51], k * 3 + 1),
            skirt: female && look !== 2 && k % 3 === 0, dress: look === 2 && k % 2 === 0, longSleeve: look === 2 || k % 4 === 1, top: ['tee', 'hoodie', 'tee', 'jacket', 'suit', 'tee'][(k * 5 + 2) % 6],
            capC: pickOf([0x2E6BA9, 0xE76F51, 0x12153A, 0xF2C94C], k) }, u); }
        else attach(u.body, spec, u);
      } catch (e) {}
      return p; }; }

  // visitors who chose a person, and the staff in the rooms: buildHuman(o, out)
  if (typeof buildHuman === 'function'){ const _bh = buildHuman;
    buildHuman = function(o, out){
      const ret = _bh(o, out), drv = out || {};
      if (!out){ drv.armL = ret.armL; drv.armR = ret.armR; drv.legL = ret.legL; drv.legR = ret.legR; drv.head = ret.head; }
      try { hideOld(ret.body);
        const hijab = o.hair === 6 || o.hair === 7, female = hijab || [2, 3, 4].includes(o.hair);
        const byTop = female ? ['woman', 'beach', 'explorer', 'formal', 'formal', 'woman'] : ['casual', 'hoodie', 'adventurer', 'casual', 'suit', 'worker'];
        const spec = { model: byTop[o.top] || (female ? 'woman' : 'casual'), neckY: 1.3, hijab,
          skin: AV_SKIN[o.skin], hair: AV_HAIRC[o.hairC], scarf: AV_CLOTH[o.scarf] };
        if (window.CHIBI){ const TOPS = ['tee', 'hoodie', 'jacket', 'tee', 'suit', 'tee'], LK = { 0: 'short', 1: 'short', 2: 'long', 3: 'bun', 4: 'long', 5: 'short' };
          CHIBI.build(ret.body, { female, hijab, look: hijab ? 'hijab' : (LK[o.hair] || 'short'), skin: AV_SKIN[o.skin], hair: AV_HAIRC[o.hairC], scarf: AV_CLOTH[o.scarf],
            shirt: o.topHex ?? AV_CLOTH[o.topC], pants: o.pantsHex ?? AV_CLOTH[o.pants], shoes: AV_CLOTH[o.shoes], dress: o.top === 3, longSleeve: o.top !== 0 && o.top !== 5, top: TOPS[o.top] || 'tee' }, drv); }
        else attach(ret.body, spec, drv);
      } catch (e) {}
      return ret; }; }

  window.NG_PEOPLE = { RIGS, SRC, KINDS };
})();

(function cars(){
  /* cars: Quaternius' set (CC0), one model per car picked from its colour; the paint takes the car's colour
     (the taxi and the police car keep theirs), the model's own wheels are the ones that spin */
  const WAITING = [], CARS = ['sedan', 'hatch', 'sport', 'suv', 'sport2', 'taxi', 'police'], CSRC = {};
  const cload = Promise.all(CARS.map(k => new Promise(res => { try { new THREE.GLTFLoader().load(`models/cars/${k}.glb?v=1`, gl => { CSRC[k] = gl.scene; centreWheels(gl.scene); res(); upgradeCars(); }, undefined, () => res()); } catch (e) { res(); } })));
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
    modernCarModel = function(col, stripeC){ const g = _mc(col, stripeC); if (!swapCar(g, col)) WAITING.push({ g, col }); return g; }; }
  function swapCar(g, col){ try { const m = carModel(col); if (!m) return false; g.children.slice().forEach(o => g.remove(o)); g.add(m); return true; } catch (e) { return true; } }
  function upgradeCars(){ for (let i = WAITING.length - 1; i >= 0; i--) if (swapCar(WAITING[i].g, WAITING[i].col)) WAITING.splice(i, 1); }
})();

