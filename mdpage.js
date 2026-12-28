// التعبئة داخل صفحة «إعداد الدرس» في منصة مدرستي. هذا الملف يعمل في صفحة المنصة نفسها (لا في التطبيق):
// تستدعيه الإشارة المرجعية «تعبئة» في كروم وهو داخل حسابه، فيعبّئ باختياراته المحفوظة أو بتحضير منسوخ من التطبيق:
// الخطوة الأولى (المعلومات الأساسية) يضغط «التالي»، وفي الثانية يؤشّر كل الأهداف وكل المحتوى الرقمي،
// والاستراتيجيات والوسائل التي اختارها المعلم، ويكتب مهارات التفكير وإغلاق الدرس وتعليمات المعلم.
// لا يحفظ ولا يرسل شيئاً: المعلم يراجع ثم يضغط «حفظ وإنهاء» بنفسه.
// في التطبيق نفسه (Acts معرّفة) لا يفعل شيئاً.
(function () {
  function mdFill() {
    var MARK = 'مساعد المعلم|تحضير';
    var SECS = [['goals', ['الأهداف التي سيكتسبها', 'الاهداف التي سيكتسبها', 'أهداف الدرس']], ['digital', ['المحتوى الرقمي']], ['strat', ['استراتيجيات التدريس', 'إستراتيجيات التدريس']], ['tools', ['الوسائل التعليمية']],
      ['think', ['مهارات التفكير']], ['close', ['إغلاق الدرس', 'غلق الدرس']], ['notes', ['تعليمات المعلم']], ['acts', ['إثراءات المعلم', 'يتعين عليك إضافة']]];
    var TEXTS = { think: 'مهارات التفكير', close: 'إغلاق الدرس', notes: 'تعليمات المعلم' };
    var norm = function (s) { return String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[:：*()\s]+/g, ' ').trim(); };
    var old = document.getElementById('mlm-box');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'mlm-box';
    box.setAttribute('style', 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#fff;color:#111;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.35);padding:14px;font:15px/1.7 Tahoma,sans-serif;direction:rtl;text-align:right;max-height:65vh;overflow:auto');
    document.body.appendChild(box);
    var btn = 'border:0;border-radius:12px;padding:8px 14px;margin:4px 0 0 6px;font:inherit;';
    function show(html) {
      box.innerHTML = '<b style="color:#1a8f5c">مساعد المعلم</b><button id="mlm-x" style="float:left;border:0;background:#eee;border-radius:50%;width:30px;height:30px">✕</button><div style="clear:both;margin-top:4px">' + html + '</div>';
      document.getElementById('mlm-x').onclick = function () { box.remove(); };
    }
    var visible = function (el) { var r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0 || el.offsetParent !== null; };
    // عناوين الأقسام بترتيبها في الصفحة
    function heads() {
      var out = [];
      document.querySelectorAll('h1,h2,h3,h4,h5,h6,label,span,div,p,b,strong,legend,mat-label').forEach(function (el) {
        if (el.closest('#mlm-box') || el.querySelector('input,textarea,[role=checkbox]') || !el.getClientRects().length) return;
        var t = norm(el.textContent);
        if (!t || t.length > 90) return;
        SECS.forEach(function (s) { if (s[1].some(function (n) { return t.indexOf(norm(n)) >= 0; })) out.push({ k: s[0], el: el }); });
      });
      // الأعمق فقط (لا الحاوية التي تضم العنوان)
      return out.filter(function (h) { return !out.some(function (o) { return o !== h && o.k === h.k && h.el.contains(o.el); }); });
    }
    var before = function (a, b) { return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); };
    // القسم الذي يقع فيه عنصر: آخر عنوان قبله
    function secOf(el, H) { var k = '', last = null; H.forEach(function (h) { if (before(h.el, el) && (!last || before(last, h.el))) { last = h.el; k = h.k; } }); return k; }
    function boxes() {
      var out = [];
      document.querySelectorAll('input[type=checkbox], [role=checkbox]').forEach(function (el) {
        if (el.closest('#mlm-box') || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
        if (el.matches('[role=checkbox]') && el.querySelector('input[type=checkbox]')) return;
        out.push(el);
      });
      if (out.length) return out;
      // مربعات مرسومة بلا خانة حقيقية: عنصر صنفه فيه checkbox ولا يحوي مثله
      document.querySelectorAll('[class*=checkbox], [class*=Checkbox], [class*=check-box]').forEach(function (el) {
        if (el.closest('#mlm-box') || !el.getClientRects().length || el.querySelector('[class*=checkbox], [class*=Checkbox], [class*=check-box]')) return;
        out.push(el);
      });
      return out;
    }
    var isOn = function (el) { return el.checked === true || el.getAttribute('aria-checked') === 'true' || (el.tagName !== 'INPUT' && /(^|[\s_-])(checked|active|selected|highlight)\b/i.test(el.className && typeof el.className === 'string' ? el.className : '')); };
    function textOf(el) {
      var l = el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]'));
      if (l && norm(l.textContent)) return norm(l.textContent);
      var p = el.parentElement;
      for (var i = 0; i < 4 && p; i++, p = p.parentElement) { var t = norm(p.textContent); if (t) return t.length < 120 ? t : ''; }
      return norm(el.getAttribute('aria-label'));
    }
    function tick(el) {
      if (isOn(el)) return true;
      el.click();
      if (!isOn(el)) { var l = el.closest('label') || el.parentElement; if (l) l.click(); }
      return isOn(el);
    }
    function write(el, text) {
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text);
      } else el.innerText = text;
      ['input', 'change', 'keyup', 'blur'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
      el.style.outline = '3px solid #5fcf80';
    }
    var list = function (s) { return String(s || '').split(/[،,\n;؛]+/).map(norm).filter(Boolean); };
    // لكل اختيار مطلوب: المربع الذي نصه مثله تماماً، وإلا أقرب مربع يحتويه
    function pick(items, wants) {
      var out = [];
      wants.forEach(function (w) {
        var hit = items.filter(function (it) { return it.t === w; })[0] || items.filter(function (it) { return it.t.indexOf(w) >= 0 || (it.t.length > 3 && w.indexOf(it.t) >= 0); }).sort(function (a, b) { return a.t.length - b.t.length; })[0];
        if (hit && out.indexOf(hit) < 0) out.push(hit);
      });
      return out;
    }

    // ---- الواجب: يضيفه المعلم بيده مرة واحدة والزر يراقب، ثم يعيد الخطوات نفسها في كل درس ----
    // تُحفظ الخطوات في جوال المعلم فقط (localStorage['mlm-hw'] على موقع المنصة)، ولا يُضغط «حفظ وإنهاء» ولا «حذف» أبداً.
    var HWKEY = 'mlm-hw';
    var ROW = 'li,tr,[role=option],[role=row],[role=listitem],mat-option,.card';
    var hwSteps = function () { try { var h = JSON.parse(localStorage.getItem(HWKEY)); return Array.isArray(h) && h.length ? h : null; } catch (e) { return null; } };
    var forbidden = function (t) { return t.indexOf('حفظ وانهاء') >= 0 || t.indexOf('حذف') >= 0; };
    // الصفحة وما فيها من إطارات الموقع نفسه
    function docs() { var out = [document]; [].slice.call(document.querySelectorAll('iframe')).forEach(function (f) { try { if (f.contentDocument && f.contentDocument.body && f.getClientRects().length) out.push(f.contentDocument); } catch (e) { /* إطار من موقع آخر */ } }); return out; }
    var isBox = function (el) { return el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio'); };
    var isText = function (el) { return el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|image)$/.test(el.type)); };
    var DLG = '[role=dialog],dialog[open],.modal,.p-dialog,mat-dialog-container,.cdk-overlay-pane';
    var inDlg = function (el) { return !!el.closest(DLG) || el.ownerDocument !== document; };
    var sig = function (el) { return el.tagName + '.' + String(el.getAttribute('class') || '').split(/\s+/).filter(function (c) { return c && !/active|selected|checked|focus|hover|open|show|dirty|touched|valid|pristine/i.test(c); }).slice(0, 2).join('.'); };
    // اسم العنصر: نص الزر، أو اسم الخانة المكتوب لها أو قبلها
    function nameOf(el) {
      if (!isBox(el) && !isText(el) && el.tagName !== 'SELECT') return norm(el.textContent || el.value || el.getAttribute('aria-label') || el.title).slice(0, 80);
      var l = el.closest('label') || (el.id && el.ownerDocument.querySelector('label[for="' + CSS.escape(el.id) + '"]'));
      if (l && norm(l.textContent) && el.tagName !== 'SELECT') return norm(l.textContent).slice(0, 80);
      if (l && l !== el.closest('label')) return norm(l.textContent).slice(0, 80);
      var t = norm(el.getAttribute('aria-label') || el.placeholder || el.name || '');
      if (t) return t.slice(0, 80);
      var p = el.previousElementSibling || (el.parentElement && el.parentElement.previousElementSibling);
      return p ? norm(p.textContent).slice(0, 80) : '';
    }
    function sameKind(st) {
      var out = [];
      docs().forEach(function (d) { [].slice.call(d.querySelectorAll(st.tag)).forEach(function (el) { if (!el.closest('#mlm-box') && !el.disabled && (isBox(el) || el.getClientRects().length) && (!st.type || el.type === st.type) && inDlg(el) === st.dlg) out.push(el); }); });
      return out;
    }
    var days = function (a, b) { return Math.round((a - b) / 864e5); };
    var midnight = function () { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
    function stepOf(el, a) {
      var st = { a: a, tag: el.tagName.toLowerCase(), type: el.tagName === 'INPUT' ? el.type : '', name: nameOf(el), sig: sig(el), dlg: inDlg(el), row: !!el.closest(ROW) };
      if (el.id && !/\d/.test(el.id)) st.id = el.id;
      var same = sameKind(st);
      st.n = Math.max(0, same.filter(function (x) { return nameOf(x) === st.name; }).indexOf(el));
      if (st.row) st.i = Math.max(0, same.filter(function (x) { return x.closest(ROW) && sig(x) === st.sig; }).indexOf(el));
      if (a === 'set') {
        if (el.tagName === 'SELECT') st.v = norm(el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : '');
        else { st.v = el.isContentEditable ? el.innerText : el.value; if (/^\d{4}-\d{2}-\d{2}/.test(st.v)) st.day = days(Date.parse(st.v.slice(0, 10)), midnight()); }
        // ما كتبه من نص واجب الدرس أو اسمه يتبدل بنص الدرس التالي واسمه
        if (cur && cur.f && cur.f.hw && norm(st.v) === norm(cur.f.hw)) st.from = 'hw'; else if (cur && norm(st.v) === norm(cur.t)) st.from = 't';
      } else if (isBox(el)) st.on = el.checked;
      return st;
    }
    // العنصر نفسه في درس آخر. «late»: طال الانتظار، فإن كان من قائمة (اسم الواجب يختلف من درس لآخر) يؤخذ ما في موضعه
    function findStep(st, late) {
      var same = sameKind(st), hit = null;
      if (st.id) hit = same.filter(function (x) { return x.id === st.id; })[0];
      if (!hit) { var eq = same.filter(function (x) { return nameOf(x) === st.name; }); if (st.name) hit = eq[st.n] || (st.row ? eq[eq.length - 1] : eq.length === 1 ? eq[0] : null); else if (eq.length === 1 && st.sig === sig(eq[0])) hit = eq[0]; }
      if (!hit && late && st.row) { var L = same.filter(function (x) { return x.closest(ROW) && sig(x) === st.sig; }); hit = L[Math.min(st.i || 0, L.length - 1)] || null; }
      return hit;
    }
    function teach(done) {
      var steps = [], seen = [];
      function push(st) {
        var last = steps[steps.length - 1];
        if (st.a === 'set' && last && last.a === 'set' && last.tag === st.tag && last.name === st.name && last.n === st.n) steps[steps.length - 1] = st; else steps.push(st);
        var c = document.getElementById('mlm-n'); if (c) c.textContent = 'حفظت ' + steps.length + ' خطوة';
      }
      function onClick(e) {
        var t = e.target;
        if (!t || !t.closest || t.closest('#mlm-box')) return;
        var l = t.closest('label');
        if (l && l.control && l.control !== t && isBox(l.control)) return; // ضغطة على خانة الاختيار تصل بعدها
        var el = t.closest('button,a,input,select,textarea,[contenteditable=true],[role=button],[role=option],[role=tab],[role=menuitem],[role=checkbox],[role=radio],mat-option,li,tr') || t;
        if (el.tagName === 'SELECT' || (isText(el) && !el.readOnly)) return;
        if (forbidden(nameOf(el))) { stop(); return; }
        if (el.type === 'file') { alertBad(); return; }
        push(stepOf(el, 'click'));
      }
      function onChange(e) { var el = e.target; if (!el || !el.closest || el.closest('#mlm-box') || isBox(el) || el.type === 'file') return; if (isText(el) || el.tagName === 'SELECT') push(stepOf(el, 'set')); }
      function alertBad() { var c = document.getElementById('mlm-n'); if (c) c.textContent = 'إرفاق ملف لا يمكن إعادته آلياً؛ اختر واجباً من البنك أو نصاً.'; }
      function hook() { docs().forEach(function (d) { if (seen.indexOf(d) >= 0) return; seen.push(d); d.addEventListener('click', onClick, true); d.addEventListener('change', onChange, true); }); }
      function stop() {
        clearInterval(iv);
        seen.forEach(function (d) { d.removeEventListener('click', onClick, true); d.removeEventListener('change', onChange, true); });
        if (steps.length) { try { localStorage.setItem(HWKEY, JSON.stringify(steps)); } catch (e) { report('لم يسمح المتصفح بحفظ الطريقة.'); return; } }
        done(steps.length);
      }
      hook(); var iv = setInterval(hook, 500);
      show('<b>أضف الواجب الآن بيدك كالمعتاد، وأنا أحفظ الطريقة.</b><br><span id="mlm-n" style="color:#666"></span><button id="mlm-done" style="' + btn + 'background:#1a8f5c;color:#fff">انتهيت</button>');
      document.getElementById('mlm-done').onclick = stop;
    }
    function replay(steps, done) {
      var i = 0, notes = [];
      (function next() {
        if (i >= steps.length) { done(null, notes); return; }
        var st = steps[i], t0 = Date.now();
        show('<p>أضيف الواجب… ' + (i + 1) + ' من ' + steps.length + '</p>');
        (function look() {
          var ms = Date.now() - t0, el = findStep(st, ms > 5000);
          if (!el && ms < 12000) { setTimeout(look, 250); return; }
          if (!el || forbidden(nameOf(el))) { done(st.name || 'خانة بلا اسم', notes); return; }
          if (st.from && !(cur && (st.from === 't' ? cur.t : cur.f && cur.f.hw))) { done('نص واجب هذا الدرس غير موجود', notes); return; }
          if (st.a === 'set') {
            if (el.tagName === 'SELECT') {
              var o = [].slice.call(el.options).filter(function (x) { return norm(x.text) === st.v; })[0];
              if (!o) { if (ms < 12000) { setTimeout(look, 250); return; } done(st.name + ': ' + st.v, notes); return; }
              el.value = o.value; ['input', 'change'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
            } else write(el, st.from ? (st.from === 't' ? cur.t : cur.f.hw) : st.day === undefined ? st.v : new Date(midnight() + st.day * 864e5).toISOString().slice(0, 10) + st.v.slice(10));
          } else {
            if (st.row) { var r = norm(el.closest(ROW) ? el.closest(ROW).textContent : '').slice(0, 60); if (r && notes.indexOf(r) < 0) notes.push(r); }
            if (!isBox(el) || el.checked !== st.on) el.click();
          }
          i++; setTimeout(next, 600);
        })();
      })();
    }
    // بعد التعبئة: يضيف الواجب إن تعلّمه، وإلا يعرض أن يتعلّمه
    function homework(html, miss) {
      var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
      var end = '<p><b>راجع ثم اضغط «حفظ وإنهاء».</b></p>';
      function offer(msg, label) {
        report(html + msg + '<button id="mlm-teach" style="' + btn + 'background:#1a8f5c;color:#fff">' + label + '</button>', miss);
        document.getElementById('mlm-teach').onclick = function () { teach(function (n) { report(n ? '<p style="color:#23843f">✓ حفظت طريقة الواجب، وسأضيفه وحدي من الدرس القادم.</p>' + end : '<p>لم تُسجَّل أي خطوة.</p>'); }); };
      }
      var steps = hwSteps();
      if (!steps) { offer('<p><b>الواجب:</b> أضفه بيدك هذه المرة فقط، وأحفظ طريقتك فأضيفه وحدي بعدها.</p>', 'علّمني إضافة الواجب'); return; }
      replay(steps, function (bad, notes) {
        if (bad) offer('<p style="color:#c0392b">توقفت في الواجب عند: ' + esc(bad) + '. أكمله بيدك، أو علّمني من جديد.</p>', 'علّمني من جديد');
        else offer('<p style="color:#23843f">✓ نفّذت خطوات إضافة الواجب' + (notes.length ? '، واخترت: ' + esc(notes.join('، ')) : '') + '. تأكد من ظهوره في الصفحة.</p>' + end, 'غيّر طريقة الواجب');
      });
    }

    function fill(data) {
      var H = heads();
      var has = function (k) { return H.some(function (h) { return h.k === k; }); };
      // الخطوة الأولى: «التالي» ثم انتظار الخطوة الثانية
      if (!has('goals') && !has('strat')) {
        var next = [].slice.call(document.querySelectorAll('button, a, [role=button], input[type=button], input[type=submit]')).filter(function (b) { var t = norm(b.textContent || b.value); return t.indexOf('التالي') >= 0 && t.length < 14 && visible(b) && !b.disabled; })[0];
        if (!next) { report('لم أجد في هذه الصفحة خانات التحضير. افتح «إعداد الدرس» للحصة ثم اضغط «تعبئة».'); return; }
        show('<p>أنتقل إلى الخطوة الثانية…</p>');
        next.click();
        var n = 0, iv = setInterval(function () { n++; var H2 = heads(); if (H2.some(function (h) { return h.k === 'goals' || h.k === 'strat'; })) { clearInterval(iv); setTimeout(function () { fill(data); }, 1200); } else if (n > 80) { clearInterval(iv); report('لم تظهر الخطوة الثانية. اضغط «التالي» بنفسك ثم «تعبئة» مرة أخرى.'); } }, 250);
        return;
      }
      var f = data.f || {}, got = { goals: 0, digital: 0, strat: [], tools: [] }, wants = { strat: list(f.strat), tools: list(f.tools) };
      var items = { strat: [], tools: [] };
      boxes().forEach(function (el) {
        var k = secOf(el, H);
        if (k === 'goals' || k === 'digital') { if (tick(el)) got[k]++; }
        else if (items[k]) items[k].push({ el: el, t: textOf(el) });
      });
      ['strat', 'tools'].forEach(function (k) { pick(items[k], wants[k]).forEach(function (it) { if (tick(it.el)) got[k].push(it.t); }); });
      var wrote = [], miss = [];
      Object.keys(TEXTS).forEach(function (k) {
        if (!f[k]) return;
        var h = H.filter(function (x) { return x.k === k; })[0], el = null;
        if (h) el = [].slice.call(document.querySelectorAll('textarea, [contenteditable=true], input[type=text]')).filter(function (x) { return before(h.el, x) && !x.closest('#mlm-box'); })[0];
        if (!el) { var ph = [].slice.call(document.querySelectorAll('textarea')).filter(function (x) { return norm(x.placeholder).indexOf(norm(TEXTS[k]).split(' ')[0]) >= 0; })[0]; el = ph || null; }
        if (el) { write(el, k === 'notes' ? f[k].slice(0, 500) : f[k]); wrote.push(TEXTS[k]); } else miss.push(TEXTS[k]);
      });
      if (wants.strat.length && !got.strat.length) miss.push('الاستراتيجيات');
      if (wants.tools.length && !got.tools.length) miss.push('الوسائل');
      var lines = [];
      if (got.goals) lines.push('✓ الأهداف: أشّرتها كلها (' + got.goals + ')'); else miss.push('الأهداف');
      if (got.digital) lines.push('✓ المحتوى الرقمي: أشّرته كله (' + got.digital + ')');
      if (got.strat.length) lines.push('✓ الاستراتيجيات: ' + got.strat.join('، '));
      if (got.tools.length) lines.push('✓ الوسائل: ' + got.tools.join('، '));
      if (wrote.length) lines.push('✓ كتبت: ' + wrote.join('، '));
      lines.push('<small style="color:#888">وجدت في الصفحة: ' + H.length + ' أقسام، ' + boxes().length + ' مربعات</small>');
      homework((cur ? '<b>«' + cur.t.replace(/</g, '&lt;') + '»</b>' : '') + '<p style="color:#23843f">' + lines.join('<br>') + '</p>' + (miss.length ? '<p style="color:#c0392b">لم أجد: ' + miss.join('، ') + '</p>' : '') +
        (f.hw ? '<button id="mlm-hw" style="' + btn + 'background:#eef;color:#3478f6">انسخ نص الواجب</button><br>' : ''), miss.length);
      var hb = document.getElementById('mlm-hw');
      if (hb) hb.onclick = function () { navigator.clipboard.writeText(f.hw).then(function () { hb.textContent = 'نُسخ، الصقه في نافذة الواجب'; }, function () { prompt('انسخ الواجب', f.hw); }); };
    }
    // ما في الصفحة من أقسام وخانات (بلا أي بيانات طلاب) يُرسل لمن صمّم التطبيق إن لم تُعرف الصفحة
    function report(html, withRep) {
      show((html.charAt(0) === '<' ? html : '<p>' + html + '</p>') + '<button id="mlm-rep" style="' + btn + 'background:#eef;color:#3478f6">انسخ تقريراً للمصمم</button>');
      document.getElementById('mlm-rep').onclick = function () {
        var H = heads(), B = boxes();
        var rep = 'تقرير صفحة مدرستي\n' + location.pathname + '\nالعناوين: ' + H.map(function (h) { return h.k + '=' + norm(h.el.textContent).slice(0, 40) + '<' + h.el.tagName.toLowerCase() + '>'; }).join(' | ') +
          '\nالمربعات: ' + B.length + ' ' + B.slice(0, 40).map(function (b) { return (secOf(b, H) || '?') + ':' + b.tagName.toLowerCase() + (b.className && typeof b.className === 'string' ? '.' + b.className.split(/\s+/)[0] : '') + ':' + textOf(b).slice(0, 25); }).join(' | ') +
          '\nالخانات: ' + [].slice.call(document.querySelectorAll('textarea,[contenteditable=true]')).map(function (x) { return x.tagName.toLowerCase() + ':' + norm(x.placeholder || '').slice(0, 30) + ':' + (secOf(x, H) || '?'); }).join(' | ') +
          '\nالأزرار: ' + [].slice.call(document.querySelectorAll('button')).map(function (b) { return norm(b.textContent).slice(0, 20); }).filter(Boolean).slice(0, 30).join(' | ');
        var rb = this;
        navigator.clipboard.writeText(rep).then(function () { rb.textContent = 'نُسخ التقرير، أرسله'; }, function () { prompt('انسخ هذا', rep); });
      };
    }
    function start(raw) {
      var i = raw.indexOf(MARK);
      if (i < 0) { ask(); return; }
      try { fill(JSON.parse(raw.slice(i + MARK.length))); } catch (e) { report('التحضير المنسوخ ناقص. انسخه من التطبيق مرة أخرى. (' + e.message + ')'); }
    }
    // بلا تحضير منسوخ: اختيارات المعلم ونصوصه المحفوظة في هذا الجوال تُستعمل لكل درس، ويعدّلها من هنا متى شاء
    var STRAT = ['الفصل المقلوب', 'التعلم التعاوني', 'التعلم التشاركي', 'التعلم الذاتي', 'التعلم بالاكتشاف', 'التعلم المبني على حل المشكلات', 'التعلم المبني على المشاريع', 'التعلم المبني على اللعب', 'التعلم بالنمذجة', 'التعلم المتمايز', 'الخرائط الذهنية', 'العصف الذهني', 'دراسة حالة'];
    var TOOLS = ['الكتاب', 'كتب الكترونية', 'السبورة التقليدية', 'السبورة الذكية', 'الأقلام', 'جهاز عرض البيانات', 'جهاز الحاسب', 'صورة توضيحية', 'عروض تقديمية', 'الوسائط المتعددة (سمعية - بصرية)'];
    var MINE = { strat: ['التعلم التعاوني', 'العصف الذهني'], tools: ['الكتاب', 'السبورة التقليدية', 'الأقلام'], think: 'الملاحظة، والتحليل، والمقارنة، والاستنتاج.', close: 'تلخيص أهم أفكار الدرس مع الطلاب، وأسئلة سريعة للتحقق من الفهم.', notes: 'مراجعة الدرس من الكتاب، وحل أسئلة التقويم، والاستعداد للدرس القادم.' };
    // دروس الكتاب بتحضيرها (mdlessons.js من موقع التطبيق): [{ t: اسم الدرس، f: { strat, tools, think, close, notes, hw } }]
    var LES = [], cur = null;
    function loadLessons(cb) {
      if (window.MLM_LESSONS) { LES = window.MLM_LESSONS; cb(); return; }
      var s = document.createElement('script'), end = false, go = function () { if (end) return; end = true; LES = Array.isArray(window.MLM_LESSONS) ? window.MLM_LESSONS : []; cb(); };
      s.src = 'https://mohanndj.github.io/muallim/mdlessons.js?' + Date.now(); s.onload = go; setTimeout(go, 5000);
      // منعت المنصة الملف: يُدرج نصه
      s.onerror = function () { fetch(s.src).then(function (r) { return r.text(); }).then(function (t) { var i = document.createElement('script'); i.textContent = t; document.head.appendChild(i); go(); }).catch(go); };
      document.head.appendChild(s);
    }
    // اسم الدرس كما يُقارن: بلا تشكيل ولا رموز، والأرقام لاتينية وبترتيب ثابت («الآيات (9-1)» = «الآيات (1-9)»)
    function key(t) { return norm(t).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/(\d+)\s*[-–—]\s*(\d+)/g, function (m, a, b) { return Math.min(a, b) + ' ' + Math.max(a, b); }).replace(/[^\u0621-\u064a0-9]+/g, ' ').trim(); }
    // الدرس المفتوح: اختيار قائمة «الدرس» أولاً ثم نص الصفحة؛ أطول اسم موجود، وإن تساوى درسان فلا يُخمَّن
    function detect() {
      var hitsIn = function (t) {
        var hay = ' ' + key(t) + ' ', hits = LES.filter(function (l) { return hay.indexOf(' ' + key(l.t) + ' ') >= 0; });
        return hits.filter(function (l) { return !hits.some(function (o) { return o !== l && (' ' + key(o.t) + ' ').indexOf(' ' + key(l.t) + ' ') >= 0 && key(o.t) !== key(l.t); }); });
      };
      var texts = [].slice.call(document.querySelectorAll('select')).filter(function (x) { return !x.closest('#mlm-box'); }).map(function (x) { return x.selectedIndex >= 0 ? x.options[x.selectedIndex].text : ''; }).reverse();
      var words = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) { var p = n.parentElement; if (p && n.nodeValue.trim() && !p.closest('#mlm-box,select,script,style') && p.getClientRects().length) words.push(n.nodeValue); }
      // ما كُتب بعد كلمة «الدرس» أولاً: اسم الوحدة قد يكون اسم درس آخر («الطهارة»)
      words.forEach(function (x, i) { var k = key(x); if (k === 'الدرس' || k === 'اسم الدرس') texts.push(words[i + 1] || ''); else if (/^(اسم )?الدرس /.test(k)) texts.push(x); });
      texts.push(words.join(' | '));
      for (var i = 0; i < texts.length; i++) { var h = hitsIn(texts[i]); if (h.length === 1) return h[0]; if (h.length) return null; }
      return null;
    }
    function mine() { try { var m = JSON.parse(localStorage.getItem('mlm-fill')); if (m && typeof m === 'object') Object.keys(MINE).forEach(function (k) { if (Array.isArray(MINE[k]) ? Array.isArray(m[k]) : typeof m[k] === 'string') MINE[k] = m[k]; }); } catch (e) { /* أول مرة */ } return MINE; }
    function ask() {
      var m = mine(), esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
      var opts = function (k, all) { return all.map(function (o) { return '<label style="display:inline-block;background:#f2f2f7;border-radius:12px;padding:5px 10px;margin:3px 0 3px 5px"><input type="checkbox" data-mlm="' + k + '" value="' + esc(o) + '"' + (m[k].indexOf(o) >= 0 ? ' checked' : '') + ' style="margin-left:6px;width:18px;height:18px;vertical-align:middle">' + esc(o) + '</label>'; }).join(''); };
      var area = function (k) { return '<b>' + TEXTS[k] + '</b><textarea data-mlm="' + k + '"' + (k === 'notes' ? ' maxlength="500"' : '') + ' style="display:block;box-sizing:border-box;width:100%;height:64px;margin:2px 0 8px;border:1px solid #ccc;border-radius:10px;padding:6px;font:inherit;color:#111;background:#fff">' + esc(m[k]) + '</textarea>'; };
      cur = detect();
      show((LES.length ? '<label>الدرس <select id="mlm-les" style="width:100%;font:inherit;padding:8px;border-radius:10px;border:1px solid #ccc;background:#fff;color:#111"><option value="">بلا درس: نصوصي العامة</option>' + LES.map(function (l, i) { return '<option value="' + i + '"' + (l === cur ? ' selected' : '') + '>' + esc(l.t) + '</option>'; }).join('') + '</select></label>' + (cur ? '' : '<small style="color:#c0392b">لم أعرف الدرس من الصفحة، فاختره.</small>') : '') +
        '<button id="mlm-go" style="' + btn + 'background:#1a8f5c;color:#fff;width:100%;margin:6px 0;padding:12px">عبّئ هذا الدرس</button>' +
        '<details style="margin:6px 0"><summary style="padding:6px 0;color:#3478f6">عدّل الاستراتيجيات والوسائل والنصوص</summary><b>الاستراتيجيات</b><br>' + opts('strat', STRAT) + '<br><b>الوسائل</b><br>' + opts('tools', TOOLS) + '<br>' + area('think') + area('close') + area('notes') + '</details>' +
        '<button id="mlm-clip" style="' + btn + 'background:#eef;color:#3478f6">عبّئ من تحضير نسخته من «مساعد المعلم»</button>');
      document.getElementById('mlm-go').onclick = function () {
        var f = { strat: [], tools: [] };
        [].slice.call(box.querySelectorAll('[data-mlm]')).forEach(function (x) { var k = x.getAttribute('data-mlm'); if (x.type === 'checkbox') { if (x.checked) f[k].push(x.value); } else f[k] = x.value.trim(); });
        try { localStorage.setItem('mlm-fill', JSON.stringify(f)); } catch (e) { /* يعمل بلا حفظ */ }
        var ls = document.getElementById('mlm-les');
        cur = ls && ls.value !== '' ? LES[+ls.value] : null;
        var b = cur ? cur.f || {} : {}, join = function (v) { return Array.isArray(v) ? v.join('\n') : v; };
        ['think', 'close', 'notes'].forEach(function (k) { if (b[k]) f[k] = b[k]; });
        ['strat', 'tools'].forEach(function (k) { if (b[k] && b[k].length) f[k] = list(join(b[k])); });
        fill({ t: cur ? cur.t : 'تحضير الدرس', f: { strat: f.strat.join('\n'), tools: f.tools.join('\n'), think: f.think, close: f.close, notes: f.notes, hw: b.hw } });
      };
      document.getElementById('mlm-clip').onclick = function () {
        var no = function () { report('لم أجد تحضيراً منسوخاً. انسخه من الدرس في «مساعد المعلم» ثم أعد المحاولة.'); };
        if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { if ((t || '').indexOf(MARK) < 0) no(); else start(t); }, no); else no();
      };
    }
    // داخل تطبيق «تحضير مدرستي» يصل التحضير مباشرة (window.__mlmData) بلا حافظة
    if (window.__mlmData) { var d = window.__mlmData; window.__mlmData = null; try { fill(d); } catch (e) { report('تعذّرت التعبئة: ' + e.message); } }
    else loadLessons(ask);
  }
  if (typeof Acts === 'undefined') mdFill();
})();
