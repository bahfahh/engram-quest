#!/usr/bin/env node
/* Build the node pages of a quest from its mission data (references/mission-schema.md).
     node scripts/build.mjs <quest-dir> [<node-id> ...]
   <quest-dir>/missions/<node-id>.json  →  <quest-dir>/nodes/<node-id>.html: the house style, the player and the data
   in one self-contained page per node. A file whose name starts with _ is a draft and is not built; node ids narrow
   the run to those nodes.
   Each run arranges the options of every selected mission (bots.mjs --arrange), plays them with the bots, and builds
   nothing if any mission is rejected. A page whose bytes would not change is not rewritten, and the run ends with the
   pages it did write ("changed: none" when there are none), so a later check only has to look at those. */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { arrange } from "./bots.mjs";

// scripts/ and assets/ are sibling folders of the skill, in the repo and in an installed copy alike
const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (name) => fs.readFileSync(path.join(HERE, "..", "assets", name), "utf8").replace(/\r\n/g, "\n").trim();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// The scripts run in one block, in this order: the house style's contract, the scoring, the player.
function page(m) {
  // nothing in the data may end the script block or be read as a line break by a script parser
  const json = JSON.stringify(m).replace(new RegExp("[<\\u2028\\u2029]", "g"), (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  return `<!DOCTYPE html>
<html lang="${esc(m.lang || "zh-Hant")}"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.title)}</title>
<style>
/*! quest-base.css */
${read("quest-base.css")}
/*! end quest-base.css */
${read("quest-player.css")}
</style></head>
<body class="qz${m.accent ? " " + m.accent : ""}">
<main class="wrap"></main>
<script type="application/json" id="mission">${json}</script>
<script>
/*! quest-base.js */
${read("quest-base.js")}
/*! end quest-base.js */
${read("quest-score.js")}
${read("quest-player.js")}
</script>
</body></html>
`;
}

const [questDir, ...ids] = process.argv.slice(2);
if (!questDir) { console.log("usage: node scripts/build.mjs <quest-dir> [<node-id> ...]"); process.exit(2); }

const missionDir = path.join(questDir, "missions");
const drafts = (f) => f.startsWith("_");
const available = (fs.existsSync(missionDir) ? fs.readdirSync(missionDir) : []).filter((f) => f.endsWith(".json") && !drafts(f)).map((f) => path.basename(f, ".json")).sort();
const unknown = ids.filter((id) => !available.includes(id));
if (unknown.length) { console.error(`no mission named ${unknown.join(", ")} in ${missionDir} (a file starting with _ is a draft and is not built)`); process.exit(1); }
const nodes = ids.length ? ids : available;
if (!nodes.length) { console.error(`no missions in ${missionDir}`); process.exit(1); }

const files = nodes.map((id) => path.join(missionDir, id + ".json"));
files.forEach((f) => arrange(f));
const bots = spawnSync(process.execPath, [path.join(HERE, "bots.mjs"), ...files], { encoding: "utf8" });
process.stdout.write(bots.stdout || "");
process.stderr.write(bots.stderr || "");
if (bots.status !== 0) { console.error("a mission was rejected: nothing built"); process.exit(1); }

const changed = [];
for (const id of nodes) {
  const out = path.join(questDir, "nodes", id + ".html");
  const html = Buffer.from(page(JSON.parse(fs.readFileSync(path.join(missionDir, id + ".json"), "utf8"))));
  if (fs.existsSync(out) && fs.readFileSync(out).equals(html)) continue;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // written beside the page and renamed, so the plugin never opens a half-written page
  const tmp = `${out}.${process.pid}.tmp`;
  try { fs.writeFileSync(tmp, html); fs.renameSync(tmp, out); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  changed.push(out);
}
console.log(changed.length ? "changed:\n" + changed.join("\n") : "changed: none");
