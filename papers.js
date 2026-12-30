'use strict';
// الإصدار ٣٧: صورة كل ورقة تضليل تُحفظ وحدها أثناء تصحيحها، ثم تُجمع في ملف PDF واحد للتدقيق.
// فوق كل ورقة: اسم الطالب وفصله ودرجته وما رُصد له في كل سؤال، ليُقارن بالورقة نفسها.
// الصور في هذا الجهاز وحده (IndexedDB مع صور ملف الإنجاز): لا تُزامَن، ولا تدخل في النسخة الاحتياطية.

const PP_MAX = 1700, PP_FILE = 25 * 1048576; // ملف أكبر من ٢٥ م.ب يُقسم ليسهل إرساله
let ppKeys = new Set(), ppQueue = Promise.resolve(), ppFull = false, ppFiles = [];
const ppKey = (it) => `om:${it.ex}:${it.sid}:${it.page}`;
const ppOf = (ex) => [...ppKeys].filter((k) => { const [, e, s] = k.split(':'); return e === ex && stuOf(s); });
const ppDo = (fn) => { ppQueue = ppQueue.then(fn).catch((e) => { console.info(e); if (!ppFull) { ppFull = true; toast('صُحّحت الورقة، لكن تعذّر حفظ صورتها على هذا الجهاز'); } }); return ppQueue; };

// من omAccept: تُنسخ الصورة فوراً، لأن الإطار التالي يحل محلها
function ppTake(it, img, res) {
  const a = document.createElement('canvas'), c = document.createElement('canvas'), k = Math.min(1, PP_MAX / Math.max(img.width, img.height));
  a.width = img.width; a.height = img.height; a.getContext('2d').putImageData(img, 0, 0);
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, c.width, c.height);
  a.width = a.height = 0;
  it.pic = new Promise((r) => { c.toBlob(r, 'image/jpeg', 0.7); });
  it.os = res.map((q) => [q.qid, q.os.map((o) => o[0])]);
}
function ppPut(it) {
  if (!it.pic || !it.sid) return;
  const key = ppKey(it), pic = it.pic, os = it.os;
  it.pic = null;
  ppDo(async () => { const jpg = await pic; if (!jpg) throw new Error('jpg'); await Media.tx('readwrite', (s) => s.put({ jpg, os }, key)); ppKeys.add(key); });
}
const ppDel = (keys) => ppDo(async () => { if (keys.length) await Media.tx('readwrite', (s) => { keys.forEach((k) => s.delete(k)); }); keys.forEach((k) => ppKeys.delete(k)); });
ppDo(async () => {
  const all = await Media.tx('readonly', (s) => s.getAllKeys());
  ppKeys = new Set(all.filter((k) => String(k).startsWith('om:')));
  if (ppKeys.size && location.hash.startsWith('#exams/')) render();
});
const ppStep = (x) => { const n = ppOf(x.id).length; return n ? `<button type="button" class="om-step" data-act="pp-open" data-ex="${x.id}"><i>3</i><span><b>أرسل صور الأوراق للتدقيق</b><small>المحفوظ: ${n}، في ملف واحد مع الدرجات</small></span>${ic('send')}</button>` : ''; };

// صورة ورقة طالب واحد (وفوقها درجته وما رُصد له) تُرسل من قائمة المشاركة، أو تُحفظ إن لم تُتح
const ppOneOf = (ex, sid) => [...ppKeys].filter((k) => k.startsWith(`om:${ex}:${sid}:`)).sort();
const ppOneBtn = (ex, sid) => `<button type="button" class="ghost-btn sm pp-one" data-act="pp-one" data-ex="${ex}" data-id="${sid}">${ic('send')} أرسل صورتها</button>`;
Acts['pp-one'] = async (el) => {
  const x = exOf(el.dataset.ex), s = stuOf(el.dataset.id);
  el.disabled = true;
  let files = [];
  try {
    await ppQueue;
    for (const k of ppOneOf(x.id, s.id)) { const p = await ppPage(x, k); if (p) files.push(new File([p.jpg], `muallim-paper-${omNo(x, s)}${files.length ? `-${files.length + 1}` : ''}.jpg`, { type: 'image/jpeg' })); }
  } catch (e) { console.warn(e); files = []; }
  el.disabled = false;
  if (!files.length) { toast('صورة هذه الورقة ليست محفوظة على هذا الجهاز'); return; }
  const save = () => { files.forEach((f, i) => setTimeout(() => download(f, f.name), i * 1200)); toast('حُفظت صورة الورقة في الجوال'); };
  if (!(navigator.canShare && navigator.canShare({ files }))) { save(); return; }
  try { await navigator.share({ files }); } catch (e) { if (e && e.name !== 'AbortError') save(); }
};

// ---- الملف ----
function ppHead(g, W, H, x, s, rec) {
  const r = exRes(x, s.cls)[s.id], v = exScore(x, r), a = (r && r.a) || {}, F = 'Cairo, sans-serif';
  const marks = rec.os.map(([id, os], i) => { const q = x.qs.find((z) => z.id === id), k = os.indexOf(a[id]); return `${i + 1}:${a[id] === undefined ? '؟' : k < 0 ? '-' : q && q.type === 'tf' ? (a[id] ? 'ص' : 'خ') : LETTERS[k]}`; });
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#000'; g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
  const u = W / 100;
  g.font = `700 ${u * 2.6}px ${F}`;
  g.fillText(`${s.name} | ${(clsOf(s.cls) || {}).name || ''} | ${v === null ? '-' : fmtScore(v)} من ${fmtScore(exTotal(x))}`, W - u * 2, u * 2.6, W - u * 4);
  g.font = `600 ${u * 1.7}px ${F}`; g.textAlign = 'center';
  marks.forEach((t, i) => g.fillText(t, W - u * 2 - (i % 17 + 0.5) * (W - u * 4) / 17, u * (6 + Math.floor(i / 17) * 2.6)));
}
async function ppPage(x, key) {
  const [, , sid] = key.split(':'), rec = await Media.tx('readonly', (s) => s.get(key)), s = stuOf(sid);
  if (!rec || !s) return null;
  const bmp = await createImageBitmap(rec.jpg), c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false });
  const top = Math.round(bmp.width / 100 * (5 + Math.ceil(rec.os.length / 17) * 2.6));
  c.width = bmp.width; c.height = bmp.height + top;
  ppHead(g, c.width, top, x, s, rec);
  g.drawImage(bmp, 0, top); bmp.close();
  const blob = await new Promise((r) => { c.toBlob(r, 'image/jpeg', 0.7); }), out = { jpg: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
  c.width = c.height = 0;
  return out;
}
Acts['pp-open'] = async (el) => {
  const x = exOf(el.dataset.ex);
  openSheet(`<h3>${ic('file-lines')} صور الأوراق</h3><div id="ppOut"><div class="sm-card"><p class="om-wait">جارٍ تجهيز الملف…</p></div></div>`);
  const out = $('ppOut'), at = (k) => { const [, , sid, pg] = k.split(':'), s = stuOf(sid), c = T.classes.findIndex((z) => z.id === s.cls); return [c, s.name, Number(pg)]; };
  await ppQueue;
  const keys = ppOf(x.id).map((k) => [k, at(k)]).sort(([, a], [, b]) => a[0] - b[0] || a[1].localeCompare(b[1], 'ar') || a[2] - b[2]).map(([k]) => k);
  const parts = [[]]; let size = 0, n = 0;
  try {
    for (const k of keys) {
      if ($('ppOut') !== out) return;
      out.querySelector('.om-wait').textContent = `جارٍ تجهيز الملف: ${n + 1} من ${keys.length}`;
      const p = await ppPage(x, k);
      if (!p) continue;
      if (size + p.jpg.length > PP_FILE) { parts.push([]); size = 0; }
      parts[parts.length - 1].push(p); size += p.jpg.length; n++;
    }
    if ($('ppOut') !== out) return;
    ppFiles = parts.map((p, i) => new File([scanPdf(p)], `muallim-papers-${today()}${parts.length > 1 ? `-${i + 1}` : ''}.pdf`, { type: 'application/pdf' }));
  } catch (e) { console.warn(e); if ($('ppOut') === out) out.innerHTML = '<div class="sm-card"><p>تعذّر تجهيز الملف على هذا الجوال.</p></div>'; return; }
  const can = navigator.canShare && navigator.canShare({ files: ppFiles });
  out.innerHTML = `<div class="sm-card scan-done"><b>${ic('check')} الملف جاهز (عدد الأوراق: ${n}${parts.length > 1 ? `، عدد الملفات: ${parts.length}` : ''})</b>
    <button type="button" class="blue-btn wide" data-act="pp-save">${ic('down')} احفظ الملف</button>
    ${can ? `<button type="button" class="ghost-btn" data-act="pp-share">${ic('send')} شاركه</button>` : ''}
    <p class="hint">بعد الحفظ أرفقه في محادثة Claude. فيه أسماء الطلاب ودرجاتهم.</p>
    <button type="button" class="ghost-btn sm red" data-act="pp-del" data-ex="${x.id}">${ic('trash')} احذف الصور من الجوال</button></div>`;
};
Acts['pp-save'] = () => { ppFiles.forEach((f, i) => setTimeout(() => download(f, f.name), i * 1200)); };
Acts['pp-share'] = async () => { try { await navigator.share({ files: ppFiles }); } catch (e) { if (e && e.name !== 'AbortError') toast('تعذّرت المشاركة؛ احفظ الملف'); } };
Acts['pp-del'] = async (el) => { if (!armed(el)) return; await ppDel(ppOf(el.dataset.ex)); closeSheet(); render(); toast('حُذفت الصور، والدرجات كما هي'); };
