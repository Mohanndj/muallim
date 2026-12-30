'use strict';
// الإصدار ٣١: ورقة التضليل باسم كل طالب، وتصحيحها بالكاميرا، ورصد الدرجة وحدها.
// الورقة: أربع علامات في الزوايا، وشريط مربعات أعلاها يحمل رقم الاختبار والطالب والتخطيط والصفحة، والدوائر بجانب الاختيارات نفسها.
// موضع كل دائرة بالمليمتر محفوظ مع الاختبار (x.lays)، فالتصحيح يعرف مكانها ولا يقرأ نصاً ولا يخمّن: غير الواضح يُعرض على المعلم.
// القراءة كلها داخل الجوال بلا مكتبات ولا إنترنت، ولا تُحفظ صور الأوراق.
// x.lays = { [رقم]: { r: نصف قطر الدائرة، pg: [[[qid, بصمة الاختيارات, [[قيمة الاختيار, x, y]...]]...] لكل صفحة] } }

// ---- هندسة الورقة (مم) ----
const OM = { W: 210, H: 297, F: 9, c: [[12, 12], [198, 12], [198, 285], [12, 285]], bits: 60, cw: 2.3, cx: 36, cy: 12, ch: 5 };
const OM_BLANK = -1; // سؤال لم يجب عنه الطالب: درجته صفر
const omHash = (str, bits) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h % (2 ** bits); };
const omQSig = (q) => omHash(`${q.type}|${q.opts.join('|')}`, 30).toString(36);
const omStuCode = (sid) => omHash(sid, 24) || 1; // صفر: ورقة احتياطية بلا اسم
const omCrc = (bits) => bits.reduce((c, b) => { const t = ((c >> 7) & 1) ^ b; c = (c << 1) & 255; return t ? c ^ 7 : c; }, 0x5a);
const omBits = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (n - 1 - i)) % 2);
const omVal = (bits) => bits.reduce((a, b) => a * 2 + b, 0);
// ١٠١٠ + الاختبار ١٣ + الطالب ٢٤ + التخطيط ٩ + الصفحة ٢ + التحقق ٨
function omEncode(ex, stu, lay, page) {
  const body = [...omBits(omHash(ex, 13), 13), ...omBits(stu, 24), ...omBits(lay, 9), ...omBits(page, 2)];
  return [1, 0, 1, 0, ...body, ...omBits(omCrc(body), 8)];
}
function omDecode(b) {
  if (b[0] !== 1 || b[1] !== 0 || b[2] !== 1 || b[3] !== 0) return null;
  const body = b.slice(4, 52);
  if (omCrc(body) !== omVal(b.slice(52, 60))) return null;
  return { ex: omVal(body.slice(0, 13)), stu: omVal(body.slice(13, 37)), lay: omVal(body.slice(37, 46)), page: omVal(body.slice(46, 48)) };
}

// ---- تخطيط الورقة: أكبر خط يسع الأسئلة في صفحة واحدة ----
// خط الورقة من ملفات التطبيق نفسه (Amiri، برخصة OFL)، فيُطبع بلا إنترنت ويتطابق القياس مع المطبوع
const OM_FONT = 'OmAmiri, Amiri, "Times New Roman", serif';
let omFontData = null;
async function omFonts(w) {
  try {
    omFontData = omFontData || await Promise.all(['400', '700'].map(async (k) => { const r = await fetch(`amiri-${k}.woff2`); if (!r.ok) throw new Error('font'); return [k, await r.arrayBuffer()]; }));
    for (const [weight, buf] of omFontData) { const f = new w.FontFace('OmAmiri', buf.slice(0), { weight }); await f.load(); w.document.fonts.add(f); }
  } catch { omFontData = null; }
}
let omCtx = null;
const omWs = new Map();
function omWidth(t, size, bold) {
  const k = (bold ? 'b' : 'r') + t;
  if (!omWs.has(k)) omWs.set(k, omMeasure(t, bold));
  return (omWs.get(k) * size) / 100;
}
function omMeasure(t, bold) {
  omCtx.font = `${bold ? 700 : 400} 100px ${OM_FONT}`;
  return omCtx.measureText(t).width;
}
function omWrap(t, size, bold, w, first = w) {
  const out = []; let cur = '';
  for (const word of String(t).split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && omWidth(next, size, bold) > (out.length ? w : first)) { out.push(cur); cur = word; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}
const omAr = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
// سؤال واحد: ارتفاعه ونصوصه ودوائره، والإحداثيات من أعلى يمين العمود
function omBlock(o, i, colW, s, showMark) {
  const { q, order } = o, fs = 4.1 * s, lh = 4.8 * s, r = omR(s), txt = [], bub = [];
  const head = `${omAr(i + 1)}. ${q.q}${showMark ? ` (${omAr(fmtScore(q.mark))})` : ''}`;
  const tf = q.type === 'tf', tw = tf ? 2 * (r * 2 + 1.2 + omWidth('خطأ', fs, false)) + 5 : 0;
  const lines = omWrap(head, fs, true, colW, colW - tw);
  lines.forEach((l, k) => txt.push({ x: 0, y: lh * k + lh * 0.72, t: l, s: fs, b: 1 }));
  let y = lh * lines.length;
  if (tf) {
    const cell = tw / 2;
    [[true, 'صح', 'ص'], [false, 'خطأ', 'خ']].forEach(([v, n, c], k) => { const x = colW - tw + 3 + cell * k; bub.push({ v, x: x + r, y: lh * 0.52, c, w: omWidth(n, fs, false), h: 0 }); txt.push({ x: x + r * 2 + 0.9, y: lh * 0.72, t: n, s: fs }); });
    return { h: Math.max(y, 2 * r + 1.4) + 1.2 * s, txt, bub };
  }
  if (q.type === 'mc') {
    const need = order.map((j) => omWidth(q.opts[j], fs, false) + r * 2 + 0.9 + 2.2), rowH = Math.max(lh, 2 * r + 0.5);
    let per = 1;
    for (const k of [order.length, Math.ceil(order.length / 2)]) {
      const fits = [];
      for (let a = 0; a < order.length; a += k) fits.push(need.slice(a, a + k).reduce((n, v) => n + v, 0) <= colW);
      if (fits.every(Boolean)) { per = k; break; }
    }
    for (let a = 0; a < order.length; a += per) {
      const row = order.slice(a, a + per), nw = need.slice(a, a + per), eq = nw.every((v) => v <= colW / per), slack = (colW - nw.reduce((n, v) => n + v, 0)) / row.length;
      let x = 0, rows = 1;
      row.forEach((j, k) => {
        const ls = omWrap(q.opts[j], fs, false, per === 1 ? colW - r * 2 - 0.9 : 1e9);
        bub.push({ v: j, x: x + r, y: y + rowH / 2, c: LETTERS[a + k], w: Math.max(...ls.map((l) => omWidth(l, fs, false))), h: (ls.length - 1) * lh });
        ls.forEach((l, z) => txt.push({ x: x + r * 2 + 0.9, y: y + rowH / 2 + fs * 0.24 + z * lh, t: l, s: fs }));
        rows = Math.max(rows, ls.length);
        x += eq ? colW / per : nw[k] + slack;
      });
      y += rowH + (rows - 1) * lh;
    }
  }
  const lns = [];
  if (q.type === 'text') for (let k = 0; k < Math.max(2, Math.ceil(q.mark * 1.5)); k++) { y += 8; lns.push(y); }
  return { h: y + 0.8 * s, txt, bub, lns };
}
const omR = (s) => Math.min(2.5, Math.max(1.95, 2 * s));
function omLayout(qs) {
  const showMark = !qs.every((o) => o.q.mark === qs[0].q.mark), top = 36.5, bot = 279;
  const fit = (s, cols) => {
    const gap = 7, colW = (186 - gap * (cols - 1)) / cols, pages = [[]];
    let c = 0, y = top;
    qs.forEach((o, i) => {
      const B = omBlock(o, i, colW, s, showMark);
      if (y + B.h > bot && y > top) { c++; y = top; if (c === cols) { c = 0; pages.push([]); } }
      pages[pages.length - 1].push({ ...B, q: o.q, x: 198 - c * (colW + gap), y, c });
      y += B.h;
    });
    return { s, cols, pages };
  };
  let L = null;
  for (const s of [1.5, 1.4, 1.3, 1.2, 1.1, 1, 0.95, 0.9, 0.86, 0.82]) {
    for (const cols of qs.length > 12 ? [2] : [1, 2]) { L = fit(s, cols); if (L.pages.length === 1) break; }
    if (L.pages.length === 1) break;
  }
  if (L.pages.length > 1) L = fit(1, 2);
  // ما بقي من ارتفاع الصفحة يُوزَّع بين الأسئلة
  for (const pg of L.pages) for (let c = 0; c < L.cols; c++) {
    const col = pg.filter((B) => B.c === c);
    if (!col.length) continue;
    const z = col[col.length - 1], add = Math.min(5, (bot - z.y - z.h) / col.length);
    if (add > 0) col.forEach((B, k) => { B.y += add * k; });
  }
  return L;
}
const omN = (v) => Math.round(v * 100) / 100, om1 = (v) => Math.round(v * 10) / 10;
// ---- بنك الأسئلة: الورقة رقم ١ و٢ و٣... لكل منها أسئلة وترتيب اختيارات يخصانها ----
// الأوراق ثابتة لكل اختبار (الورقة ٥ هي نفسها في كل فصل)، والأسئلة موزعة بالتساوي بأقل تشابه بين ورقتين
let omBankC = { key: '', papers: [] };
function omPapers(x, n) {
  const key = `${x.id}|${JSON.stringify(x.bank)}|${x.qs.map((q) => q.id + omQSig(q) + (q.s || '') + (q.g || '')).join()}`;
  if (omBankC.key !== key) omBankC = { key, papers: [], sets: [], use: {} };
  const C = omBankC;
  while (C.papers.length < n) {
    const no = C.papers.length + 1, rnd = exSeed(`${x.id}#${no}`);
    let best = null;
    for (let t = 0; t < 40; t++) {
      const ids = [];
      for (const [s, k] of Object.entries(x.bank)) {
        const seen = new Set();
        let got = 0;
        for (const q of exShuffle(x.qs.filter((z) => z.s === s), rnd).sort((a, b) => (C.use[a.id] || 0) - (C.use[b.id] || 0))) {
          if (got === k) break;
          if (q.g && seen.has(q.g)) continue;
          if (q.g) seen.add(q.g);
          ids.push(q.id); got++;
        }
      }
      const max = C.sets.reduce((m, S) => Math.max(m, ids.reduce((a, id) => a + (S.has(id) ? 1 : 0), 0)), 0);
      if (!best || max < best.max) best = { ids, max };
    }
    for (const id of best.ids) C.use[id] = (C.use[id] || 0) + 1;
    C.sets.push(new Set(best.ids));
    // كل قسم معاً، وأسئلته بترتيب مخلوط، واختيارات كل سؤال كذلك
    C.papers.push(best.ids.map((id) => { const q = x.qs.find((z) => z.id === id); return { q, order: q.type === 'mc' ? exShuffle(q.opts.map((_, i) => i), rnd) : [] }; }));
  }
  return C.papers.slice(0, n);
}
// رقم ورقة الطالب: ترتيبه في فصله، ويثبت بعد الطباعة وإن أُضيف طالب
const omNo = (x, s) => (x.nos || {})[s.id] || studentsIn(s.cls).findIndex((z) => z.id === s.id) + 1;
// أسئلة ورقته بترتيبها: مما صُحّح منها إن كان، وإلا من رقمها
function omPaperOf(x, s) {
  const r = ((x.res || {})[s.cls] || {})[s.id], P = omPapers(x, omNo(x, s))[omNo(x, s) - 1];
  if (!r || !r.qs || r.qs.every((id, i) => P[i] && P[i].q.id === id)) return P;
  return exQsOf(x, r).map((q) => ({ q, order: q.opts.map((_, i) => i) }));
}
// مفاتيح الإجابات: عمودان، وكل ورقة جدول برقمها
Acts['om-keys'] = () => {
  const x = exOf(UI.ex), n = Math.max(1, ...T.classes.map((c) => studentsIn(c.id).length), ...Object.values(x.nos || {})), Ps = omPapers(x, n), rows = Math.ceil(exCount(x) / 10);
  const key = ({ q, order }) => (q.type === 'tf' ? (q.ans ? 'ص' : 'خ') : LETTERS[order.indexOf(q.ans)]);
  const t = (px, y, str, size, bold, fill = '#000') => `<text x="${omN(px * 10)}" y="${omN(y * 10)}" font-size="${size * 10}"${bold ? ' font-weight="700"' : ''} fill="${fill}" text-anchor="middle">${esc(str)}</text>`;
  const rh = 5.6, H = rh * (rows + 1) + 3, per = Math.max(1, Math.floor(255 / H)) * 2, pages = [];
  for (let a = 0; a < n; a += per) pages.push(() => `<svg>${t(105, 20, `مفاتيح الإجابة: ${x.title}`, 6, 1)}${Ps.slice(a, a + per).map((P, i) => {
    const X = i % 2 ? 102 : 198, Y = 26 + Math.floor(i / 2) * H, cw = 9;
    return `<rect x="${(X - 90) * 10}" y="${omN(Y * 10)}" width="900" height="${omN(rh * (rows + 1) * 10)}" fill="none" stroke="#000" stroke-width="2.5"/>${t(X - 45, Y + 4.1, `ورقة رقم ${omAr(a + i + 1)}`, 4.4, 1)}`
      + Array.from({ length: rows }, (_, r) => `<line x1="${(X - 90) * 10}" x2="${X * 10}" y1="${omN((Y + rh * (r + 1)) * 10)}" y2="${omN((Y + rh * (r + 1)) * 10)}" stroke="#888" stroke-width="1.5"/>`).join('')
      + P.map((o, k) => { const cx = X - (k % 10) * cw, y = Y + rh * (Math.floor(k / 10) + 1) + 3.5; return t(cx - 2.4, y, omAr(k + 1), 2.8, 0, '#666') + t(cx - 5.6, y, key(o), 4.2, 1); }).join('');
  }).join('')}</svg>`);
  openSheet(`<h3>${ic('print')} مفاتيح الإجابات</h3><div id="omOut"></div>`, null, 'gray');
  omFile(pages, `muallim-keys-${today()}.pdf`);
};
// يحفظ مواضع الدوائر مع الاختبار ويعيد رقم التخطيط (الأوراق المطبوعة قبل تعديل الاختبار تبقى مقروءة)
function omSaveLay(x, L) {
  const lay = { r: omR(L.s), pg: L.pages.map((pg) => pg.filter((B) => B.bub.length).map((B) => [B.q.id, omQSig(B.q), B.bub.map((u) => [u.v, om1(B.x - u.x), om1(B.y + u.y)])])) };
  x.lays = x.lays || {};
  const key = JSON.stringify(lay), hit = Object.keys(x.lays).find((k) => JSON.stringify(x.lays[k]) === key);
  if (hit !== undefined) return Number(hit);
  const n = (typeof x.layN === 'number' ? x.layN + 1 : 0) % 512;
  x.layN = n; x.lays[n] = lay;
  return n;
}
function omPageSVG(x, L, n, s, page, no = 0) {
  const t = (px, y, str, size, bold, anchor = 'start') => `<text x="${omN(px * 10)}" y="${omN(y * 10)}" font-size="${omN(size * 10)}"${bold ? ' font-weight="700"' : ''} text-anchor="${anchor}">${esc(str)}</text>`;
  const sq = (cx, cy, w, f) => `<rect x="${omN((cx - w / 2) * 10)}" y="${omN((cy - w / 2) * 10)}" width="${omN(w * 10)}" height="${omN(w * 10)}" fill="${f}"/>`;
  const u = OM.F / 7, r = omR(L.s), tot = exTotal(x), cls = s && clsOf(s.cls), P = L.pages.length;
  const code = omEncode(x.id, s ? omStuCode(s.id) : 0, n, page);
  const fitT = (str, size, w) => Math.min(size, (size * w) / Math.max(1, omWidth(str, size, true)));
  const nm = s ? `الطالب: ${s.name}` : 'الطالب: ................................', cn = `الفصل: ${cls ? cls.name : '...............'}`, tl = x.title;
  return `<svg class="pg" viewBox="0 0 2100 2970" xmlns="http://www.w3.org/2000/svg" direction="rtl" font-family='${OM_FONT}'>
    ${OM.c.map(([cx, cy]) => sq(cx, cy, OM.F, '#000') + sq(cx, cy, u * 5, '#fff') + sq(cx, cy, u * 3, '#000')).join('')}
    ${code.map((b, i) => (b ? `<rect x="${omN((OM.cx + i * OM.cw) * 10)}" y="${(OM.cy - OM.ch / 2) * 10}" width="${OM.cw * 10 + 0.4}" height="${OM.ch * 10}"/>` : '')).join('')}
    <rect x="120" y="190" width="1860" height="95" rx="14" fill="none" stroke="#000" stroke-width="3"/>
    ${t(195, 25.3, nm, fitT(nm, 5, 72), 1)}${t(98, 25.3, tl, fitT(tl, 4.6, 56), 1, 'middle')}${t(15, 25.3, cn, fitT(cn, 4.6, 48), 1, 'end')}
    ${t(105, 33.6, `ظلّل دائرة الإجابة الصحيحة، أو ارسم دائرة حول الجواب. | الدرجة: ........ / ${omAr(fmtScore(tot))}${no ? ` | ورقة رقم ${omAr(no)}` : ''}${P > 1 ? ` | صفحة ${omAr(page + 1)} من ${omAr(P)}` : ''}`, 4, 0, 'middle')}
    ${L.cols === 2 && L.pages[page].some((B) => B.c === 1) ? '<line x1="1050" y1="365" x2="1050" y2="2790" stroke="#000" stroke-width="2"/>' : ''}
    ${L.pages[page].map((B) => B.txt.map((k) => t(B.x - k.x, B.y + k.y, k.t, k.s, k.b)).join('')
      + B.bub.map((k) => `<circle cx="${omN((B.x - k.x) * 10)}" cy="${omN((B.y + k.y) * 10)}" r="${r * 10}" fill="none" stroke="#000" stroke-width="2.6"/><text x="${omN((B.x - k.x) * 10)}" y="${omN((B.y + k.y + r * 0.42) * 10)}" font-size="${omN(r * 13)}" fill="#777" text-anchor="middle">${k.c}</text>`).join('')
      + (B.lns || []).map((ly) => `<line x1="${omN(B.x * 10)}" x2="${omN((B.x - (L.cols === 2 ? 89.5 : 186)) * 10)}" y1="${omN((B.y + ly) * 10)}" y2="${omN((B.y + ly) * 10)}" stroke="#888" stroke-width="2" stroke-dasharray="4 8"/>`).join('')).join('')}
  </svg>`;
}

// ---- نافذة الطباعة ----
let omP = null;
const omHasRes = (x, s) => { const r = ((x.res || {})[s.cls] || {})[s.id]; return !!(r && !r.abs && exScore(x, r) !== null); };
Acts['om-print'] = () => {
  const x = exOf(UI.ex);
  // كل الفصول مختارة من البداية: لا تخرج أوراق بلا أسماء لأن المعلم لم يختر فصلاً
  omP = { cls: T.classes.filter((c) => studentsIn(c.id).length).map((c) => c.id), off: {}, two: false, spare: 0 };
  // من اختُبر من قبل لا تُطبع له ورقة (يمكن إضافته بالضغط على اسمه)
  for (const s of T.students) if (omHasRes(x, s)) omP.off[s.id] = 1;
  openSheet(omPrintHTML(), omPrintHTML, 'gray');
};
const omPick = () => omP.cls.flatMap((c) => studentsIn(c)).filter((s) => !omP.off[s.id]);
function omPrintHTML() {
  const k = omPick().length, n = k + omP.spare;
  return `<h3>${ic('print')} أوراق التضليل</h3>
    <div class="sm-card"><p class="hint">الفصول</p><div class="chips">${T.classes.map((c) => `<button type="button" class="chip${omP.cls.includes(c.id) ? ' on' : ''}" data-act="om-cls" data-id="${c.id}">${esc(c.name)}</button>`).join('') || '<span class="hint">لا فصول بعد: ستُطبع أوراق بلا أسماء.</span>'}</div>
      ${omP.cls.length ? `<p class="hint">ورقة لكل اسم أزرق؛ اضغط الاسم لتستثنيه أو تضيفه. من رُصدت درجته مستثنى.</p>${omP.cls.map((c) => `<div class="chips om-names">${studentsIn(c).map((s) => `<button type="button" class="chip${omP.off[s.id] ? '' : ' on'}" data-act="om-stu" data-id="${s.id}">${esc(s.name)}</button>`).join('')}</div>`).join('')}` : ''}
      ${exOf(UI.ex).bank ? '<p class="hint">كل طالب في الفصل أسئلته مختلفة، وأوراق الفصول الأخرى هي نفسها بالترتيب.</p>' : `<p class="hint">ترتيب الأسئلة</p><div class="chips"><button type="button" class="chip${omP.two ? '' : ' on'}" data-act="om-two" data-v="">واحد للجميع</button><button type="button" class="chip${omP.two ? ' on' : ''}" data-act="om-two" data-v="1">نموذجان بالتناوب</button></div>`}
      <p class="hint">أوراق احتياطية بلا اسم</p><div class="chips">${[0, 2, 5].map((k) => `<button type="button" class="chip${omP.spare === k ? ' on' : ''}" data-act="om-spare" data-n="${k}">${k}</button>`).join('')}</div>
      <button type="button" class="blue-btn wide" data-act="om-go"${n ? '' : ' disabled'}>${ic('print')} ${k ? `جهّز الأوراق (${k} بالأسماء${omP.spare ? ` و${omP.spare} بلا اسم` : ''})` : `جهّز ${n} بلا أسماء`}</button></div><div id="omOut"></div>`;
}
Acts['om-cls'] = (el) => { const c = el.dataset.id; omP.cls = omP.cls.includes(c) ? omP.cls.filter((z) => z !== c) : [...omP.cls, c]; refresh(); };
Acts['om-stu'] = (el) => { const s = el.dataset.id; if (omP.off[s]) delete omP.off[s]; else omP.off[s] = 1; refresh(); };
Acts['om-two'] = (el) => { omP.two = !!el.dataset.v; refresh(); };
Acts['om-spare'] = (el) => { omP.spare = Number(el.dataset.n); refresh(); };
Acts['om-go'] = async () => {
  const x = exOf(UI.ex), list = [...omPick(), ...Array(omP.spare).fill(null)], two = omP.two, cls = omP.cls.map((c) => clsOf(c).name).join('، ');
  $('sheet').querySelector('[data-act="om-go"]').disabled = true;
  await omFonts(window);
  omCtx = document.createElement('canvas').getContext('2d'); omWs.clear();
  const lay = (qs, no = 0) => { const L = omLayout(qs); return { L, no, n: L.pages.length > 4 ? -1 : omSaveLay(x, L) }; };
  let Ls;
  if (x.bank) {
    // الاحتياطية بأرقام بعد أكبر فصل، فلا تطابق ورقة طالب
    let extra = Math.max(0, ...T.classes.map((c) => studentsIn(c.id).length), ...Object.values(x.nos || {}));
    const nos = list.map((s) => (s ? omNo(x, s) : ++extra)), Ps = omPapers(x, Math.max(...nos)), made = {};
    list.forEach((s, i) => { if (s) { x.nos = x.nos || {}; x.nos[s.id] = nos[i]; } });
    Ls = nos.map((no) => (made[no] = made[no] || lay(Ps[no - 1], no)));
  } else Ls = (two ? [false, true] : [false]).map((b) => lay(exModel(x, b)));
  if (Ls.some((l) => l.n < 0)) { toast('الاختبار أطول من أربع صفحات'); refresh(); return; }
  save();
  render();
  if (!$('omOut')) return;
  openSheet(`<h3>${ic('print')} أوراق التضليل</h3>${cls ? `<p class="hint">${esc(cls)}</p>` : ''}<div id="omOut"></div>`, null, 'gray');
  omFile(list.flatMap((s, i) => { const { L, n, no } = Ls[i % Ls.length]; return L.pages.map((_, p) => () => omPageSVG(x, L, n, s, p, no)); }), `muallim-papers-${today()}.pdf`);
};

// ---- ملف PDF داخل التطبيق ----
// نافذة الطباعة الخارجية تُخرج المعلم من التطبيق المثبّت على الجوال، فتُرسم الصفحات هنا وتُجمع في ملف واحد
const OM_PX = 2066, OM_PY = 2922; // A4 بدقة ٢٥٠ نقطة
function omDraw(g, svg) {
  const box = document.createElement('div'), k = OM_PX / 2100, N = (e, a) => Number(e.getAttribute(a) || 0);
  box.innerHTML = svg;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, OM_PX, OM_PY);
  g.setTransform(k, 0, 0, k, 0, 0); g.direction = 'rtl';
  for (const e of box.firstElementChild.children) {
    const fill = e.getAttribute('fill') || '#000', st = e.getAttribute('stroke');
    g.fillStyle = fill === 'none' ? '#000' : fill; g.strokeStyle = st || '#000'; g.lineWidth = N(e, 'stroke-width') || 1;
    g.setLineDash((e.getAttribute('stroke-dasharray') || '').split(' ').filter(Boolean).map(Number));
    if (e.tagName === 'text') {
      g.font = `${e.getAttribute('font-weight') || 400} ${N(e, 'font-size')}px ${OM_FONT}`;
      g.textAlign = { middle: 'center', end: 'end' }[e.getAttribute('text-anchor')] || 'start';
      g.fillText(e.textContent, N(e, 'x'), N(e, 'y'));
      continue;
    }
    g.beginPath();
    if (e.tagName === 'line') { g.moveTo(N(e, 'x1'), N(e, 'y1')); g.lineTo(N(e, 'x2'), N(e, 'y2')); } else if (e.tagName === 'circle') g.arc(N(e, 'cx'), N(e, 'cy'), N(e, 'r'), 0, 2 * Math.PI); else g.rect(N(e, 'x'), N(e, 'y'), N(e, 'width'), N(e, 'height'));
    if (fill !== 'none' && e.tagName !== 'line') g.fill();
    if (st) g.stroke();
  }
}
// الصفحة صورة رمادية (١٦ درجة) مضغوطة بلا فقد؛ كل سطر يُكتب فرقه عن الذي فوقه
async function omPack(g) {
  const row = OM_PX / 2, out = new Uint8Array((row + 1) * OM_PY), step = 256;
  let up = new Uint8Array(row), cur = new Uint8Array(row), o = 0;
  for (let y0 = 0; y0 < OM_PY; y0 += step) {
    const h = Math.min(step, OM_PY - y0), d = g.getImageData(0, y0, OM_PX, h).data;
    for (let y = 0, p = 0; y < h; y++) {
      out[o++] = 2;
      for (let i = 0; i < row; i++, p += 8) { const v = (((d[p] + 8) / 17) << 4) | ((d[p + 4] + 8) / 17); cur[i] = v; out[o++] = v - up[i]; }
      [up, cur] = [cur, up];
    }
  }
  return new Uint8Array(await new Response(new Blob([out]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}
function omPdf(imgs) {
  const enc = new TextEncoder(), parts = [], offs = [], total = 3 + imgs.length * 3;
  let len = 0;
  const put = (v) => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); len += b.length; };
  const obj = (n, ...body) => { offs[n] = len; put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
  const cs = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
  put('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${imgs.length} /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  imgs.forEach((im, i) => {
    const n = 3 + i * 3;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${OM_PX} /Height ${OM_PY} /ColorSpace /DeviceGray /BitsPerComponent 4 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 1 /BitsPerComponent 4 /Columns ${OM_PX} >> /Length ${im.length} >>\nstream\n`, im, '\nendstream');
  });
  const xref = len;
  put(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let n = 1; n < total; n++) put(`${String(offs[n]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
let omDoc = null;
// يصنع الملف في النافذة المفتوحة (omOut)، وإغلاقها يوقفه
async function omFile(pages, name) {
  const el = $('omOut');
  omDoc = null;
  el.innerHTML = '<div class="sm-card"><p class="om-wait"></p></div>';
  try {
    await omFonts(window);
    const c = document.createElement('canvas'); c.width = OM_PX; c.height = OM_PY;
    const g = c.getContext('2d', { willReadFrequently: true, alpha: false }), imgs = [];
    for (let i = 0; i < pages.length; i++) {
      if ($('omOut') !== el) return;
      el.querySelector('.om-wait').textContent = `جارٍ تجهيز الأوراق: ${i + 1} من ${pages.length}`;
      await new Promise((r) => { setTimeout(r, 0); });
      omDraw(g, pages[i]());
      imgs.push(await omPack(g));
    }
    c.width = c.height = 0;
    if ($('omOut') !== el) return;
    omDoc = { blob: omPdf(imgs), name };
  } catch (e) { console.warn(e); if ($('omOut') === el) el.innerHTML = '<div class="sm-card"><p>تعذّر تجهيز الملف على هذا الجوال. جرّب فصلاً واحداً.</p></div>'; return; }
  const file = new File([omDoc.blob], name, { type: 'application/pdf' }), can = navigator.canShare && navigator.canShare({ files: [file] });
  el.innerHTML = `<div class="sm-card scan-done"><b>${ic('check')} الملف جاهز (عدد الصفحات: ${pages.length})</b>
    <button type="button" class="blue-btn wide" data-act="om-save">${ic('down')} احفظ الملف</button>
    ${can ? `<button type="button" class="ghost-btn" data-act="om-share">${ic('send')} أرسله إلى الطابعة أو واتساب</button>` : ''}
    <p class="hint">بعد الحفظ افتح الملف واختر «طباعة»، بمقاس A4.</p></div>`;
}
Acts['om-save'] = () => { if (omDoc) download(omDoc.blob, omDoc.name); };
Acts['om-share'] = async () => {
  if (!omDoc) return;
  try { await navigator.share({ files: [new File([omDoc.blob], omDoc.name, { type: 'application/pdf' })] }); } catch (e) { if (e && e.name !== 'AbortError') toast('تعذّرت المشاركة؛ احفظ الملف'); }
};

// ---- قراءة الورقة من صورة ----
// أغمق القنوات الثلاث: الحبر الأزرق والأحمر يظهران داكنين كالأسود
function omGray(img) { const d = img.data, g = new Uint8Array(img.width * img.height); for (let i = 0, j = 0; i < g.length; i++, j += 4) { const a = d[j], b = d[j + 1], c = d[j + 2]; g[i] = a < b ? (a < c ? a : c) : b < c ? b : c; } return g; }
// علامات الزوايا: إطار أسود في وسطه مربع أسود (نِسَبها ٧:٥:٣)
function omFinders(g, W, H) {
  const I = new Uint32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { s += g[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s; } }
  const R = Math.max(10, Math.round(Math.max(W, H) / 28)), lab = new Int32Array(W * H), par = [0];
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), p = y * W + x;
      const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((y1 - y0) * (x1 - x0));
      if (g[p] >= m * 0.8) continue;
      const l = x ? lab[p - 1] : 0, u = y ? lab[p - W] : 0;
      if (l && u) { const a = find(l), b = find(u); if (a !== b) par[Math.max(a, b)] = Math.min(a, b); lab[p] = Math.min(a, b); } else if (l || u) lab[p] = l || u; else { par.push(par.length); lab[p] = par.length - 1; }
    }
  }
  const C = new Map();
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
    if (!lab[p]) continue;
    const k = find(lab[p]); let c = C.get(k);
    if (!c) C.set(k, (c = { x0: x, x1: x, y0: y, y1: y, n: 0, sx: 0, sy: 0 }));
    if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; c.y1 = y; c.n++; c.sx += x; c.sy += y;
  }
  const L = [...C.values()].filter((c) => { c.w = c.x1 - c.x0 + 1; c.h = c.y1 - c.y0 + 1; return c.w >= 5 && c.h >= 5 && c.w / c.h < 1.8 && c.h / c.w < 1.8 && c.w < W / 5; });
  const inner = L.filter((c) => c.n / (c.w * c.h) > 0.5), out = [];
  for (const a of L) {
    if (a.w < 11 || a.h < 11) continue;
    const f = a.n / (a.w * a.h);
    if (f < 0.25 || f > 0.72) continue;
    const mx = (a.x0 + a.x1) / 2, my = (a.y0 + a.y1) / 2;
    const c = inner.find((q) => q !== a && Math.abs((q.x0 + q.x1) / 2 - mx) < a.w * 0.13 && Math.abs((q.y0 + q.y1) / 2 - my) < a.h * 0.13 && q.w / a.w > 0.27 && q.w / a.w < 0.62 && q.h / a.h > 0.27 && q.h / a.h < 0.62);
    if (c) out.push({ x: c.sx / c.n + 0.5, y: c.sy / c.n + 0.5, s: Math.sqrt(a.w * a.h) });
  }
  // علامة قصّت حافةُ الصورة طرفها: يبقى مربعها الداخلي ومعه جزء من إطارها
  for (const c of inner) {
    if (c.w < 5 || out.some((o) => Math.abs(o.x - c.sx / c.n) < o.s / 2 && Math.abs(o.y - c.sy / c.n) < o.s / 2)) continue;
    const s = Math.sqrt(c.w * c.h) * 7 / 3, x = (c.x0 + c.x1) / 2, y = (c.y0 + c.y1) / 2;
    if (Math.min(x, W - x, y, H - y) > s * 0.65) continue;
    if ([...C.values()].some((a) => a !== c && a.x0 <= x && a.x1 >= x && a.y0 <= y && a.y1 >= y && Math.max(a.x1 - a.x0, a.y1 - a.y0) > s * 0.75 && Math.max(a.x1 - a.x0, a.y1 - a.y0) < s * 1.3)) out.push({ x: c.sx / c.n + 0.5, y: c.sy / c.n + 0.5, s });
  }
  // صورة غير محكمة التركيز: يلتحم الإطار بالمربع الذي فيه فتصير العلامة مربعاً مصمتاً. وما ليس علامة يستبعده شريط الورقة
  const solid = L.filter((a) => a.w >= 11 && a.h >= 11 && a.w / a.h < 1.5 && a.h / a.w < 1.5 && a.n / (a.w * a.h) > 0.6 && !out.some((o) => Math.abs(o.x - (a.x0 + a.x1) / 2) < o.s && Math.abs(o.y - (a.y0 + a.y1) / 2) < o.s))
    .map((a) => ({ x: a.sx / a.n + 0.5, y: a.sy / a.n + 0.5, s: Math.sqrt(a.w * a.h), soft: 1 })).sort((a, b) => b.s - a.s).slice(0, 8);
  return [...out.sort((a, b) => b.s - a.s).slice(0, 9), ...solid].slice(0, 12);
}
// تحويل المليمتر إلى نقطة في الصورة من أربع نقاط
function omHomo(src, dst) {
  const A = [];
  src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-9) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const k = A[r][c] / A[c][c]; if (k) for (let j = c; j < 9; j++) A[r][j] -= k * A[c][j]; }
  }
  const h = A.map((r, i) => r[8] / r[i]);
  return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
}
// الورقة تُعرف من علامتي أعلاها وشريطها وحدهما: الورق الحقيقي ينحني، وتظهر معه زوايا أوراق أخرى، وتُقصّ علامتا الأسفل أحياناً
function omPairs(F) {
  const out = [];
  for (const a of F) for (const b of F) {
    if (a === b) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y), w = (a.s + b.s) / 2, k = d / w / (186 / OM.F);
    if (k > 0.7 && k < 1.35 && Math.max(a.s, b.s) < Math.min(a.s, b.s) * 1.7) out.push({ a, b, d });
  }
  return out.sort((m, n) => n.d - m.d).slice(0, 40);
}
// من علامتين (أعلى اليسار ثم أعلى اليمين): مليمتر ← نقطة، بلا منظور
const omSim = ({ a, b }) => { const ux = (b.x - a.x) / 186, uy = (b.y - a.y) / 186; return (x, y) => [a.x + (x - 12) * ux - (y - 12) * uy, a.y + (x - 12) * uy + (y - 12) * ux]; };
const omBend = (c, x) => { const t = (x - 12) / 93 - 1; return c[0] + t * (c[1] + t * (c[2] + t * c[3])); };
// أقل المربعات لمنحنى من الدرجة الثالثة مع استبعاد الشاذ
function omCurve(P) {
  let Q = P, c = null;
  for (let it = 0; it < 6; it++) {
    if (Q.length < 12) return null;
    const A = Array.from({ length: 4 }, () => Array(5).fill(0));
    for (const [x, y] of Q) { const t = (x - 12) / 93 - 1, v = [1, t, t * t, t * t * t, y]; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) A[i][j] += v[i] * v[j]; }
    for (let i = 0; i < 4; i++) A[i][i] += 1e-3;
    for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++) if (r !== i) { const k = A[r][i] / A[i][i]; for (let j = i; j < 5; j++) A[r][j] -= k * A[i][j]; }
    c = A.map((r, i) => r[4] / r[i]);
    const e = Q.map(([x, y]) => Math.abs(omBend(c, x) - y)), lim = Math.max(0.5, [...e].sort((m, n) => m - n)[e.length >> 1] * 3);
    const R = Q.filter((_, i) => e[i] <= lim);
    if (R.length === Q.length) break;
    Q = R;
  }
  return Q.length >= P.length * 0.5 ? c : null;
}
// يتبع الشريط على انحنائه: { code, x: إزاحة أفقية، y: إزاحة رأسية } أو null
function omStrip(at, S) {
  const P = [];
  for (let x = 34; x <= 176; x += 1) {
    const v = []; for (let y = 2; y <= 22; y += 0.4) v.push(at(...S(x, y)));
    const hi = [...v].sort((m, n) => n - m)[5], cut = hi * 0.62;
    let run = -1, best = null;
    for (let i = 0; i <= v.length; i++) {
      if (i < v.length && v[i] < cut) { if (run < 0) run = i; continue; }
      if (run >= 0) { const L = (i - run) * 0.4, mid = 2 + ((run + i - 1) / 2) * 0.4; if (L >= 3.2 && L <= 7.2 && (!best || Math.abs(mid - 12) < Math.abs(best - 12))) best = mid; run = -1; }
    }
    if (best) P.push([x, best]);
  }
  const c = P.length > 20 && omCurve(P);
  if (!c) return null;
  // الشريط خطاً مستقيماً: ظلمته كل ربع مليمتر
  const line = [];
  for (let x = 24; x <= 186; x += 0.25) {
    const y = omBend(c, x);
    let d = 0; for (const e of [-1.2, 0, 1.2]) d += at(...S(x, y + e));
    const w = Math.max(at(...S(x, y - 4)), at(...S(x, y + 4)), 1);
    line.push(Math.min(1, Math.max(0, 1.25 - (d / 3 / w) * 1.25)));
  }
  const L = (x) => { const i = (x - 24) / 0.25, a = Math.floor(i); return a < 0 || a >= line.length - 1 ? 0 : line[a] + (line[a + 1] - line[a]) * (i - a); };
  // التمدد الأفقي من الميل والانحناء: يُختار ما تنتظم به الخانات كلها
  const T = [];
  for (let a = -9; a <= 9; a += 0.3) for (let b = -3; b <= 3; b += 0.3) for (const z of [0, -0.8, 0.8]) {
    let q = 0; const bits = [];
    for (let i = 0; i < OM.bits; i++) {
      const x = OM.cx + (i + 0.5) * OM.cw, t = (x - 12) / 186, p = x + a * 4 * t * (1 - t) + b * Math.sin(2 * Math.PI * t) + z;
      let m = 0; for (const e of [-0.8, -0.4, 0, 0.4, 0.8]) m += L(p + e);
      m /= 5; bits.push(m > 0.5 ? 1 : 0); q += Math.abs(m - 0.5);
    }
    T.push({ q: q / OM.bits, bits, a, b, z });
  }
  T.sort((m, n) => n.q - m.q);
  if (T[0].q < 0.3) return null;
  for (const k of T) {
    if (k.q < T[0].q - 0.02) break;
    const code = omDecode(k.bits);
    if (code) return { code, x: (x) => { const t = (x - 12) / 186; return k.a * 4 * t * (1 - t) + k.b * Math.sin(2 * Math.PI * t) + k.z; }, y: (x) => omBend(c, x) - 12 };
  }
  return null;
}
// العلامتان السفليتان إن ظهرتا في موضعهما المتوقع
function omBottom(F, { a, b }, S, w) {
  const near = ([x, y]) => F.filter((f) => f !== a && f !== b && f.s > w * 0.6 && f.s < w * 1.5).map((f) => [Math.hypot(f.x - x, f.y - y), f]).filter((o) => o[0] < w * 4.5).sort((m, n) => m[0] - n[0]).map((o) => o[1])[0];
  return [near(S(198, 285)), near(S(12, 285))];
}
// يعيد { code, M, at, dx, dy } أو { err }: marks لا تظهر العلامات، code لا يُقرأ الشريط. و dx و dy إزاحة أعلى الورقة عن موضعها بالمليمتر
function omLocate(img) {
  const W = img.width, H = img.height, g = omGray(img), k = Math.max(1, Math.round(Math.max(W, H) / 1000));
  let sg = g, sw = W, sh = H;
  if (k > 1) {
    sw = Math.floor(W / k); sh = Math.floor(H / k); sg = new Uint8Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += g[(y * k + j) * W + x * k + i]; sg[y * sw + x] = s / (k * k); }
  }
  const F = omFinders(sg, sw, sh).map((p) => ({ x: p.x * k, y: p.y * k, s: p.s * k, soft: p.soft }));
  if (F.length < 2) return { err: 'marks', n: F.length };
  const at = (x, y) => { x -= 0.5; y -= 0.5; const a = Math.floor(x), b = Math.floor(y); if (a < 0 || b < 0 || a >= W - 1 || b >= H - 1) return 255; const u = x - a, v = y - b, p = b * W + a; return (g[p] * (1 - u) + g[p + 1] * u) * (1 - v) + (g[p + W] * (1 - u) + g[p + W + 1] * u) * v; };
  for (const q of omPairs(F)) {
    const S = omSim(q), t = omStrip(at, S);
    if (!t) continue;
    const w = (q.a.s + q.b.s) / 2, tl = [q.a.x, q.a.y], tr = [q.b.x, q.b.y], [br, bl] = omBottom(F, q, S, w).map((p) => p && [p.x, p.y]), views = [];
    // علامة سفلية واحدة: الأخرى على موازاتها
    const left = (p) => [tl[0] + p[0] - tr[0], tl[1] + p[1] - tr[1]], right = (p) => [tr[0] + p[0] - tl[0], tr[1] + p[1] - tl[1]];
    for (const [c, d] of [br && bl && [br, bl], br && [br, left(br)], bl && [right(bl), bl], [S(198, 285), S(12, 285)]].filter(Boolean)) {
      const pt = [tl, tr, c, d], M = omHomo(OM.c, pt), N = M && omHomo(pt, OM.c);
      if (!N) continue;
      const off = (x) => N(...S(x + t.x(x), 12 + t.y(x)));
      views.push({ M, dx: (x) => off(x)[0] - x, dy: (x) => off(x)[1] - 12 });
    }
    if (views.length) return { code: t.code, at, W, H, views, ...views[0] };
  }
  return { err: 'code' };
}
// لكل سؤال: { v: الإجابة أو OM_BLANK، sure } حسب امتلاء الدائرة مقارنة بالدوائر الفارغة في الورقة نفسها
function omMarks(loc, lay, page) {
  let best = null;
  for (const v of loc.views) {
    const m = omRead({ ...loc, ...v }, lay, page);
    if (!best || m.sharp > best.m.sharp) best = { m, v };
    // العلامات السفلية قد تكون لورقة أخرى: يُجرَّب غيرها إن لم تنتظم الدوائر كلها
    if (m.sharp > m.mid * 0.6) break;
  }
  Object.assign(loc, best.v);
  return best.m;
}
function omRead(loc, lay, page) {
  const { M, at } = loc, r = lay.r, rows = (lay.pg[page] || []), ring = Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * 2 * Math.PI), Math.sin((i / 20) * 2 * Math.PI)]);
  const disc = []; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a * a + b * b <= 17) disc.push([(a / 4) * 0.74 * r, (b / 4) * 0.74 * r]);
  // انحناء الورقة: تُضبط كل الدوائر على محيطها المطبوع، ثم كل سؤال قرب ما حوله
  // N = [ox, oy, ميل السطر، تمدده]: إزاحة السؤال عن موضعه في الورقة المستوية
  const fitAt = (os, ox, oy, sl, sw, xc) => { let on = 0, off = 0; for (const [, x0, y0] of os) for (const [c, s] of ring) { const x = x0 + ox + sw * (x0 - xc), y = y0 + oy + sl * (x0 - xc); on += at(...M(x + c * r, y + s * r)); off += at(...M(x + c * (r + 0.75), y + s * (r + 0.75))); } return (off - on) / (os.length * ring.length); };
  const search = (os, bx, by, R, st, sl = 0, sw = 0, xc = 0, pen = 0.6) => { let best = [-1e9, bx, by]; for (let a = -R; a <= R + 1e-6; a += st) for (let b = -R; b <= R + 1e-6; b += st) { const v = fitAt(os, bx + a, by + b, sl, sw, xc) - (a * a + b * b) * pen; if (v > best[0]) best = [v, bx + a, by + b]; } return best; };
  let near = {};
  const seen = [], lim = (v, m) => Math.max(-m, Math.min(m, v));
  const track = ([qid, sig, os]) => {
    const col = os[0][1] > 105 ? 1 : 0, xc = os.reduce((n, o) => n + o[1], 0) / os.length, yq = os[0][2], first = !near[col];
    const p = near[col] || { y: yq, xc, v: [loc.dx(xc), loc.dy(xc), (loc.dy(xc + 20) - loc.dy(xc - 20)) / 40, (loc.dx(xc + 20) - loc.dx(xc - 20)) / 40], g: [0, 0] }, dy = yq - p.y;
    // المتوقع مما قبله ومن اتجاه تغيّره
    let sl = p.v[2], sw = p.v[3];
    const ex = p.v[0] + p.g[0] * dy + sw * (xc - p.xc), ey = p.v[1] + p.g[1] * dy + sl * (xc - p.xc);
    let c = search(os, ex, ey, first ? 3 : 1.5, 0.3, sl, sw, xc, first ? 0.3 : 0.6);
    // ضاع الأثر: يُبحث أبعد
    if (seen.length && c[0] < [...seen].sort((m, n) => m - n)[seen.length >> 1] * 0.5) c = search(os, ex, ey, 3, 0.3, sl, sw, xc, 0.3);
    const f = search(os, c[1], c[2], 0.2, 0.1, sl, sw, xc);
    // ميل السطر وتمدده: يُقاسان من ضبط كل دائرة وحدها
    const own = os.map((o) => search([o], f[1] + sw * (o[1] - xc), f[2] + sl * (o[1] - xc), 0.8, 0.2)), sx = os.reduce((n, o) => n + (o[1] - xc) ** 2, 0);
    const fit = Math.min(...own.map((o) => o[0])), usual = seen.length ? [...seen].sort((m, n) => m - n)[seen.length >> 1] : fit;
    seen.push(fit);
    if (fit > usual * 0.4) {
      if (sx > 100) {
        const m1 = own.reduce((n, o) => n + o[1], 0) / own.length, m2 = own.reduce((n, o) => n + o[2], 0) / own.length, k = first ? 0.05 : 0.02;
        sw += lim(os.reduce((n, o, i) => n + (o[1] - xc) * (own[i][1] - m1), 0) / sx - sw, k); sl += lim(os.reduce((n, o, i) => n + (o[1] - xc) * (own[i][2] - m2), 0) / sx - sl, k);
      }
      const g = first || Math.abs(dy) < 4 ? p.g : [0, 1].map((i) => lim(p.g[i] * 0.6 + 0.4 * ((f[i + 1] - (i ? p.v[1] + sl * (xc - p.xc) : p.v[0] + sw * (xc - p.xc))) / dy), 0.12));
      near[col] = { y: yq, xc, v: [f[1], f[2], sl, sw], g };
    }
    const d = os.map(([, x, y], k) => {
      const cx = x + own[k][1], cy = y + own[k][2], wh = [];
      for (const [cc, ss] of ring) wh.push(at(...M(cx + cc * (r + 0.7), cy + ss * (r + 0.7))));
      wh.sort((m, n) => n - m);
      // نسبة ما غطّاه الحبر من داخل الدائرة، بمرجعين للبياض: ظلٌّ يقطع الدائرة يجعلهما يختلفان
      const px = disc.map(([a, b]) => at(...M(cx + a, cy + b)));
      return [wh[4], wh[12]].map((white) => px.reduce((n, v) => n + Math.min(1, Math.max(0, (white - v) / (white * 0.45))), 0) / px.length);
    });
    return { qid, sig, os, d, ox: f[1], oy: f[2], sl, sw, xc, ring: fit };
  };
  let res = rows.map(track);
  // أول الأسئلة يُضبط قبل أن يُعرف انحناء الورقة، فيُعاد التتبع من أسفل إلى أعلى ويُؤخذ الأدق
  { const back = [...rows].reverse().map(track).reverse(); res = res.map((q, i) => (back[i].ring > q.ring ? back[i] : q)); }
  // الدائرة الفارغة فيها حرف مطبوع: يُطرح ربيع الحرف نفسه في الورقة
  const n = Math.max(...res.map((q) => q.d.length), 0);
  const read = (z) => {
    const base = [];
    for (let k = 0; k < n; k++) { const v = res.filter((q) => q.d.length > k).map((q) => q.d[k][z]).sort((a, b) => a - b); base[k] = Math.min(0.3, v[Math.floor(v.length * 0.25)] ?? 0.15); }
    return res.map((q) => {
      const o = q.d.map((v, k) => [(v[z] - base[k]) / (1 - base[k]), k]).sort((a, b) => b[0] - a[0]), [a, b] = [o[0], o[1] || [0, 0]], two = b[0] >= Math.max(0.12, a[0] * 0.3);
      return a[0] < 0.1 ? { v: OM_BLANK, sure: true, fill: 0 } : { fill: two ? 0 : a[0], v: q.os[a[1]][0], sure: a[0] >= 0.24 && !two, why: two ? 'two' : 'faint' };
    });
  };
  const hi = read(0), lo = read(1);
  res.forEach((q, i) => { Object.assign(q, hi[i]); if (hi[i].v !== lo[i].v || !lo[i].sure) { q.sure = false; q.why = q.why || 'faint'; } });
  // وضوح الصورة: محيط الدوائر المطبوع يجب أن يظهر
  const s = res.map((q) => q.ring).sort((a, b) => a - b);
  const mid = s[s.length >> 1] || 0;
  // دائرة لم يُعثر على محيطها في مكانه: لا تُقرأ قراءة مؤكدة
  for (const q of res) if (q.ring < mid * 0.45) { q.sure = false; q.why = q.why || 'faint'; }
  return { res, mid, sharp: s.length ? s[Math.floor(s.length * 0.2)] : 99 };
}

// ---- دائرة يرسمها الطالب حول الجواب ----
// يُعاد رسم ما طُبع في الورقة من تخطيطها ويُستبعد، فما بقي من الخطوط الرفيعة كتبه الطالب؛ والجواب ما أحاط به خطه من جهاته
const OM_K = 4, omPlans = new WeakMap(); // نقاط القراءة في المليمتر
function omPlan(x, lay) {
  if (omPlans.has(lay)) return omPlans.get(lay);
  let plan = null;
  const qs = lay.pg.flat().map(([id, , os]) => { const q = x.qs.find((z) => z.id === id); return q && { q, order: q.type === 'mc' ? os.map((o) => o[0]) : [] }; });
  if (omCtx && qs.length && qs.every((o) => o && (o.q.type !== 'mc' || o.order.every((j) => o.q.opts[j] !== undefined)))) {
    const L = omLayout(qs);
    // لا يُعتمد إلا إذا طابق مواضع الورقة المطبوعة
    const same = L.pages.length === lay.pg.length && L.pages.every((pg, i) => pg.length === lay.pg[i].length && pg.every((B, j) => { const os = lay.pg[i][j][2]; return os.length === B.bub.length && B.bub.every((u, k) => Math.abs(B.x - u.x - os[k][1]) < 0.12 && Math.abs(B.y + u.y - os[k][2]) < 0.12); }));
    if (same) plan = { pages: L.pages, colW: L.cols === 2 ? 89.5 : 186, masks: [] };
  }
  omPlans.set(lay, plan);
  return plan;
}
function omMask(plan, page, r) {
  if (plan.masks[page]) return plan.masks[page];
  const c = document.createElement('canvas'); c.width = OM.W * OM_K; c.height = OM.H * OM_K;
  const g = c.getContext('2d', { willReadFrequently: true }), pad = 0.8;
  g.setTransform(OM_K, 0, 0, OM_K, 0, 0); g.direction = 'rtl'; g.textAlign = 'start'; g.lineJoin = 'round';
  for (const B of plan.pages[page]) {
    for (const k of B.txt) { g.font = `${k.b ? 700 : 400} ${k.s}px ${OM_FONT}`; g.lineWidth = pad; g.fillText(k.t, B.x - k.x, B.y + k.y); g.strokeText(k.t, B.x - k.x, B.y + k.y); }
    for (const u of B.bub) { g.lineWidth = 0.26 + pad; g.beginPath(); g.arc(B.x - u.x, B.y + u.y, r, 0, 2 * Math.PI); g.stroke(); }
  }
  if (plan.colW < 100) g.fillRect(105 - 0.6, 36, 1.2, 244);
  const d = g.getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
  return (plan.masks[page] = m);
}
// أكبر قيمة أو أصغرها حول كل نقطة، صفاً ثم عموداً
function omSpread(a, w, h, R, f) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = a[y * w + x]; for (let k = Math.max(0, x - R); k <= Math.min(w - 1, x + R); k++) v = f(v, a[y * w + k]); t[y * w + x] = v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = t[y * w + x]; for (let k = Math.max(0, y - R); k <= Math.min(h - 1, y + R); k++) v = f(v, t[k * w + x]); o[y * w + x] = v; }
  return o;
}
// نسبة الجهات التي يحيط فيها خط الطالب بكل اختيار، من صفر إلى واحد
// نقطة من الورقة المستوية إلى موضعها عند هذا السؤال في الورقة المصوّرة
const omPlace = (q, x, y) => [x + q.ox + q.sw * (x - q.xc), y + q.oy + q.sl * (x - q.xc)];
function omLoops(loc, plan, page, r, q, B) {
  const m = omMask(plan, page, r), mw = OM.W * OM_K, X0 = Math.round((B.x - plan.colW - 1.5) * OM_K), X1 = Math.round((B.x + 3.5) * OM_K), Y0 = Math.round((B.y - 1.5) * OM_K), Y1 = Math.round((B.y + B.h + 2.5) * OM_K), w = X1 - X0, h = Y1 - Y0;
  const a = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) a[i] = loc.at(...loc.M(...omPlace(q, (X0 + x + 0.5) / OM_K, (Y0 + y + 0.5) / OM_K)));
  const bg = omSpread(omSpread(a, w, h, 3, Math.max), w, h, 3, Math.min);
  // خط القلم أوضح من محيط الدائرة المطبوع أو مثله: تُقاس به الصورة الأقل وضوحاً
  const mid = bg.slice().sort(), dark = 1 - Math.min(0.18, Math.max(0.07, (q.ring / Math.max(1, mid[mid.length >> 1])) * 0.7));
  // ١ خط الطالب، ٢ مطبوع لا يُعرف ما فوقه
  const s = (x, y) => { const i = Math.floor(x * OM_K) - X0, j = Math.floor(y * OM_K) - Y0; if (i < 0 || j < 0 || i >= w || j >= h) return 0; if (m[(j + Y0) * mw + i + X0]) return 2; return a[j * w + i] < bg[j * w + i] * dark ? 1 : 0; };
  return B.bub.map((u) => {
    const cx = B.x - u.x, cy = B.y + u.y, e = cx - r - 0.9 - u.w, yy = cy + u.h / 2, hh = r + u.h / 2;
    let best = 0;
    for (const [x0, x1] of [[cx - r, cx + r], [e, cx + r], [e, cx - r - 0.9]]) {
      const mx = (x0 + x1) / 2, ha = (x1 - x0) / 2;
      let hit = 0, miss = 0;
      for (let k = 0; k < 36; k++) {
        const c = Math.cos((k / 36) * 2 * Math.PI), n = Math.sin((k / 36) * 2 * Math.PI);
        let on = false, hid = 0, all = 0;
        for (let t = 0; t <= 1; t += 0.07) { const v = s(mx + c * (ha * 0.85 + t * (ha * 0.15 + 3.2)), yy + n * (hh * 0.8 + t * (hh * 0.2 + 2))); all++; if (v === 1) { on = true; break; } if (v === 2) hid++; }
        if (on) hit++; else if (hid < all * 0.4) miss++;
      }
      best = Math.max(best, hit >= 12 ? hit / (hit + miss) : Math.min(0.39, hit / 36));
    }
    return best;
  });
}
function omCircled(loc, x, lay, page, res) {
  const plan = omPlan(x, lay);
  if (!plan) return;
  res.forEach((q, i) => {
    const c = omLoops(loc, plan, page, lay.r, q, plan.pages[page][i]), o = c.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]), [a, b] = [o[0], o[1] || [0, 0]], v = q.os[a[1]][0];
    q.loop = c;
    // فيه خط لا يُعرف معناه: لا يُحسب بلا إجابة
    if (a[0] < 0.4) { if (q.v === OM_BLANK && a[0] > 0.15) { q.sure = false; q.why = 'faint'; } return; }
    const sure = a[0] >= 0.7 && b[0] < 0.5, blank = q.v === OM_BLANK, full = q.fill >= 0.6;
    if (blank || (q.why === 'faint' && !q.sure && (q.fill < 0.24 || q.v === v))) { q.v = v; q.sure = sure; q.why = b[0] >= 0.7 ? 'two' : 'faint'; } else if (o.some(([l, k]) => l >= (full ? 0.8 : 0.6) && q.os[k][0] !== q.v)) { q.sure = false; q.why = 'two'; }
  });
}

// ---- التصحيح بالكاميرا ----
let om = null; // { stream, timer, busy, votes, last, items: [{ id, x, s, page, ... }] }
Acts['om-open'] = (el) => {
  const x = exOf(el.dataset.ex);
  const man = x && x.yw && !x.ywOver ? T.students.filter((s) => exManual(s.id, x.yw)) : [];
  if (man.length) {
    const y = T.yw.find((z) => z.k === x.yw);
    openSheet(`<h3>درجات رصدتَها بيدك</h3><div class="sm-card"><p>رصدتَ بيدك درجات في «${esc(y ? y.name : '')}» (عدد الطلاب: ${man.length}). إذا صُحّحت ورقة أحدهم فأيّ الدرجتين تبقى في أعمال السنة؟</p>
      <button type="button" class="blue-btn wide" data-act="om-over" data-v="keep" data-ex="${x.id}">أبقِ ما رصدتُه بيدي</button>
      <button type="button" class="ghost-btn wide" data-act="om-over" data-v="new" data-ex="${x.id}">ضع درجة الاختبار مكانها</button>
      <p class="hint">درجة الاختبار تُحفظ في صفحة الاختبار في الحالين.</p></div>`);
    return;
  }
  omStart(x ? x.id : '');
};
Acts['om-over'] = (el) => { exOf(el.dataset.ex).ywOver = el.dataset.v; save(); omStart(el.dataset.ex); };
async function omStart(ex) {
  omEnd();
  om = { ex, stream: null, timer: 0, busy: false, votes: null, last: '', gone: 0, items: [], n: 0, cap: null, shot: false, since: 0, tries: 0 };
  openSheet(`<h3>${ic('camera')} صحّح بالكاميرا</h3>
    <div class="scan-view om-view" id="omView"><video id="omVid" playsinline muted autoplay></video><i class="om-fr"></i><p class="om-msg" id="omMsg">جارٍ فتح الكاميرا…</p></div>
    <button type="button" class="blue-btn wide" id="omSnap" data-act="om-snap" hidden>${ic('camera')} صوّر الورقة</button>
    <div class="om-ctl"><b id="omN">صُحّح 0</b><label class="ghost-btn sm file">${ic('image')} من الصور<input type="file" id="omFiles" accept="image/*" multiple hidden></label></div>
    <div id="omOut"></div>`, null, 'wide gray scan-sheet');
  const me = om;
  await omFonts(window);
  omCtx = document.createElement('canvas').getContext('2d'); omWs.clear();
  if (om === me) omCam();
}
function omEnd() {
  if (!om) return;
  clearTimeout(om.timer);
  if (om.stream) om.stream.getTracks().forEach((t) => t.stop());
  const lost = om.items.filter((i) => !i.sid).length;
  om = null;
  if (lost) toast(`لم تُرصد ${lost} من الأوراق: لم تختر أصحابها`);
}
const omSay = (t, ok) => { const m = $('omMsg'); if (m) { m.textContent = t; m.className = `om-msg${ok ? ' ok' : ''}`; } };
const OM_HINT = 'أظهر الزوايا الأربع وثبّت الجوال';
async function omCam() {
  const me = om;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('none');
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    if (om !== me || !$('omVid')) { st.getTracks().forEach((t) => t.stop()); return; }
    om.stream = st;
    const v = $('omVid'), tr = st.getVideoTracks()[0];
    // المعاينة بمقاس الكاميرا نفسها: ما في الإطار هو ما يُقرأ
    v.onresize = v.onloadedmetadata = () => { if (v.videoWidth && $('omView')) $('omView').style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`; };
    v.srcObject = st;
    try { if (tr.getCapabilities && (tr.getCapabilities().focusMode || []).includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); } catch { /* كاميرا لا تتيح ضبط التركيز */ }
    try { om.cap = window.ImageCapture ? new ImageCapture(tr) : null; } catch { om.cap = null; }
    $('omSnap').hidden = false;
    omSay(OM_HINT);
    omTick();
  } catch {
    if (om !== me || !$('omView')) return;
    $('omView').innerHTML = `<label class="scan-alt">${ic('camera')}<b>اضغط لتصوير ورقة</b><small>لم يُسمح للتطبيق بالكاميرا، فستُفتح كاميرا الجوال</small><input type="file" id="omFiles2" accept="image/*" capture="environment" hidden></label>`;
  }
}
let omCv = null;
function omGrab(src, w, h, max = 2000) {
  const k = Math.min(1, max / Math.max(w, h));
  omCv = omCv || document.createElement('canvas');
  omCv.width = Math.round(w * k); omCv.height = Math.round(h * k);
  const c = omCv.getContext('2d', { willReadFrequently: true });
  c.drawImage(src, 0, 0, omCv.width, omCv.height);
  return c.getImageData(0, 0, omCv.width, omCv.height);
}
function omTick() {
  if (!om || !$('omVid')) return;
  const v = $('omVid');
  const a = document.activeElement;
  // لا قراءة والمعلم يختار صاحب ورقة
  if (v.videoWidth && !om.shot && !document.hidden && !(a && a.dataset && a.dataset.om)) { try { omFrame(omGrab(v, v.videoWidth, v.videoHeight)); } catch (e) { console.warn(e); } }
  om.timer = setTimeout(omTick, 90);
}
// إطار من الكاميرا: تُقبل الورقة إذا اتفقت قراءتان، وما اختلف بين القراءات يُعرض على المعلم
function omFrame(img) {
  const loc = omLocate(img);
  if (loc.err) {
    if (++om.gone > 6) { om.last = ''; om.votes = null; if (!om.shot) omSay(OM_HINT); }
    if (loc.err === 'code' || loc.n > 1) omStuck(); else { om.since = 0; om.tries = 0; }
    return;
  }
  om.gone = 0;
  const key = JSON.stringify(loc.code);
  if (key === om.last) return;
  const P = omPaper(loc);
  if (P.err) { omSay(P.err); return; }
  if (omBlurry(P)) { omSay('ثبّت الجوال…'); omStuck(); return; }
  if (!om.votes || om.votes.key !== key) om.votes = { key, reads: [] };
  om.votes.reads.push(P);
  omSay('ثبّت الجوال…');
  const R = om.votes.reads, sg = (p) => JSON.stringify(p.res.map((q) => [q.v, q.sure]));
  const twin = R.slice(0, -1).some((p) => sg(p) === sg(P));
  if (!twin && R.length < 6) return;
  if (!twin) P.res.forEach((q, i) => { if (R.some((p) => p.res[i].v !== q.v)) { q.sure = false; q.why = q.why || 'faint'; } });
  om.last = key; om.votes = null;
  omAccept(P, loc, img);
}
const omBlurry = (P) => P.sharp < 14 || (P.sharp < 30 && P.res.filter((q) => !q.sure).length > P.res.length * 0.15);
// الفيديو أقل وضوحاً من الصورة: ورقة أمام الكاميرا لم تُقرأ منه تُلتقط لها صورة كاملة الدقة وحدها
function omStuck() {
  const now = Date.now();
  if (!om.since) { om.since = now; return; }
  if (om.cap && now - om.since > 1500 && om.tries < 4) { om.tries++; omShoot(); }
}
async function omShoot(hand) {
  const me = om;
  if (!me || me.shot || !$('omVid')) return;
  me.shot = true;
  omSay('يلتقط صورة أوضح…');
  let img = null;
  try {
    const blob = me.cap && await Promise.race([me.cap.takePhoto(), new Promise((_, no) => { setTimeout(() => no(new Error('slow')), 5000); })]);
    if (blob) { const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); if (om !== me) return; img = omGrab(bmp, bmp.width, bmp.height, 2400); bmp.close(); }
  } catch (e) { console.info(e); if (!hand) me.cap = null; }
  if (om !== me || !$('omVid')) return;
  const v = $('omVid');
  try {
    if (!img && v.videoWidth) img = omGrab(v, v.videoWidth, v.videoHeight);
    const loc = img ? omLocate(img) : { err: 'marks' }, P = loc.err ? loc : omPaper(loc);
    if (!loc.err && JSON.stringify(loc.code) === me.last) { if (hand) omSay('صُحّحت هذه الورقة. الورقة التالية', true); } else if (!P.err && P.sharp >= 14) { me.last = JSON.stringify(loc.code); me.votes = null; me.tries = 0; omAccept(P, loc, img); } else omSay(P.err && !loc.err ? P.err : OM_HINT);
  } catch (e) { console.warn(e); }
  me.shot = false; me.since = 0;
}
Acts['om-snap'] = () => omShoot(true);
function omPaper(loc) {
  const x = exams().find((z) => omHash(z.id, 13) === loc.code.ex && z.lays && z.lays[loc.code.lay]);
  if (!x) return { err: 'هذه الورقة من اختبار ليس في هذا الجهاز' };
  const lay = x.lays[loc.code.lay], m = omMarks(loc, lay, loc.code.page);
  omCircled(loc, x, lay, loc.code.page, m.res);
  return { x, lay, page: loc.code.page, s: loc.code.stu ? T.students.find((s) => omStuCode(s.id) === loc.code.stu) || null : null, ...m };
}
// صورة السؤال وحده من الورقة، ليراها المعلم عند الشك
function omCrop(loc, img, q, r) {
  const xs = q.os.map((o) => o[1]), ys = q.os.map((o) => o[2]);
  const x1 = Math.max(...xs) > 105 ? 199 : 103, x0 = Math.max(9, Math.min(...xs) - 24), y0 = Math.min(...ys) - r - 6.5, y1 = Math.max(...ys) + r + 1.5, k = 7;
  const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * k); c.height = Math.round((y1 - y0) * k);
  const g = c.getContext('2d'), o = g.createImageData(c.width, c.height), W = img.width, H = img.height;
  for (let y = 0, j = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, j += 4) { const [u, v] = loc.M(...omPlace(q, x0 + x / k, y0 + y / k)), a = Math.round(u - 0.5), b = Math.round(v - 0.5); if (a >= 0 && b >= 0 && a < W && b < H) { const p = (b * W + a) * 4; o.data[j] = img.data[p]; o.data[j + 1] = img.data[p + 1]; o.data[j + 2] = img.data[p + 2]; } o.data[j + 3] = 255; }
  g.putImageData(o, 0, 0);
  return c.toDataURL('image/jpeg', 0.8);
}
function omAccept(P, loc, img) {
  const it = { id: uid(), ex: P.x.id, sid: P.s ? P.s.id : '', page: P.page, qs: P.lay.pg.flat().map((q) => q[0]), ans: {}, chk: [], lost: 0, prev: null };
  for (const q of P.res) {
    const Q = P.x.qs.find((z) => z.id === q.qid);
    // سؤال تغيّر نصه أو اختياراته بعد الطباعة: لا يُصحَّح من هذه الورقة
    if (!Q || omQSig(Q) !== q.sig) { it.lost++; continue; }
    if (q.sure) it.ans[q.qid] = q.v;
    else it.chk.push({ q: q.qid, os: q.os.map((o) => o[0]), img: omCrop(loc, img, q, P.lay.r), why: q.why });
  }
  // الورقة نفسها مرة أخرى: تحل محل قراءتها الأولى، وما حسمه المعلم فيها يبقى
  const was = it.sid && om.items.find((i) => i.ex === it.ex && i.sid === it.sid && i.page === it.page);
  if (was) { it.prev = was.prev; for (const c of it.chk) if (was.chk.some((z) => z.q === c.q) && c.q in was.ans) it.ans[c.q] = was.ans[c.q]; om.items = om.items.filter((i) => i !== was); }
  om.items.unshift(it);
  ppTake(it, img, P.res);
  if (it.sid) omStore(it);
  om.since = 0; om.tries = 0;
  if (navigator.vibrate) navigator.vibrate(it.chk.length || !it.sid ? [40, 60, 40] : 60);
  const v = $('omView'); if (v) { v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash'); }
  omSay(it.sid ? (it.chk.length ? `${shortName(stuOf(it.sid))}: راجع ${it.chk.length} تحت` : `${shortName(stuOf(it.sid))} ✓  الورقة التالية`) : 'ورقة بلا اسم: اختر صاحبها تحت', true);
  omList();
}
// رصد الورقة للطالب: الإجابات ثم أعمال السنة
function omStore(it) {
  const x = exOf(it.ex), s = stuOf(it.sid), R = exRes(x, s.cls), old = R[s.id];
  if (!it.prev) {
    const m = (T.marksYW[s.id] || {})[x.yw], manual = x.yw && exManual(s.id, x.yw);
    it.prev = { r: old ? JSON.parse(JSON.stringify(old)) : null, m, keep: !!(x.ywKeep || {})[s.id] };
    if (manual && x.ywOver !== 'new') { x.ywKeep = x.ywKeep || {}; x.ywKeep[s.id] = 1; }
  }
  const r = { ...(old || {}), a: { ...((old || {}).a || {}) }, at: Date.now() };
  // ورقة من البنك: درجته من أسئلة هذه الورقة وحدها
  if (x.bank) { if (!r.qs || r.qs.join() !== it.qs.join()) r.a = {}; r.qs = it.qs; }
  delete r.s; delete r.abs;
  for (const c of it.chk) if (!(c.q in it.ans)) delete r.a[c.q];
  Object.assign(r.a, it.ans);
  R[s.id] = r;
  exToYW(s.id); save();
  ppPut(it);
}
function omItem(it) {
  const x = exOf(it.ex), s = it.sid && stuOf(it.sid);
  if (!x) return '';
  const left = it.chk.filter((c) => !(c.q in it.ans)), v = s ? exScore(x, exRes(x, s.cls)[s.id]) : null;
  const text = s && !left.length && exQsOf(x, exRes(x, s.cls)[s.id]).some((q) => exQScore(q, exRes(x, s.cls)[s.id] || {}) === null);
  return `<div class="sm-card om-it${left.length || !s ? ' wait' : ''}"><div class="om-top"><b class="grow">${s ? esc(s.name) : 'ورقة بلا اسم'}</b>${s ? `<span class="pill-blue${left.length ? ' part' : ''}">${v === null ? '-' : fmtScore(v)} / ${fmtScore(exTotal(x))}</span>` : ''}<button type="button" class="x" data-act="om-undo" data-id="${it.id}" aria-label="ألغِ هذه الورقة">${ic('undo')}</button></div>
    ${s ? '' : `<label>لمن هذه الورقة؟<select data-om="${it.id}"><option value="">اختر الطالب</option>${T.classes.map((c) => `<optgroup label="${esc(c.name)}">${studentsIn(c.id).map((z) => `<option value="${z.id}">${esc(z.name)}${omHasRes(x, z) ? ' (صُحّح)' : ''}</option>`).join('')}</optgroup>`).join('')}</select></label>`}
    ${left.map((c) => { const q = x.qs.find((z) => z.id === c.q); return `<div class="om-chk"><p class="hint">${c.why === 'two' ? 'اختار أكثر من جواب' : 'الإجابة غير واضحة'}: ماذا اختار؟</p><img src="${c.img}" alt=""><div class="chips">${c.os.map((o, k) => `<button type="button" class="chip" data-act="om-set" data-id="${it.id}" data-q="${c.q}" data-k="${k}">${q.type === 'tf' ? (o ? 'صح' : 'خطأ') : LETTERS[k]}</button>`).join('')}<button type="button" class="chip" data-act="om-set" data-id="${it.id}" data-q="${c.q}" data-k="-1">لا إجابة</button></div></div>`; }).join('')}
    ${it.lost ? `<p class="hint red">${it.lost} من أسئلة هذه الورقة تغيّرت في التطبيق بعد طباعتها فلم تُصحَّح.</p>` : ''}
    ${text ? '<p class="hint">بقي سؤال مقالي أو صفحة أخرى.</p>' : ''}
    ${s && !left.length ? ppOneBtn(x.id, s.id) : ''}</div>`;
}
function omList() {
  if (!om || !$('omOut')) return;
  $('omN').textContent = `صُحّح ${new Set(om.items.filter((i) => i.sid).map((i) => i.ex + i.sid)).size}`;
  const wait = (i) => !i.sid || i.chk.some((c) => !(c.q in i.ans));
  $('omOut').innerHTML = [...om.items.filter(wait), ...om.items.filter((i) => !wait(i))].map(omItem).join('');
  render();
}
const omIt = (id) => om && om.items.find((i) => i.id === id);
Acts['om-set'] = (el) => {
  const it = omIt(el.dataset.id), c = it.chk.find((z) => z.q === el.dataset.q), k = Number(el.dataset.k);
  it.ans[c.q] = k < 0 ? OM_BLANK : c.os[k];
  if (it.sid) omStore(it);
  omList();
};
Acts['om-undo'] = (el) => {
  const it = omIt(el.dataset.id);
  if (!armedIcon(el)) return;
  if (it.sid) {
    ppDel([ppKey(it)]);
    const x = exOf(it.ex), s = stuOf(it.sid), R = exRes(x, s.cls);
    if (it.prev.r) R[s.id] = it.prev.r; else delete R[s.id];
    if (!it.prev.keep && x.ywKeep) delete x.ywKeep[s.id];
    if (x.yw) { T.marksYW[s.id] = T.marksYW[s.id] || {}; if (it.prev.m === undefined) delete T.marksYW[s.id][x.yw]; else T.marksYW[s.id][x.yw] = it.prev.m; }
    save();
  }
  // ما قُرئ بعدها للطالب نفسه (صفحة أخرى) يُلغى معها
  const at = om.items.indexOf(it);
  om.items = om.items.filter((i, k) => i !== it && !(it.sid && k < at && i.ex === it.ex && i.sid === it.sid));
  om.last = ''; omList(); toast('أُلغيت الورقة');
};
const armedIcon = (el) => { if (el.dataset.armed) return true; el.dataset.armed = '1'; el.classList.add('danger-on'); toast('اضغط مرة أخرى لإلغاء هذه الورقة'); setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.classList.remove('danger-on'); } }, 4000); return false; };
document.addEventListener('change', async (e) => {
  if (!om) return;
  if (e.target.dataset.om) { const it = omIt(e.target.dataset.om); if (it && e.target.value) { it.sid = e.target.value; omStore(it); omList(); } return; }
  if (!['omFiles', 'omFiles2'].includes(e.target.id)) return;
  const files = [...e.target.files]; let bad = 0;
  for (const f of files) {
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }), img = omGrab(bmp, bmp.width, bmp.height, 2400), loc = omLocate(img), P = loc.err ? loc : omPaper(loc);
      if (!om) return;
      if (P.err || P.sharp < 14) bad++; else omAccept(P, loc, img);
    } catch { bad++; }
  }
  if (bad) toast(files.length === 1 ? 'لم تُقرأ الورقة: صوّرها كاملة بزواياها الأربع' : `${bad} من الصور لم تُقرأ`);
  e.target.value = '';
});
