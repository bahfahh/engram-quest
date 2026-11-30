"use strict";
// Markup the viewers append to a generated page before it goes into its frame. Display only: the
// page file on disk is never changed.

// Tells the browser whether the page is dark, from the page's own background. Most older lessons and
// Deep Dive pages turn themselves dark with a class (or are dark by design) without declaring a
// colour scheme, so the browser keeps drawing its default light scrollbar: a white bar down a dark
// page. This reads the background the page actually paints and sets the matching colour scheme on
// <html>, the same thing the current page kits do in their own stylesheets. It runs again whenever
// the page restyles itself (the theme message, a class change). A page whose background is not a
// plain colour is left as it is.
const PAGE_SCHEME_FOLLOW = `
<script>
(function () {
  var probe = document.createElement("canvas").getContext("2d");
  // How light the element's background is, 0 (black) to 1 (white); null when it paints no colour.
  function lightness(el) {
    if (!el || !probe) return null;
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = getComputedStyle(el).backgroundColor;
    probe.fillRect(0, 0, 1, 1);
    var p = probe.getImageData(0, 0, 1, 1).data;
    if (p[3] < 128) return null;
    return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
  }
  function follow() {
    var root = document.documentElement;
    var light = lightness(root);
    if (light === null) light = lightness(document.body);
    if (light === null) return;
    var scheme = light < 0.4 ? "dark" : "light";
    if (root.style.colorScheme !== scheme) root.style.colorScheme = scheme;
  }
  // Now, and once more after a colour transition has had time to finish.
  function soon() { follow(); window.setTimeout(follow, 400); }
  function start() {
    soon();
    var watch = new MutationObserver(soon);
    var what = { attributes: true, attributeFilter: ["class", "style", "data-theme"] };
    watch.observe(document.documentElement, what);
    if (document.body) watch.observe(document.body, what);
  }
  window.addEventListener("message", function () { window.setTimeout(soon, 0); });
  window.addEventListener("load", soon);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
</script>`;

module.exports = { PAGE_SCHEME_FOLLOW };
