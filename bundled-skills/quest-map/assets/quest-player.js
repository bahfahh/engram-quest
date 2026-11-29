/* EngramQuest quest player. Draws one mission from its data (references/mission-schema.md) on the house
   style: the case, then one judgment at a time — material, the action, the consequence, the reason — and
   finally the verdict through QZ.verdict. It runs after quest-base.js and quest-score.js. Every score and
   every next step comes from QS, which the bots evaluate too, so a learner's play scores exactly what the
   bots computed; what is left here only decides how a judged part is shown. */
(function () {
  var data = JSON.parse(document.getElementById("mission").textContent);
  var $ = QZ.$, el = QZ.el, wrap = $(".wrap");
  var zh = /^zh/i.test(data.lang || "");
  var T = zh ? {
    goal: "這關練", judgment: "判斷", commit: "確定", next: "下一步", finish: "看結果", retry: "再試一次（不計分）",
    practice: "練習，不計分", hint: "提示", example: "示範", good: "好", ok: "說得通，但不是最好", wrong: "不對",
    why: "為什麼", better: "較好的做法", choose: "選一個", chosen: "已選好，按確定",
    marked: function (n) { return "已標出 " + n + " 項，按確定"; }, markNone: "點素材上有問題的項目，可以標好幾個；都沒問題就直接按確定",
    order: "用 ↑ ↓ 排好順序，按確定", value: "調好數值，按確定", left: function (n, u) { return "還有 " + n + " " + u + " 沒分配"; },
    allSet: "分配好了，按確定", up: "上移", down: "下移", fixed: "固定", hitTag: "抓到了", missTag: "其實沒問題", wasTag: "漏了這項",
    fine: "這一項沒有問題。", line: function (n) { return "第 " + n + " 行"; }, row: function (n) { return "第 " + n + " 列"; },
    before: function (a, b) { return "「" + a + "」要在「" + b + "」之前"; }, less: "減少", more: "增加", sep: "：",
    paren: function (s) { return "（" + s + "）"; },
    keptPath: "這一步決定了後面的路：照你第一次的判斷走。",
    recap: "這關的重點", itemized: function (n) { return "逐項說明（" + n + " 項）"; },
    changed: function (n) { return n ? "改了 " + n + " 項，按確定" : "還沒改動；草稿沒問題就直接確定"; }, should: "應為：",
    toLabel: function (n) { return "還有 " + n + " 項沒判"; }, allLabeled: "都判好了，按確定", pickOne: "選一個"
  } : {
    goal: "Practise", judgment: "Judgment", commit: "Confirm", next: "Next", finish: "See the result", retry: "Try again (not scored)",
    practice: "practice, not scored", hint: "Hint", example: "Example", good: "Good", ok: "Defensible, not the best", wrong: "Wrong",
    why: "Why", better: "The better move", choose: "Pick one", chosen: "Picked; press Confirm",
    marked: function (n) { return n + " marked; press Confirm"; }, markNone: "Tap each item that has a problem; if none do, just confirm",
    order: "Use ↑ ↓ to order them, then confirm", value: "Set the value, then confirm", left: function (n, u) { return n + " " + u + " left to assign"; },
    allSet: "All assigned; press Confirm", up: "Move up", down: "Move down", fixed: "fixed", hitTag: "Caught", missTag: "Actually fine", wasTag: "Missed",
    fine: "Nothing wrong with this one.", line: function (n) { return "Line " + n; }, row: function (n) { return "Row " + n; },
    before: function (a, b) { return "“" + a + "” comes before “" + b + "”"; }, less: "Less", more: "More", sep: ": ",
    paren: function (s) { return " (" + s + ")"; },
    keptPath: "This judgment set the path ahead: it follows your first decision.",
    recap: "What this mission comes down to", itemized: function (n) { return "Item by item (" + n + ")"; },
    changed: function (n) { return n ? n + " changed; press Confirm" : "Nothing changed; if the draft is right, just confirm"; }, should: "Should be: ",
    toLabel: function (n) { return n + " left to judge"; }, allLabeled: "All judged; press Confirm", pickOne: "Pick one"
  };
  // a mission in another language brings its own wording: data.words replaces entries of T by name, and for
  // an entry that is a function the string takes the function's arguments as {1} and {2}
  var words = data.words || {};
  Object.keys(words).forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(T, k) || typeof words[k] !== "string") return;
    var tpl = words[k];
    T[k] = typeof T[k] !== "function" ? tpl : function () {
      var args = arguments;
      return tpl.replace(/\{([12])\}/g, function (_, i) { return args[i - 1] == null ? "" : args[i - 1]; });
    };
  });
  var CLS = { good: "good", ok: "part", wrong: "off" }, MARK = { good: "hit", ok: "part", wrong: "miss" }, SIGN = { good: "✓ ", ok: "△ ", wrong: "✗ " };
  var steps = {};
  data.steps.forEach(function (s) { steps[s.id] = s; });

  // ---- text: **bold**, `code`, and \n for a new paragraph; never HTML ----
  function rich(text, into) {
    String(text == null ? "" : text).split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach(function (part) {
      if (/^\*\*[^*]+\*\*$/.test(part)) into.appendChild(el("b", "", part.slice(2, -2)));
      else if (/^`[^`]+`$/.test(part)) into.appendChild(el("code", "", part.slice(1, -1)));
      else if (part) into.appendChild(document.createTextNode(part));
    });
    return into;
  }
  function paras(text, cls) {
    var d = el("div", cls);
    String(text).split(/\n+/).forEach(function (t) { if (t.trim()) d.appendChild(rich(t, el("p"))); });
    return d;
  }
  function btn(cls, text, label) {
    var b = el("button", cls, text);
    b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    return b;
  }

  // ---- showing a judged part: the scores and the next steps come from QS, these only pick what to show ----
  function graded(a) { return a.fields.filter(function (x) { return x.options; }); }
  function optOf(f, v) { return f.options.filter(function (o) { return o.value === v; })[0]; }
  function optLevel(f, v) { var o = optOf(f, v); return o ? o.level : "wrong"; }
  function ans(it) { return [].concat(it.answer); }
  // which list the learner's label sits in, to mark the row: an answer, an ok label, or neither
  function itemPts(it, v) { return ans(it).indexOf(v) >= 0 ? QS.PTS.good : (it.ok || []).indexOf(v) >= 0 ? QS.PTS.ok : QS.PTS.wrong; }
  // whether one check of an allocate step holds, or one band holds the value: each is put to the scorer as a
  // step of its own, so the rules (and the tolerance at a band's edge) live only in QS
  function holds(c, d) { return QS.grade({ action: { type: "allocate", checks: [c] } }, d).level === "good"; }
  function inBand(b, d) { return QS.grade({ action: { type: "value", bands: [{ from: b.from, to: b.to, level: "good" }] } }, d).level === "good"; }
  function plain(t) { return String(t == null ? "" : t).replace(/\*\*|`/g, ""); }
  function labelText(a, id) { var l = a.labels.filter(function (x) { return x.id === id; })[0]; return l ? plain(l.text) : "—"; }

  // ---- material ----
  function itemName(mid, k) {
    var m = data.material[mid], i = Number(k) - 1;
    if (m.kind === "doc") return T.line(k);
    if (m.kind === "table") return T.row(k) + T.paren(m.rows[i][0]);
    if (m.kind === "sheet") return m.fields[i].label;
    if (m.kind === "chart") return m.bars[i].label;
    return k;
  }
  // ---- diagrams: the words sit in HTML boxes and the connectors are CSS, so they wrap and follow the width ----
  var TONE = { good: "t-good", ok: "t-warn", wrong: "t-bad", warn: "t-warn", bad: "t-bad" };
  function chain(m, lit) {
    var on = function (id) { return lit.indexOf(id) >= 0; }, ol = el("ol", "qp-chain");
    m.nodes.forEach(function (n, i) {
      var li = el("li", "qp-cn"), nb = el("div", "qp-nb"), nx = m.nodes[i + 1];
      nb.appendChild(rich(n.text, el("b")));
      if (n.sub) nb.appendChild(rich(n.sub, el("small")));
      if (typeof n.share === "number") {
        var tr = el("span", "qp-track"), f = el("span", "qp-fill");
        f.style.width = Math.max(0, Math.min(1, n.share)) * 100 + "%";
        tr.appendChild(f); nb.appendChild(tr);
      }
      li.appendChild(nb);
      if (on(n.id)) { li.classList.add("lit"); li.setAttribute("aria-current", "step"); }
      if (nx && on(n.id) && on(nx.id)) li.classList.add("down");
      if (n.exit) {
        var ex = el("div", "qp-exit " + (TONE[n.exit.tone] || "") + (on(n.id + ">") ? " lit" : "")), xb = el("div", "qp-xb");
        if (n.exit.label) xb.appendChild(el("span", "qp-el", n.exit.label));
        rich(n.exit.text, xb);
        if (on(n.id + ">")) ex.setAttribute("aria-current", "step");
        ex.appendChild(xb);
        li.appendChild(ex);
      }
      ol.appendChild(li);
    });
    return ol;
  }
  function mindmap(center, branches) {
    var box = el("div", "qp-map"), mc = el("div", "qp-mc"), half = Math.ceil(branches.length / 2);
    if (branches.length < 2) box.classList.add("one");
    mc.appendChild(rich(center, el("b")));
    box.appendChild(mc);
    [branches.slice(0, half), branches.slice(half)].forEach(function (side, k) {
      if (!side.length) return;
      var ul = el("ul", "qp-side " + (k ? "l" : "r"));
      side.forEach(function (b) {
        var li = el("li", b.lit ? "lit" : ""), bx = el("div", "qp-mb " + (b.tone || "")), h = el("div", "qp-mh");
        if (b.lit) li.setAttribute("aria-current", "true");
        h.appendChild(rich(b.text, el("b")));
        if (b.tag) h.appendChild(el("span", "qp-tag", b.tag));
        bx.appendChild(h);
        (b.leaves || []).forEach(function (t) { bx.appendChild(rich(t, el("p"))); });
        li.appendChild(bx);
        ul.appendChild(li);
      });
      box.appendChild(ul);
    });
    return box;
  }
  function diagram(m, lit) {
    if (m.layout === "map") return mindmap(m.center, m.branches.map(function (b) { return { text: b.text, leaves: b.leaves, lit: lit.indexOf(b.id) >= 0 }; }));
    return chain(m, lit);
  }
  function material(mid, st, lit) {
    var m = data.material[mid], box;
    function pickable(k, node) {
      if (!st) return;
      node.setAttribute("data-pick", "");
      node.setAttribute("role", "button");
      node.setAttribute("aria-pressed", "false");
      node.tabIndex = 0;
      node.appendChild(el("i", "pick-tag"));
      st.items[k] = node;
      node.addEventListener("click", function () { st.toggle(k); });
      node.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); st.toggle(k); } });
    }
    if (m.kind === "doc" || m.kind === "chart" || m.kind === "note" || m.kind === "diagram") {
      box = el("div", "paper qp-" + m.kind);
      box.appendChild(el("p", "paper-h", m.title));
    } else {
      box = el("div", "win qp-" + m.kind);
      box.appendChild(el("div", "win-h", m.title));
    }
    if (m.kind === "doc") {
      var ol = el("ol", "qp-lines");
      m.lines.forEach(function (t, i) {
        var li = el("li");
        li.appendChild(el("span", "qp-ln", String(i + 1)));
        li.appendChild(rich(t, el("span", "qp-tx")));
        pickable(String(i + 1), li);
        ol.appendChild(li);
      });
      box.appendChild(ol);
    } else if (m.kind === "table") {
      var body = el("div", "win-b"), grid = el("div", "qp-grid"), head = el("div", "qp-row qp-hrow");
      grid.style.setProperty("--cols", String(m.columns.length));
      // short values (numbers, rates) stay a grid on a phone instead of one card per row
      if (m.columns.length <= 6 && m.rows.every(function (r) { return r.slice(1).every(function (c) { return String(c).length <= 6; }); })) {
        grid.classList.add("qp-num");
        grid.style.setProperty("--rest", String(m.columns.length - 1));
      }
      m.columns.forEach(function (c) { head.appendChild(el("span", "qp-cell", c)); });
      grid.appendChild(head);
      m.rows.forEach(function (r, i) {
        var row = el("div", "qp-row");
        r.forEach(function (c, j) {
          var cell = rich(c, el("span", "qp-cell"));
          cell.setAttribute("data-col", m.columns[j] + T.sep); // the card label a phone shows before the cell
          row.appendChild(cell);
        });
        pickable(String(i + 1), row);
        grid.appendChild(row);
      });
      body.appendChild(grid);
      box.appendChild(body);
    } else if (m.kind === "sheet") {
      var sb = el("div", "win-b");
      m.fields.forEach(function (f, i) {
        var row = el("div", "qp-field");
        row.appendChild(el("span", "qp-k", f.label));
        row.appendChild(rich(String(f.value), el("span", "qp-v")));
        pickable(String(i + 1), row);
        sb.appendChild(row);
      });
      box.appendChild(sb);
    } else if (m.kind === "chart") {
      var top = m.max || Math.max.apply(null, m.bars.map(function (b) { return b.value; }).concat(m.line ? [m.line.value] : [])) * 1.1 || 1;
      var bars = el("div", "qp-bars");
      m.bars.forEach(function (b, i) {
        var row = el("div", "qp-bar"), track = el("span", "qp-track"), fill = el("span", "qp-fill");
        fill.style.width = Math.min(100, (b.value / top) * 100) + "%";
        track.appendChild(fill);
        if (m.line) { var ln = el("span", "qp-line"); ln.style.left = Math.min(100, (m.line.value / top) * 100) + "%"; track.appendChild(ln); }
        row.appendChild(el("span", "qp-bl", b.label));
        row.appendChild(track);
        row.appendChild(el("span", "qp-bv", b.value + (m.unit ? " " + m.unit : "")));
        if (b.note) row.appendChild(rich(b.note, el("small")));
        pickable(String(i + 1), row);
        bars.appendChild(row);
      });
      box.appendChild(bars);
      if (m.line) box.appendChild(el("p", "qp-legend", "┆ " + m.line.value + (m.unit ? " " + m.unit : "") + T.sep + m.line.label));
    } else if (m.kind === "note") {
      box.appendChild(paras(m.text, "qp-text"));
    } else if (m.kind === "diagram") {
      box.appendChild(diagram(m, lit || m.lit || []));
    }
    if (m.caption) box.appendChild(rich(m.caption, el("p", "qp-cap")));
    return box;
  }

  // ---- the controls of each action; each returns { read, ready, set, reset, note, judge, clear, lock } ----
  var CONTROLS = {
    // a settings sheet: someone's draft is the start; tabs when it has groups
    configure: function (st, a, ctl) {
      var v = {}, rows = {}, pages = {}, tabs = [], win = el("div", "win qp-form");
      var groups = a.groups && a.groups.length ? a.groups : [{ id: "_", label: "" }];
      win.appendChild(el("div", "win-h", a.title || ""));
      if (groups.length > 1) {
        var bar = el("div", "seg qp-tabs");
        groups.forEach(function (g, i) {
          var t = btn("", g.label);
          t.setAttribute("aria-pressed", String(i === 0));
          t.addEventListener("click", function () { showGroup(g.id); });
          tabs.push({ id: g.id, b: t });
          bar.appendChild(t);
        });
        win.appendChild(bar);
      }
      groups.forEach(function (g, i) { var pg = el("div", "win-b qp-page"); pg.hidden = i > 0; pages[g.id] = pg; win.appendChild(pg); });
      function showGroup(id) {
        Object.keys(pages).forEach(function (k) { pages[k].hidden = k !== id; });
        tabs.forEach(function (t) { t.b.setAttribute("aria-pressed", String(t.id === id)); });
      }
      a.fields.forEach(function (f) {
        var row = el("div", "qp-frow"), box = el("div", "qp-fc");
        row.appendChild(rich(f.label, el("div", "qp-fl")));
        row.appendChild(box);
        (pages[f.group] || pages[groups[0].id]).appendChild(row);
        if (!f.options) { box.appendChild(rich(f.fixed, el("span", "qp-fixed"))); return; }
        var r = { f: f, row: row, tag: el("i", "pick-tag"), opts: {} };
        if (f.input === "select") {
          r.sel = el("select", "fld qp-sel");
          r.sel.setAttribute("aria-label", plain(f.label));
          f.options.forEach(function (o) { var op = el("option", "", plain(o.text)); op.value = o.value; r.sel.appendChild(op); });
          r.sel.addEventListener("change", function () { v[f.id] = r.sel.value; st.update(); });
          box.appendChild(r.sel);
        } else if (f.input === "toggle") {
          r.sw = btn("qp-switch");
          r.sw.setAttribute("role", "switch");
          r.sw.setAttribute("aria-label", plain(f.label));
          r.sw.appendChild(el("span", "qp-knob"));
          r.swt = r.sw.appendChild(el("span", "qp-swt"));
          r.sw.addEventListener("click", function () { if (!st.locked) { v[f.id] = v[f.id] === f.options[0].value ? f.options[1].value : f.options[0].value; st.update(); } });
          box.appendChild(r.sw);
        } else {
          var grp = el("div", "qp-radios");
          grp.setAttribute("role", "radiogroup");
          grp.setAttribute("aria-label", plain(f.label));
          f.options.forEach(function (o) {
            var b = btn("qp-radio");
            b.setAttribute("role", "radio");
            b.appendChild(rich(o.text, el("b")));
            if (o.sub) b.appendChild(rich(o.sub, el("small")));
            b.addEventListener("click", function () { if (!st.locked) { v[f.id] = o.value; st.update(); } });
            grp.appendChild(b);
            r.opts[o.value] = b;
          });
          grp.addEventListener("keydown", function (e) {
            var k = e.key, dir = k === "ArrowDown" || k === "ArrowRight" ? 1 : k === "ArrowUp" || k === "ArrowLeft" ? -1 : 0;
            if (!dir || st.locked) return;
            e.preventDefault();
            var vals = f.options.map(function (o) { return o.value; }), n = vals.length;
            v[f.id] = vals[(vals.indexOf(v[f.id]) + dir + n) % n];
            st.update();
            r.opts[v[f.id]].focus();
          });
          box.appendChild(grp);
        }
        if (f.note) box.appendChild(rich(f.note, el("p", "qp-sticky")));
        box.appendChild(r.tag);
        rows[f.id] = r;
      });
      ctl.appendChild(win);
      function reset() { graded(a).forEach(function (f) { v[f.id] = f.start; }); }
      function changed() { return graded(a).filter(function (f) { return v[f.id] !== f.start; }).length; }
      reset();
      return {
        read: function () { var o = {}; graded(a).forEach(function (f) { o[f.id] = v[f.id]; }); return o; },
        ready: function () { return true; },
        set: function (d) { graded(a).forEach(function (f) { if (d && d[f.id] != null) v[f.id] = d[f.id]; }); },
        reset: reset,
        note: function () { return T.changed(changed()); },
        paint: function () {
          Object.keys(rows).forEach(function (id) {
            var r = rows[id], val = v[id], f = r.f;
            if (r.sel) r.sel.value = val;
            if (r.sw) {
              var on = val === f.options[0].value, said = plain(optOf(f, val).text);
              r.sw.setAttribute("aria-checked", String(on)); r.sw.classList.toggle("on", on); r.swt.textContent = said;
              r.sw.setAttribute("aria-label", plain(f.label) + T.sep + said);
            }
            Object.keys(r.opts).forEach(function (k) { r.opts[k].setAttribute("aria-checked", String(k === val)); r.opts[k].classList.toggle("on", k === val); r.opts[k].tabIndex = k === val ? 0 : -1; });
            r.row.classList.toggle("qp-edited", val !== f.start);
          });
        },
        judge: function (d) {
          var off = {};
          Object.keys(rows).forEach(function (id) {
            var r = rows[id], lv = optLevel(r.f, d[id]);
            r.row.classList.add(MARK[lv]);
            r.tag.textContent = lv === "good" ? "✓" : T.should + plain(r.f.options.filter(function (o) { return o.level === "good"; })[0].text);
            if (lv !== "good") { var g = r.f.group || groups[0].id; off[g] = (off[g] || 0) + 1; }
          });
          tabs.forEach(function (t) { if (off[t.id]) t.b.appendChild(el("span", "qp-tn", "✗" + off[t.id])); });
        },
        clear: function () {
          Object.keys(rows).forEach(function (id) { rows[id].row.classList.remove("hit", "part", "miss"); rows[id].tag.textContent = ""; });
          tabs.forEach(function (t) { var n = $(".qp-tn", t.b); if (n) n.remove(); });
        },
        lock: function (on) {
          Object.keys(rows).forEach(function (id) {
            var r = rows[id];
            if (r.sel) r.sel.disabled = on;
            if (r.sw) r.sw.setAttribute("aria-disabled", String(on));
            Object.keys(r.opts).forEach(function (k) { r.opts[k].setAttribute("aria-disabled", String(on)); });
          });
        }
      };
    },
    // one label for every item: pills, a dropdown, or chat bubbles with pills under them
    classify: function (st, a, ctl) {
      var v = {}, rows = {}, list = el("div", "qp-cls" + (a.skin === "chat" ? " qp-chat" : ""));
      a.items.forEach(function (it) {
        var row = el("div", "qp-ci"), body = el("div", "qp-cb"), r = { it: it, row: row, tag: el("i", "pick-tag"), opts: {} };
        if (a.skin === "chat") row.appendChild(el("span", "qp-who", it.who || ""));
        body.appendChild(rich(it.text, el("span", "qp-ct")));
        if (it.sub) body.appendChild(rich(it.sub, el("small")));
        row.appendChild(body);
        if (a.as === "select") {
          r.sel = el("select", "fld qp-sel");
          r.sel.setAttribute("aria-label", plain(it.text));
          var ph = el("option", "", T.pickOne); ph.value = ""; r.sel.appendChild(ph);
          a.labels.forEach(function (l) { var op = el("option", "", plain(l.text)); op.value = l.id; r.sel.appendChild(op); });
          r.sel.addEventListener("change", function () { if (r.sel.value) v[it.id] = r.sel.value; else delete v[it.id]; st.update(); });
          row.appendChild(r.sel);
        } else {
          var seg = el("div", "seg qp-pills");
          seg.setAttribute("role", "group");
          seg.setAttribute("aria-label", plain(it.text));
          a.labels.forEach(function (l) {
            var b = btn("", plain(l.text));
            b.addEventListener("click", function () { if (!st.locked) { v[it.id] = l.id; st.update(); } });
            seg.appendChild(b);
            r.opts[l.id] = b;
          });
          row.appendChild(seg);
        }
        row.appendChild(r.tag);
        rows[it.id] = r;
        list.appendChild(row);
      });
      ctl.appendChild(list);
      function left() { return a.items.filter(function (it) { return v[it.id] == null; }).length; }
      return {
        read: function () { var o = {}; a.items.forEach(function (it) { if (v[it.id] != null) o[it.id] = v[it.id]; }); return o; },
        ready: function () { return !left(); },
        set: function (d) { v = {}; Object.keys(d || {}).forEach(function (k) { v[k] = d[k]; }); },
        reset: function () { v = {}; },
        note: function () { return left() ? T.toLabel(left()) : T.allLabeled; },
        paint: function () {
          Object.keys(rows).forEach(function (id) {
            var r = rows[id];
            if (r.sel) r.sel.value = v[id] || "";
            Object.keys(r.opts).forEach(function (k) { r.opts[k].setAttribute("aria-pressed", String(k === v[id])); });
          });
        },
        judge: function (d) {
          Object.keys(rows).forEach(function (id) {
            var r = rows[id], p = itemPts(r.it, d[id]), right = ans(r.it)[0];
            r.row.classList.add(p === QS.PTS.good ? "hit" : p ? "part" : "miss");
            r.tag.textContent = p === QS.PTS.good ? "✓" : T.should + labelText(a, right);
            if (p !== QS.PTS.good && r.opts[right]) r.opts[right].classList.add("qp-right");
          });
        },
        clear: function () {
          Object.keys(rows).forEach(function (id) {
            var r = rows[id];
            r.row.classList.remove("hit", "part", "miss");
            r.tag.textContent = "";
            Object.keys(r.opts).forEach(function (k) { r.opts[k].classList.remove("qp-right"); });
          });
        },
        lock: function (on) {
          Object.keys(rows).forEach(function (id) {
            var r = rows[id];
            if (r.sel) r.sel.disabled = on;
            Object.keys(r.opts).forEach(function (k) { r.opts[k].setAttribute("aria-disabled", String(on)); });
          });
        }
      };
    },
    choose: function (st, a, ctl) {
      var pick = null;
      var opts = a.options.map(function (o, i) {
        var b = btn("choice");
        b.appendChild(rich(o.text, el("span")));
        b.appendChild(el("i", "pick-tag"));
        b.addEventListener("click", function () { if (!st.locked) { pick = i; st.update(); } });
        ctl.appendChild(b);
        return b;
      });
      return {
        read: function () { return pick; }, ready: function () { return pick != null; },
        set: function (d) { pick = d; }, reset: function () { pick = null; },
        note: function () { return pick == null ? T.choose : T.chosen; },
        paint: function () { opts.forEach(function (b, i) { b.classList.toggle("picked", i === pick); b.setAttribute("aria-pressed", String(i === pick)); }); },
        judge: function (d, g) { opts[d].classList.add(MARK[g.level]); $(".pick-tag", opts[d]).textContent = T[g.level]; },
        clear: function () { opts.forEach(function (b) { b.classList.remove("hit", "part", "miss"); $(".pick-tag", b).textContent = ""; }); },
        lock: function (on) { opts.forEach(function (b) { b.setAttribute("aria-disabled", String(on)); }); }
      };
    },
    mark: function (st, a) {
      var given = a.given || [], marks = {};
      st.toggle = function (k) { if (st.locked || given.indexOf(k) >= 0) return; if (marks[k]) delete marks[k]; else marks[k] = 1; st.update(); };
      function list() { return Object.keys(marks); }
      return {
        read: list, ready: function () { return true; },
        set: function (d) { marks = {}; d.forEach(function (k) { marks[String(k)] = 1; }); }, reset: function () { marks = {}; },
        note: function () { return list().length ? T.marked(list().length) : T.markNone; },
        paint: function () {
          Object.keys(st.items).forEach(function (k) {
            var on = !!marks[k] || given.indexOf(k) >= 0, n = st.items[k];
            n.classList.toggle("picked", on);
            n.setAttribute("aria-pressed", String(on));
            if (given.indexOf(k) >= 0) { n.classList.add("qp-given"); $(".pick-tag", n).textContent = T.example; }
          });
        },
        judge: function (d) {
          Object.keys(st.items).forEach(function (k) {
            if (given.indexOf(k) >= 0) return;
            var n = st.items[k], target = a.items[k] && a.items[k].flag, on = !!marks[k];
            var cls = target && on ? "hit" : on ? "miss" : target ? "was" : "";
            if (cls) { n.classList.add(cls); $(".pick-tag", n).textContent = cls === "hit" ? T.hitTag : cls === "miss" ? T.missTag : T.wasTag; }
          });
        },
        clear: function () {
          Object.keys(st.items).forEach(function (k) {
            if (given.indexOf(k) >= 0) return;
            st.items[k].classList.remove("hit", "miss", "was");
            $(".pick-tag", st.items[k]).textContent = "";
          });
        },
        lock: function (on) { Object.keys(st.items).forEach(function (k) { st.items[k].setAttribute("aria-disabled", String(on)); }); }
      };
    },
    order: function (st, a, ctl) {
      var seq = a.start.slice(), list = el("ol", "qp-order"), rows = {}, last = null;
      var fixed = function (id) { return a.items.filter(function (x) { return x.id === id; })[0].fixed; };
      var text = function (id) { return a.items.filter(function (x) { return x.id === id; })[0].text; };
      ctl.appendChild(list);
      function move(id, dir) {
        if (st.locked) return;
        var i = seq.indexOf(id), j = i + dir;
        while (j >= 0 && j < seq.length && fixed(seq[j])) j += dir;
        if (j < 0 || j >= seq.length) return;
        seq[i] = seq[j]; seq[j] = id; last = { id: id, dir: dir };
        st.update();
      }
      function draw() {
        list.textContent = "";
        seq.forEach(function (id, i) {
          var li = el("li", "qp-oi");
          li.appendChild(el("span", "qp-on", String(i + 1)));
          li.appendChild(rich(text(id), el("span", "qp-ot")));
          if (fixed(id)) li.appendChild(el("span", "flag", T.fixed));
          else {
            var up = btn("btn qp-mv", "↑", T.up), dn = btn("btn qp-mv", "↓", T.down);
            up.addEventListener("click", function () { move(id, -1); });
            dn.addEventListener("click", function () { move(id, 1); });
            up.disabled = dn.disabled = !!st.locked;
            li.appendChild(up); li.appendChild(dn);
          }
          rows[id] = li;
          list.appendChild(li);
        });
        if (last) {
          var b = rows[last.id] && rows[last.id].querySelectorAll(".qp-mv")[last.dir < 0 ? 0 : 1];
          if (b) { b.focus(); QZ.flash(rows[last.id]); }
          last = null;
        }
      }
      return {
        read: function () { return seq.slice(); }, ready: function () { return true; },
        set: function (d) { seq = d.slice(); }, reset: function () { seq = a.start.slice(); },
        note: function () { return T.order; }, paint: draw,
        judge: function (d) {
          a.must.forEach(function (m) {
            if (d.indexOf(m.before) > d.indexOf(m.after)) { rows[m.before].classList.add("miss"); rows[m.after].classList.add("miss"); }
          });
        },
        clear: function () {}, lock: function () { draw(); }
      };
    },
    value: function (st, a, ctl) {
      var v = a.start, box = el("div", "qp-value");
      // the number can be typed as well as slid: a fine step over a wide range is slow to reach by sliding
      var lab = el("label", "qp-vl", a.label), range = el("input"), read = el("input", "fld qp-read"), line = el("div", "qp-vrow");
      var minus = btn("btn qp-step-btn", "−", T.less), plus = btn("btn qp-step-btn", "+", T.more);
      range.type = "range"; range.min = a.min; range.max = a.max; range.step = a.step;
      range.setAttribute("aria-label", a.label);
      read.type = "number"; read.min = a.min; read.max = a.max; read.step = a.step; read.inputMode = "decimal";
      read.id = "qp-r-" + st.s.id; lab.htmlFor = read.id;
      range.addEventListener("input", function () { v = Number(range.value); st.update(); });
      read.addEventListener("change", function () { var x = Number(read.value); if (read.value !== "" && !isNaN(x)) v = Math.min(a.max, Math.max(a.min, round(x))); st.update(); });
      minus.addEventListener("click", function () { v = Math.max(a.min, round(v - a.step)); st.update(); });
      plus.addEventListener("click", function () { v = Math.min(a.max, round(v + a.step)); st.update(); });
      function round(x) { return a.min + Math.round((x - a.min) / a.step) * a.step; }
      line.appendChild(read);
      if (a.unit) line.appendChild(el("span", "qp-unit", a.unit));
      box.appendChild(lab); box.appendChild(line); box.appendChild(minus); box.appendChild(range); box.appendChild(plus);
      ctl.appendChild(box);
      return {
        read: function () { return v; }, ready: function () { return true; },
        set: function (d) { v = d; }, reset: function () { v = a.start; },
        note: function () { return T.value; },
        paint: function () { range.value = v; read.value = String(Math.round(v * 1000) / 1000); },
        judge: function (d, g) { read.classList.add(MARK[g.level]); },
        clear: function () { read.classList.remove("hit", "part", "miss"); },
        lock: function (on) { range.disabled = minus.disabled = plus.disabled = read.disabled = on; }
      };
    },
    allocate: function (st, a, ctl) {
      var step = a.step || 1, n = {}, box = el("div", "qp-alloc"), cells = {}, btns = [];
      function reset() { a.slots.forEach(function (x) { n[x.id] = a.start[x.id] || 0; }); }
      function fix(x) { return Math.round(x * 1e6) / 1e6; }
      function left() { return fix(a.total - a.slots.reduce(function (t, x) { return t + n[x.id]; }, 0)); }
      reset();
      a.slots.forEach(function (x) {
        var row = el("div", "qp-slot"), minus = btn("btn qp-step-btn", "−", T.less + " " + x.label), plus = btn("btn qp-step-btn", "+", T.more + " " + x.label);
        var count = el("b", "qp-n");
        row.appendChild(rich(x.label, el("span", "qp-sl")));
        row.appendChild(minus); row.appendChild(count); row.appendChild(plus);
        minus.addEventListener("click", function () { if (n[x.id] >= step) { n[x.id] = fix(n[x.id] - step); st.update(); } });
        plus.addEventListener("click", function () { if (left() >= step) { n[x.id] = fix(n[x.id] + step); st.update(); } });
        cells[x.id] = { count: count, minus: minus, plus: plus };
        btns.push(minus, plus);
        box.appendChild(row);
      });
      ctl.appendChild(box);
      return {
        read: function () { var o = {}; a.slots.forEach(function (x) { o[x.id] = n[x.id]; }); return o; },
        ready: function () { return left() === 0; },
        set: function (d) { a.slots.forEach(function (x) { n[x.id] = d[x.id] || 0; }); }, reset: reset,
        note: function () { return left() ? T.left(left(), a.unit || "") : T.allSet; },
        paint: function () {
          a.slots.forEach(function (x) {
            var c = cells[x.id];
            c.count.textContent = n[x.id] + (a.unit ? " " + a.unit : "");
            if (!st.locked) { c.minus.disabled = n[x.id] < step; c.plus.disabled = left() < step; }
          });
        },
        judge: function () {}, clear: function () {},
        lock: function (on) { btns.forEach(function (b) { b.disabled = on; }); if (!on) this.paint(); }
      };
    }
  };

  // ---- what the learner is told after committing ----
  function outcome(s, d, g) {
    var a = s.action, out = { details: [] };
    if (a.type === "choose") { var o = a.options[d]; return { consequence: o.consequence, reason: o.reason, after: o.after, lit: o.lit, details: [] }; }
    if (a.type === "value") {
      var b = a.bands.filter(function (x) { return inBand(x, d); })[0] || {};
      return { consequence: b.consequence, reason: b.reason, after: b.after, lit: b.lit, details: [] };
    }
    var r = a.result[g.level];
    out.consequence = r.consequence; out.reason = r.reason; out.after = r.after; out.lit = r.lit;
    if (a.type === "mark") {
      var given = a.given || [], keys = Object.keys(a.items).filter(function (k) { return a.items[k].flag && given.indexOf(k) < 0; });
      d.forEach(function (k) { if (keys.indexOf(k) < 0 && given.indexOf(k) < 0) keys.push(k); });
      keys.sort(function (x, y) { return x - y; }).forEach(function (k) {
        var it = a.items[k], on = d.indexOf(k) >= 0, target = it && it.flag;
        var head = (target && on ? "✓ " : target ? T.wasTag + " · " : "✗ ") + itemName(a.on, k);
        out.details.push({ head: head, text: it ? it.why : T.fine });
      });
    } else if (a.type === "order") {
      var text = function (id) { return a.items.filter(function (x) { return x.id === id; })[0].text; };
      a.must.forEach(function (m) {
        var ok = d.indexOf(m.before) < d.indexOf(m.after);
        out.details.push({ head: (ok ? "✓ " : "✗ ") + T.before(text(m.before), text(m.after)), text: ok ? "" : m.why });
      });
    } else if (a.type === "allocate") {
      a.checks.forEach(function (c) { var ok = holds(c, d); out.details.push({ head: (ok ? "✓ " : "✗ ") + c.label, text: ok ? "" : c.why }); });
    } else if (a.type === "configure") {
      graded(a).forEach(function (x) {
        var lv = optLevel(x, d[x.id]), o = optOf(x, d[x.id]);
        out.details.push({ head: SIGN[lv] + plain(x.label) + T.sep + (o ? plain(o.text) : ""), text: x.why });
      });
    } else if (a.type === "classify") {
      a.items.forEach(function (it) {
        var p = itemPts(it, d[it.id]);
        out.details.push({ head: (p === QS.PTS.good ? "✓ " : p ? "△ " : "✗ ") + plain(it.text) + T.sep + labelText(a, d[it.id]), text: it.why });
      });
    }
    return out;
  }
  function feedbackBlocks(s, d, g, practice) {
    var out = outcome(s, d, g), frag = document.createDocumentFragment();
    var c = el("div", "why " + CLS[g.level]);
    c.appendChild(el("b", "", T[g.level] + (practice ? T.paren(T.practice) : "")));
    c.appendChild(document.createTextNode(" "));
    rich(out.consequence, c);
    frag.appendChild(c);
    if (out.after) frag.appendChild(material(out.after, null, out.lit));
    var w = el("div", "why");
    w.appendChild(el("b", "", T.why));
    w.appendChild(document.createTextNode(" "));
    rich(out.reason, w);
    frag.appendChild(w);
    if (out.details.length) {
      // item by item stays one tap away: the judged material already shows what was caught and what was missed
      var more = el("details", "qp-more"), ul = el("ul", "qp-det");
      more.appendChild(el("summary", "", T.itemized(out.details.length)));
      out.details.forEach(function (x) {
        var li = el("li");
        li.appendChild(el("b", "", x.head));
        if (x.text) { li.appendChild(document.createTextNode(T.sep)); rich(x.text, li); }
        ul.appendChild(li);
      });
      more.appendChild(ul);
      frag.appendChild(more);
    }
    return frag;
  }

  // ---- one step at a time ----
  var played = [], count = 0, cur = null, list;
  function begin(id) {
    var s = steps[id], a = s.action, node = el("section", "stage qp-step");
    var st = { s: s, node: node, items: {}, locked: false };
    count++;
    var head = el("div", "stage-h");
    head.appendChild(el("span", "flag acc", T.judgment + " " + count));
    head.appendChild(rich(s.prompt, el("span", "ttl")));
    node.appendChild(head);
    var show = (s.show || []).slice();
    if (a.type === "mark" && show.indexOf(a.on) < 0) show.push(a.on);
    show.forEach(function (mid) { node.appendChild(material(mid, a.type === "mark" && mid === a.on ? st : null)); });
    if (s.scaffold) {
      var sc = el("div", "paper qp-scaffold");
      sc.appendChild(el("p", "paper-h", T.example));
      sc.appendChild(paras(s.scaffold, ""));
      node.appendChild(sc);
    }
    if (a.type === "mark") (a.given || []).forEach(function (k) {
      var w = el("p", "why good");
      w.appendChild(el("b", "", T.example + " · " + itemName(a.on, k)));
      w.appendChild(document.createTextNode(" "));
      node.appendChild(rich(a.items[k].why, w));
    });
    var ctl = el("div", "qp-ctl");
    node.appendChild(ctl);
    st.c = CONTROLS[a.type](st, a, ctl);
    if (!ctl.childNodes.length) ctl.remove();
    var hintBox = null;
    if (s.hint) {
      hintBox = rich(s.hint, el("p", "why qp-hint"));
      hintBox.insertBefore(el("b", "", T.hint + " "), hintBox.firstChild);
      hintBox.hidden = true;
      node.appendChild(hintBox);
    }
    var act = el("div", "act"), note = el("span", "act-note"), go = btn("btn pri", T.commit);
    if (hintBox) {
      var hb = btn("btn", T.hint);
      hb.addEventListener("click", function () { hintBox.hidden = !hintBox.hidden; hb.setAttribute("aria-expanded", String(!hintBox.hidden)); });
      act.appendChild(hb);
    }
    act.appendChild(note); act.appendChild(go);
    node.appendChild(act);
    var fb = el("div", "qp-fb");
    fb.hidden = true;
    node.appendChild(fb);
    st.update = function () { st.c.paint(); note.textContent = st.c.note(); go.disabled = !st.c.ready(); };
    st.act = act; st.fb = fb; st.go = go;
    go.addEventListener("click", commit);
    list.appendChild(node);
    cur = st;
    st.update();
    if (count > 1) { node.tabIndex = -1; node.focus({ preventScroll: true }); QZ.show(node); }
  }
  function commit() {
    var st = cur;
    if (!st || st.locked || !st.c.ready()) return;
    var d = st.c.read(), g = QS.grade(st.s, d), practice = !!st.first;
    if (!practice) { st.first = { d: d, g: g }; played.push({ s: st.s, g: g, d: d }); }
    st.locked = true;
    st.c.lock(true);
    st.node.classList.add("judged");
    st.c.judge(d, g);
    st.act.hidden = true;
    var fb = st.fb;
    fb.textContent = "";
    fb.appendChild(feedbackBlocks(st.s, d, g, practice));
    if (practice && st.s.next && typeof st.s.next === "object") fb.appendChild(el("p", "qp-cap", T.keptPath));
    var row = el("div", "act");
    if (g.level !== "good") { var r = btn("btn", T.retry); r.addEventListener("click", retry); row.appendChild(r); }
    var nid = QS.nextOf(data, st.s, st.first.g.level), nx = btn("btn pri", nid === "end" ? T.finish : T.next);
    nx.addEventListener("click", next);
    row.appendChild(nx);
    fb.appendChild(row);
    fb.hidden = false;
    nx.focus({ preventScroll: true });
    QZ.show(fb);
  }
  function retry() {
    var st = cur;
    st.locked = false;
    st.node.classList.remove("judged");
    st.c.clear();
    st.c.reset();
    st.c.lock(false);
    st.fb.hidden = true;
    st.act.hidden = false;
    st.update();
    st.node.tabIndex = -1; st.node.focus({ preventScroll: true });
    QZ.show(st.node);
  }
  function next() {
    var st = cur, f = st.first, s = st.s;
    var past = el("details", "past"), sum = el("summary");
    sum.appendChild(el("span", "", T.judgment + " " + count + " · " + s.skill));
    sum.appendChild(el("b", "", T[f.g.level].split(/[，,]/)[0]));
    past.appendChild(sum);
    var inner = el("div", "qp-pastb");
    inner.appendChild(rich(s.prompt, el("p", "qp-pq")));
    inner.appendChild(feedbackBlocks(s, f.d, f.g, false));
    if (s.action.type === "choose" && f.g.level !== "good") {
      var best = s.action.options.filter(function (o) { return o.level === "good"; })[0];
      var b = el("div", "why good");
      b.appendChild(el("b", "", T.better));
      b.appendChild(document.createTextNode(" "));
      rich(best.text, b);
      b.appendChild(document.createTextNode(T.sep));
      rich(best.reason, b);
      inner.appendChild(b);
    }
    past.appendChild(inner);
    st.node.replaceWith(past);
    var nid = QS.nextOf(data, s, f.g.level);
    if (nid && nid !== "end") begin(nid); else finish();
  }
  function finish() {
    cur = null;
    var got = 0, max = 0;
    var parts = played.map(function (p) {
      var w = QS.weightOf(p.s) * 10, gg = QS.partPoints(p.g.frac, QS.weightOf(p.s));
      got += gg; max += w;
      return { label: p.s.skill, got: gg, max: w, note: T[p.g.level] };
    });
    var pct = QS.percent(got, max), t = data.close.titles, recap = null;
    // the recap map: each judgment's rule around the mission, marked with how this play went
    if (played.some(function (p) { return p.s.rule; })) {
      recap = el("section", "paper qp-recap");
      recap.appendChild(el("p", "paper-h", T.recap));
      recap.appendChild(mindmap(data.close.map || data.title, played.map(function (p) {
        return { text: p.s.skill, leaves: p.s.rule ? [p.s.rule] : [], tone: TONE[p.g.level], tag: T[p.g.level].split(/[，,]/)[0] };
      })));
      wrap.appendChild(recap);
    }
    QZ.verdict({
      title: pct >= 80 ? t.high : pct >= 50 ? t.mid : t.low, lead: data.close.lead, parts: parts,
      finish: words.finishMission, sent: words.sent, of: words.outOf   // the verdict's own wording, when the mission brings it
    });
    QZ.show(recap || $(".verdict"));
  }

  // ---- the case, then the first judgment ----
  var cs = el("header", "case");
  cs.appendChild(el("p", "role", data.role));
  cs.appendChild(el("h1", "", data.title));
  cs.appendChild(paras(data.situation, "qp-sit"));
  var goal = el("p", "goal");
  goal.appendChild(el("b", "", T.goal));
  rich(data.goal, goal);
  cs.appendChild(goal);
  if (data.sim) cs.appendChild(el("p", "sim", data.sim));
  wrap.appendChild(cs);
  list = el("div", "qp-steps");
  wrap.appendChild(list);
  begin(data.start || data.steps[0].id);

  // test hooks: drive the same code paths a learner's taps do
  window.QP = {
    state: function () { return { step: cur && cur.s.id, locked: !!(cur && cur.locked), played: played.length }; },
    decide: function (d) { if (cur && !cur.locked) { cur.c.set(d); cur.update(); } },
    commit: commit, retry: retry, next: next
  };
})();
