/* EngramQuest quest scoring: the one place a decision becomes points. The player inlines this text into the page
   and the bots (scripts/bots.mjs, blind.mjs) evaluate the same file in Node, so a learner's play scores exactly
   what the bots computed. ES5 with no DOM and no Node APIs, so both can run it. How each action is scored is
   written out in references/mission-schema.md. */
var QS = (function () {
  var PTS = { good: 1, ok: 0.5, wrong: 0 };

  function levelOf(f) { return f >= 1 - 1e-9 ? "good" : f <= 1e-9 ? "wrong" : "ok"; }
  function weightOf(s) { return typeof s.weight === "number" ? s.weight : 1; }
  // points a judgment shows: 10 per weight unit, to 0.1. Every scorer (player, bots, blind) adds these up.
  function partPoints(frac, w) { return Math.round(frac * (w * 10) * 10) / 10; }
  function percent(got, max) { return max ? Math.round((got / max) * 100) : 0; }

  // a set of keys that cannot collide with anything an object inherits
  function bag(list) {
    var o = Object.create(null);
    (list || []).forEach(function (k) { o[k] = true; });
    return o;
  }
  // settings sheets and labellings: what random picks would average (exp) is taken off, so guessing does not
  // score like knowing
  function corrected(got, exp, n) { return n - exp > 1e-9 ? Math.max(0, (got - exp) / (n - exp)) : 0; }
  function gradedFields(a) { return (a.fields || []).filter(function (f) { return f.options; }); }
  function optionPoints(f, v) {
    var o = f.options.filter(function (x) { return x.value === v; })[0];
    return o ? PTS[o.level] : 0;
  }

  // the actions whose points are a fraction computed from the learner's work (choose and value read a level)
  var FRACTION = {
    mark: function (a, d) {
      var given = bag(a.given), seen = bag(), hit = 0, extra = 0;
      var targets = Object.keys(a.items).filter(function (k) { return a.items[k].flag && !given[k]; });
      d.forEach(function (k) {
        k = String(k);
        if (seen[k] || given[k]) return;
        seen[k] = true;
        if (a.items[k] && a.items[k].flag) hit++; else extra++;
      });
      return targets.length ? Math.max(0, hit - extra) / targets.length : 0;
    },
    order: function (a, d) {
      var pos = Object.create(null);
      d.forEach(function (id, i) { pos[id] = i; });
      // a random order keeps each pair half the time, so only pairs held beyond chance count
      var held = a.must.filter(function (m) { return pos[m.before] < pos[m.after]; }).length / a.must.length;
      return Math.max(0, 2 * held - 1);
    },
    allocate: function (a, d) {
      var pass = a.checks.filter(function (c) {
        var sum = c.slots.reduce(function (t, id) { return t + (d[id] || 0); }, 0);
        return (c.min == null || sum >= c.min - 1e-9) && (c.max == null || sum <= c.max + 1e-9);
      }).length;
      return pass / a.checks.length;
    },
    // the start is a draft: fixing what it gets wrong counts, breaking what it gets right costs
    configure: function (a, d) {
      var fixed = 0, broke = 0, n = 0;
      gradedFields(a).forEach(function (f) {
        var p = optionPoints(f, d[f.id]);
        if (optionPoints(f, f.start) !== PTS.good) { n++; fixed += p; } else broke += 1 - p;
      });
      return n ? Math.max(0, fixed - broke) / n : 0;
    },
    // each item scores 1 if its label is an answer, 0.5 if an ok label; chance is taken off
    classify: function (a, d) {
      var got = 0, exp = 0, K = a.labels.length;
      a.items.forEach(function (it) {
        var ans = [].concat(it.answer), ok = it.ok || [];
        got += ans.indexOf(d[it.id]) >= 0 ? PTS.good : ok.indexOf(d[it.id]) >= 0 ? PTS.ok : PTS.wrong;
        exp += (ans.length + PTS.ok * ok.length) / K;
      });
      return corrected(got, exp, a.items.length);
    }
  };

  // grade(step, decision) → { level, frac }: the decision's shape is the one the action's control reads
  // (choose: option index; value: number; mark: item keys; order: item ids; allocate/configure/classify: maps)
  function grade(step, d) {
    var a = step.action;
    if (a.type === "choose") { var o = a.options[d]; return { level: o.level, frac: PTS[o.level] }; }
    if (a.type === "value") {
      var b = a.bands.filter(function (x) { return d >= x.from - 1e-9 && d <= x.to + 1e-9; })[0];
      return b ? { level: b.level, frac: PTS[b.level] } : { level: "wrong", frac: 0 };
    }
    if (!Object.prototype.hasOwnProperty.call(FRACTION, a.type)) throw new Error("unknown action " + a.type);
    var f = FRACTION[a.type](a, d);
    return { level: levelOf(f), frac: f };
  }

  // the step that follows: the step's own `next` (one id, or one per level for a branch), else the one after it
  function nextOf(m, s, level) {
    if (s.next && typeof s.next === "object") return s.next[level];
    if (typeof s.next === "string") return s.next;
    var i = m.steps.indexOf(s);
    return i + 1 < m.steps.length ? m.steps[i + 1].id : "end";
  }

  return { PTS: PTS, levelOf: levelOf, weightOf: weightOf, grade: grade, nextOf: nextOf, partPoints: partPoints, percent: percent };
})();
