/* ---------- Room art: designed boards instead of placeholder blocks ----------
   Every poster, chart and board on the room walls is drawn here at print quality: a real layout with a
   headline, a supporting line, a grid, labelled data and the Planet mark — the kind of wall a studio
   would actually hang. Loaded after interiors.js; it replaces textTex / chartTex / whiteboard and dresses
   the strategy room (positioning map, persona card, strategy board). */
(function decor(){
  if (typeof canvasTex !== 'function') return;
  const AR = () => lang === 'ar', tt = l => typeof l === 'string' ? l : t(l);
  const FONT = 'IBM Plex Sans Arabic, sans-serif';
  const hiTex = (w, h, draw) => { const tx = canvasTex(w, h, draw); tx.anisotropy = 8; return tx; };
  const rr = (x, X, Y, W, H, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); };
  const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
  const fit = (x, s, max, size, weight = 700) => { let f = size; x.font = `${weight} ${f}px ${FONT}`; while (f > 12 && x.measureText(s).width > max){ f -= 2; x.font = `${weight} ${f}px ${FONT}`; } return f; };
  const mark = (x, X, Y, col = '#F4F7FC', s = 1) => { // the Planet wordmark: a ring with a dot and the name
    x.save(); x.translate(X, Y); x.scale(s, s); x.strokeStyle = col; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 14, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#5FA0E6'; x.beginPath(); x.arc(9, 9, 5, 0, Math.PI * 2); x.fill();
    x.fillStyle = col; x.font = `800 22px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.direction = 'ltr'; x.fillText('Planet', 24, 1); x.restore(); };
  const repaint = (paint) => { paint(); if (typeof langHooks !== 'undefined') langHooks.push(paint); };

  /* posters: headline + line, on a colour field with a soft shape, a grid of dots and the mark */
  textTex = function(lines, { w = 512, h = 256, bg = '#12153A', fg = '#F4F7FC', accent = '#F2C94C' } = {}){
    const W = 1024, H = Math.round(1024 * h / w);
    return hiTex(W, H, (x, W, H, done) => repaint(() => {
      const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, shade(bg, 1.12)); g.addColorStop(1, shade(bg, 0.82)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalAlpha = 0.14; x.fillStyle = accent; x.beginPath(); x.arc(AR() ? W * 0.08 : W * 0.92, H * 0.1, H * 0.62, 0, Math.PI * 2); x.fill();
      x.globalAlpha = 0.18; x.fillStyle = fg; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++){ x.beginPath(); x.arc((AR() ? 40 : W - 150) + i * 20, H - 110 + j * 20, 2.4, 0, 7); x.fill(); }
      x.globalAlpha = 1;
      const ls = lines.map(tt), pad = 64, right = AR();
      if (H / W < 0.36){ // a narrow sign: just the words, centred, with the accent rule under them
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = right ? 'rtl' : 'ltr';
        ls.forEach((l, i) => { const f = fit(x, l, W - 80, i ? H * 0.22 : H * (ls.length > 1 ? 0.36 : 0.5), i ? 500 : 800); x.fillStyle = i ? shade(fg, 0.85) : fg;
          x.fillText(l, W / 2, H / 2 + (i - (ls.length - 1) / 2) * H * 0.38); });
        x.fillStyle = accent; x.fillRect(W / 2 - 50, H - 22, 100, 7); done(); return; }
      x.textBaseline = 'alphabetic'; x.direction = right ? 'rtl' : 'ltr'; x.textAlign = right ? 'right' : 'left'; const X0 = right ? W - pad : pad;
      x.fillStyle = accent; x.fillRect(right ? W - pad - 70 : pad, pad - 10, 70, 8);
      let y = pad + 40;
      ls.forEach((l, i) => { if (!i){ const f = fit(x, l, W - pad * 2, Math.min(96, H * 0.28), 800); x.fillStyle = fg; y += f * 0.9; x.fillText(l, X0, y); y += f * 0.35; }
        else { const f = fit(x, l, W - pad * 2, Math.min(46, H * 0.13), 500); x.fillStyle = shade(fg, 0.85); x.globalAlpha = 0.9; y += f * 1.2; x.fillText(l, X0, y); x.globalAlpha = 1; } });
      mark(x, right ? W - pad - 110 : pad + 16, H - pad + 6, fg, 1.1); done(); }));
  };

  /* a results dashboard: KPI, gridlines with values, a filled trend line over monthly bars */
  chartTex = function(title){
    return hiTex(1024, 600, (x, W, H, done) => repaint(() => {
      x.fillStyle = '#0E1330'; x.fillRect(0, 0, W, H); rr(x, 24, 24, W - 48, H - 48, 26); x.fillStyle = '#161C44'; x.fill();
      const right = AR(); x.direction = right ? 'rtl' : 'ltr'; x.textAlign = right ? 'right' : 'left'; x.textBaseline = 'alphabetic';
      const XL = right ? W - 64 : 64;
      x.fillStyle = '#F4F7FC'; fit(x, String(title), 560, 44, 800); x.fillText(String(title), XL, 92);
      x.fillStyle = '#8FA0C8'; x.font = `500 24px ${FONT}`; x.fillText(right ? 'آخر ٧ شهور' : 'Last 7 months', XL, 128);
      // KPI chip
      x.textAlign = right ? 'left' : 'right'; const XR = right ? 64 : W - 64;
      x.fillStyle = '#2EA87A'; x.font = `800 58px ${FONT}`; x.direction = 'ltr'; x.textAlign = right ? 'left' : 'right'; x.fillText(/%/.test(title) ? '' : '+38%', XR, 100); x.direction = right ? 'rtl' : 'ltr';
      x.fillStyle = '#8FA0C8'; x.font = `500 22px ${FONT}`; x.fillText(right ? 'نمو الوصول' : 'reach growth', XR, 130);
      // plot
      const px0 = 110, px1 = W - 70, py0 = 170, py1 = H - 90, v = [32, 41, 38, 55, 63, 74, 92], mx = 100;
      x.strokeStyle = 'rgba(143,160,200,.18)'; x.lineWidth = 2; x.fillStyle = '#8FA0C8'; x.font = `500 20px ${FONT}`; x.textAlign = 'right'; x.direction = 'ltr';
      for (let k = 0; k <= 4; k++){ const y = py1 - (py1 - py0) * k / 4; x.beginPath(); x.moveTo(px0, y); x.lineTo(px1, y); x.stroke(); x.fillText(String(k * 25) + 'k', px0 - 14, y + 7); }
      const step = (px1 - px0) / v.length, months = right ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
      x.textAlign = 'center';
      v.forEach((val, i) => { const bx = px0 + step * i + step * 0.22, bw = step * 0.56, bh = (py1 - py0) * val / mx * 0.55;
        const gb = x.createLinearGradient(0, py1 - bh, 0, py1); gb.addColorStop(0, '#5FA0E6'); gb.addColorStop(1, '#2E6BA9'); x.fillStyle = gb; rr(x, bx, py1 - bh, bw, bh, 8); x.fill();
        x.fillStyle = '#8FA0C8'; x.fillText(months[i], bx + bw / 2, py1 + 34); });
      const pts = v.map((val, i) => [px0 + step * i + step / 2, py1 - (py1 - py0) * val / mx]);
      const ga = x.createLinearGradient(0, py0, 0, py1); ga.addColorStop(0, 'rgba(242,201,76,.35)'); ga.addColorStop(1, 'rgba(242,201,76,0)');
      x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineTo(pts[pts.length - 1][0], py1); x.lineTo(pts[0][0], py1); x.closePath(); x.fillStyle = ga; x.fill();
      x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.strokeStyle = '#F2C94C'; x.lineWidth = 6; x.lineJoin = 'round'; x.stroke();
      pts.forEach(([a, b]) => { x.fillStyle = '#161C44'; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.fillStyle = '#F2C94C'; x.beginPath(); x.arc(a, b, 5.5, 0, 7); x.fill(); });
      done(); }));
  };

  /* a working strategy wall: marker headings, sticky notes with real words, an arrow and a circled idea */
  const NOTES = [
    [L('Audience', 'الجمهور'), L('Young families, Cairo', 'عائلات شابة، القاهرة')], [L('Insight', 'الفكرة'), L('They want proof', 'عايزين دليل')],
    [L('Promise', 'الوعد'), L('Quality you can see', 'جودة باينة')], [L('Tone', 'النبرة'), L('Warm · smart · direct', 'دافية · ذكية · مباشرة')],
    [L('Channels', 'القنوات'), L('Reels · Stories · Ads', 'ريلز · ستوري · إعلانات')], [L('Proof', 'الدليل'), L('Reviews + results', 'آراء + أرقام')],
    [L('Rivals', 'المنافسين'), L('Loud, cheap, same', 'دوشة، رخيص، شبه بعض')], [L('Goal', 'الهدف'), L('+30% leads in Q2', '+٣٠٪ عملاء محتملين')]];
  whiteboard = function(where, a, notes = true){
    const tx = hiTex(1024, 600, (x, W, H, done) => repaint(() => {
      x.fillStyle = '#FBFBF7'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.025)'; for (let i = 0; i < 40; i++) x.fillRect(0, i * 15, W, 1);
      const right = AR(); x.direction = right ? 'rtl' : 'ltr';
      x.fillStyle = '#2E3557'; x.textAlign = right ? 'right' : 'left'; x.font = `italic 700 42px ${FONT}`; x.fillText(right ? 'استراتيجية العلامة — ٢٠٢٧' : 'Brand strategy — 2027', right ? W - 40 : 40, 62);
      x.strokeStyle = '#2E6BA9'; x.lineWidth = 4; x.beginPath(); x.moveTo(right ? W - 40 : 40, 76); x.lineTo(right ? W - 420 : 420, 80); x.stroke();
      if (notes){ const cols = ['#FFE58A', '#F9C6D6', '#BFD8F6', '#C9F0D2'];
        NOTES.forEach(([h, b], i) => { const c = i % 4, r = Math.floor(i / 4), nx = 40 + c * 245, ny = 110 + r * 210, rot = ((i * 37) % 7 - 3) * 0.012;
          x.save(); x.translate(nx + 100, ny + 85); x.rotate(rot); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(-96, -78, 204, 172); x.fillStyle = cols[(i + r) % 4]; x.fillRect(-100, -85, 200, 170);
          x.textAlign = 'center'; x.direction = right ? 'rtl' : 'ltr'; x.fillStyle = '#12153A'; fit(x, tt(h), 176, 30, 800); x.fillText(tt(h), 0, -36);
          x.fillStyle = '#2E3557'; const words = tt(b); fit(x, words, 176, 24, 500); x.fillText(words, 0, 12); x.fillRect(-60, 40, 120, 3); x.restore(); });
        x.strokeStyle = '#E76F51'; x.lineWidth = 5; x.beginPath(); x.ellipse(right ? W - 650 : 650, 200, 112, 96, -0.1, 0, Math.PI * 2); x.stroke(); }
      done(); }));
    const w = 2.2, h = 1.3;
    return where === 'back' ? (B(w + 0.1, h + 0.1, 0.05, 0xC9CED8, a, 1.4, -iD/2 + 0.05, false), onBack(tx, w, h, a, 1.4))
      : (B(0.05, h + 0.1, w + 0.1, 0xC9CED8, where === 'left' ? -iW/2 + 0.05 : iW/2 - 0.05, 1.4, a, false), where === 'left' ? onLeft(tx, w, h, a, 1.4) : onRight(tx, w, h, a, 1.4));
  };

  /* strategy room: a positioning map and a persona card */
  const mapTex = () => hiTex(1024, 640, (x, W, H, done) => repaint(() => {
    x.fillStyle = '#F4F7FC'; x.fillRect(0, 0, W, H); const right = AR(); x.direction = right ? 'rtl' : 'ltr'; x.textAlign = right ? 'right' : 'left';
    x.fillStyle = '#12153A'; x.font = `800 40px ${FONT}`; x.fillText(right ? 'خريطة السوق' : 'Market map', right ? W - 48 : 48, 70);
    x.fillStyle = '#6A7392'; x.font = `500 22px ${FONT}`; x.fillText(right ? 'فين بنقف، وفين المساحة الفاضية' : 'Where we stand — and where the gap is', right ? W - 48 : 48, 104);
    const cx = W / 2, cy = 380, ax = 400, ay = 210; x.strokeStyle = '#2E3557'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(cx - ax, cy); x.lineTo(cx + ax, cy); x.moveTo(cx, cy - ay); x.lineTo(cx, cy + ay); x.stroke();
    x.fillStyle = 'rgba(46,107,169,.07)'; x.fillRect(cx, cy - ay, ax, ay);
    x.fillStyle = '#6A7392'; x.font = `600 20px ${FONT}`; x.textAlign = 'center'; x.direction = right ? 'rtl' : 'ltr';
    x.fillText(right ? 'سعر أعلى' : 'Premium', cx, cy - ay - 12); x.fillText(right ? 'سعر أقل' : 'Budget', cx, cy + ay + 30);
    x.fillText(right ? 'كلاسيك' : 'Classic', cx - ax + 40, cy - 12); x.fillText(right ? 'عصري' : 'Modern', cx + ax - 40, cy - 12);
    [[-0.6, 0.5, '#C9CED8', 'A'], [-0.35, -0.55, '#C9CED8', 'B'], [0.2, -0.65, '#C9CED8', 'C'], [-0.7, -0.2, '#C9CED8', 'D']].forEach(([u, v, c, n]) => {
      x.fillStyle = c; x.beginPath(); x.arc(cx + u * ax, cy - v * ay, 22, 0, 7); x.fill(); x.fillStyle = '#2E3557'; x.font = `800 20px ${FONT}`; x.fillText(n, cx + u * ax, cy - v * ay + 7); });
    const ux = cx + 0.55 * ax, uy = cy - 0.55 * ay; x.fillStyle = '#E76F51'; x.beginPath(); x.arc(ux, uy, 30, 0, 7); x.fill();
    x.strokeStyle = '#E76F51'; x.lineWidth = 3; x.setLineDash([8, 8]); x.beginPath(); x.arc(ux, uy, 52, 0, 7); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#fff'; x.font = `800 22px ${FONT}`; x.fillText(right ? 'إنت' : 'You', ux, uy + 8); done(); }));
  const personaTex = () => hiTex(800, 800, (x, W, H, done) => repaint(() => {
    x.fillStyle = '#2E6BA9'; x.fillRect(0, 0, W, H); rr(x, 36, 36, W - 72, H - 72, 30); x.fillStyle = '#F4F7FC'; x.fill();
    const right = AR(); x.direction = right ? 'rtl' : 'ltr'; x.textAlign = right ? 'right' : 'left'; const X = right ? W - 90 : 90;
    x.fillStyle = '#8FB4E3'; x.beginPath(); x.arc(right ? W - 170 : 170, 170, 80, 0, 7); x.fill(); x.fillStyle = '#2E6BA9'; x.beginPath(); x.arc(right ? W - 170 : 170, 148, 30, 0, 7); x.fill();
    x.beginPath(); x.ellipse(right ? W - 170 : 170, 222, 52, 34, 0, Math.PI, 0); x.fill();
    const X2 = right ? W - 280 : 280; x.fillStyle = '#12153A'; x.font = `800 44px ${FONT}`; x.fillText(right ? 'نور، ٢٧ سنة' : 'Nour, 27', X2, 160);
    x.fillStyle = '#6A7392'; x.font = `500 26px ${FONT}`; x.fillText(right ? 'موظفة · القاهرة الجديدة' : 'Professional · New Cairo', X2, 202);
    const rows = right ? [['بتدور على', 'حاجة تستاهل فلوسها'], ['بيقلقها', 'الوعود اللي مش حقيقية'], ['بتتفرج على', 'ريلز وآراء الناس'], ['بيقنعها', 'نتايج وصور حقيقية']]
      : [['Looking for', 'Worth every pound'], ['Worried about', 'Promises that fall flat'], ['Watches', 'Reels and real reviews'], ['Convinced by', 'Real results, real photos']];
    rows.forEach(([k, v], i) => { const y = 320 + i * 105; x.fillStyle = '#E76F51'; x.fillRect(right ? W - 96 : 90, y - 26, 6, 64);
      x.fillStyle = '#6A7392'; x.font = `600 24px ${FONT}`; x.fillText(k, right ? X - 20 : X + 20, y); x.fillStyle = '#12153A'; x.font = `700 32px ${FONT}`; x.fillText(v, right ? X - 20 : X + 20, y + 38); });
    done(); }));

  if (typeof THEMES !== 'undefined' && THEMES.war){
    THEMES.war = function(p){
      table(0, -0.6, 3.0, 1.3, 0x6B4227); [-1, 0, 1].forEach(k => { chair(k * 0.9, -1.55, 0, 0x2E6BA9); chair(k * 0.9, 0.35, Math.PI, 0x2E6BA9); });
      whiteboard('back', -1.6);
      B(2.12, 1.38, 0.05, 0x12153A, 1.9, 1.45, -iD/2 + 0.05, false); onBack(mapTex(), 2.0, 1.25, 1.9, 1.45);
      B(0.05, 1.5, 1.5, 0x12153A, -iW/2 + 0.05, 1.45, 0, false); onLeft(personaTex(), 1.4, 1.4, 0, 1.45);
      plant(iW/2 - 0.5, iD/2 - 0.6); return { host: [2.9, -1.6, -0.6], wall: 0xEEF2FA, floor: 0xB58A62 };
    };
  }
})();
