<div align="center">

**English** · [繁體中文](#-繁體中文)

# 🗺️ EngramQuest

**You take notes you never open again. EngramQuest turns your Obsidian vault from a note graveyard into memory you can actually use.**

<img src="assets/guide/hero_english.webp" width="800" alt="EngramQuest: learn with lessons, watch teaching videos, remember with spaced repetition">

</div>

### ✨ Highlights

- 🎬 **Teaching videos from your notes** — tell Claude Code what you want to learn and it makes short animated lessons, taught by a teacher in a classroom. Watch them in the Video Academy and pick up where you stopped.
- 📚 **Courses built around your goal** — your AI tool turns a topic or your notes into a step-by-step course with quizzes, studied inside Obsidian.
- 🧠 **Memory that sticks** — flashcards with FSRS spaced repetition and step-by-step hints bring each card back just before you forget it.
- 🤖 **The AI you already have** — Claude Code, Codex, Gemini CLI, Cursor and more do the generating: no extra subscription, no API fees, and AI stays optional.

<p align="center"><img src="assets/guide/hero_videos_english.webp" width="800" alt="Frames from teaching videos made with EngramQuest"><br><sub>Frames from real teaching videos made with EngramQuest</sub></p>

<div align="center">

<a href="https://youtu.be/SZv0r-Tgy5o"><img src="https://img.youtube.com/vi/SZv0r-Tgy5o/maxresdefault.jpg" width="600" alt="EngramQuest in one minute"></a>

▶️ **[Watch: EngramQuest in one minute](https://youtu.be/SZv0r-Tgy5o)**

</div>

![What is EngramQuest](assets/guide/整體概念_英文.webp)

## What is EngramQuest?

EngramQuest is an AI-powered learning layer on top of your Obsidian notes. Most notes get written once and never touched again — EngramQuest closes that loop and turns them into knowledge you actually keep.

You can write flashcards by hand, or just point your AI tool at a note and let it build the study material for you — no copy-pasting, no rebuilding cards from scratch. From the same notes, EngramQuest can spin up an **interactive course** that teaches the topic, a game-like **quest** that drills you, a **memory map** that shows how the ideas connect, or a **review deck** that uses FSRS spaced repetition to make it stick.

The AI runs through tools you already have — **Claude Desktop, Claude Code, Codex, Antigravity, Gemini CLI, Cursor**, and more. They do the generating, so there's **no extra subscription and no per-token API fees** — your existing plan is enough, and AI is fully optional.

The point isn't to collect more notes. It's to **learn them, practice them, and remember them** — all inside Obsidian.

---

## 💡 Why EngramQuest?

Anki solves *when* to review. EngramQuest solves *how* to actually remember — and what to do **before** the flashcard stage: learning it, practicing it, and connecting it, not just drilling cards.

Every module works on its own, or chains into the next. **AI is optional** — and it runs on the AI tools you already use (Claude Code, Codex, Antigravity, Gemini CLI, Cursor), not another subscription.

---

## 🧭 Where to open it

Once the plugin is installed, click the **EngramQuest icon in the left ribbon** — that's how you open it. (A few people miss this at first, so here's exactly where to look.)

<img src="assets/guide/obsidianpluginicon.png" width="380" alt="Open EngramQuest from the left ribbon">

### Inside the Hub

![The EngramQuest Hub](assets/guide/hub_english.webp)

The sidebar groups every page by what you are doing:

- **Memory** — Review Deck, Deep Dive (Pro), Memory Map, Recall Films
- **Learn** — Lessons, Quest Map, Video Academy
- **Achieve** — Achievements

The library pages (Review Deck, Deep Dive, Memory Map, Lessons, Quest Map, Video Academy) open with their key numbers and a progress bar, then the same toolbar: search, filters, sort, and list / grid / folder views. The **«** button beside the Hub name folds the sidebar into a strip of icons and opens it again (a narrow window always shows the icons); your choice is remembered. The first time you open the Hub it shows the three steps to start (install the skills, open your AI tool, say what you want) with sentences you can copy. The **?** at the bottom of the sidebar, next to Pro, opens the guide, which starts with the same three steps and keeps each feature's details below; the **?** beside a page title reopens that page's short guide, which also appears the first time you open the page. On a phone the Hub becomes three tabs at the bottom (Memory, Learn, Achieve), and the **?** sits in the top-right corner.

---

## ⚡ Quick Start (AI Path)

<div align="center">

<a href="https://youtu.be/yBv9S0oH1z4"><img src="https://img.youtube.com/vi/yBv9S0oH1z4/maxresdefault.jpg" width="600" alt="Get started in 3 steps"></a>

▶️ **[Watch: Get started in 3 steps](https://youtu.be/yBv9S0oH1z4)**

</div>

1. **Install the plugin** — [open in Obsidian](obsidian://show-plugin?id=engram-quest), search **EngramQuest** in Community Plugins, or grab it from [GitHub Releases](https://github.com/bahfahh/engram-quest/releases).
2. **Install the Skills** — go to `Settings → EngramQuest → AI Skills` and click **Install** for your tool (Claude Code, Codex / Antigravity, Gemini CLI, or Cursor). Installed skills stay up to date automatically when the plugin updates (toggle in Settings); if outdated skills are ever detected, the Hub shows a reminder banner with a one-click **Update skills** button.
   ![Install Skills](assets/install-skills.png)
3. **Ask your AI** — *"Turn `Note.md` into a quest-map medium"* or *"Build a review deck from notes tagged math."*
4. **Open the Hub** — click the EngramQuest ribbon icon, pick the page in the sidebar, and start learning.

> 💬 **Using Claude Desktop?** No terminal required — paste one Setup Prompt and Claude connects to your vault automatically, loads the skills, and remembers the rules. Open the in-plugin guide (the **?** at the bottom of the Hub sidebar), expand **Skills and AI tools**, and press **Copy setup prompt** under *No terminal? Use Claude Desktop*. Claude Desktop also has built-in web search and can generate SVG diagrams alongside your content.

> **Not a SaaS.** Skills are the execution logic that run inside the AI tool you already have. No extra account, no subscription, and AI is fully optional.

---

## ✨ Features

### 🃏 Review Deck — Remember More, Study Less

![Review Deck](assets/guide/reviewdeck_english.webp)

A three-stage recall system that builds real memory, not just familiarity:

| Stage | What it does | Anywhere else? |
|---|---|---|
| **L1 Active Recall** | Question only — forces your brain to search first, before any hint | ✅ most flashcards |
| **L2 Contextual Anchor** ⭐ | AI searches *your* vault and rebuilds the moment you first learned this topic | ❌ **only here** |
| **L3 Narrowing Hint** | A keyword direction as a last resort — never the full answer | rare |

- **FSRS-5 scheduling** — intervals adapt to your actual recall, not preset multipliers
- **AI cards stay separate** — generated cards live in `engram-review/`, AI never touches your source notes
- **5 mixable card formats** — paste long AI answers, multi-line Q&A, cloze, one-liners, all in one note
- **Edit writes back** — fix a card mid-review and the change saves to your source note
- **Auto-detection** — any note tagged `#flashcards/topic` is picked up automatically

**📺 Watch:** <a href="https://youtu.be/8Y45Xs7MhL8"><img src="https://img.youtube.com/vi/8Y45Xs7MhL8/mqdefault.jpg" width="280" alt="Review Deck: flashcards from your goal"></a>

▶️ [Review Deck: flashcards from your goal](https://youtu.be/8Y45Xs7MhL8)

### 🗺️ Quest Map — Practice Missions

![Quest Map](assets/guide/questmap_english.webp)

Turns a note, a topic or a Lesson Academy course into a practice map where you find out whether you can **use** what you know. Each mission puts you in a situation you have not seen, with the real material in front of you, and asks you to do what someone with the skill would do — then scores it.

- **One package per quest** — a map and one self-contained interactive page per mission, saved in `engram-quest/quests/` and opened from the Quest Map page
- **Difficulty tiers** — Easy / Medium / Hard, ask your AI for the level you need
- **You set the budget** — a quest takes a while to build, so the AI estimates the time first and offers a few options (how many missions, whether the boss branches)
- **Boss Battle** — a final applied case that tests judgment, sequencing, tradeoffs, or diagnosis
- **Progress is safe** — scores and completion live in `engram-quest/state/`, apart from the quest, so AI can update a quest without wiping your progress
- Older quests written as a `quest-map` block inside a note still open

**📺 Watch:** <a href="https://youtu.be/xFGhgBIbExY"><img src="https://img.youtube.com/vi/xFGhgBIbExY/mqdefault.jpg" width="280" alt="Quest Map: turn notes into practice"></a>

▶️ [Quest Map: turn notes into practice](https://youtu.be/xFGhgBIbExY)

### 🎓 Lesson Academy — AI-Built Courses

![Lesson Academy](assets/guide/lesson_academy_english.webp)

Tell the AI what you want to learn — it builds a course of interactive HTML lessons you study right inside Obsidian.

- **Goal-first** — the skill asks *why* you're learning and your current level, so a .NET dev learning React gets a different course than a designer would
- **Outline-first** — it shows the course plan for your approval before generating (changing the plan is cheap; regenerating lessons is not)
- **You set the budget** — when a course will take a while to build, the AI estimates the time and offers a few options, each saying what that time buys; a standing wish such as "always the most detailed" is kept in your custom area
- **Vault-aware** — point it at your existing notes and the course connects to what you already know
- **Web-verified** — for fast-moving tech topics it checks the web and cites sources, instead of guessing
- **Concept-map steps** — courses can mix in native Obsidian Canvas maps (learning maps, comparisons, classifications) that open in a real Canvas tab, fully draggable and annotatable
- **Each lesson ends with a quiz** for an immediate feedback loop — then convert the whole course into Review Deck cards or a Quest Map

**📺 Watch:** <a href="https://youtu.be/G8HxBl9Hf9o"><img src="https://img.youtube.com/vi/G8HxBl9Hf9o/mqdefault.jpg" width="280" alt="Create a course with Claude Code"></a>

▶️ [Create a course with Claude Code](https://youtu.be/G8HxBl9Hf9o)

### 🎬 Video Academy — One Sentence, Short Video Lessons

![Video Academy](assets/guide/video_academy_english.webp)

Say what you want to learn or review — "my coding workflow", "SEO" — and the AI turns it into short video lessons, each sized to what it teaches.

- **Just say the goal** — "build a website", "learn functions"; add detail if you like. The AI decides which of your notes to use (drop notes in to narrow it down, or choose *Don't use my notes*), whether it's a lesson or a review, and how many videos to make
- **Shelf → player** — browse series as cards (filter by watching / not started / finished / to be generated, by tags the AI assigns such as "Software", and search once you have many), open one to watch. The playlist sits beside the player on a wide window (under it on a narrow one or a phone) and shows each video's length and whether it is watched, where you stopped, or not started; the sidebar folds while a video is open so the video has the room. Your position is saved so you resume where you stopped. The trash button on a playlist row deletes just that video (the last one takes the whole series with it); every delete goes to the trash
- **Choose your teacher** — each teacher teaches in a different way, and you can see and hear them first. Nico is free; the other teachers and giving one series its own teacher need Pro. Series still waiting to be made can be edited
- **Set it once** — teacher, quality (*High quality* is 1080p, *Space saver* is 720p), narration language, voice engine, narration speed (for any voice engine), subtitles and review cards (off unless you turn them on) live in *Video settings*. Every video is shot in the Engram studio, and the AI picks a light or dark set to suit the content
- Videos live in `engram-quest/videos/` inside your vault. On desktop, the folder button next to *Mark as watched* shows the video file in your system file explorer. To watch on your phone, make sure your sync tool also syncs the mp4 files there — don't exclude them (with git, every video stays in the history; that is your trade-off to make)

> Videos are made with **Claude Code**: install the **Animated Course** skill in `Settings → EngramQuest → AI Skills`, add a series with **New series**, then ask Claude Code to make it.

### 🧠 Memory Map — See the Big Picture

![Memory Map](assets/guide/memory_map_english.webp)

Visualizes abstract concepts using Obsidian Canvas.

- AI generates a visual knowledge graph using memory science — novelty, association to your existing notes, chunking, and analogy
- Any file named `{note-name}-memory.canvas` is auto-detected in Hub → Memory Map
- During review, the Memory Map button finds and opens the matching canvas automatically

**📺 Watch:** <a href="https://youtu.be/277XCDdTIRs"><img src="https://img.youtube.com/vi/277XCDdTIRs/mqdefault.jpg" width="280" alt="Memory Map: see how your notes connect"></a>

▶️ [Memory Map: see how your notes connect](https://youtu.be/277XCDdTIRs)

### 🎞️ Recall Films — Walk Back Through What You Studied

![Recall Films](assets/guide/episodic_review_english.webp)

A recall film takes you back to what you read over a month, or a range of months, so the ideas come back in the context you met them. Every topic first gets a **recall pack** — a one-line overview plus retrieval questions on the pack page (they become Review Deck cards only when you ask for them) — and only the topics worth it get a film.

- **Watch for free** — films are grouped by period, the latest period first; filter by watch state (Watching, Not started, Finished, Starred) or length, or sort by when they were made or last watched, and open one to play it
- **Star the keepers** — press ☆ on a film (or next to *Mark as watched* while it plays), then switch the filter at the top to **Starred** to see only those
- **Make a new film (Pro)** — click **+ New film**, pick the period and a length (short, medium or long; your last pick is preselected next time), and the request waits in *Waiting to be made*. Copy its prompt into Claude Code, which makes the film with the **Episodic Review** skill; you can cancel a request any time
- Films are stored in `engram-quest/videos/episodic-recall/`

### 🏆 Achievements

![Achievements](assets/guide/achievements_english.webp)

Track your learning milestones with 3D-rendered icons and rarity tiers — from reviews and streaks to mastered cards, Lesson Academy completion, and Quest Map progress. The page shows your totals, how familiar your cards are, and your activity over the last 7, 30 or 90 days. Click any achievement to see its details and progress.

### 📖 Deep Dive — plain-language rescue for hard cards (Pro)

![Deep Dive](assets/guide/deepdive_english.webp)

When a flashcard is too hard to understand, hit **Queue deep dive** during review. The AI diagnoses why the card failed you (too hard? too terse? missing context?) and generates a self-contained, illustrated deep-dive page — problem first, then the big-picture map, a memory anchor metaphor, a layered walkthrough, and common confusions, ending back at your original card. Deep dives carry **no schedule of their own**: the original card keeps reviewing, and if it keeps failing, the page is automatically rewritten from a shallower entry point. You can also ask directly — *"Make a deep dive about the data flywheel."* When an idea has depth, the page comes in layers: the answer first, then the reasons and cases as layers you can open or skip, still a page to read with no questions and no score (building these needs Node.js where your AI runs; without it you get the standard page). The same skill makes **Insight** pages: point it at a topic, a course or a folder of notes and it shows how the pieces fit together and what follows from them. The Deep Dive page appears in the Memory group once Pro is active. Its progress bar splits pages into **completed, read and unread**; opening a page marks it read, and only your own ✓ marks it completed. Star the ones worth revisiting.

---

## 🚀 Decided to try it? Your first 60 seconds

1. **Install the plugin** — search **EngramQuest** in Community Plugins (or [open it in Obsidian](obsidian://show-plugin?id=engram-quest)).
2. **Open the Hub** — click the EngramQuest icon in the left ribbon.
3. **Pick a path:**
   - **No AI?** Tag any note `#flashcards/topic`, write a `Q:/A:` card, and it appears in your Review Deck instantly. → [Write cards yourself](#-write-cards-yourself-no-ai-required)
   - **Have an AI tool?** Install the Skills once (`Settings → EngramQuest → AI Skills`), then just say *"Build a review deck from my math notes."* → [The AI path](#-quick-start-ai-path)

---

## ✍️ Write Cards Yourself (No AI Required)

Add a `#flashcards/topic` tag and pick a format. All five are freely mixable in one note:

| Format | Best for | Syntax |
|---|---|---|
| 🟢 `Q:/A:` Q&A ⭐ | **Recommended daily format.** Multi-line answers, images, tables, code | `Q: question` → `A:` — two blank lines end the card |
| 🔵 `---` fenced Q&A | Existing notes where blank lines appear inside answers | Wrap `Q:/A:` with `---` lines |
| 🟡 `%%card%%` long answer | Pasted AI output that may contain its own `---` separators | Wrap one card between two `%%card%%` lines |
| 🧩 `{{c1::}}` Cloze | Fill-in-the-blank, Anki-compatible | `{{c1::answer}}` or `{{c1::answer::hint}}` |
| ⚪ `::` one-liner | Quick single-line Q&A only | `question :: answer` |

<details>
<summary>See card format examples</summary>

```
#flashcards/math

Q: What is a derivative?
A: The instantaneous rate of change of a function at a point.
   Formally: lim(h→0) [f(x+h) − f(x)] / h

---
Q: What is Stripe's core model?
A: Stripe is essentially a Saga system.
   It handles the payment_intent state machine, retry / failure handling,
   and fund consistency. You only receive the result.
---

%%card%%
Q: How should I explain agentic testing?
A:
Agentic testing checks whether an AI system can complete a task reliably.
---
This separator stays inside the answer.
%%card%%

{{c1::Calculus}} is built on limits, derivatives, and integrals.

Pythagorean theorem :: a² + b² = c²
```

> **Tip:** Press `Ctrl+/` (or `Cmd+/`) on an empty line — Obsidian inserts `%% %%` with the cursor inside. Type `card` and you get `%%card%%` instantly.

</details>

---

## 🔬 Why It Works

EngramQuest is built on four pillars of cognitive science:

| Principle | Feature |
|---|---|
| Spaced Repetition | FSRS schedules reviews at the moment of near-forgetting |
| Retrieval Practice | L1 forces active recall before any hint is shown |
| Contextual Anchoring | L2 anchors each card to knowledge already in your vault |
| Elaborative Encoding | Memory Map builds visual structure for abstract concepts |

---

## 🧩 Custom: your preferences and assets

Your AI learns how you like things made. Those wishes, and anything worth reusing, go into one folder that belongs to you: `engram-quest/custom/`.

```
engram-quest/custom/
  preferences/   all.md for every skill, <skill>.md for one (e.g. "blackboard style, lots of diagrams")
  assets/        index.json plus looks/, music/, images/, templates/ you want to reuse
  cast/          your own video teachers and their looks (Pro)
```

- **Updates never touch it.** Installing, auto-updating or a lapsed licence never changes a file there; the skill folders are overwritten on update, so this is the place for your own things.
- **Every skill reads it first**, in a fixed order: what you ask in the conversation, then the series' own settings, then what you picked in the plugin, then your preferences, then the skill's defaults.
- **Yours sit next to the official ones.** A custom item is called `custom:<name>`, so it never replaces an official one; your AI saves a preference only with your agreement and tells you the line it added.
- **Preferences and assets are free**; custom teachers are Pro, like the other teachers. Settings → EngramQuest → Custom area → Open folder.
- **Never put API keys, tokens or passwords there.** Your vault may be synced to git or a cloud drive; keys belong in environment variables. The video skills' check script warns if it finds one.

---

## ❓ FAQ

**Q: Do I have to use AI?**
No — many users don't. Write cards with `Q:/A:`, `::`, or `{{c1::}}`, add a `#flashcards/topic` tag, and the plugin picks them up automatically.

**Q: Where is my progress stored?**
Scheduling data lives in `engram-review/sr/` inside your vault as JSON. AI-generated cards are in `engram-review/ai-cards/`. Neither touches your source notes.

**Q: Does EngramQuest support Anki?**
Partially. The `::` and `{{c1::}}` formats are Anki-compatible — pair them with the **Obsidian_to_Anki** community plugin. The `Q:/A:` format is EngramQuest-native (rich multi-line answers) and does not sync to Anki.

**Q: How do I make AI always follow a pattern when building decks?**
Mark key answers with `==highlight==` or `**bold**`, then add a rule to your AI config file (`CLAUDE.md`, `GEMINI.md`, or `AGENTS.md`):
> `IMPORTANT: When building a Review Deck, every highlighted ==text== must become a review card.`

---

## Pro: four ways to learn

**US$11.99 one-time purchase. Future Pro feature updates included.** One key works on all your own devices, desktop and mobile, with no limit on how many. All existing free features stay available without upgrading. Applicable taxes appear at checkout.

| Pro feature | What it adds | Availability |
| --- | --- | --- |
| Memory anchors · Synapse | During review, a small map connects the card to what you have learned: mastered cards, notes, deep dives, lessons and videos, each with the reason it is related | Available; first tell your AI tool "build synapse" so the skill prepares the links |
| Deep dive | Queue difficult cards, generate illustrated explanations with the skill, and read them in the Hub | Available |
| Time-boxed review | Choose 5 / 10 / 15 minutes to review priority cards | Available |
| More teachers and recall films | Teachers who each teach in their own way, a teacher per series, and recall films made from your notes | Available; videos are made with Claude Code |

Video Academy management, Nico, and watching any video, including recall films you already have, remain free. Open **Pro** at the bottom of the Hub sidebar (on a phone, the Pro row on the Memory page) or **Settings → EngramQuest → Explore Pro** for the illustrated overview. It opens only when selected; no automatic upgrade popup. Separate light and dark illustrations follow the Obsidian theme. Paying does not unlock Pro by itself: copy the license key from the success page or the email from Polar and paste it in the same Pro window (**Enter a key**) or in Settings → EngramQuest → Pro. The Hub updates right away.


**Disclosures.** Pro is an optional one-time payment (US$11.99, through Polar). The plugin uses the network for these things only, and never sends note content: license validation with Polar (api.polar.sh), which sends the key and organization/benefit identifiers; downloads from this project's GitHub Releases — the two video skills (their scripts, guides, images and audio) when you press Install or Update for them, and the Pro teachers' voice samples the first time you press Listen on one (Nico's plays offline); and the tutorial videos in the first-run guides, embedded from youtube-nocookie.com when you open one. Plugin load never downloads anything: other skills update from text inside the plugin, and an outdated video skill waits for you behind the Update skills banner. Downloads are checked against a SHA-256 built into the plugin. Hosted checkout and the customer portal are operated by Polar. The key and a bounded success cache stay in plugin data.json; a successful validation allows up to fourteen days offline or without a clear answer from the license service, and plugin updates trigger an online recheck. Removing the local license preserves learning data. Installing skills writes files to your vault's `.claude/skills/` (and the matching folders for other AI tools); the video skills contain scripts your AI tool runs in a terminal (for example to render with ffmpeg), which the plugin itself never runs. The plugin lists every file in your vault and reads notes on your device to find flashcards and memory maps; nothing it reads is sent anywhere. It uses the system clipboard only to write text when you press a copy button; it never reads it.

**Refunds and support.** Not happy with Pro? Email a87088@gmail.com within 14 days of purchase for a full refund, no questions asked. Refunding revokes the license key; your notes and learning data stay. Lost your key? Open the [Polar customer portal](https://polar.sh/ai-dev/portal), sign in with the email you bought with, and copy it again (Settings → EngramQuest → Pro links there too). Applicable taxes are added at checkout.

**Video narration.** By default, videos are voiced with edge-tts, a free open-source tool that calls the voice service behind Microsoft Edge's Read Aloud. It runs on your computer when your AI tool makes a video; the plugin does not call it. It is not an official Microsoft API: it can stop working for a while when Microsoft changes the service, until edge-tts is updated, and Microsoft publishes no terms for this use. If you need a dependable or clearly licensed voice, for example for videos you publish, choose Gemini or Azure in Video settings and use your own key.

---

## ☕ Support

If EngramQuest is useful to you, consider supporting its development:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/wen_aidev)

---

<div align="center">

# 🇹🇼 繁體中文

[English ↑](#-engramquest)

**你的筆記寫完就再也沒打開過。EngramQuest 把你的 Obsidian vault 從筆記墳場，變成你真的用得到的記憶。**

<img src="assets/guide/hero_chinese.webp" width="800" alt="EngramQuest：用教材學、看教學影片、用間隔複習記住">

</div>

### ✨ 重點

- 🎬 **筆記變成教學影片**：跟 Claude Code 說你想學什麼，它做出一支支動畫短課，由老師在教室裡講給你聽。在影片學院觀看，下次從停下的地方繼續。
- 📚 **照目標排好的課程**：你的 AI 工具把主題或筆記做成一步步的課程，附小測驗，直接在 Obsidian 裡學。
- 🧠 **真正記得住**：複習卡用 FSRS 間隔重複，加上分層提示，在你快忘記之前把卡片帶回來。
- 🤖 **用你已經有的 AI**：Claude Code、Codex、Gemini CLI、Cursor 等工具負責生成，不用另外訂閱、不用付 API 費用，AI 也可以完全不用。

<p align="center"><img src="assets/guide/hero_videos_chinese.webp" width="800" alt="用 EngramQuest 做出的教學影片畫面"><br><sub>用 EngramQuest 做出的教學影片實際畫面</sub></p>

<div align="center">

<a href="https://youtu.be/SZv0r-Tgy5o"><img src="https://img.youtube.com/vi/SZv0r-Tgy5o/maxresdefault.jpg" width="600" alt="一分鐘看懂 EngramQuest"></a>

▶️ **[看影片：一分鐘看懂 EngramQuest](https://youtu.be/SZv0r-Tgy5o)**

</div>

![EngramQuest 能做什麼](assets/guide/整體概念_中文.webp)

## EngramQuest 是什麼？

EngramQuest 是架在你 Obsidian 筆記之上的一層 AI 學習系統。大多數筆記都是寫完就再也沒碰 — EngramQuest 把這個迴圈補起來，讓筆記變成你真正留得住的知識。

你可以自己手寫複習卡，也可以直接把一篇筆記丟給你的 AI 工具，讓它幫你把學習材料生出來 — 不用複製貼上、不用一張張重做卡片。同一篇筆記，EngramQuest 能變成一門教你這個主題的**互動教材**、一張操練你的**闖關地圖**、一張看出概念怎麼連結的**記憶地圖**，或一套用 FSRS 間隔複習、讓你真的記住的**複習卡組**。

AI 跑在你本來就在用的工具上 — **Claude Desktop、Claude Code、Codex app、Antigravity、Gemini CLI、Cursor** 等等。生成都由它們完成，所以**不用另外訂閱、也不用額外付 API token 費用** — 你現有的方案就夠了，而且 AI 完全可選。

重點不是再囤更多筆記，而是**真的學會它、練熟它、記住它** — 全部在 Obsidian 裡。

---

## 💡 為什麼選 EngramQuest？

Anki 解決「何時複習」。EngramQuest 解決「如何真正記住」 — 以及閃卡階段**之前**該做什麼：學會它、練熟它、把它連起來，而不只是反覆刷卡。

每個模組都能單獨使用，也能串接到下一個。**AI 完全可選** — 而且它跑在你已經在用的 AI 工具上（Claude Code、Codex、Antigravity、Gemini CLI、Cursor），不是另一個訂閱服務。

---

## 🧭 從哪裡打開

安裝插件完成後，點左側 ribbon 的 **EngramQuest 圖示**就能打開。（不少人一開始會找不到入口，這裡標清楚位置。）

<img src="assets/guide/obsidianpluginicon.png" width="380" alt="從左側 ribbon 打開 EngramQuest">

### Hub 裡有什麼

![EngramQuest Hub](assets/guide/hub_中文.webp)

側欄依你在做的事分組：

- **記憶** — Review Deck、深入解析（Pro）、Memory Map、情境回顧
- **學習** — 教材、Quest Map、影片學院
- **成就**

收藏類的頁面（Review Deck、深入解析、Memory Map、教材、Quest Map、影片學院）先給關鍵數字和進度條，下面是一樣的工具列：搜尋、篩選、排序，以及清單／格狀／資料夾三種檢視。Hub 名稱旁的 **«** 可以把側欄收成一排圖示、再展開（視窗窄時一律是圖示），選擇會記住。第一次打開 Hub 會出現開始的三步（安裝 skills、打開你的 AI 工具、說你要什麼）和可以直接照抄的句子。側欄底部、Pro 旁邊的 **?** 打開指南，最上面是同樣的三步，各功能的細節收在下面；頁面標題旁的 **?** 重新打開這一頁的簡短引導，它在你第一次打開這一頁時也會出現。手機上，Hub 變成底部的三個分頁（記憶、學習、成就），**?** 在右上角。

---

## ⚡ 快速開始（AI 路徑）

<div align="center">

<a href="https://youtu.be/yBv9S0oH1z4"><img src="https://img.youtube.com/vi/yBv9S0oH1z4/maxresdefault.jpg" width="600" alt="三步開始用 EngramQuest"></a>

▶️ **[看影片：三步開始用 EngramQuest](https://youtu.be/yBv9S0oH1z4)**

</div>

1. **安裝插件** — [在 Obsidian 中開啟](obsidian://show-plugin?id=engram-quest)、在 Community Plugins 搜尋 **EngramQuest**，或從 [GitHub Releases](https://github.com/bahfahh/engram-quest/releases) 下載。
2. **安裝 Skills** — 到 `設定 → EngramQuest → AI Skills`，為你的工具（Claude Code、Codex / Antigravity、Gemini CLI 或 Cursor）點 **安裝**。插件更新後會自動更新已安裝的 skills（可在設定關閉）；若偵測到 skills 過期，Hub 會顯示提醒橫幅，一鍵按「更新 Skills」即可。
   ![安裝 Skills](assets/install-skills.png)
3. **問你的 AI** — *「把 `Note.md` 變成 quest-map medium」* 或 *「用標 math 的筆記建一副 review deck。」*
4. **打開 Hub** — 點 EngramQuest 的 ribbon 圖示，在側欄選頁面，開始學習。

> 💬 **用 Claude Desktop？** 不需要 terminal — 貼一段 Setup Prompt，Claude 自動連上你的 vault、載入 skills 並記住規則。打開插件的說明（Hub 側欄底部的 **?**），展開「**Skills 與 AI 工具**」，在「沒有 terminal？用 Claude Desktop」下面按 **複製設定提示**。Claude Desktop 還有內建網路搜尋，可以生成 SVG 圖解。

> **不是 SaaS。** Skills 是在你已有的 AI 工具裡執行的邏輯，不需要額外帳號、不需要訂閱，而且 AI 完全可選。

---

## ✨ 功能特色

### 🃏 Review Deck — 記得更多，學得更少

![Review Deck](assets/guide/reviewdeck_中文.webp)

一套建立真實記憶（而非單純「眼熟」）的三階回想系統：

| 階段 | 做什麼 | 其他工具有嗎 |
|---|---|---|
| **L1 主動回想** | 只給問題，強迫大腦在任何提示前先自行搜索 | ✅ 多數閃卡 |
| **L2 脈絡錨點** ⭐ | AI 搜尋*你的* vault，重建你第一次學這個概念的場景 | ❌ **只有這裡有** |
| **L3 收斂提示** | 最後手段，給關鍵字方向，不給答案本身 | 少數有 |

- **FSRS-5 排程** — 間隔依你的實際回想表現調整，不是固定倍數
- **AI 卡片獨立存放** — 生成的卡片放在 `engram-review/`，AI 永遠不動你的來源筆記
- **5 種可混用格式** — 貼整段 AI 回答、多行 Q&A、克漏字、單行卡，同一筆記自由混用
- **編輯寫回** — 複習中改卡片，修改直接存回來源筆記
- **自動偵測** — 任何打上 `#flashcards/主題` 的筆記都會自動收錄

**📺 影片：** <a href="https://youtu.be/8Y45Xs7MhL8"><img src="https://img.youtube.com/vi/8Y45Xs7MhL8/mqdefault.jpg" width="280" alt="Review Deck：從目標做出複習卡"></a>

▶️ [Review Deck：從目標做出複習卡](https://youtu.be/8Y45Xs7MhL8)

### 🗺️ Quest Map — 應用任務地圖

![Quest Map](assets/guide/questmap_中文.webp)

把筆記、主題或教材課程變成練習地圖，看你能不能真的**用上**學到的東西。每個任務把你放進沒看過的情境，真實的資料就在眼前，要你做出懂這件事的人會做的判斷，然後計分。

- **一個任務地圖一個資料夾** — 一張地圖，每個任務一頁獨立的互動頁面，存在 `engram-quest/quests/`，從 Quest Map 頁打開
- **難度分級** — Easy / Medium / Hard，跟 AI 要你需要的程度
- **時間由你決定** — 做一張任務地圖要一段時間，AI 會先估時間、給幾個選項（幾個任務、Boss 要不要分支）
- **Boss Battle** — 章末的整合案例，測判斷、排序、取捨或診斷能力
- **進度安全** — 分數和完成度存在 `engram-quest/state/`，和任務本身分開，AI 更新關卡時不會洗掉你的進度
- 以前寫在筆記裡的 `quest-map` 區塊照樣能打開

**📺 影片：** <a href="https://youtu.be/xFGhgBIbExY"><img src="https://img.youtube.com/vi/xFGhgBIbExY/mqdefault.jpg" width="280" alt="Quest Map：把筆記變成練習"></a>

▶️ [Quest Map：把筆記變成練習](https://youtu.be/xFGhgBIbExY)

### 🎓 教材（Lesson Academy）— AI 打造的課程

![Lesson Academy](assets/guide/lesson_academy_中文.webp)

告訴 AI 你想學什麼 — 它建立一整套可在 Obsidian 內研讀的互動式 HTML 課程。

- **目標導向** — skill 會先問你*為什麼*學、現在的程度，所以 .NET 工程師學 React 拿到的課，和設計師學 React 完全不同
- **課綱先行** — 生成前先給你課程大綱確認（改大綱很便宜，重生成課程很貴）
- **時間由你決定** — 課程要做比較久時，AI 會先估時間、給幾個選項，每個寫明這段時間換到什麼；「以後都做最詳細的」這類長期偏好記在你的自訂區
- **讀懂你的 vault** — 指向你既有的筆記，課程就和你已知的知識連在一起
- **網路查證** — 對快速更新的技術主題會查網路並附上來源，而不是瞎猜
- **概念圖課時** — 課程可穿插 Obsidian 原生 Canvas 概念圖（學習地圖、對比、分類），在真正的 Canvas 分頁開啟，可自由拖拉、加註記
- **每堂課以測驗結尾**，形成即時回饋迴圈 — 之後還能把整套課程轉成 Review Deck 卡片或 Quest Map

**📺 影片：** <a href="https://youtu.be/G8HxBl9Hf9o"><img src="https://img.youtube.com/vi/G8HxBl9Hf9o/mqdefault.jpg" width="280" alt="用 Claude Code 建立課程"></a>

▶️ [用 Claude Code 建立課程](https://youtu.be/G8HxBl9Hf9o)

### 🎬 影片學院 — 一句話，做成教學短片

![影片學院](assets/guide/video_academy_中文.webp)

說一句想學或想複習什麼，例如「我的 coding 流程」「SEO」，AI 就把它做成教學短片，長度依要教的內容決定。

- **說目標就好** — 例如「架設網站」「學會函數」，想補充再補充。要用哪些筆記、是教學還是複習、拆成幾支，都由 AI 判斷（也可以拖入筆記指定範圍，或選「不使用筆記」）
- **書架 → 播放器** — 系列以卡片呈現（可篩選觀看中／未開始／已看完／待生成、依 AI 分好的標籤如「軟體」篩選，系列多了可搜尋），點進去就能看片。寬視窗的播放清單在播放器右側（窄視窗和手機在影片下方），每支都標出長度，以及已看完、看到幾分幾秒或未看；看影片時側欄會自動收起，把空間讓給影片。看到哪裡都會記住，下次從上次的位置續播。播放清單每一列旁的垃圾桶可以單獨刪掉那一支（刪掉最後一支時整個系列一起刪），刪除一律移到垃圾桶
- **選你的老師** — 每位老師教法不同，可以先看、先聽。Nico 免費；其他老師和替單一系列指定老師需要 Pro。還在待製作的系列可以編輯
- **設一次就好** — 老師、畫質（高畫質 1080p，省空間 720p）、旁白語言、配音引擎、旁白語速（任何配音引擎都適用）、字幕、複習卡（預設不附）都在「影片設定」。畫面都在 Engram 攝影棚，AI 依內容選明棚或暗棚
- 影片存在 vault 的 `engram-quest/videos/`。桌面版可按「標記已看完」旁的資料夾按鈕，直接在系統檔案總管中找到影片檔。想在手機上看，同步工具也要同步這裡的 mp4，不要排除（用 git 的話，每支影片都會留在 git 歷史裡，這個取捨由你決定）

> 影片用 **Claude Code** 製作：在 `設定 → EngramQuest → AI Skills` 安裝 **Animated Course** skill，在影片學院按 **新系列** 寫下想學什麼，再請 Claude Code 製作。

### 🧠 Memory Map — 看見全局

![Memory Map](assets/guide/memory_map_中文.webp)

用 Obsidian Canvas 視覺化抽象概念。

- AI 用記憶科學生成視覺知識圖 — 反直覺（novelty）、連結你既有筆記（association）、分組（chunking）、類比（elaboration）
- 任何命名為 `{筆記名}-memory.canvas` 的檔案會在 Hub → Memory Map 自動偵測
- 複習途中，Memory Map 按鈕會自動找到並打開對應的 canvas

**📺 影片：** <a href="https://youtu.be/277XCDdTIRs"><img src="https://img.youtube.com/vi/277XCDdTIRs/mqdefault.jpg" width="280" alt="Memory Map：看見筆記怎麼連結"></a>

▶️ [Memory Map：看見筆記怎麼連結](https://youtu.be/277XCDdTIRs)

### 🎞️ 情境回顧 — 回到讀過的東西

![情境回顧](assets/guide/episodic_review_中文.webp)

情境回顧片帶你回到一個月（或連續幾個月）讀過的東西，讓概念在你當初遇到它的情境裡回來。每個主題都會先有一份**回想包**——一句話總覽，加上回想題（寫在回想包頁面；你要求時才做成 Review Deck 的卡片）——值得的主題才做成影片。

- **觀看免費** — 回顧片依回顧期間分組，最近的期間在最前面；可依觀看狀態（觀看中、未開始、已看完、已加星）或片長篩選，也能改成依製作時間或最近看過排序，點開就播放
- **加星珍藏** — 在回顧片上按 ☆（播放時「標記已看完」旁邊也有），上方切到 **已加星** 就只看這些片子
- **製作新片（Pro）** — 按 **+ 做新的一支**，選期間和長度（短、中、長，下次會預選你上次選的長度），請求會出現在「等待製作」。複製它的提示詞貼到 Claude Code，由 **Episodic Review** skill 做成影片；請求隨時可以取消
- 回顧片存在 `engram-quest/videos/episodic-recall/`

### 🏆 成就系統

![成就](assets/guide/achievements_中文.webp)

用 3D 渲染圖示與稀有度分級追蹤你的學習里程碑 — 從複習次數、連續天數、精熟卡片，到教材完課與 Quest Map 進度。這一頁顯示你的總數、卡片熟悉度，以及最近 7、30 或 90 天的活動。點任一成就查看它的說明與進度。

### 📖 深入解析 — 難卡的白話救援（Pro）

![深入解析](assets/guide/deepdive_中文.webp)

複習時遇到看不懂的卡，按「**加入解析佇列**」標記它。AI 會診斷這張卡為什麼難（內容太難？描述太簡略？缺乏脈絡？），生成一頁自包含的圖解深入解析——先講它解決什麼問題，再給宏觀地圖、記憶錨比喻、逐層拆解與常見混淆，最後回到你原本的卡片。解析頁**沒有自己的排程**：原卡照常複習，若持續答錯，解析會自動用更淺的切入點重寫。也可以直接說 — *「幫我做一份資料飛輪的深入解析。」* 概念有深度時，這頁會做成分層頁：先給答案，原因與案例收成可以展開或跳過的層，仍然是閱讀頁，不出題、不計分（做分層頁需要 AI 那台電腦有 Node.js，沒有就照一般解析頁做）。同一個 skill 也做**洞見**頁：指定一個主題、一門課或一個資料夾的筆記，它會整理出這些內容怎麼連在一起、可以推出什麼。啟用 Pro 後，深入解析會出現在記憶分組。進度條把解析頁分成**已完成、已讀、未讀**；點開就算已讀，只有你自己按 ✓ 才算完成。值得再看的可以加星。

---

## 🚀 決定要用了？安裝後的第一分鐘

1. **安裝插件** — 在 Community Plugins 搜尋 **EngramQuest**（或[在 Obsidian 中開啟](obsidian://show-plugin?id=engram-quest)）。
2. **打開 Hub** — 點左側 ribbon 的 EngramQuest 圖示。
3. **選一條路：**
   - **不用 AI？** 任何筆記打上 `#flashcards/主題` tag，寫一張 `Q:/A:` 卡片，它就立刻出現在你的 Review Deck。→ [自己寫卡片](#-自己寫卡片不需要-ai)
   - **有 AI 工具？** 安裝一次 Skills（`設定 → EngramQuest → AI Skills`），然後直接說：*「用我的數學筆記建一副 review deck。」* → [AI 路徑](#-快速開始ai-路徑)

---

## ✍️ 自己寫卡片（不需要 AI）

打上 `#flashcards/主題` tag，選一種格式。五種格式可在同一筆記自由混用：

| 格式 | 最適合 | 語法 |
|---|---|---|
| 🟢 `Q:/A:` 問答 ⭐ | **推薦的日常格式。** 多行答案、圖片、表格、程式碼 | `Q: 問題` → `A:` — 兩個空行結束卡片 |
| 🔵 `---` 圍欄問答 | 答案內含空行的既有筆記 | 用 `---` 行包住 `Q:/A:` |
| 🟡 `%%card%%` 長答案 | 貼可能含 `---` 分隔線的 AI 輸出 | 用兩行 `%%card%%` 包住一張卡 |
| 🧩 `{{c1::}}` 克漏字 | 填空，與 Anki 相容 | `{{c1::答案}}` 或 `{{c1::答案::提示}}` |
| ⚪ `::` 單行 | 快速單行問答 | `問題 :: 答案` |

<details>
<summary>看卡片格式範例</summary>

```
#flashcards/math

Q: 什麼是導數？
A: 函數在某點的瞬時變化率。
   形式上：lim(h→0) [f(x+h) − f(x)] / h

---
Q: Stripe 的核心模型是什麼？
A: Stripe 本質上是一個 Saga 系統。
   它處理 payment_intent 狀態機、重試/失敗處理、
   以及資金一致性。你只收到結果。
---

%%card%%
Q: 該怎麼解釋 agentic testing？
A:
Agentic testing 檢查一個 AI 系統能否可靠完成任務。
---
這個分隔線會留在答案裡面。
%%card%%

{{c1::微積分}} 建立在極限、導數、積分之上。

畢氏定理 :: a² + b² = c²
```

> **小技巧：** 在空行按 `Ctrl+/`（或 `Cmd+/`），Obsidian 會插入 `%% %%` 並把游標放中間。打 `card` 就立刻得到 `%%card%%`。

</details>

---

## 🔬 為什麼有效

EngramQuest 建立在認知科學的四根支柱上：

| 原理 | 對應功能 |
|---|---|
| 間隔複習 | FSRS 在快遺忘的瞬間安排複習 |
| 提取練習 | L1 在任何提示前強制主動回想 |
| 脈絡錨定 | L2 把每張卡錨定到 vault 既有的知識 |
| 精緻化編碼 | Memory Map 為抽象概念建立視覺結構 |

---

## 🧩 自訂：你的偏好與素材

你的 AI 會漸漸知道你喜歡怎麼做。這些偏好，和值得重用的素材，都放在一個屬於你的資料夾：`engram-quest/custom/`。

```
engram-quest/custom/
  preferences/   all.md 給所有 skill，<skill>.md 給單一 skill（例：「黑板風格、圖多」）
  assets/        index.json，以及想重用的 looks/、music/、images/、templates/
  cast/          你自己的影片老師與造型（Pro）
```

- **更新永遠不碰它。** 安裝、自動更新、授權失效都不會改動裡面的檔案；skill 資料夾每次更新都會被覆蓋，所以自己的東西放這裡。
- **每個 skill 開工先讀**，順序固定：對話裡你的要求 → 系列自己的設定 → 插件介面上你選的值 → 你的偏好 → skill 的預設。
- **和官方並存。** 自訂項目一律叫 `custom:<名字>`，不會取代官方項目；AI 只在你同意後才記偏好，並告訴你加了哪一行。
- **偏好與素材免費**；自訂老師和其他老師一樣是 Pro。設定 → EngramQuest → 自訂區 → 打開資料夾。
- **API key、token、密碼不要放進去。** vault 可能同步到 git 或雲端；金鑰只放環境變數。影片 skill 的檢查腳本發現像金鑰的字串會提醒你。

---

## ❓ 常見問題

**Q：一定要用 AI 嗎？**
不用 — 很多使用者都不用。用 `Q:/A:`、`::` 或 `{{c1::}}` 寫卡片，打上 `#flashcards/主題` tag，插件就會自動收錄。

**Q：我的進度存在哪？**
排程資料以 JSON 存在 vault 的 `engram-review/sr/`。AI 生成的卡片在 `engram-review/ai-cards/`。兩者都不碰你的來源筆記。

**Q：EngramQuest 支援 Anki 嗎？**
部分支援。`::` 和 `{{c1::}}` 格式與 Anki 相容 — 搭配 **Obsidian_to_Anki** 社群插件使用。`Q:/A:` 是 EngramQuest 原生格式（豐富的多行答案），不同步到 Anki。

**Q：怎麼讓 AI 建卡時永遠遵守某個模式？**
在筆記用 `==highlight==` 或 `**bold**` 標記關鍵答案，然後在 AI 設定檔（`CLAUDE.md`、`GEMINI.md` 或 `AGENTS.md`）加一條規則：
> `IMPORTANT: When building a Review Deck, every highlighted ==text== must become a review card.`

---

## Pro：四種學習方式

**US$11.99 一次買斷，後續 Pro 功能更新皆包含。** 同一組 key 可以用在你自己的電腦和手機上，不限裝置數量。不升級，也能繼續正常使用既有免費功能。適用稅額於結帳顯示。

| Pro 功能 | 提供什麼 | 狀態 |
| --- | --- | --- |
| 記憶錨點 · Synapse | 複習時以這張卡為中心，畫出它和你學過內容的關聯：熟卡、筆記、深入解析、教材、影片，每條線都寫著為什麼相關 | 已提供；先跟你的 AI 工具說「幫我建立 Synapse」，由 skill 建立關聯 |
| 深入解析 | 難卡加入佇列，由 skill 生成白話圖解，再回到 Hub 閱讀 | 已提供 |
| 限時複習 | 選擇 5／10／15 分鐘，優先挑出需要複習的卡片 | 已提供 |
| 更多老師與情境回顧片 | 教法各不相同的老師、替系列指定老師，以及把筆記做成回顧片 | 已提供；影片用 Claude Code 製作 |

影片學院的管理、Nico，以及觀看任何影片（包括已經做好的回顧片）都維持免費。從 **Hub 側欄底部的 Pro**（手機上是記憶首頁的 Pro 列）或 **設定 → EngramQuest → 看看 Pro** 開啟圖解介紹，不會自動彈出；淺色、深色使用獨立圖片，跟隨 Obsidian 主題。付款完成不會自動開通：從付款成功頁或 Polar 寄來的信複製授權 key，在同一個 Pro 視窗按「輸入 key」貼上（或到設定 → EngramQuest → Pro）按啟用，Hub 會馬上更新。

**揭露事項。** Pro 是選購的一次性付款（US$11.99，透過 Polar）。插件只在以下幾件事用到網路，而且從不傳送筆記內容：向 Polar 驗證授權（只傳送 key 與組織／Benefit 識別碼）；從本專案的 GitHub Releases 下載——兩個影片 skill（含腳本、說明、圖片與音訊）在你按安裝或更新時下載，Pro 老師的試聽音檔在你第一次按「試聽」時下載（Nico 的試聽離線也能播）；以及第一次使用導覽裡的教學影片，打開時從 youtube-nocookie.com 嵌入。插件載入時不下載任何東西：其他 skill 用插件內附的文字更新，影片 skill 有新版時等你從「更新 Skills」提示條按安裝。下載的檔案都以插件內建的 SHA-256 檢查。key 與成功快取存於 plugin data.json；成功驗證後，離線或授權服務沒有明確答覆時最多有 14 天緩衝，更新後重新連線驗證。移除本機授權保留學習資料。安裝 skill 會寫入 vault 的 `.claude/skills/`（以及其他 AI 工具對應的資料夾）；影片 skill 含有由你的 AI 工具在終端機執行的腳本（例如用 ffmpeg 算圖），插件本身從不執行它們。插件會列出 vault 裡的所有檔案，並在你的裝置上讀取筆記來找出複習卡與記憶地圖；讀到的內容不會傳到任何地方。系統剪貼簿只在你按複製按鈕時寫入文字，從不讀取。

**退款與客服。** 購買後 14 天內寄信到 a87088@gmail.com 即可全額退款，不需理由。退款後授權 key 會失效，筆記和學習資料都會保留。授權 key 不見了：打開 [Polar 顧客入口](https://polar.sh/ai-dev/portal)，用購買時的 email 登入，就能再複製一次（設定 → EngramQuest → Pro 也有連結）。適用的稅會在結帳時另外列出。

**影片配音。** 影片預設用 edge-tts 配音，這是免費的開源工具，用的是 Microsoft Edge「大聲朗讀」背後的語音服務。它在你的 AI 工具做影片時於你的電腦上執行，插件本身不會呼叫它。它不是 Microsoft 的官方 API：Microsoft 調整服務時可能暫時無法使用，要等 edge-tts 更新；Microsoft 也沒有公布這種用法的使用條款。需要穩定或授權清楚的語音（例如要公開發布的影片），請在「影片設定」改用 Gemini 或 Azure，並使用你自己的 key。

---

## ☕ 支持

如果 EngramQuest 對你有幫助，歡迎支持它的開發：

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/wen_aidev)

---

<div align="center">

*Built for lifelong learners. Made with ❤️*

</div>
