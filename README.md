# Typecho Smart Publisher

[简体中文](README_zh.md)

Publish Obsidian notes to **Typecho** via XML-RPC with zero external AI dependencies, local deterministic auto-classification, secret scanning, page-overwrite protection, and automatic local image upload. Works seamlessly on **Desktop (Windows, macOS, Linux)** and **Mobile (iOS, iPadOS, Android)**.

---

## Features

- **100% Standalone & Cross-Platform**: Pure TypeScript implementation using Obsidian's built-in `requestUrl` and `processFrontMatter` APIs (`isDesktopOnly: false`). No Python server, no terminal windows, no Node-only dependencies.
- **Deterministic Auto-Classification (Zero LLM)**: Scores notes locally by folder path, title, headings, and keyword weights (fully customizable in settings) while strictly matching your live Typecho category whitelist so Typecho never silently drops posts into the default category.
- **Secret & Privacy Guardrails**: Automatically scans note content before publishing for API keys (`sk-...`, `AIza...`, `ghp_...`, `AKIA...`), private key blocks, plaintext password assignments, private LAN IPs, and local filesystem paths.
- **Page-Overwrite Protection**: Fetches your remote Typecho pages (`wp.getPages`) and recent posts (`metaWeblog.getRecentPosts`) before updating—if a note's `post_id` points to a remote static page (such as an *About* page), updating is blocked unless you explicitly opt to publish as a new post.
- **Independent Preflight Review**: Checks title, empty body, missing local images, unclosed fenced code blocks, and category whitelist compliance in one clean confirmation modal.
- **Automatic Image Upload & Front-matter Write-back**: Resolves both standard Markdown images `![](...)` and Obsidian wikilinks `![[...]]`, uploads them via `metaWeblog.newMediaObject`, rewrites URLs on the outbound copy only (keeping your local links untouched), and writes `post_id`, `categories`, `tags`, and `status` back into your note header.
- **Bilingual UI**: Automatically follows your Obsidian locale (`English` or `简体中文`), or can be overridden in settings.

---

## Screenshots

> Add your screenshots to `docs/images/` before submitting to Obsidian Community Plugins (remember to mask real domains or passwords).

1. **Preflight confirmation modal** (`docs/images/preflight-modal.png`)

   ![Preflight confirmation modal](docs/images/preflight-modal.png)

2. **Security & guardrail block alert** (`docs/images/security-guard.png`)

   ![Security guardrail alert](docs/images/security-guard.png)

3. **Publish complete & front-matter write-back** (`docs/images/publish-success.png`)

   ![Publish complete and front-matter write-back](docs/images/publish-success.png)

4. **Plugin settings** (`docs/images/settings.png`)

   ![Plugin settings](docs/images/settings.png)

---

## Installation

### From Obsidian Community Plugins
1. Open **Settings → Community plugins → Browse**.
2. Search for **Typecho Smart Publisher** and click **Install**, then **Enable**.

### Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/lntomF/typecho-smart-publisher/releases).
2. Place them inside `<YourVault>/.obsidian/plugins/typecho-smart-publisher/`.
3. Reload Obsidian and enable **Typecho Smart Publisher** under **Settings → Community plugins**.

---

## Configuration

1. Open **Settings → Typecho Smart Publisher**.
2. Fill in:
   - **Blog site URL**: e.g. `https://example.com`
   - **XML-RPC endpoint URL**: usually `https://example.com/index.php/action/xmlrpc`
   - **Username** and **Password** of your Typecho account.
3. Click **Test connection** to verify credentials and read your live Typecho categories.
4. *(Optional)* Customize the **Classification rules JSON** to match your own vault folders, keywords, and tags.

---

## Usage

1. Open any Markdown note.
2. Click the **Send** ribbon icon, right-click the file and choose **Publish to Typecho...**, or run the command **Preflight and publish current note to Typecho** from the Command Palette (you can bind your own custom hotkey in **Settings → Hotkeys**).
3. Review the preflight modal: adjust the title, category, tags, or slug if needed, check the guardrail/review items, and click **Confirm publish** or **Save draft**.

---

## License

[MIT](LICENSE)
