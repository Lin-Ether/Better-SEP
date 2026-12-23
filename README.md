# Better SEP

A calmer, Wikipedia-style reading layout for the [Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/).

![An entry with Better SEP](screenshots/1-entry.png)

## Install

- **Userscript** (Tampermonkey, Violentmonkey): [Greasy Fork](https://greasyfork.org/scripts/559863)
- **Chrome / Edge extension:** [Chrome Web Store](https://chromewebstore.google.com/detail/better-sep/mcjehahnfdoknoaoddilhebanlmchdik)
- **Firefox add-on:** [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/better-sep/)

All three run the same code; the extensions start earlier, so pages never show SEP's original look while loading.

## What it does

- **Entries:** a contents column that follows your reading, a clean title block, notes on hover or in the margin, citations that preview their reference, one-click citing (SEP, APA, Chicago, BibTeX), and a print layout typeset like a journal paper.
- **Highlights and notes:** highlight passages in eight colours and add notes to them; they are found again when an entry is revised, and can be copied as a Markdown outline.
- **Appearance:** eight backgrounds (three dark), ten typefaces, text size, line spacing, width and alignment.
- **The rest of SEP:** home page, Table of Contents, search, What's New, Chronological List, archives and the About pages, all restyled to match.
- **Everywhere:** entry suggestions as you type (`/` or `Ctrl/⌘ K`), keyboard shortcuts (`?`), phone and tablet layouts, and SEP's official mirror sites.

## Privacy

Better SEP collects nothing. Settings, highlights and notes stay in your browser. It loads pages only from SEP itself and fonts from jsDelivr.

## Layout of this repository

- `better-sep.user.js`: the userscript, as published on Greasy Fork
- `extension/`: the Chrome extension (`manifest.json`, the same script, icons)
- `extension-firefox/`: the Firefox add-on (its own `manifest.json`, the same script, icons)
- `CHANGELOG.md`: release notes

Better SEP is an independent project, not affiliated with or endorsed by the Stanford Encyclopedia of Philosophy or Stanford University.

## Licence

MIT. See [LICENSE](LICENSE).
