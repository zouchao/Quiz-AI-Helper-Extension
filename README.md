# Quiz AI Helper

[![CI](https://github.com/zouchao/Quiz-AI-Helper-Extension/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zouchao/Quiz-AI-Helper-Extension/actions/workflows/ci.yml)
[![Release](https://github.com/zouchao/Quiz-AI-Helper-Extension/actions/workflows/release.yml/badge.svg)](https://github.com/zouchao/Quiz-AI-Helper-Extension/actions/workflows/release.yml)
[![Latest release](https://img.shields.io/github/v/release/zouchao/Quiz-AI-Helper-Extension?label=version)](https://github.com/zouchao/Quiz-AI-Helper-Extension/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/zouchao/Quiz-AI-Helper-Extension/total)](https://github.com/zouchao/Quiz-AI-Helper-Extension/releases)
[![License: GPL-3.0](https://img.shields.io/github/license/zouchao/Quiz-AI-Helper-Extension)](LICENSE)

**English** | [中文](README.zh-CN.md)

A browser extension (Manifest V3) for Chrome, Edge, Firefox and other Chromium browsers: load your reference materials, and the AI reads them and answers the quiz questions on the page. Supports screenshot recognition, multiple file formats, and OpenAI / Anthropic or any compatible API.

## Features

- 📄 **Answers from your materials**: load PDF / DOCX / PPTX / TXT / Markdown or video subtitles (VTT / SRT, YouTube transcripts), from local files or URLs; the AI answers from their content
- 📸 **Screenshot answering**: capture the current page in one click, or paste a clipboard screenshot with `Ctrl+V`; add up to 20 screenshots for a question that spans several screens, and a vision model reads them in order and answers
- 🆓 **No-materials mode**: skip the materials and let the AI answer from its own knowledge
- 🤖 **Multiple providers**: save several AI providers and switch the one in use with a click (also from the Answer tab)
  - Built-in presets: OpenAI, Anthropic, Gemini, DeepSeek, Qwen, Kimi, Zhipu GLM, SiliconFlow, OpenRouter, Ollama (local), each with its icon, default endpoint and suggested model
  - Or add any custom OpenAI-compatible (`/chat/completions`) or Anthropic endpoint
- 🈯 **English / 中文**: UI, prompts and store listing are bilingual. Follows the browser language by default and can be switched manually; the AI's answer language can follow the question (default), follow the UI, or be fixed to Chinese or English
- ☁️ **Sync across devices** (optional): turn it on in Settings to sync your settings, API keys included, through your Chrome account. Requires Chrome sync with Extensions enabled; loaded materials are never synced
- 🖱️ **Movable floating button**: drag it anywhere if it covers something on the page; the position is remembered per site (Settings → reset)
- ⌨️ **Custom hotkeys**: `Alt+Q` toggles the panel and `Alt+A` takes a screenshot by default; changes apply immediately
- 🌐 **Configurable domains**: enabled on all sites by default, or restrict it to specific domains (`*` wildcard supported)
- 💬 **Rich answers**: Markdown rendering and code display
- 🔒 **Keys stay local**: API keys are stored only in the browser's `chrome.storage`, never uploaded to any server

## Installation

1. Clone or download this repository:

   ```bash
   git clone https://github.com/zouchao/Quiz-AI-Helper-Extension.git
   ```

2. Install dependencies and build (requires Node.js 18+):

   ```bash
   npm install
   npm run build            # Chrome / Edge / Opera / Brave → .output/chrome-mv3
   npm run build:firefox    # Firefox → .output/firefox-mv3
   ```

3. Open Chrome and go to `chrome://extensions/`, turn on **Developer mode** (top right)
4. Click **Load unpacked** and select `.output/chrome-mv3`

   For Firefox: open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `.output/firefox-mv3/manifest.json`

### Development

Run `npm run dev` (or `npm run dev:firefox`), then load `.output/chrome-mv3-dev` (or `firefox-mv3-dev`) once as an unpacked extension; it rebuilds and reloads the extension on every change. `npm run zip` / `npm run zip:firefox` produce store-ready zips in `.output/`.

After UI changes, `npm run screenshots` rebuilds and regenerates the README screenshots (EN + ZH) in `docs/screenshots/` with Playwright, against a mock quiz page and mock AI API (no key needed; macOS, run `npx playwright install chromium` once).

### Releasing

Every push and PR is built and checked by GitHub Actions. To publish a release, bump the version and push a matching tag; the workflow attaches the Chrome / Firefox / Edge zips to a GitHub Release:

```bash
npm version 0.2.0 --no-git-tag-version
git commit -am "chore: v0.2.0"
git tag v0.2.0 && git push --follow-tags
```

## Usage

### 1. Open the panel

After installing, a floating button appears at the bottom right of any enabled page. Click it (or press `Alt+Q`) to open the panel. If it covers part of the page, drag it elsewhere: the position is remembered for each site, and the panel opens on the same side as the button:

![Floating button](docs/screenshots/01-floating-button.png)

### 2. Configure the AI provider

In the **AI** tab, click **Add** and pick a preset (or Custom):

<img src="docs/screenshots/07-ai-presets.png" alt="Choose a provider" width="520">

Enter your API key (each preset links to the page where you get one), pick a model (or click Refresh to fetch the available ones) and save. Add as many as you like and click a card to switch the one in use; with two or more saved, the Answer tab also gets a quick switcher. The AI answer language is set here too:

<img src="docs/screenshots/04-ai-tab.png" alt="AI tab" width="520">

The **Settings** tab holds the interface language, theme, active domains, hotkeys and sync:

<img src="docs/screenshots/05-settings-tab.png" alt="Settings tab" width="520">

### 3. Load reference materials (optional)

In the **Materials** tab, upload local files (PDF / Word / PowerPoint / TXT / Markdown / VTT / SRT subtitles) or paste a link. Multiple selection is supported, and web pages and PDFs are detected automatically. To use the page you are on, click **Load this page's content**: it reads the page as the browser shows it, so pages behind a login work too (a pasted link is fetched without your session). Select some text first to load just that part:

<img src="docs/screenshots/03-docs-tab.png" alt="Materials tab" width="520">

You can also click **Scan this page** to detect PDFs embedded in the page (`iframe` / `embed` / links) and load them as references in one click. PDFs inside cross-origin iframes are found too: the extension runs inside each iframe and relays the results upward through messages (nested iframes are supported). Wait for the page, including its iframes, to finish loading before scanning.

The scan also picks up video subtitles: on a YouTube video page it offers the video's transcript (read from YouTube's own "Show transcript" panel), and on other pages the subtitle tracks attached to `<video>` elements. They load as timestamped text (`[3:25] ...`), so the AI can point to where in the video the answer is. Videos without subtitles can't be used this way yet.

### 4. Answer

Back in the **Answer** tab, pick any of three ways to provide the question:

- Click **Screenshot** (or press `Alt+A`) to capture the current page
- Paste a clipboard screenshot with `Ctrl+V`
- Type the question into the text box

Screenshots and pastes are added to a list rather than replacing each other, so a long question can be captured screen by screen (up to 20 images). Thumbnails wrap into a grid; drag them (or use the ‹ › buttons) to change the order the AI reads them in, remove any one, or click one to open it in an in-page viewer (zoom with the wheel or `+` / `-`, drag to pan, `←` / `→` to step through, `Delete` to remove the image on screen and move to the next, `Esc` to close). Images are sent as JPEG, scaled to at most 2576 px on the long edge.

Then click **Ask AI** to get the answer:

<img src="docs/screenshots/02-answer-tab.png" alt="Answer tab" width="520">

## Language settings

Two separate options:

- **Interface language** (**Settings** tab): Auto (follows the browser: Chinese browsers get 中文, everything else gets English) / 中文 / English. Takes effect immediately for the panel and prompts; your typed question and the last answer are kept.
- **AI answer language** (**AI** tab): Match the question (default: English question → English answer, Chinese question → Chinese answer, option text unchanged) / Match interface language / 中文 / English.

## Theme

In the **Settings** tab, pick **Auto** (follows the system light/dark setting, default), **Light** or **Dark**. The change applies immediately.

<img src="docs/screenshots/06-dark-theme.png" alt="Dark theme" width="520">

## Active domains

The extension is enabled on **all HTTPS sites** by default. To limit it to specific sites, open the **Settings** tab and fill in "Active domains" (one per line or comma-separated, `*` wildcard supported). Changes apply immediately after saving:

```
develop.*.com
*.example.com
```

Leave it empty to enable all sites again.

## Notes

- Screenshots require the current tab to be active.
- Only vision-capable models (such as `gpt-4o`, Claude, Gemini, `qwen-vl-max`) can read questions from screenshots. The DeepSeek API does not accept images, so with it type the question instead; for Ollama, use a vision model such as `qwen2.5vl`.
- The third-party libraries for PDF / DOCX parsing and Markdown rendering are injected on demand, only on first use, so everyday browsing is unaffected.

## Project structure

Built with [WXT](https://wxt.dev); the manifest is generated per browser from `wxt.config.js`.

```
├── wxt.config.js          # Manifest config (per target browser)
├── package.json           # Version number and build scripts
├── LICENSE                # GPL-3.0 (also copied into each build)
├── entrypoints/
│   ├── background.js      # Service Worker: screenshots, API request proxy
│   └── content/
│       ├── index.js       # Content script entry (matches / frames)
│       ├── main.js        # UI panel, answering logic
│       ├── i18n.js        # Chinese / English strings and prompt dictionaries
│       ├── icons.js       # Logo, line-icon and provider brand SVGs
│       ├── providers.js   # AI provider presets (endpoint, model, key link)
│       └── style.css      # Panel styles
├── public/                # Copied as-is into the build
│   ├── _locales/          # Store name and description (zh_CN / en)
│   ├── lib/               # Third-party libraries (pdf.js / marked / mammoth)
│   └── images/            # Extension icons, donation QR codes
├── scripts/
│   ├── check-i18n.mjs     # Checks zh / en strings match (run in CI)
│   └── screenshots.mjs    # Regenerates docs/screenshots (npm run screenshots)
└── docs/screenshots/      # README screenshots
```

## Support

If this project helps you, consider buying the author a coffee ☕ (WeChat Pay and Alipay QR codes in the **Support** tab of the panel).

## Author

Sean Zou ([zouchao2008@gmail.com](mailto:zouchao2008@gmail.com))

## License

[GPL-3.0](LICENSE) © 2026 Sean Zou. You may use, modify and redistribute this project, but any distributed modified version must also be open source under GPL-3.0.

Bundled third-party libraries keep their own licenses: [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0), [marked](https://github.com/markedjs/marked) (MIT), [mammoth](https://github.com/mwilliamson/mammoth.js) (BSD-2-Clause).
