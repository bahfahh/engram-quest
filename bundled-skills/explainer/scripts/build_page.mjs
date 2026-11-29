// Builds one Deep Dive page, a React component the AI wrote, into one self-contained HTML file.
//   node build_page.mjs <page-dir> <out.html>
//   node build_page.mjs --where
// <page-dir> holds the author's App.tsx (and any helper .ts/.tsx beside it). --where prints the
// folder the installed packages live in and the folder to keep page sources in, then exits.
//
// The packages weigh hundreds of MB, so they live once under the tools folder, never in a vault:
// <tools>/explainer-kit/, where <tools> is $ENGRAM_QUEST_TOOLS or ~/.engram-quest/tools. This
// script never installs them itself: when they are missing or differ from the kit's package.json
// it prints the one command that installs them and exits with code 3, writing no HTML.
// Exit codes: 0 built, 1 the build failed, 3 packages need installing.
// Node built-ins only at the top level: Vite and its plugins are imported from that folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "react-kit");
const TOOLS = path.resolve(process.env.ENGRAM_QUEST_TOOLS || path.join(os.homedir(), ".engram-quest", "tools"));
const WORK = path.join(TOOLS, "explainer-kit");
const PAGES = path.join(WORK, "pages");

// A bundle smaller than this is a build that lost its code, not a small page.
const MIN_BUNDLE_BYTES = 50_000;

// The page must be one file: nothing in its markup or styles may load from somewhere else. Only the
// HTML around the bundle is searched, so a page whose text merely mentions one of these still builds.
// What the bundle does when it runs (storage, the network) is check-frame.mjs's job to catch.
const LOADS_ELSEWHERE = [/<script[^>]+src=/i, /<link[^>]+href=/i, /url\(\s*["']?(https?:)?\/\//i, /@import\b/i];

// A failure the author can act on: reported as a message, without a stack trace.
class Fail extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

function ensureNode() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 18) throw new Fail(`Node 18 or newer is required (this is ${process.versions.node}).`);
}

// Replaces older copies of the kit's files in the work folder (files the kit dropped are left alone).
function syncKit() {
  if (!fs.existsSync(path.join(KIT, "package.json"))) throw new Fail(`the kit is missing at ${KIT}`);
  fs.cpSync(KIT, WORK, { recursive: true, force: true });
}

// Every package the kit pins must be installed at that exact version. Installing is not done
// here: it downloads hundreds of MB, so the owner of the machine runs the printed command.
function checkInstalled() {
  const { dependencies = {}, devDependencies = {} } = JSON.parse(fs.readFileSync(path.join(WORK, "package.json"), "utf8"));
  const problems = [];
  for (const [name, wanted] of Object.entries({ ...dependencies, ...devDependencies })) {
    const file = path.join(WORK, "node_modules", ...name.split("/"), "package.json");
    if (!fs.existsSync(file)) problems.push(`${name} is missing`);
    else {
      const found = JSON.parse(fs.readFileSync(file, "utf8")).version;
      if (found !== wanted) problems.push(`${name} is ${found}, the kit needs ${wanted}`);
    }
  }
  if (!problems.length) return;
  const shown = problems.slice(0, 3).join("; ") + (problems.length > 3 ? `; and ${problems.length - 3} more` : "");
  throw new Fail(
    `The page kit's packages are not installed as the kit needs (${shown}).\n` +
      `Install them once (needs the network, takes a few minutes), then run this build again:\n` +
      `  npm install --prefix "${WORK}" --no-audit --no-fund`,
    3,
  );
}

// Imports a package from the work folder's node_modules, whatever folder this script lives in.
// Node has no "resolve from there" for ESM, so pick the entry the package's own exports name.
async function importFromWork(name) {
  const dir = path.join(WORK, "node_modules", ...name.split("/"));
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const pick = (target) => (target && typeof target === "object" ? pick(target.import ?? target.default ?? target.node ?? target.require) : target);
  const entry = pick(pkg.exports?.["."] ?? pkg.exports) ?? pkg.module ?? pkg.main ?? "index.js";
  return import(pathToFileURL(path.join(dir, entry)).href);
}

async function runVite(pageDir, outDir) {
  const { build } = await importFromWork("vite");
  const react = (await importFromWork("@vitejs/plugin-react")).default;
  const { viteSingleFile } = await importFromWork("vite-plugin-singlefile");
  const tailwind = (await importFromWork("tailwindcss")).default;
  const autoprefixer = (await importFromWork("autoprefixer")).default;
  const tailwindConfig = (await import(pathToFileURL(path.join(WORK, "tailwind.config.js")).href)).default;
  const glob = (...parts) => path.join(...parts).split(path.sep).join("/"); // globs need forward slashes
  try {
    await build({
      root: pageDir,
      configFile: false, // nothing in the page folder may change how the build runs
      logLevel: "warn",
      // No removeViteModuleLoader: with an iife bundle there is no loader, and its regex deletes
      // the bundle itself.
      plugins: [react(), viteSingleFile()],
      resolve: { alias: { "@kit": path.join(WORK, "src", "kit"), "@": path.join(WORK, "src") } },
      css: {
        postcss: {
          plugins: [
            tailwind({
              ...tailwindConfig,
              content: [
                glob(pageDir, "**/*.{ts,tsx,html}"),
                glob(WORK, "src/kit/**/*.{ts,tsx}"),
                glob(WORK, "src/components/**/*.{ts,tsx}"),
              ],
            }),
            autoprefixer(),
          ],
        },
      },
      build: {
        outDir,
        emptyOutDir: true,
        assetsInlineLimit: 100_000_000,
        cssCodeSplit: false,
        target: "es2019",
        rollupOptions: { output: { format: "iife" } },
      },
    });
  } catch (err) {
    // Vite's message already carries the file, the line and the code frame; only colour is removed.
    const message = String(err.message).replace(/\x1b\[[0-9;]*m/g, "");
    const hint = /failed to resolve import/i.test(message)
      ? "\nA page can import only React, the kit (@kit/ui, @kit/blocks) and its own files."
      : "";
    throw new Fail(`Vite could not build the page:\n${message}${hint}`);
  }
}

// Ships the bundle the way the plugin's older HTML pages work: one classic inline <script> at the
// end of <body>, not a module script in <head>. (singlefile escapes "</script>" inside the bundle,
// so the first one after the opening tag is the real end.)
function toClassicScript(html) {
  const open = html.indexOf('<script type="module"');
  if (open === -1) throw new Fail("no inlined module script found in the build output.");
  const bodyStart = html.indexOf(">", open) + 1;
  const close = html.indexOf("</script>", bodyStart);
  const code = html.slice(bodyStart, close);
  // A bundle that was dropped or cut short still builds "successfully"; make sure it is real code.
  const bytes = Buffer.byteLength(code);
  if (bytes < MIN_BUNDLE_BYTES) throw new Fail(`the inline script is only ${bytes} bytes: the bundle was lost.`);
  try {
    new vm.Script(code, { filename: "page.bundle.js" }); // parse only; throws on broken JS
  } catch (err) {
    throw new Fail(`the bundle does not parse: ${err.message}`);
  }
  const rest = html.slice(0, open) + html.slice(close + "</script>".length);
  const hits = LOADS_ELSEWHERE.filter((re) => re.test(rest)).map(String);
  if (hits.length) throw new Fail(`the page loads something from outside its own file: ${hits.join(" ")}`);
  const end = rest.lastIndexOf("</body>");
  return rest.slice(0, end) + "<script>" + code + "</script>\n" + rest.slice(end);
}

async function buildPage(pageDir, out) {
  // The page imports React and the kit, and those resolve only from inside the packages' folder.
  const fromPages = path.relative(PAGES, pageDir);
  if (!fromPages || fromPages.startsWith("..") || path.isAbsolute(fromPages)) {
    throw new Fail(`the page folder must be a folder inside ${PAGES} (it is ${pageDir}): the installed packages are found from there.`);
  }
  if (!fs.existsSync(path.join(pageDir, "App.tsx"))) throw new Fail(`no App.tsx in ${pageDir}`);
  syncKit(); // first, so the package.json the printed install command reads is the kit's current one
  checkInstalled();
  // The page's fixed shell is the kit's; the author writes only App.tsx and its helpers.
  for (const file of ["index.html", "main.tsx"]) fs.copyFileSync(path.join(KIT, "page", file), path.join(pageDir, file));

  const started = Date.now();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "eq-page-"));
  try {
    await runVite(pageDir, outDir);
    const html = toClassicScript(fs.readFileSync(path.join(outDir, "index.html"), "utf8"));

    // Written beside the target and renamed, so the target never holds a half-written file.
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = `${out}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmp, html);
      fs.renameSync(tmp, out);
    } catch (err) {
      fs.rmSync(tmp, { force: true });
      throw err;
    }
    const bytes = Buffer.byteLength(html);
    console.log(`${out}: ${bytes} bytes (${(bytes / 1024).toFixed(0)} KB), one file, built in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--where") {
    console.log(`packages: ${WORK}\npage sources (one folder per page, App.tsx inside): ${PAGES}`);
    return;
  }
  if (args.length !== 2) throw new Fail("usage: node build_page.mjs <page-dir> <out.html>  |  node build_page.mjs --where");
  if (!/\.html$/i.test(args[1])) throw new Fail(`the output must be an .html file (got ${args[1]}).`);
  ensureNode();
  await buildPage(path.resolve(args[0]), path.resolve(args[1]));
}

main().catch((err) => {
  console.error(`build_page: ${err instanceof Fail ? err.message : err.stack || err}`);
  process.exitCode = err instanceof Fail ? err.code : 1;
});
