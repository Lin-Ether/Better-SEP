// ==UserScript==
// @name         Better SEP
// @namespace    http://tampermonkey.net/
// @version      3.5.2.2
// @description  Better UI for Stanford Encyclopedia of Philosophy
// @author       Ludwig Wittgenstein
// @match        https://plato.stanford.edu/*
// @match        https://stanford.library.sydney.edu.au/*
// @match        https://plato.sydney.edu.au/*
// @match        https://seop.illc.uva.nl/*
// @match        https://seop.lovelace.illc.uva.nl/*
// @run-at       document-start
// @grant        none
// @license      MIT
// @downloadURL https://update.greasyfork.org/scripts/559863/Better%20SEP.user.js
// @updateURL https://update.greasyfork.org/scripts/559863/Better%20SEP.meta.js
// ==/UserScript==

(function () {
    'use strict';

    if (window.location.pathname.endsWith('/notes.html')) return;

    // Entry pages get the full reading layout; every other SEP page (home, contents,
    // search, info pages) gets the shared header, footer, search and appearance.
    const IS_ENTRY = /\/entries\/[^/]+\/(?:[^/]+\.html?)?$/i.test(window.location.pathname);

    // Every other page gets one of four layouts, picked from the address so the right
    // styles apply before the page is drawn (and checked again against the page itself):
    //   home     the front page
    //   search   search results
    //   toc      the table of contents
    //   list     lists of entries: What's New, Chronological List
    //   archives the list of fixed editions
    //   doc      everything else: About, Editorial Information, Editorial Board, ...
    const PAGE = (() => {
        const p = window.location.pathname.replace(/\/{2,}/g, '/');
        if (IS_ENTRY) return 'entry';
        if (window.__SEP_PAGE) return window.__SEP_PAGE; // for testing saved copies
        if (/\/search\//i.test(p)) return 'search';
        if (/\/contents\.html$/i.test(p)) return 'toc';
        if (/\/(new|published)\.html$/i.test(p)) return 'list';
        if (/^\/archives\/?(index\.html)?$/i.test(p)) return 'archives';
        if (/^\/(archives\/[^/]+\/)?(index\.html)?$/i.test(p)) return 'home';
        return 'doc';
    })();

    /* ------------------------------------------------------------------
     * Settings
     * ------------------------------------------------------------------ */

    const FONTS = {
        source:   { label: 'Source Serif', stack: "'SEP Source Serif 4', 'Source Serif 4', Georgia, serif",
                    gf: 'Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400;1,8..60,600' },
        literata: { label: 'Literata', stack: "'SEP Literata', Literata, Georgia, serif",
                    gf: 'Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400;1,7..72,600', scale: 0.96 },
        // Made for long reading on screens; its optical sizes adapt to the text size.
        newsreader: { label: 'Newsreader', stack: "'SEP Newsreader', Newsreader, Georgia, serif",
                    gf: 'Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400;1,6..72,600', scale: 1.04 },
        garamond: { label: 'EB Garamond', stack: "'SEP EB Garamond', 'EB Garamond', Garamond, serif",
                    gf: 'EB+Garamond:ital,wght@0,400;0,600;1,400;1,600', scale: 1.08 },
        // Designed for reading on screens, with a literary feel.
        spectral: { label: 'Spectral', stack: "'SEP Spectral', Spectral, Georgia, serif",
                    gf: 'Spectral:ital,wght@0,400;0,600;1,400;1,600', scale: 1.05 },
        // A well-tried text face with sturdy, open letters.
        lora:     { label: 'Lora', stack: "'SEP Lora', Lora, Georgia, serif",
                    gf: 'Lora:ital,wght@0,400;0,600;1,400;1,600', scale: 0.95 },
        charter:  { label: 'Charter', stack: "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif" },
        georgia:  { label: 'Georgia', stack: "Georgia, 'Times New Roman', serif", scale: 0.97 },
        // A humanist sans-serif (letters drawn from handwriting), the most readable kind of
        // sans for long texts; the companion to Source Serif, and SEP's own interface face.
        sourcesans: { label: 'Source Sans', sans: true, stack: "'SEP Source Sans 3', 'Source Sans 3', -apple-system, 'Segoe UI', sans-serif",
                    gf: 'Source+Sans+3:ital,wght@0,400;0,600;1,400;1,600', scale: 0.98 },
        system:   { label: 'System sans', sans: true, stack: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", scale: 0.94 },
        // For print only (not offered on screen): the face so many typeset papers and books in
        // philosophy are set in (Libertinus, the continuation of Linux Libertine), so a printed
        // entry looks like a journal page.
        libertinus: { label: 'Libertinus Serif', printOnly: true, stack: "'SEP Libertinus Serif', 'Libertinus Serif', Georgia, serif",
                    gf: 'Libertinus+Serif' }
    };

    // Print is always set in Libertinus Serif (see above).
    const PRINT_FONT = 'libertinus';

    // Text column caps in px. Standard is sized after Wikipedia's content column
    // (about 950px at a 1440px window). Wide is wider, not full-page.
    const WIDTHS = { narrow: 700, standard: 940, wide: 1120 };

    // Backgrounds. Everything else (tooltips, rules, scrollbars) is derived.
    const THEMES = {
        light: { label: 'White', bg: '#ffffff', surface: '#f5f4f1', text: '#1b1b1b', text2: '#444444', muted: '#757575', link: '#2557c7', border: '#e3e1dc' },
        paper: { label: 'Paper', bg: '#faf7f0', surface: '#f0ebe0', text: '#24211c', text2: '#4b463e', muted: '#7c766a', link: '#2a54ad', border: '#e4ddcd' },
        sepia: { label: 'Sepia', bg: '#f3e9d2', surface: '#e9dcc0', text: '#3a2e20', text2: '#5a4a38', muted: '#857560', link: '#7a4813', border: '#dccdae' },
        green: { label: 'Green', bg: '#d8ebda', surface: '#cbe1ce', text: '#1d2b20', text2: '#384a3c', muted: '#5f7564', link: '#245a86', border: '#bcd5c0' },
        mist:  { label: 'Mist',  bg: '#e5eaf0', surface: '#d9e0e8', text: '#1c2530', text2: '#3a4655', muted: '#677384', link: '#234fa3', border: '#c9d2dd' },
        dusk:  { label: 'Dusk',  dark: true, bg: '#1d2330', surface: '#2a3243', text: '#dce1ea', text2: '#b3bbca', muted: '#838c9f', link: '#8fb5f5', border: '#343d50' },
        dark:  { label: 'Dark',  dark: true, bg: '#1a1a18', surface: '#292926', text: '#e2e2df', text2: '#bdbdb8', muted: '#8c8c86', link: '#7fb0f7', border: '#3a3a36' },
        black: { label: 'Black', dark: true, bg: '#000000', surface: '#1c1c1c', text: '#cdcdcd', text2: '#a6a6a6', muted: '#767676', link: '#78a6ee', border: '#262626' }
    };

    const DEFAULTS = {
        size: 19,             // px
        lh: 1.7,
        width: 'standard',
        font: 'source',
        align: 'justify',     // justify | left
        hyphens: 'on',        // on | off
        theme: 'light',       // key of THEMES
        lightTheme: 'light',  // used by Auto and by the dark-mode toggle
        darkTheme: 'dark',
        auto: false,          // follow the system's light/dark setting
        toc: 'show',          // show | hide
        notes: 'end',         // end (hover cards) | margin
        v: 3
    };

    function loadSettings() {
        let s = {};
        try { s = JSON.parse(localStorage.getItem('sep-settings') || '{}') || {}; } catch (e) { s = {}; }
        if (!('theme' in s) && localStorage.getItem('sep-dark-mode') === 'true') s.theme = 'dark'; // v1.x
        if (s.theme === 'auto') { s.auto = true; s.theme = 'light'; }                              // v2.0–2.1
        if (s.width === 'full') s.width = 'wide';                                                  // v2.0–2.1
        if (s.font === 'inter') s.font = 'sourcesans';                                            // Inter was replaced
        if (!s.v || s.v < 3) { delete s.pinned; s.notes = 'end'; s.v = 3; }                     // margin notes became opt-in
        s = Object.assign({}, DEFAULTS, s);
        if (!FONTS[s.font]) s.font = DEFAULTS.font;
        if (!(s.width in WIDTHS)) s.width = DEFAULTS.width;
        if (!THEMES[s.theme]) s.theme = DEFAULTS.theme;
        delete s.printFont;
        if (!THEMES[s.lightTheme] || THEMES[s.lightTheme].dark) s.lightTheme = THEMES[s.theme].dark ? 'light' : s.theme;
        if (!THEMES[s.darkTheme] || !THEMES[s.darkTheme].dark) s.darkTheme = THEMES[s.theme].dark ? s.theme : 'dark';
        return s;
    }

    const settings = loadSettings();

    function saveSettings() {
        try { localStorage.setItem('sep-settings', JSON.stringify(settings)); } catch (e) {}
    }

    const mq = q => (window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener() {} });
    const darkQuery = mq('(prefers-color-scheme: dark)');
    const narrowQuery = mq('(max-width: 859px)'); // same breakpoint as the contents drawer
    const phoneQuery = mq('(max-width: 600px)');
    // Justified text on a phone-width column leaves wide gaps between words, so phones
    // default to left alignment until the reader picks an alignment themselves.
    const effectiveAlign = () => (!settings.alignChosen && phoneQuery.matches) ? 'left' : settings.align;
    // Likewise the text size: 19px suits a computer screen but is large on a phone, which
    // starts at 17px until the reader sets a size.
    const effectiveSize = () => (!settings.sizeChosen && phoneQuery.matches) ? 17 : settings.size;
    const roomyQuery = mq('(min-width: 1180px)'); // room for a margin-notes column
    const ICONS = {
        reset: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 2.64-6.36"/><path d="M3 4v5h5"/></svg>',
        menu: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
        // Both glyphs are traced outlines at the same height, so their tops and bottoms line up:
        // "Aa" from Inter Medium, the opening quote from Source Serif 4 Semibold (both OFL).
        aa: '<svg class="sep-ico sep-ico-fill sep-ico-glyph" viewBox="0 0 2416 1515"><path d="M0 1490H247L380 1097H966L1103 1490H1350L810 0H530ZM445 907 528 661C565 547 611 392 669 179C728 390 773 542 813 661L899 907ZM1862 1515C2043 1515 2149 1424 2192 1337H2203V1490H2416V748C2416 425 2159 358 1979 358C1780 358 1592 436 1516 636L1723 690C1754 614 1836 537 1982 537C2122 537 2196 609 2196 733V739C2196 818 2111 817 1914 840C1703 864 1484 920 1484 1174C1484 1394 1649 1515 1862 1515ZM1911 1338C1788 1338 1700 1283 1700 1177C1700 1062 1802 1020 1926 1003C1994 994 2164 976 2197 944V1087C2197 1218 2090 1338 1911 1338Z"/></svg>',
        highlighter: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M15.5 4.5l4 4L10 18H6v-4z"/><path d="M13 7l4 4"/><path d="M4 21h9"/></svg>',
        quote: '<svg class="sep-ico sep-ico-fill sep-ico-glyph" viewBox="0 0 375 284"><path d="M76 284Q58 284 43.0 276.5Q28 269 14 256Q0 224 0 184Q0 121 42.0 72.5Q84 24 149 0L165 40Q127 56 103.0 76.5Q79 97 66 126L101 147Q127 162 136.5 178.5Q146 195 146 214Q146 242 127.0 263.0Q108 284 76 284ZM286 284Q268 284 253.0 276.5Q238 269 224 256Q210 224 210 184Q210 121 252.0 72.5Q294 24 359 0L375 40Q337 56 313.0 76.5Q289 97 276 126L311 147Q337 162 346.5 178.5Q356 195 356 214Q356 242 337.0 263.0Q318 284 286 284Z"/></svg>',
        search: '<svg class="sep-ico" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>',
        chevron: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
        up: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
        close: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
        copy: '<svg class="sep-ico" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
        check: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
        // Home page browse chips
        contents: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke-width="2.6"/></svg>',
        bookmark: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-4-6 4v-14a1 1 0 0 1 1-1z"/></svg>',
        archive: '<svg class="sep-ico" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="4.5" rx="1.2"/><path d="M5 9v9.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/></svg>',
        shuffle: '<svg class="sep-ico" viewBox="0 0 24 24"><path d="M4 7h3c4.8 0 5.2 10 10 10h3M4 17h3c1.6 0 2.7-1.2 3.6-2.9M13.4 9.9C14.3 8.2 15.4 7 17 7h3M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/></svg>'
    };

    // A CSS string literal, for generated content in page-margin boxes.
    const cssStr = str => '"' + String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ') + '"';

    function resolvedTheme() {
        if (settings.auto) return darkQuery.matches ? settings.darkTheme : settings.lightTheme;
        return settings.theme;
    }

    // null = not known yet. Assume notes exist until we know, so the text
    // column doesn't jump sideways when notes.html arrives.
    let hasNotesFlag = null;
    let scheduleMarginLayout = () => {};
    // Reader's notes on highlights that go in the margin beside SEP's own notes (when there are any).
    let readerNotesOn = false;
    let marginExtras = () => [];

    function updateRail() {
        const r = document.documentElement;
        const roomy = roomyQuery.matches;
        const marginOn = roomy && (hasNotesFlag !== false || readerNotesOn) && settings.notes === 'margin';
        r.classList.toggle('sep-margin-on', marginOn);
        r.classList.toggle('sep-right-on', marginOn);
        scheduleMarginLayout();
    }

    // Every button that shows or hides the contents.
    function updateMenuButtons() {
        const drawer = narrowQuery.matches;
        const open = drawer ? document.documentElement.classList.contains('sep-toc-drawer') : settings.toc !== 'hide';
        const label = drawer ? 'Contents' : (open ? 'Hide contents' : 'Show contents');
        document.querySelectorAll('.sep-toc-toggle').forEach(b => {
            b.setAttribute('aria-expanded', String(open));
            b.setAttribute('aria-label', label);
            b.title = label + ' ( [ )';
        });
    }

    // Resolves once a web font's files have actually arrived (not just its stylesheet).
    const fontReady = {};
    function ensureFont(key) {
        // The faces are declared in the stylesheet above; this only starts the download of the
        // regular weight early. Resolves when it has arrived (or after 3s at most).
        const f = FONTS[key];
        if (!f || !f.gf || !document.fonts) return Promise.resolve();
        if (fontReady[key]) return fontReady[key];
        const family = f.stack.split(',')[0].trim();
        fontReady[key] = Promise.race([
            document.fonts.load(`400 1em ${family}`).catch(() => {}),
            new Promise(r => setTimeout(r, 3000))
        ]);
        return fontReady[key];
    }

    // Fetch a web font's regular, italic and semibold files now (used when switching typeface,
    // and for the name on the home page), resolving once they've arrived.
    // Each face is split by script (Latin, accented Latin, Greek...), so the page's own text is
    // passed along: that way the parts it needs (an "ł" or a Greek word) come in the same go.
    const fontSampleText = () => {
        const el = document.getElementById('main-text') || document.getElementById('content') || document.body;
        return el ? (el.textContent || '').slice(0, 30000) + ' ' : ' ';
    };
    function loadFontFiles(key, styles = ['400 1em', 'italic 400 1em', '600 1em']) {
        const f = FONTS[key];
        if (!f || !f.gf || !document.fonts) return Promise.resolve();
        const family = f.stack.split(',')[0].trim();
        const text = fontSampleText();
        return Promise.all(styles.map(w => document.fonts.load(`${w} ${family}`, text).catch(() => {})));
    }

    // Loads only the glyphs needed to preview each font's name in the panel.
    let previewsLoaded = false;
    // Preview faces for the panel's typeface buttons. They are fetched as tiny subsets
    // (only the letters of the labels) and registered under their own names, e.g.
    // "SEP Preview garamond", so they can never stand in for the real reading font.
    const previewFamily = key => `'SEP Preview ${key}'`;
    function loadFontPreviews() {
        if (previewsLoaded) return;
        previewsLoaded = true;
        if (!window.FontFace || !document.fonts) return;
        const labels = Object.values(FONTS).filter(f => !f.printOnly).map(f => f.label);
        const chars = encodeURIComponent([...new Set(labels.join(''))].join(''));
        Object.entries(FONTS).forEach(([key, f]) => {
            if (!f.gf || f.printOnly) return;
            fetch(`https://fonts.googleapis.com/css2?family=${f.gf.split(':')[0]}&text=${chars}`)
                .then(r => r.ok ? r.text() : '')
                .then(css => {
                    const m = css.match(/src:\s*url\(([^)]+)\)/);
                    if (!m) return;
                    return new FontFace(`SEP Preview ${key}`, `url(${m[1]})`).load().then(face => document.fonts.add(face));
                })
                .catch(() => {});
        });
    }

    // Typeface switching: a newly picked web font arrives in pieces (regular, then italic,
    // then semibold), and showing each piece as it lands made the text redraw several times.
    // So the text stays in the current face until the new one has fully arrived, then
    // switches once (or after 3s at most, on a slow connection).
    const fontsDone = new Set();
    let shownFont = null;
    const fontIsReady = key => !FONTS[key].gf || fontsDone.has(key);

    function applySettings() {
        const r = document.documentElement;
        let fontKey = settings.font;
        if (IS_ENTRY && shownFont && fontKey !== shownFont && !fontIsReady(fontKey)) {
            const want = fontKey;
            // The text keeps its current face until everything the new one needs has arrived
            // (regular, italic, semibold, and any accented or Greek letters on the page), then
            // switches in one go, with nothing left to fill in afterwards. At most 3s.
            Promise.race([loadFontFiles(want), new Promise(res => setTimeout(res, 3000))]).then(() => {
                fontsDone.add(want);
                if (settings.font === want) applySettings();
            });
            fontKey = shownFont;
        }
        shownFont = fontKey;
        const f = FONTS[fontKey];
        r.style.setProperty('--fs', (effectiveSize() * (f.scale || 1)).toFixed(2) + 'px');
        r.style.setProperty('--lh', settings.lh);
        const w = WIDTHS[settings.width];
        r.style.setProperty('--text-max', w + 'px');
        r.classList.toggle('sep-w-wide', settings.width === 'wide');
        r.classList.toggle('sep-w-narrow', settings.width === 'narrow');
        r.style.setProperty('--body-font', f.stack);
        r.style.setProperty('--title-font', f.stack);
        r.classList.toggle('sep-sans', !!f.sans);
        updatePrintPage();
        r.style.setProperty('--align', effectiveAlign());
        r.style.setProperty('--hyph', settings.hyphens === 'on' ? 'auto' : 'manual');
        // Switching background: turn transitions off for a moment, so fields and buttons
        // change colour together with the page instead of fading across from the old one.
        const theme = resolvedTheme();
        if (r.dataset.sepTheme && r.dataset.sepTheme !== theme) {
            r.classList.add('sep-theme-switching');
            window.requestAnimationFrame(() => window.requestAnimationFrame(() => r.classList.remove('sep-theme-switching')));
        }
        r.dataset.sepTheme = theme;
        r.classList.toggle('sep-toc-hidden', settings.toc === 'hide');
        ensureFont(IS_ENTRY ? settings.font : 'source'); // other pages are always set in Source Serif
        updateRail();
        updatePanelUI();
        updateMenuButtons();
    }

    // Formulas in content the script adds itself (the notes, margin notes, hover cards) are
    // handed to the page's MathJax, which only typeset what was there when it ran. This runs in
    // the page's own context, where MathJax lives (an extension's code can't reach it directly).
    // (onDone, if given, runs once the formulas are typeset, or straight away when there is no
    // MathJax; the page's script signals it with an event, as it can't call back directly)
    let typesetSeq = 0;
    function typesetMath(ids, onDone) {
        const token = 'sep-typeset-' + (++typesetSeq);
        if (onDone) document.addEventListener(token, () => onDone(), { once: true });
        const s = document.createElement('script');
        s.textContent = `(function (ids, token) {
            var done = function () { document.dispatchEvent(new Event(token)); };
            var els = ids.map(function (i) { return document.getElementById(i); }).filter(Boolean);
            if (!els.length || !window.MathJax) return done();
            try {
                if (MathJax.typesetPromise) MathJax.typesetPromise(els).then(done, done);
                else if (MathJax.Hub) { els.forEach(function (e) { MathJax.Hub.Queue(['Typeset', MathJax.Hub, e]); }); MathJax.Hub.Queue(done); }
                else done();
            } catch (e) { done(); }
        })(${JSON.stringify(ids)}, ${JSON.stringify(token)});`;
        (document.head || document.documentElement).appendChild(s);
        s.remove();
    }

    // Running heads and page numbers (CSS page-margin boxes, Chromium 131+).
    let printTitle = '';
    function updatePrintPage() {
        if (!document.documentElement) return;
        let el = document.getElementById('sep-print-page');
        if (!el) {
            el = document.createElement('style');
            el.id = 'sep-print-page';
            (document.head || document.documentElement).appendChild(el);
        }
        const pf = FONTS[PRINT_FONT].stack;
        const box = `font-family: ${pf}; font-size: 8.5pt; font-style: italic; color: #333;`;
        el.textContent = `@media print {
            @page {
                margin: 30mm 35mm 28mm;
                @top-left { content: ${cssStr('Stanford Encyclopedia of Philosophy')}; ${box} vertical-align: bottom; padding-bottom: 9mm; }
                @top-right { content: ${cssStr(printTitle)}; ${box} vertical-align: bottom; padding-bottom: 9mm; }
                @bottom-center { content: counter(page); font-family: ${pf}; font-size: 9pt; color: #222; vertical-align: top; padding-top: 6mm; }
            }
            /* Page 1 has its own letterhead in the page itself (#sep-print-brand), not running heads. */
            @page :first {
                @top-left { content: none; }
                @top-right { content: none; }
            }
        }`;
    }

    function setSetting(key, value) {
        settings[key] = value;
        if (key === 'align') settings.alignChosen = true;
        if (key === 'size') settings.sizeChosen = true;
        if (key === 'theme') {
            const t = THEMES[value];
            if (t.dark) settings.darkTheme = value; else settings.lightTheme = value;
            // Picking a background that disagrees with the system turns Auto off,
            // otherwise the click would appear to do nothing.
            if (settings.auto && !!t.dark !== darkQuery.matches) settings.auto = false;
        }
        saveSettings();
        applySettings();
    }

    roomyQuery.addEventListener && roomyQuery.addEventListener('change', updateRail);
    phoneQuery.addEventListener && phoneQuery.addEventListener('change', () => applySettings());
    narrowQuery.addEventListener && narrowQuery.addEventListener('change', updateMenuButtons);
    darkQuery.addEventListener && darkQuery.addEventListener('change', () => { if (settings.auto) applySettings(); });

    /* ------------------------------------------------------------------
     * CSS
     * ------------------------------------------------------------------ */

    const themeCss = Object.entries(THEMES).map(([k, t]) => `
        :root[data-sep-theme="${k}"] {
            --bg: ${t.bg}; --bg-toc: ${t.surface}; --text: ${t.text}; --text-secondary: ${t.text2};
            --text-muted: ${t.muted}; --link: ${t.link}; --border: ${t.border};
            --bg-tooltip: ${t.dark ? `color-mix(in srgb, ${t.surface} 90%, #fff)` : `color-mix(in srgb, ${t.bg} 60%, #fff)`};
            --chrome-line: ${t.dark ? `color-mix(in srgb, ${t.text} 16%, ${t.bg})` : `color-mix(in srgb, ${t.text} 14%, ${t.bg})`};
            --seg-active: ${t.dark ? `color-mix(in srgb, ${t.text} 20%, ${t.surface})` : `color-mix(in srgb, ${t.bg} 55%, #fff)`};
            --seg-shadow: ${t.dark ? '0 0 0 1px rgba(255,255,255,0.10)' : '0 1px 3px rgba(0,0,0,0.12), 0 0 0 0.5px rgba(0,0,0,0.06)'};
            --shadow: ${t.dark ? '0 8px 32px rgba(0,0,0,0.55)' : '0 8px 30px rgba(0,0,0,0.13)'};
            color-scheme: ${t.dark ? 'dark' : 'light'};
        }`).join('') + `
        /* (printing is always on white, whatever background is chosen on screen: from a dark one,
           pages came out with a dark background around the text) */
        @media print {
            :root[data-sep-theme] {
                --bg: #ffffff; --bg-toc: #f5f4f1; --text: #1b1b1b; --text-secondary: #444444; --text-muted: #757575;
                --link: #2557c7; --border: #e3e1dc; color-scheme: light;
            }
            :root[data-sep-theme], :root[data-sep-theme] body { background: #ffffff !important; }
        }` + `
        /* Light text on a dark background looks heavier and fuzzier on macOS; grayscale
           smoothing draws it at its true weight (the same thing Apple's own dark UI does). */
        ${Object.keys(THEMES).filter(k => THEMES[k].dark).map(k => `:root[data-sep-theme="${k}"] body`).join(', ')} {
            -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
        }`;

    // The home page's name, set from a tiny font built into the script: just the letters of
    // "Stanford Encyclopedia of Philosophy" from Source Serif 4 Semibold (about 3 KB), so the
    // name appears at once in its proper face, cached or not, without waiting on Google Fonts.
    // Source Serif 4 © Adobe, licensed under the SIL Open Font License 1.1 (subset, renamed).
    const TITLE_FONT = 'data:font/woff2;base64,d09GMgABAAAAAAwYABEAAAAAGlwAAAu4AAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGUYaFhuFGByBGAZgP1NUQVRaAIEEEQgKpGSeCQE2AiQDbAs4AAQgBYE6ByAMBxuhFaOihnJSfRH85QEvQ+TKbyIhrFjRNJsmEFZ8a6pYKAa2x0eduzoRbiD+nMF5PPQ/9u3O+2/F5PTNItK3qQGN0EmNCImUpZPJNj9P2+r9mSGcAaRCYECiFJNaZV0bK2CjMBYr2Ar3Gq/CzcgzriIGz+kA/GV0PEiFvnmgF1g8IvsfAFZgAQAeP+9Drnslzf5knHSohtKf3+9nPRfzi1hyCckkUcmU8vxzuJhfPInaTEJZFA0N0za1ZmmhwNKPE2t17Ye6lhfi9ve6YOumD7FGGoaV1txcv6enAFqBigf7FwjvoK+7swuI3f2yOlDezO/rAOVDX3M7KF/D0S5QYgIEDBsHSgaSCEZxWAFxEdR7ve1S+HGNCO2RKNzLXV8XsHkgsiHqvhks7iNAfC9i4OOBbGLk6wfkafHYQuyRFV9Oca5AReogps09q4hsIoTRreCK+JLDvsuWiyLH5BjKw7Whi71gM32RzKMP8Tp2XOcU6MirxMuxiMMBU/JpniwIZqNhdy09vxAcIQkgW+YRtqBvOMdz3vIjvIeyAmjLEF1ucemgpjTkrgkJUgQNZOSdCFUh6SY7rEq1Ijz3Hqfk9cnS7Kt/LJZd8UABsa5xKzUjALOngNSk08xhhSS1SuC/nngYCgcuDhOBxIIwsQC68LAxekRuSioIjMPb4hCwDuJCMsgIHYXEQOFiw+Ui0zPz61Mk7EQAjhT7yNqsL0ezSJbBRz4iTlEIJw6lt5AMhmJDKRLKIc0XjmWV+KhMxADlk3AGJ0HiXFqoo5TKxBkEA5OrmO7c19ZubiWcB9r8yvnvC2j8jnyoR/woa9ns+BlqCQWDdwbmYO8/9C9AjeDjQ0sU9UN/GtsERWGYhDRItR8YZoxDnFU4tQGDxWxQESlaBoZ8Suj5/aP4cGy0AlVqhc3SqkOPqPkJAGijFscufd+v/z8EJSIuh81k0MkhTt+A8oeeAFMJMg+XA5pPQcsfcEH1SEstghmKIyiGkKkih6oIjI4XEwsbq3pohphFMBkspljC8NImi55nZToIppCpYoo4TD5TcsCLz2fK9N3FmYRKxWByZN9+NNt+qgWPECPEgOIpx+WlsnmrhIpqp1q4ZBs1lcvgTGVwCQqFKCDX8QBCA2JUQ62GZaA0oiYR1xOi6mYhCuqCKERBYBQZDno5iFsfffJ63W0yogZ5TEYhkkTUII5QGCZ7AFkfI59oLtHseF4B7NZdQgO7uy7fSRpFAzx2zt1Y68hgQH2yJWP1eVjeyfTeGEYc4J2ggfNYaFt1zQyX2nD4sxp+qcH4lF1Nbv9cD8VWDUIDp5Nk7GIYV7f6QcYy5SauQtBRVWpQlhmHHmEtY+MF9VACbdYEy7fe/IZ+GEaMogbvp+zW3XNWdTOwOZNEJZxtgXCndHLmPXwQ4TIURCFJHVEA+HqMQEXMQdRgjgZ2Jy3rlNo6h1U8tgaJQh7VJr5k35WvUjH0WFS+bH6E0bA5kA8V64d16nLFZETBguGpS0ACmYG61sCOjF2OWzTUvq2ck8CJJUKJIZtPPj32QwN/avALP1lOjJkSa608WT16/i+9/XRrluvSCsMVgxMp8u82M6+eQFJmXY5qCSa2o9WhWHs2mdSeablMpdrY43Qeddj5lrji5DRqE9+jBp+K1R854KW0UceBeg0k2tIoi/e+2/5crqPjQeVOwc7b6A/8ejOPDAdM6xREwURZLVBowoKGqDrAlpWVscyqn/xwfey2U7nqTQ0+rVaDadv/kjYkC4WoicNwPzSdmpRwzykhQ96scy8oGCvsrnFPVA8lJLfjcG8ZOnDtTOUO1rlRSSLu/M2BaXrJWrEsx0ajSx/y7aBiT9KmOT8yTgcboXips9pAVy06/kMDXw7E22G4XrlyYeLpDKQ0FIMt6oyQsfi8pS9EN41mQ0mW/DENn3mPMKJiixu8vOqV10pcfFV/fCXM6ZNNk3OnD30wBEbDQq4qrVgNkc4MR0Y7RNRL1CjSnmF2daEWzXhbutm6IZV9KOy33bWhyZKISNJk+mDpc4bX0lTexbbVLoOtlr0P7eqWZVzDqH09rtQIatbkUtbujByLJuAMlFSUt1vnTOp1uoI+d/qUue7mHyKolfBF/KH/iaoQ86XMxC030YPfSa31LalJt0uQXPVpaaa9xOXz1DQ5ctNrFb8zYhmGNV+xx79p0s8XGOkzGDccKXWZizJ87lCLEzZyFfl99NFAcr4oyK04qpny8bys8KcS83K18M3YG3t0g4fRbSwJrMS3TqJeK5z15BleWWq8VPpqxpNteXWegkS6zP+O/Bcu9dcqzfffAltBs9fTUVaT09Pum+AM6N5KL3hUKv8/Nb4ibeoOsfG0Pjghy1iXa3coTrURM425eQr4lOsOelLby6rcvdOyvWp0NEWwUlpB0xFt7QS/uiqYaGjb8jRf8/YT7RhzGu60/RngaHbbruObWX/SQMmLeHzt5ZVZvZHsbG+d01nn5VtsHcbbxqfVhsqIIsGorS/JNtXm2xy2756uyqwpUABNN/K97Xz6hgYKIaAfDpjbeHIoFFart79dJDcm7lrCoFSSzGJhnIuFvTe8gXwCleg/0UMACnm+Lc69TlDTYX7yND69TwYBqNIeK+JodtrewDefZq3SQhUKsObQM/jJ0/n0ARkEoJIO+/4ySfbdi2whX1ifo9D786omRWioRAEW0PTMiJL9rCE3dth8mgJKvdvzJv7EUr2Sf1zCoxr1owmaqNrdAFR0A9/ZyKePXIRYgtyUFdY26yGACnmgw51RYjenOo7A89ewoZHZhq3UAHnRKp33s9BKSqPk3N1ZszkDa/9UsXJX4spt8WV1VVSM7/ZHjs9p8fq7Kiv8oe6/JSYophQHupUJiYbNZ5tWXKSYqgLNj7oGfkaErzsrgAAE9Koa3jdebUyTNuigBAJo0cfq2q9yhYvjXjXo3ZrqnOn+yWmyI5snLZFUqV7TZda6U9srKzN7JmeDjg7z3c18+sKYUqUkOC/Hlv/DmbxswQdJub1q1YI2SFSJ4KOnrSJXBVziJhWJ8tBcJ73MZt2Xo9cdqJbSw+ee4dR+YrRYJlSYfdZc0Y94ZzLdZ7f0fq+xXtLSB8/bn311xOhw5AWNEOvc42w/5J3g8yscNIwUm3vi97q3ZuPreXnG+3LBnX/SDme/D8HfpUtW64uKFaIc49lzT+99NvmqosBc/33BpZTTvyoLMmb80HfzHlr4ZHR2wkLtH9pGXtaXPO1+bRGHf5kWaTOOO0LHZ84Q1RpyduY7vjP4yix1krfkEqudjjNye/eXfpLErBayY+dM5T7V2gytB2N87xTmcd/Ebh8ApYkQPu50mt+WJQ75n6yTT1aac1VLJG8rFG+2rSI97NHiT4zCAiKou92bdjtZWyg1jXKV3zepF7abZ+CZU7U2bUHRoyHnQNC11WOW6bv/6A8nff8P9y4n32ktXLPiuxCk6u9Z/5UoYaUFqXTwCNiHuPjUijR5AasJz9ejTM7oFrqR7yumgYcKS5RRMQWXiNwyNjhIMz2Q6XF3+MBfRkIDQQz63Rv4qTNiHz6SQVybmLMzP+s9w7jSKY8RPj/ulyRGNWaETKbL9wZxDayM3zkFBiGr1MI90/SUShrH5KF8yANCL/mXbYOkm/VZ8bBRVIAHBc3K3cWNnOnw0F8PhZrpzI3SNi/nfi2srZcVGnEthHdKN2d/RvSB/8Hy/yAE1GAeufhahZ6sXwGOfwH4mQIFwK/i/GQPgG8rJdAMAwjwYQJ+BoE3+1vvR5koy1QZBSgbYCxZYIx/mOJnxngn7J0GpvgOJ8JXryAPCyjCBvJSyR8tAUwlR0LsoYrtbFGKjD/yWS1VmdIli+Exy8ZS8gTskKvwnRDDvkhwDmoxGQ7VOMDwQCgcCuHj+TeS0/j3YHP59+Pwk6hpyYqzkYJqNItgPTuE9am1PTu1ytXd07NJpR5RQxuFq2j9EhdAeToXAEPCu1VECw+IgqWodWt06xTWBedklWlpen+LX3yVAAAA';

    // The web fonts, served from jsDelivr at fixed versions (Fontsource packages) and declared
    // here directly, so the text never waits on a separate font stylesheet. "block" means a
    // line stays invisible for the moment its font is downloading (at most 3s) instead of
    // showing first in a stand-in face and then changing.
    // (Each typeface's height above and below the line is set to the same measure, from its capital
    // height: the fonts' own figures differ widely (Spectral's is half as tall again as
    // Newsreader's), and highlights and selections are painted to that height, so in some
    // typefaces they were fat bands. Line spacing is set separately, so the layout is unchanged.)
    const FONT_FACES = `@font-face { font-family: 'SEP Source Serif 4'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-cyrillic-ext-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-cyrillic-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-greek-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-vietnamese-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-latin-ext-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-latin-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-cyrillic-ext-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-cyrillic-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-greek-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-vietnamese-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-latin-ext-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Serif 4'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-serif-4@5.3.2/files/source-serif-4-latin-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-cyrillic-ext-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-cyrillic-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-greek-ext-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+1F00-1FFF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-greek-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-vietnamese-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-latin-ext-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-latin-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-cyrillic-ext-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-cyrillic-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-greek-ext-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+1F00-1FFF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-greek-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-vietnamese-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-latin-ext-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Literata'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/literata@5.3.1/files/literata-latin-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Newsreader'; font-style: normal; font-display: block; font-weight: 200 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/files/newsreader-vietnamese-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Newsreader'; font-style: normal; font-display: block; font-weight: 200 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/files/newsreader-latin-ext-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Newsreader'; font-style: normal; font-display: block; font-weight: 200 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/files/newsreader-latin-opsz-normal.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Newsreader'; font-style: italic; font-display: block; font-weight: 200 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/files/newsreader-vietnamese-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Newsreader'; font-style: italic; font-display: block; font-weight: 200 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/files/newsreader-latin-ext-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Newsreader'; font-style: italic; font-display: block; font-weight: 200 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/files/newsreader-latin-opsz-italic.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 76%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-cyrillic-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-cyrillic-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-greek-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+1F00-1FFF; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-greek-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-vietnamese-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-latin-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: normal; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-latin-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-cyrillic-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-cyrillic-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-greek-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+1F00-1FFF; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-greek-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-vietnamese-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-latin-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP EB Garamond'; font-style: italic; font-display: block; font-weight: 400 800; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/eb-garamond@5.3.1/files/eb-garamond-latin-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 74%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-cyrillic-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-cyrillic-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-math-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0302-0303,U+0305,U+0307-0308,U+0310,U+0312,U+0315,U+031A,U+0326-0327,U+032C,U+032F-0330,U+0332-0333,U+0338,U+033A,U+0346,U+034D,U+0391-03A1,U+03A3-03A9,U+03B1-03C9,U+03D1,U+03D5-03D6,U+03F0-03F1,U+03F4-03F5,U+2016-2017,U+2034-2038,U+203C,U+2040,U+2043,U+2047,U+2050,U+2057,U+205F,U+2070-2071,U+2074-208E,U+2090-209C,U+20D0-20DC,U+20E1,U+20E5-20EF,U+2100-2112,U+2114-2115,U+2117-2121,U+2123-214F,U+2190,U+2192,U+2194-21AE,U+21B0-21E5,U+21F1-21F2,U+21F4-2211,U+2213-2214,U+2216-22FF,U+2308-230B,U+2310,U+2319,U+231C-2321,U+2336-237A,U+237C,U+2395,U+239B-23B7,U+23D0,U+23DC-23E1,U+2474-2475,U+25AF,U+25B3,U+25B7,U+25BD,U+25C1,U+25CA,U+25CC,U+25FB,U+266D-266F,U+27C0-27FF,U+2900-2AFF,U+2B0E-2B11,U+2B30-2B4C,U+2BFE,U+3030,U+FF5B,U+FF5D,U+1D400-1D7FF,U+1EE00-1EEFF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-symbols-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0001-000C,U+000E-001F,U+007F-009F,U+20DD-20E0,U+20E2-20E4,U+2150-218F,U+2190,U+2192,U+2194-2199,U+21AF,U+21E6-21F0,U+21F3,U+2218-2219,U+2299,U+22C4-22C6,U+2300-243F,U+2440-244A,U+2460-24FF,U+25A0-27BF,U+2800-28FF,U+2921-2922,U+2981,U+29BF,U+29EB,U+2B00-2BFF,U+4DC0-4DFF,U+FFF9-FFFB,U+10140-1018E,U+10190-1019C,U+101A0,U+101D0-101FD,U+102E0-102FB,U+10E60-10E7E,U+1D2C0-1D2D3,U+1D2E0-1D37F,U+1F000-1F0FF,U+1F100-1F1AD,U+1F1E6-1F1FF,U+1F30D-1F30F,U+1F315,U+1F31C,U+1F31E,U+1F320-1F32C,U+1F336,U+1F378,U+1F37D,U+1F382,U+1F393-1F39F,U+1F3A7-1F3A8,U+1F3AC-1F3AF,U+1F3C2,U+1F3C4-1F3C6,U+1F3CA-1F3CE,U+1F3D4-1F3E0,U+1F3ED,U+1F3F1-1F3F3,U+1F3F5-1F3F7,U+1F408,U+1F415,U+1F41F,U+1F426,U+1F43F,U+1F441-1F442,U+1F444,U+1F446-1F449,U+1F44C-1F44E,U+1F453,U+1F46A,U+1F47D,U+1F4A3,U+1F4B0,U+1F4B3,U+1F4B9,U+1F4BB,U+1F4BF,U+1F4C8-1F4CB,U+1F4D6,U+1F4DA,U+1F4DF,U+1F4E3-1F4E6,U+1F4EA-1F4ED,U+1F4F7,U+1F4F9-1F4FB,U+1F4FD-1F4FE,U+1F503,U+1F507-1F50B,U+1F50D,U+1F512-1F513,U+1F53E-1F54A,U+1F54F-1F5FA,U+1F610,U+1F650-1F67F,U+1F687,U+1F68D,U+1F691,U+1F694,U+1F698,U+1F6AD,U+1F6B2,U+1F6B9-1F6BA,U+1F6BC,U+1F6C6-1F6CF,U+1F6D3-1F6D7,U+1F6E0-1F6EA,U+1F6F0-1F6F3,U+1F6F7-1F6FC,U+1F700-1F7FF,U+1F800-1F80B,U+1F810-1F847,U+1F850-1F859,U+1F860-1F887,U+1F890-1F8AD,U+1F8B0-1F8BB,U+1F8C0-1F8C1,U+1F900-1F90B,U+1F93B,U+1F946,U+1F984,U+1F996,U+1F9E9,U+1FA00-1FA6F,U+1FA70-1FA7C,U+1FA80-1FA89,U+1FA8F-1FAC6,U+1FACE-1FADC,U+1FADF-1FAE9,U+1FAF0-1FAF8,U+1FB00-1FBFF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-vietnamese-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-latin-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: normal; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-latin-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-cyrillic-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-cyrillic-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-math-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0302-0303,U+0305,U+0307-0308,U+0310,U+0312,U+0315,U+031A,U+0326-0327,U+032C,U+032F-0330,U+0332-0333,U+0338,U+033A,U+0346,U+034D,U+0391-03A1,U+03A3-03A9,U+03B1-03C9,U+03D1,U+03D5-03D6,U+03F0-03F1,U+03F4-03F5,U+2016-2017,U+2034-2038,U+203C,U+2040,U+2043,U+2047,U+2050,U+2057,U+205F,U+2070-2071,U+2074-208E,U+2090-209C,U+20D0-20DC,U+20E1,U+20E5-20EF,U+2100-2112,U+2114-2115,U+2117-2121,U+2123-214F,U+2190,U+2192,U+2194-21AE,U+21B0-21E5,U+21F1-21F2,U+21F4-2211,U+2213-2214,U+2216-22FF,U+2308-230B,U+2310,U+2319,U+231C-2321,U+2336-237A,U+237C,U+2395,U+239B-23B7,U+23D0,U+23DC-23E1,U+2474-2475,U+25AF,U+25B3,U+25B7,U+25BD,U+25C1,U+25CA,U+25CC,U+25FB,U+266D-266F,U+27C0-27FF,U+2900-2AFF,U+2B0E-2B11,U+2B30-2B4C,U+2BFE,U+3030,U+FF5B,U+FF5D,U+1D400-1D7FF,U+1EE00-1EEFF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-symbols-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0001-000C,U+000E-001F,U+007F-009F,U+20DD-20E0,U+20E2-20E4,U+2150-218F,U+2190,U+2192,U+2194-2199,U+21AF,U+21E6-21F0,U+21F3,U+2218-2219,U+2299,U+22C4-22C6,U+2300-243F,U+2440-244A,U+2460-24FF,U+25A0-27BF,U+2800-28FF,U+2921-2922,U+2981,U+29BF,U+29EB,U+2B00-2BFF,U+4DC0-4DFF,U+FFF9-FFFB,U+10140-1018E,U+10190-1019C,U+101A0,U+101D0-101FD,U+102E0-102FB,U+10E60-10E7E,U+1D2C0-1D2D3,U+1D2E0-1D37F,U+1F000-1F0FF,U+1F100-1F1AD,U+1F1E6-1F1FF,U+1F30D-1F30F,U+1F315,U+1F31C,U+1F31E,U+1F320-1F32C,U+1F336,U+1F378,U+1F37D,U+1F382,U+1F393-1F39F,U+1F3A7-1F3A8,U+1F3AC-1F3AF,U+1F3C2,U+1F3C4-1F3C6,U+1F3CA-1F3CE,U+1F3D4-1F3E0,U+1F3ED,U+1F3F1-1F3F3,U+1F3F5-1F3F7,U+1F408,U+1F415,U+1F41F,U+1F426,U+1F43F,U+1F441-1F442,U+1F444,U+1F446-1F449,U+1F44C-1F44E,U+1F453,U+1F46A,U+1F47D,U+1F4A3,U+1F4B0,U+1F4B3,U+1F4B9,U+1F4BB,U+1F4BF,U+1F4C8-1F4CB,U+1F4D6,U+1F4DA,U+1F4DF,U+1F4E3-1F4E6,U+1F4EA-1F4ED,U+1F4F7,U+1F4F9-1F4FB,U+1F4FD-1F4FE,U+1F503,U+1F507-1F50B,U+1F50D,U+1F512-1F513,U+1F53E-1F54A,U+1F54F-1F5FA,U+1F610,U+1F650-1F67F,U+1F687,U+1F68D,U+1F691,U+1F694,U+1F698,U+1F6AD,U+1F6B2,U+1F6B9-1F6BA,U+1F6BC,U+1F6C6-1F6CF,U+1F6D3-1F6D7,U+1F6E0-1F6EA,U+1F6F0-1F6F3,U+1F6F7-1F6FC,U+1F700-1F7FF,U+1F800-1F80B,U+1F810-1F847,U+1F850-1F859,U+1F860-1F887,U+1F890-1F8AD,U+1F8B0-1F8BB,U+1F8C0-1F8C1,U+1F900-1F90B,U+1F93B,U+1F946,U+1F984,U+1F996,U+1F9E9,U+1FA00-1FA6F,U+1FA70-1FA7C,U+1FA80-1FA89,U+1FA8F-1FAC6,U+1FACE-1FADC,U+1FADF-1FAE9,U+1FAF0-1FAF8,U+1FB00-1FBFF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-vietnamese-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-latin-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Lora'; font-style: italic; font-display: block; font-weight: 400 700; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.3.1/files/lora-latin-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 79%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-cyrillic-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-cyrillic-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-greek-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+1F00-1FFF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-greek-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-vietnamese-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-latin-ext-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: normal; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-latin-wght-normal.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-cyrillic-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-cyrillic-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-greek-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+1F00-1FFF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-greek-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-vietnamese-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-latin-ext-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Source Sans 3'; font-style: italic; font-display: block; font-weight: 200 900; src: url(https://cdn.jsdelivr.net/npm/@fontsource-variable/source-sans-3@5.3.2/files/source-sans-3-latin-wght-italic.woff2) format('woff2-variations'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-400-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-400-normal.woff) format('woff'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-400-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-400-normal.woff) format('woff'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-400-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-400-normal.woff) format('woff'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-400-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-400-normal.woff) format('woff'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-400-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-400-normal.woff) format('woff'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-400-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-400-italic.woff) format('woff'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-400-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-400-italic.woff) format('woff'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-400-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-400-italic.woff) format('woff'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-400-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-400-italic.woff) format('woff'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-400-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-400-italic.woff) format('woff'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-600-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-600-normal.woff) format('woff'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-600-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-600-normal.woff) format('woff'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-600-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-600-normal.woff) format('woff'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-600-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-600-normal.woff) format('woff'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-600-normal.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-600-normal.woff) format('woff'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-600-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-ext-600-italic.woff) format('woff'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-600-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-cyrillic-600-italic.woff) format('woff'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-600-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-vietnamese-600-italic.woff) format('woff'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-600-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-ext-600-italic.woff) format('woff'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Spectral'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-600-italic.woff2) format('woff2'), url(https://cdn.jsdelivr.net/npm/@fontsource/spectral@5.3.1/files/spectral-latin-600-italic.woff) format('woff'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; ascent-override: 75%; descent-override: 27%; line-gap-override: 0%; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-ext-400-normal.woff2) format('woff2'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-400-normal.woff2) format('woff2'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-ext-400-normal.woff2) format('woff2'); unicode-range: U+1F00-1FFF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-400-normal.woff2) format('woff2'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-hebrew-400-normal.woff2) format('woff2'); unicode-range: U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-vietnamese-400-normal.woff2) format('woff2'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-ext-400-normal.woff2) format('woff2'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-400-normal.woff2) format('woff2'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-ext-400-italic.woff2) format('woff2'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-400-italic.woff2) format('woff2'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-ext-400-italic.woff2) format('woff2'); unicode-range: U+1F00-1FFF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-400-italic.woff2) format('woff2'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-hebrew-400-italic.woff2) format('woff2'); unicode-range: U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-vietnamese-400-italic.woff2) format('woff2'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-ext-400-italic.woff2) format('woff2'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 400; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-400-italic.woff2) format('woff2'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-ext-600-normal.woff2) format('woff2'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-600-normal.woff2) format('woff2'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-ext-600-normal.woff2) format('woff2'); unicode-range: U+1F00-1FFF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-600-normal.woff2) format('woff2'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-hebrew-600-normal.woff2) format('woff2'); unicode-range: U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-vietnamese-600-normal.woff2) format('woff2'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-ext-600-normal.woff2) format('woff2'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: normal; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-600-normal.woff2) format('woff2'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-ext-600-italic.woff2) format('woff2'); unicode-range: U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-cyrillic-600-italic.woff2) format('woff2'); unicode-range: U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-ext-600-italic.woff2) format('woff2'); unicode-range: U+1F00-1FFF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-greek-600-italic.woff2) format('woff2'); unicode-range: U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-hebrew-600-italic.woff2) format('woff2'); unicode-range: U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-vietnamese-600-italic.woff2) format('woff2'); unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-ext-600-italic.woff2) format('woff2'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
@font-face { font-family: 'SEP Libertinus Serif'; font-style: italic; font-display: block; font-weight: 600; src: url(https://cdn.jsdelivr.net/npm/@fontsource/libertinus-serif@5.3.0/files/libertinus-serif-latin-600-italic.woff2) format('woff2'); unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }`;

    const css = `
        ${FONT_FACES}
        :root {
            --bg: #ffffff; --bg-toc: #f4f4f2; --bg-tooltip: #ffffff; --text: #1b1b1b; --text-secondary: #444;
            --text-muted: #767676; --link: #2557c7; --border: #e6e4df; --shadow: 0 10px 40px rgba(0,0,0,0.12);
            --border-section: color-mix(in srgb, var(--text) 18%, var(--bg));
            --active-bg: color-mix(in srgb, var(--text) 6%, transparent);
            --scrollbar-thumb: color-mix(in srgb, var(--text) 20%, var(--bg));
            --scrollbar-thumb-hover: color-mix(in srgb, var(--text) 34%, var(--bg));
            --ui: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
            --mono: 'JetBrains Mono', Consolas, monospace;
            --fs: 19px; --lh: 1.7;
            --body-font: 'SEP Source Serif 4', Georgia, serif;
            --title-font: 'SEP Source Serif 4', Georgia, serif;
            --print-font: 'SEP Libertinus Serif', 'Libertinus Serif', Georgia, serif;
            /* (set as a journal page: Libertinus at 11.5pt, whose letters are small for their size,
               on about 1.33 lines) */
            --print-size: 11.5pt; --print-lh: 1.33;
            --align: justify; --hyph: auto;
            /* Geometry: contents, text and (optional) margin notes form one block,
               and the block is centred, so the spare width is shared equally
               between the two outer margins instead of piling up on the right. */
            --pad: 28px;                          /* right end of header and sticky bar */
            --pad-base: clamp(16px, 2.4vw, 48px); /* smallest outer margin */
            --toc-w: 196px;
            --gap: 36px;
            --text-max: 940px;                    /* set from the Width setting */
            --gap-n: 32px;
            /* Margin notes take whatever the text column leaves, within 170-240px. */
            --note-w: clamp(170px, calc(100vw - 16px - 2 * var(--pad-base) - var(--toc-sum) - var(--text-max) - var(--gap-n)), 240px);
            --toc-sum: calc(var(--toc-w) + var(--gap));
            --notes-sum: 0px;
            /* The header and sticky bar run the full width, with the same margin at both ends. */
            --head-l: var(--pad);
            /* Share of the spare width (once the text is at its cap) that goes to the
               left margin; the rest goes right, as on Wikipedia. */
            --left-share-base: 0.15;
            --left-share: var(--left-share-base);
            --pad-min: var(--pad-base);
            --block-w: calc(var(--toc-sum) + var(--text-max) + var(--notes-sum));
            --block-l: max(var(--pad-min), calc(var(--pad-min) + (100% - 2 * var(--pad-min) - var(--block-w)) * var(--left-share)));
            --text-col: minmax(0, var(--text-max));
            --measure: var(--text-max);
            --header-h: 56px;
            color-scheme: light;
        }
        /* With notes in the margin, the notes column joins the block. */
        :root.sep-right-on { --notes-sum: calc(var(--gap-n) + var(--note-w)); }
        /* At Narrow width the spare room is large, and leaning the block far left (as Wikipedia
           does) left a wide empty band on the right. Narrow leans only slightly: about a third of
           the spare room goes left, the rest right. */
        :root.sep-w-narrow { --left-share-base: 0.33; }
        /* With the contents hidden the text centres. */
        :root.sep-toc-hidden { --toc-sum: 0px; --left-share: 0.5; --pad-min: max(var(--pad-base), 74px); }
        ${themeCss}

        ::-webkit-scrollbar { width: 12px; height: 12px; }
        ::-webkit-scrollbar-track { background: var(--bg); }
        ::-webkit-scrollbar-thumb { background: var(--scrollbar-thumb); border-radius: 6px; border: 3px solid var(--bg); }
        ::-webkit-scrollbar-thumb:hover { background: var(--scrollbar-thumb-hover); }
        * { scrollbar-color: var(--scrollbar-thumb) var(--bg); }

        html, body { background: var(--bg) !important; color: var(--text) !important; }
        :root.sep-theme-switching *, :root.sep-theme-switching *::before, :root.sep-theme-switching *::after { transition: none !important; }
        /* Between the first paint and the moment the script has finished building (which on
           long pages can be a few tenths of a second), only the parts the script still changes
           are held back, so nothing visibly jumps or swaps:
           - the header's search field (its placeholder and position change once the tools
             are added),
           - the rows on What's New, Chronological and Archives (rebuilt from SEP's lists). */
        :root:not(.sep-built) #header > #search { visibility: hidden; }
        /* Entries appear in one piece: the header tools, contents column, authors and text all
           together, instead of the text first and the rest a moment later. Moving between
           entries, the browser keeps showing the previous page meanwhile. Never held back for
           more than 1.2s, so a slow page still shows its text as it arrives. */
        :root.sep-entry:not(.sep-built):not(.sep-reveal) body { visibility: hidden; }
        :root.sep-page-archives:not(.sep-built) #content { visibility: hidden; }
        :root.sep-page-list:not(.sep-built) #content > ul > li:not([data-sep-row]) { visibility: hidden; }
        /* Contents page: each letter's list is shown once it has fully arrived and been styled.
           Its two columns balance themselves on the whole list, so showing it while it was still
           arriving made entries (like "animal") jump between columns and change style. */
        :root.sep-page-toc:not(.sep-built) #content > ul:not([data-sep-done]) { visibility: hidden; }

        body { position: relative !important; }
        #container, #content, #article, #article-content, #aueditable, #main-text, #preamble,
        #bibliography, #academic-tools, #other-internet-resources, #related-entries,
        #acknowledgments, #article-copyright { background: var(--bg) !important; box-shadow: none !important; border: none !important; }
        #container { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }

        /* ---------- Icons ---------- */
        .sep-ico { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; display: block; flex: none; }

        /* ---------- Site header: one quiet row ----------
           SEP's style.css sets header padding, a 45px logo, a zero-height search
           wrapper and a button nudged up by -2.5em; all neutralised here. */
        #header-wrapper { background: var(--bg) !important; border-bottom: 1px solid var(--chrome-line, var(--border)) !important; padding: 0 !important; margin: 0 !important; box-shadow: none !important; }
        #header {
            display: flex !important; align-items: center; gap: 8px;
            box-sizing: border-box !important;
            max-width: none !important; height: var(--header-h) !important; min-height: 0 !important;
            margin: 0 !important; padding: 0 var(--pad) 0 var(--head-l) !important;
            background: transparent !important; position: relative;
            font-family: var(--ui);
        }
        #header > #branding, #header > #search, #header > #navigation {
            display: block !important; position: static !important; float: none !important;
            margin: 0 !important; padding: 0 !important; border: none !important;
            width: auto !important; height: auto !important; text-align: left !important; vertical-align: middle !important;
        }
        #header > #branding { order: 1; display: flex !important; align-items: center; gap: 10px; flex: none; background: none !important; }
        #site-logo, #site-title { display: block !important; float: none !important; margin: 0 !important; padding: 0 !important; height: auto !important; width: auto !important; position: static !important; text-align: left !important; font-size: inherit !important; }
        #site-logo img { height: 26px !important; width: auto !important; max-height: none !important; display: block; }
        #site-title a { font-family: var(--ui) !important; font-size: 15.5px !important; font-weight: 600 !important; letter-spacing: 0 !important; color: var(--text) !important; text-decoration: none !important; white-space: nowrap; }
        #site-subtitle { display: none !important; }
        :root[data-sep-theme="dusk"] #site-logo img,
        :root[data-sep-theme="dark"] #site-logo img,
        :root[data-sep-theme="black"] #site-logo img { filter: brightness(1.6) saturate(0.8); }

        /* Logo, then Browse / About / Support SEP, then search on the right next to the tools.
           The contents button only joins the header on small screens, where it opens the drawer. */
        #header > .sep-menu { order: 0; margin-left: -8px; display: none !important; }
        #header > #search {
            order: 3; flex: 0 1 300px; max-width: 300px; margin-left: auto !important;
            transition: max-width .2s ease, flex-basis .2s ease;
        }
        #header > #search:focus-within { flex-basis: 420px; max-width: 420px; }
        #search form#search-form { display: block !important; position: relative !important; float: none !important; width: 100% !important; margin: 0 !important; }
        #search input[type="search"] {
            width: 100% !important; height: 34px !important; box-sizing: border-box !important;
            margin: 0 !important; padding: 0 64px 0 36px !important;
            font: 14px var(--ui) !important; font-weight: 400 !important;
            background: var(--bg-toc) !important; color: var(--text) !important;
            border: 1px solid transparent !important; border-radius: 999px !important; box-shadow: none !important;
            -webkit-appearance: none; appearance: none;
            transition: background-color .15s, border-color .15s, box-shadow .15s;
        }
        #search input[type="search"]::-webkit-search-cancel-button { -webkit-appearance: none; display: none; }
        #search input[type="search"]::placeholder { color: var(--text-muted); }
        /* Selecting across the page shouldn't pick up the field's placeholder or its little
           "/" hint and icons; text you've typed stays selectable. */
        #search .sep-kbd, #search .sep-clear, #search .search-btn-wrapper { -webkit-user-select: none; user-select: none; }
        #search input[type="search"]:placeholder-shown { -webkit-user-select: none; user-select: none; }
        #search input[type="search"]:hover { border-color: var(--border) !important; }
        /* Focus: the field lifts off the page (white, firmer border, a soft shadow and a clear
           ring), so it's obvious at a glance that you're typing in it. */
        :root { --focus-lift: 0 0 0 3px color-mix(in srgb, var(--link) 10%, transparent), 0 4px 16px rgba(0, 0, 0, 0.07); }
        :root[data-sep-theme="dusk"], :root[data-sep-theme="dark"], :root[data-sep-theme="black"] {
            --focus-lift: 0 0 0 3px color-mix(in srgb, var(--link) 18%, transparent), 0 4px 16px rgba(0, 0, 0, 0.4);
        }
        #search input[type="search"]:focus, :root #content #search input[type="search"]:focus {
            background: var(--bg) !important; outline: none;
            border-color: color-mix(in srgb, var(--link) 40%, var(--border)) !important;
            box-shadow: var(--focus-lift) !important;
        }
        #search .search-btn-wrapper { position: absolute !important; left: 4px !important; top: 0 !important; bottom: 0 !important; height: auto !important; display: flex !important; align-items: center; margin: 0 !important; }
        #search .btn.search-btn {
            position: static !important; top: auto !important; margin: 0 !important; padding: 0 !important;
            width: 28px; height: 28px; display: flex !important; align-items: center; justify-content: center;
            border: none !important; background: none !important; box-shadow: none !important; text-shadow: none !important;
            color: var(--text-muted) !important; font-size: 0 !important;
        }
        #search:focus-within .btn.search-btn { color: var(--text) !important; }
        #search .btn.search-btn i { display: none !important; }
        #search .btn.search-btn .sep-ico { width: 16px; height: 16px; }

        /* Shortcut hint and clear button inside the field */
        .sep-kbd {
            position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
            min-width: 18px; height: 20px; padding: 0 5px; box-sizing: border-box;
            display: flex; align-items: center; justify-content: center;
            font: 500 11px/1 var(--ui); color: var(--text-muted);
            border: 1px solid var(--border-section); border-radius: 5px; pointer-events: none;
        }
        #search:focus-within .sep-kbd, #search.sep-has-value .sep-kbd { display: none; }
        .sep-clear {
            position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
            width: 24px; height: 24px; padding: 0; border: none; border-radius: 50%;
            background: none; color: var(--text-muted); cursor: pointer;
            display: none; align-items: center; justify-content: center;
        }
        .sep-clear:hover { color: var(--text); background: var(--active-bg); }
        .sep-clear .sep-ico { width: 14px; height: 14px; }
        #search.sep-has-value .sep-clear { display: flex; }

        /* Suggestions */
        #sep-suggest, .sep-tips-body { overscroll-behavior: contain; }
        #sep-suggest {
            position: absolute; left: 0; right: 0; top: calc(100% + 8px); z-index: 10002;
            display: none; max-height: min(460px, 70vh); overflow-y: auto;
            padding: 6px; box-sizing: border-box;
            background: var(--bg); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow);
            font-family: var(--ui); text-align: left;
        }
        #sep-suggest.open { display: block; }
        .sep-sg-label { padding: 6px 10px 4px; font-size: 11.5px; font-weight: 500; color: var(--text-muted); }
        .sep-sg-item {
            display: block; padding: 7px 10px; border-radius: 9px; cursor: pointer;
            color: var(--text) !important; text-decoration: none !important;
        }
        .sep-sg-item:hover, .sep-sg-item[aria-selected="true"] { background: var(--active-bg); text-decoration: none !important; }
        .sep-sg-item .t { display: block; font-size: 14px; line-height: 1.35; }
        .sep-sg-item .t b { font-weight: 600; }
        .sep-sg-item .a { display: block; margin-top: 1px; font-size: 12px; line-height: 1.35; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .sep-sg-sep { height: 1px; margin: 6px 4px; background: var(--border); }
        .sep-sg-search { display: flex !important; align-items: center; gap: 10px; }
        .sep-sg-search .sep-ico { width: 15px; height: 15px; color: var(--text-muted); flex: none; }
        .sep-sg-search .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .sep-sg-search .sep-kbd-inline { flex: none; font: 500 11px/1 var(--ui); color: var(--text-muted); border: 1px solid var(--border-section); border-radius: 5px; padding: 3px 5px; }
        .sep-sg-note { padding: 8px 10px; font-size: 13px; color: var(--text-muted); }
        .sep-sg-head { display: flex; align-items: baseline; justify-content: space-between; padding-right: 10px; }
        .sep-sg-head .sep-sg-label { padding-right: 0; }
        .sep-sg-tips { font-size: 11.5px; font-weight: 500; color: var(--text-muted) !important; text-decoration: none !important; padding-top: 6px; }
        .sep-sg-tips:hover { color: var(--text) !important; }
        /* Search tips, over the page */
        #sep-tips { position: fixed; inset: 0; z-index: 9600; display: none; align-items: flex-start; justify-content: center;
            padding: 9vh 16px 16px; background: rgba(0, 0, 0, 0.28); }
        #sep-tips.show { display: flex; }
        :root.sep-tips-open { overflow: hidden; scrollbar-gutter: stable; }   /* (the scrollbar's space is kept, so nothing shifts) */
        .sep-tips-card:focus { outline: none; }
        .sep-tips-card { width: min(620px, 100%); max-height: 80vh; display: flex; flex-direction: column; background: var(--bg-tooltip);
            border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow); overflow: hidden; font-family: var(--ui); color: var(--text); }
        .sep-tips-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px 10px 24px; border-bottom: 1px solid var(--border); }
        .sep-tips-head h2 { margin: 0 !important; padding: 0 !important; border: none !important; font: 600 17px/1.3 var(--ui) !important; color: var(--text) !important; }
        .sep-tips-close { background: none; border: none; padding: 6px; border-radius: 8px; color: var(--text-muted); cursor: pointer; display: inline-flex; }
        .sep-tips-close:hover { background: var(--bg-toc); color: var(--text); }
        .sep-tips-body { overflow-y: auto; padding: 6px 24px 20px; font-size: 14.5px; line-height: 1.6; color: var(--text-secondary); }
        .sep-tips-body > p { margin: 10px 0 6px; }
        .sep-tips-body ul { list-style: none; margin: 0; padding: 0; }
        .sep-tips-body li { padding: 12px 0; border-top: 1px solid var(--border); }
        .sep-tips-body li:first-child { border-top: none; }
        .sep-tips-body .cap-label { display: block; font-weight: 600; color: var(--text); margin-bottom: 2px; text-transform: none !important; letter-spacing: 0 !important; font-size: 14.5px !important; }
        .sep-tips-close:focus:not(:focus-visible) { outline: none; box-shadow: none; }
        .sep-tips-body .ex-search { border: none !important; }
        .sep-tips-body .cap-label + br { display: none; }
        .sep-tips-body u { text-decoration: none; font-size: 12.5px; font-weight: 500; color: var(--text-muted); }
        .sep-tips-body .ex-search { font: 13px var(--mono); color: var(--text); background: var(--bg-toc); padding: 1px 6px; border-radius: 5px; white-space: nowrap; }
        .sep-tips-body a { color: var(--link); }

        /* Floating search, opened with "/" or the sticky bar's search button once the header is out of view */
        #sep-search-backdrop { position: fixed; inset: 0; z-index: 100002; background: rgba(0,0,0,0.28); display: none; }
        :root.sep-search-float #sep-search-backdrop { display: block; }
        :root.sep-search-float #header > #search {
            position: fixed !important; top: 76px !important; left: 50% !important; transform: translateX(-50%);
            width: min(600px, calc(100vw - 32px)) !important; max-width: none !important; flex: none !important;
            margin: 0 !important; z-index: 100003; transition: none;
        }
        :root.sep-search-float #search input[type="search"] { height: 46px !important; font-size: 16px !important; padding-left: 42px !important; box-shadow: var(--shadow) !important; }
        :root.sep-search-float #search .search-btn-wrapper { left: 8px !important; }

        #header > #navigation { order: 2; margin-left: 18px !important; flex: none; }
        #navigation i, #footer i { display: none !important; }
        #navigation .navbar, #navigation .navbar-inner, #navigation .container {
            background: none !important; border: none !important; box-shadow: none !important; filter: none !important;
            min-height: 0 !important; padding: 0 !important; margin: 0 !important; width: auto !important;
        }
        #navigation .btn-navbar { display: none !important; }
        #navigation .nav-collapse { height: auto !important; overflow: visible !important; display: block !important; }
        #navigation .nav { display: flex !important; gap: 2px; margin: 0 !important; padding: 0 !important; float: none !important; position: static !important; }
        #navigation .nav > li { float: none !important; margin: 0 !important; position: relative; }
        #navigation .nav > li > a {
            display: block !important; margin: 0 !important;
            font: 14px var(--ui) !important; color: var(--text-secondary) !important;
            padding: 7px 10px !important; border-radius: 8px; text-shadow: none !important; background: none !important;
        }
        #navigation .nav > li > a:hover, #navigation .nav > li.sep-open > a { color: var(--text) !important; background: var(--active-bg) !important; text-decoration: none !important; }
        #navigation .caret { display: none !important; }
        #navigation .dropdown-menu {
            display: none !important; position: absolute !important; float: none !important;
            left: 0 !important; right: auto !important; top: 100% !important; min-width: 200px;
            margin-top: 6px !important; padding: 6px !important;
            background: var(--bg) !important; border: 1px solid var(--border) !important;
            border-radius: 12px !important; box-shadow: var(--shadow) !important; font: 14px var(--ui);
        }
        #navigation li.sep-open > .dropdown-menu { display: block !important; }
        #navigation .dropdown-menu li { display: block !important; float: none !important; }
        #navigation .dropdown-menu::before, #navigation .dropdown-menu::after { display: none !important; }
        /* Items touch each other (no gaps to fall into) and react at once: SEP's own
           stylesheet fades link colours, which made the highlight lag behind the pointer. */
        #navigation .dropdown-menu li { margin: 0 !important; padding: 0 !important; line-height: normal !important; }
        #navigation .dropdown-menu a {
            display: block !important; margin: 0 !important; line-height: 1.4 !important;
            color: var(--text-secondary) !important; padding: 7px 10px !important; border-radius: 7px; background: none !important;
            transition: none !important;
        }
        #navigation .nav > li > a { transition: background-color .12s, color .12s !important; }
        #navigation .dropdown-menu a:hover { color: var(--text) !important; background: var(--active-bg) !important; text-decoration: none !important; }
        /* Menus show hover with a background, never an underline */
        #navigation a, #navigation a:hover { text-decoration: none !important; }
        #header > .sep-tools { order: 4; margin-left: 10px; padding-left: 10px; border-left: 1px solid var(--border); }
        /* Pages whose search lives in the body (the home page): tools still sit at the right end. */
        #header:not(:has(> #search)) > .sep-tools { margin-left: auto; padding-left: 0; border-left: none; }

        /* ---------- Site footer ----------
           The page's content width, centred, with equal margins on both sides. */
        #footer {
            --foot-gap: 40px;
            --foot-w: min(100%, calc(var(--toc-w) + var(--gap) + var(--text-max) + var(--notes-sum)));
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0, calc((var(--foot-w) - 3 * var(--foot-gap)) / 4)));
            justify-content: center;
            column-gap: var(--foot-gap); row-gap: 48px; align-items: start;
            box-sizing: border-box !important; max-width: none !important; width: auto !important;
            margin: 112px 0 0 !important; padding: 64px 48px 56px !important;
            background: var(--bg) !important; border-top: 1px solid var(--border) !important;
            font-family: var(--ui) !important; text-align: left !important; color: var(--text-secondary);
        }
        #footer, #footer * { background-color: transparent !important; box-shadow: none !important; text-shadow: none !important; }
        #footer-menu { display: contents !important; }
        #footer .menu-block, #footer #mirrors, #footer #mirror-info, #footer .btn-group {
            display: block !important; float: none !important; position: static !important;
            width: auto !important; margin: 0 !important; padding: 0 !important; border: none !important; text-align: left !important;
        }
        #footer .listheader { display: block; }
        #footer h4, #footer .listheader { font: 600 13px/1.4 var(--ui) !important; color: var(--text) !important; letter-spacing: 0 !important; text-transform: none !important; margin: 0 0 12px !important; padding: 0 !important; }
        #footer ul { list-style: none !important; margin: 0 !important; padding: 0 !important; }
        #footer li { display: block !important; float: none !important; margin: 0 !important; padding: 0 !important; }
        #footer .menu-block a, #footer .dropdown-menu a {
            display: inline-block !important; padding: 3px 0 !important; margin: 0 !important;
            font: 13.5px/1.5 var(--ui) !important; color: var(--text-secondary) !important; white-space: normal !important;
        }
        #footer .dropdown-menu li + li a { margin-top: 4px !important; }
        #footer a:hover { color: var(--text) !important; text-decoration: none !important; }
        #footer #mirror-info p { font: 13px/1.5 var(--ui) !important; color: var(--text-muted) !important; margin: 0 0 6px !important; }
        #footer .btn-group .btn {
            display: block !important; height: auto !important; width: auto !important;
            padding: 3px 0 !important; margin: 0 !important; border: none !important; border-radius: 0 !important;
            text-align: left !important; font: 13.5px/1.5 var(--ui) !important; color: var(--text-secondary) !important;
        }
        #footer .flag, #footer .caret { display: none !important; }
        #footer .mirror-source { display: block !important; font-size: 12.5px !important; color: var(--text-muted) !important; }
        #footer .btn-group .dropdown-menu {
            display: block !important; position: static !important; float: none !important; min-width: 0 !important;
            margin: 4px 0 0 !important; padding: 0 !important; border: none !important; border-radius: 0 !important;
        }
        #footer #site-credits {
            grid-column: 1 / -1;
            display: flex !important; flex-direction: column; align-items: center; gap: 4px;
            margin: 0 !important; padding: 22px 0 0 !important; width: auto !important;
            border-top: 1px solid var(--border) !important; text-align: center !important;
            font: 12.5px/1.5 var(--ui) !important; color: var(--text-muted) !important;
        }
        #footer #site-credits p { margin: 0 !important; font: inherit !important; color: inherit !important; text-align: center !important; }
        #footer #site-credits a { color: var(--text-secondary) !important; }
        #footer .sep-foot-logo { height: 16px; width: auto; vertical-align: -3px; margin-right: 8px; }
        :root[data-sep-theme="dusk"] #footer .sep-foot-logo, :root[data-sep-theme="dark"] #footer .sep-foot-logo,
        :root[data-sep-theme="black"] #footer .sep-foot-logo { filter: brightness(1.6) saturate(0.8); }
        @media (max-width: 1079px) {
            #footer { --foot-gap: 28px; }
        }
        @media (max-width: 859px) {
            #footer {
                --foot-w: 100%;
                grid-template-columns: repeat(2, minmax(0, 1fr)); justify-content: stretch;
                padding: 44px 16px 32px !important; margin-top: 72px !important;
            }
        }

        :root.sep-entry #article-banner, :root.sep-entry #article-sidebar, :root.sep-entry #toc, :root.sep-entry .scroll-block { display: none !important; }

        /* ---------- Page grid (entries) ---------- */
        :root.sep-entry #content {
            display: grid !important;
            grid-template-areas: "toc text";
            grid-template-columns: var(--toc-w) var(--text-col);
            justify-content: start;
            column-gap: var(--gap);
            box-sizing: border-box !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 36px var(--pad-base) 80px var(--block-l) !important;
            align-items: start;
        }
        :root.sep-right-on #content { grid-template-areas: "toc . text . notes"; grid-template-columns: var(--toc-w) var(--gap) var(--text-col) var(--gap-n) var(--note-w); column-gap: 0; }
        :root.sep-toc-hidden #content { grid-template-areas: "text"; grid-template-columns: var(--text-col); }
        /* Keep room for the slim contents rail in the left margin. */

        :root.sep-toc-hidden.sep-right-on #content { grid-template-areas: "text . notes"; grid-template-columns: var(--text-col) var(--gap-n) var(--note-w); column-gap: 0; }
        :root.sep-entry #article { grid-area: text; width: 100% !important; max-width: none !important; min-width: 0; float: none !important; padding: 0 !important; margin: 0 !important; }
        #article-content { border: none !important; }

        /* ---------- Other SEP pages: one centred column ----------
           These pages keep their own fixed typography; only the background
           colour follows the Appearance setting. */
        :root.sep-site { --site-font: 'SEP Source Serif 4', Georgia, serif; }
        :root.sep-site #content {
            display: block !important; float: none !important; box-sizing: border-box !important;
            width: auto !important; max-width: calc(800px + 2 * var(--pad-base)) !important;
            margin: 0 auto !important; padding: 40px var(--pad-base) 80px !important;
            font-family: var(--site-font) !important; font-size: 17px !important; line-height: 1.65 !important;
        }
        :root.sep-site #aueditable { font-family: var(--site-font) !important; font-size: 17px !important; line-height: 1.65 !important; }
        :root.sep-site #preamble, :root.sep-site #main-text { text-align: left; hyphens: manual; -webkit-hyphens: manual; }
        :root.sep-site #content, :root.sep-site #content p, :root.sep-site #content li, :root.sep-site #content dd,
        :root.sep-site #content dt, :root.sep-site #content td, :root.sep-site #content th, :root.sep-site #content blockquote { color: var(--text) !important; }
        :root.sep-site #content h1 {
            font-family: var(--site-font) !important; font-size: 2em !important; font-weight: 650 !important;
            line-height: 1.15 !important; letter-spacing: -0.015em !important; color: var(--text) !important;
            margin: 0.3em 0 0.9em !important; text-wrap: balance;
        }
        :root.sep-site #content h2 {
            font-family: var(--site-font) !important; font-size: 1.4em !important; font-weight: 600 !important; line-height: 1.25 !important;
            color: var(--text) !important; margin: 2em 0 0.6em !important; padding-bottom: 0.3em !important; border-bottom: 1px solid var(--border) !important;
        }
        :root.sep-site #content h3, :root.sep-site #content h4 {
            font-family: var(--site-font) !important; font-size: 1.12em !important; font-weight: 600 !important; line-height: 1.3 !important;
            color: var(--text) !important; margin: 1.6em 0 0.5em !important;
        }
        :root.sep-site #content ul, :root.sep-site #content ol { padding-left: 1.4em !important; }
        :root.sep-site #content li { margin: 0.15em 0; }
        :root.sep-site #content hr { border: 0 !important; border-top: 1px solid var(--border) !important; margin: 2em 0 !important; }
        :root.sep-site #content img { max-width: 100%; height: auto; }
        :root.sep-site #content table { border-collapse: collapse; max-width: 100%; }
        :root.sep-site #content td, :root.sep-site #content th { border-color: var(--border) !important; padding: 0.35em 0.6em; background: none !important; }
        :root.sep-site #content input[type="text"], :root.sep-site #content input[type="search"], :root.sep-site #content select {
            font: 15px var(--ui) !important; color: var(--text) !important; background: var(--bg-toc) !important;
            border: 1px solid var(--border) !important; border-radius: 8px !important; padding: 6px 10px !important; box-shadow: none !important;
        }
        /* Appearance panel off entries: only the background, in one narrow column */
        :root.sep-site .sep-group[data-entry] { display: none; }
        :root.sep-site #sep-panel { width: 300px; }
        :root.sep-site #sep-panel .sep-panel-cols { grid-template-columns: minmax(0, 1fr); }
        :root.sep-site #sep-panel .sep-panel-col + .sep-panel-col { display: none; }

        /* ---------- Home page ----------
           Three things in the upper third: the SEP figure and name as one lockup,
           the search field, and quiet browse links. Everything else (what the SEP
           is, editors, funders) is fine print at the foot of the first screen. */
        :root.sep-site.sep-page-home #header > #branding { display: none !important; } /* the lockup below carries the name */
        :root.sep-site.sep-page-home #header > #navigation { margin-left: 0 !important; }
        :root.sep-site.sep-page-home #header-wrapper { border-bottom-color: transparent !important; }
        /* Nothing on this page follows the reading settings (typeface, size, line spacing). */
        :root.sep-site.sep-page-home #content {
            display: flex !important; flex-direction: column; align-items: center;
            font-family: var(--ui) !important; font-size: 16px !important; line-height: 1.5 !important;
            max-width: none !important;
            padding: 40px var(--pad-base) 24px !important; box-sizing: border-box !important;
            min-height: calc(100vh - var(--header-h));
        }
        :root.sep-site.sep-page-home #content:not(.sep-home-ready) { visibility: hidden; }
        :root.sep-site.sep-page-home #search, :root.sep-site.sep-page-home #browse, :root.sep-site.sep-page-home #operations, :root.sep-site.sep-page-home #principal-editor, :root.sep-site.sep-page-home #about-links {
            float: none !important; width: auto !important; height: auto !important; min-height: 0 !important;
            margin: 0 !important; padding: 0 !important;
            background: none !important; border: none !important; box-shadow: none !important; text-align: center !important;
        }
        :root.sep-site.sep-page-home #search > h2, :root.sep-site.sep-page-home #browse > h2 {
            position: absolute !important; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);
            white-space: nowrap; margin: 0 !important; padding: 0 !important; border: 0 !important;
        }

        /* Lockup: figure + name on one line */
        :root.sep-site.sep-page-home #sep-home-hero { display: flex; align-items: center; justify-content: center; gap: 12px; width: max-content; max-width: 100%; }
        :root.sep-site.sep-page-home #sep-home-hero .sep-home-logo { height: 50px; width: auto; flex: none; }
        :root[data-sep-theme="dusk"] body.homepage .sep-home-logo, :root[data-sep-theme="dark"] body.homepage .sep-home-logo,
        :root[data-sep-theme="black"] body.homepage .sep-home-logo { filter: brightness(1.6) saturate(0.8); }
        /* The name is set in a fixed face, whatever reading typeface is chosen. */
        @font-face { font-family: 'SEP Title'; src: url(${TITLE_FONT}) format('woff2'); font-weight: 600; font-style: normal; font-display: block; }
        :root.sep-site.sep-page-home #sep-home-hero h1 {
            font-family: 'SEP Title', 'SEP Source Serif 4', Georgia, serif !important; font-size: clamp(24px, 0.9rem + 2vw, 38px) !important;
            font-weight: 600 !important; line-height: 1.1 !important; letter-spacing: -0.012em !important;
            color: var(--text) !important; margin: 0 !important; padding: 0 !important; border: none !important;
            white-space: nowrap; text-align: left !important;
        }

        /* Search, with Search Tips inside the field */
        /* The search field is exactly as wide as the figure-and-name lockup above it, so their
           edges line up instead of nearly lining up. */
        :root.sep-site.sep-page-home #search { width: min(var(--sep-lockup-w, 600px), 100%) !important; margin-top: 36px !important; }
        :root.sep-site.sep-page-home #search input[type="search"] {
            height: 46px !important; padding: 0 52px 0 46px !important; font-size: 16px !important;
            border-radius: 999px !important;
        }
        :root.sep-site.sep-page-home #search .search-btn-wrapper { left: 12px !important; }
        :root.sep-site.sep-page-home #search .btn.search-btn .sep-ico { width: 17px; height: 17px; }
        :root.sep-site.sep-page-home #search .sep-kbd { right: 15px; }
        :root.sep-site.sep-page-home #search .sep-clear { right: 12px; }
        /* SEP's Search Tips button (it turns into "Search" while typing) gives way to
           a quiet link at the foot of the suggestions. */
        :root.sep-site.sep-page-home #search-switch { display: none !important; }

        /* Browse: quiet links with their icons */
        :root.sep-site.sep-page-home #browse { display: flex !important; flex-wrap: wrap; justify-content: center; gap: 2px 4px; margin-top: 18px !important; }
        :root.sep-site.sep-page-home #browse p { display: contents; }
        :root.sep-site.sep-page-home .sep-chip {
            display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 12px;
            border-radius: 999px; background: none;
            font: 14px var(--ui); color: var(--text-secondary) !important; text-decoration: none !important; white-space: nowrap;
            transition: background-color .15s, color .15s;
        }
        :root.sep-site.sep-page-home .sep-chip:hover { background: var(--bg-toc); color: var(--text) !important; text-decoration: none !important; }
        :root.sep-site.sep-page-home .sep-chip .sep-ico { width: 16px; height: 16px; color: var(--text-muted); }
        :root.sep-site.sep-page-home .sep-chip:hover .sep-ico { color: var(--text-secondary); }

        /* Main group: centred in the space between the header and the fine print */
        :root.sep-site.sep-page-home #sep-home-hero { margin-top: auto !important; }
        :root.sep-site.sep-page-home #browse { margin-bottom: auto !important; }

        /* Fine print: one small centred block at the very bottom of the screen, well away
           from the main group. Each line is narrower than the one above (mission, then the
           editors, then the funders toggle), so the block tapers instead of spreading. */
        :root.sep-site.sep-page-home #sep-home-meta {
            width: 100%; max-width: 900px; box-sizing: border-box;
            margin-top: 56px !important; padding-top: 16px;
            display: flex; flex-direction: column; align-items: center; gap: 6px;
            text-align: center;
        }
        :root.sep-site.sep-page-home #sep-home-meta .sep-home-lead {
            max-width: 720px; margin: 0 0 2px !important; text-align: center !important; text-wrap: balance;
            font: 12.5px/1.6 var(--ui) !important; color: var(--text-muted) !important;
        }
        :root.sep-site.sep-page-home .sep-home-credits { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; }
        :root.sep-site.sep-page-home #sep-home-meta .sep-home-credits p { margin: 0 !important; font: 12.5px/1.6 var(--ui) !important; color: var(--text-muted) !important; text-align: center !important; }
        :root.sep-site.sep-page-home #sep-home-meta .sep-home-credits a { color: var(--text-secondary) !important; }
        :root.sep-site.sep-page-home #operations { position: relative; width: auto !important; margin: 0 !important; text-align: center !important; }
        :root.sep-site.sep-page-home #operations summary {
            display: inline-flex; align-items: center; gap: 4px; cursor: pointer; list-style: none;
            font: 12.5px var(--ui); color: var(--text-muted); padding: 2px 0; border-radius: 6px;
        }
        :root.sep-site.sep-page-home #operations summary::-webkit-details-marker { display: none; }
        :root.sep-site.sep-page-home #operations summary:hover { color: var(--text); }
        :root.sep-site.sep-page-home #operations summary .sep-ico { width: 14px; height: 14px; transition: transform .15s; }
        :root.sep-site.sep-page-home #operations details[open] summary .sep-ico { transform: rotate(180deg); }
        /* The funders list opens underneath, in the page (which grows and scrolls down to it),
           so it never covers the search. */
        :root.sep-site.sep-page-home #operations .sep-home-support {
            width: min(600px, calc(100vw - 32px)); box-sizing: border-box; margin: 12px auto 0; padding: 16px 20px;
            border-radius: 12px; background: var(--bg-toc); text-align: left;
        }
        :root.sep-site.sep-page-home #operations ul { list-style: none !important; padding: 0 !important; margin: 0 0 10px !important; }
        :root.sep-site.sep-page-home #operations li, :root.sep-site.sep-page-home #operations p {
            font: 12.5px/1.6 var(--ui) !important; color: var(--text-secondary) !important; margin: 0 0 6px !important; text-align: left !important;
        }
        :root.sep-site.sep-page-home #operations p { margin: 0 !important; color: var(--text-muted) !important; }
        :root.sep-site.sep-page-home #operations a { color: var(--text) !important; }
        @media (max-width: 859px) {
            :root.sep-site.sep-page-home #content { padding-top: 56px !important; }

            :root.sep-site.sep-page-home #sep-home-hero { flex-direction: column; gap: 14px; }
            :root.sep-site.sep-page-home #search { width: 100% !important; }
            :root.sep-site.sep-page-home #sep-home-hero h1 { white-space: normal; text-align: center !important; text-wrap: balance; }
        }

        /* ---------- Shared pieces of the other pages ---------- */
        :root.sep-site #content > h1, :root.sep-site #toc-wrapper > h1 {
            font: 600 clamp(28px, 1rem + 1.4vw, 36px)/1.15 var(--site-font) !important; letter-spacing: -0.012em !important;
            color: var(--text) !important; margin: 0 0 28px !important; padding: 0 !important; border: none !important; text-align: left !important;
        }
        /* SEP's grey notice boxes: a soft panel when they hold a note, nothing when they wrap a table */
        :root.sep-site #content .notice {
            background: none !important; border: none !important; box-shadow: none !important;
            padding: 0 !important; margin: 0 !important; border-radius: 0 !important;
        }
        :root.sep-site #content .notice:not(:has(table)) {
            background: var(--bg-toc) !important; border-radius: 12px !important; padding: 16px 20px !important; margin: 0 0 28px !important;
            font: 14px/1.6 var(--ui) !important; color: var(--text-secondary) !important;
        }
        :root.sep-site #content .notice:not(:has(table)) strong { color: var(--text); font-weight: 600; }
        /* In-page menus ("Masthead · Information for Authors · ...") as a row of chips */
        :root.sep-site #content ul.jump-menu { display: flex !important; flex-wrap: wrap; gap: 6px; list-style: none !important; padding: 0 !important; margin: 0 0 36px !important; }
        :root.sep-site #content ul.jump-menu li { margin: 0 !important; padding: 0 !important; display: block !important; border: none !important; background: none !important; }
        :root.sep-site #content ul.jump-menu li::before, :root.sep-site #content ul.jump-menu li::after { content: none !important; display: none !important; }
        :root.sep-site #content ul.jump-menu a, :root.sep-site #content .sep-chips a {
            display: inline-flex; align-items: center; height: 32px; padding: 0 13px; border-radius: 999px;
            background: var(--bg-toc); font: 13.5px var(--ui) !important; color: var(--text-secondary) !important;
            text-decoration: none !important; white-space: nowrap; border: 1px solid transparent;
        }
        /* Hover darkens the chip itself rather than drawing an outline */
        :root.sep-site #content ul.jump-menu a:hover, :root.sep-site #content .sep-chips a:hover {
            color: var(--text) !important; background: color-mix(in srgb, var(--text) 8%, var(--bg-toc)); text-decoration: none !important;
        }
        :root.sep-site #content .sep-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 36px; }
        :root.sep-site #content .sep-chips strong { font-weight: inherit; }
        /* Mastheads: role on the left in small type, names on the right */
        :root.sep-site #content table.masthead { width: 100% !important; border-collapse: collapse !important; margin: 0 0 36px !important; }
        :root.sep-site #content table.masthead td {
            padding: 12px 0 !important; border: none !important; border-top: 1px solid var(--border) !important;
            vertical-align: top !important; background: none !important;
        }
        :root.sep-site #content table.masthead td.mast-left {
            width: 30%; padding-right: 24px !important; font: 13.5px/1.6 var(--ui) !important; color: var(--text-muted) !important;
        }
        :root.sep-site #content table.masthead td.mast-right { font: 16px/1.6 var(--site-font) !important; color: var(--text-secondary) !important; }
        :root.sep-site #content table.masthead td.mast-right a { color: var(--text) !important; }
        :root.sep-site #content table.masthead tr.topic td { border-top: none !important; padding: 28px 0 4px !important; }
        :root.sep-site #content table.masthead tr.topic td.mast-left { font: 600 15px/1.4 var(--site-font) !important; color: var(--text) !important; }
        :root.sep-site #content table.masthead tr.nopad td { padding: 8px 0 !important; }
        :root.sep-site #content table.masthead tr.nopad td.mast-left { padding-left: 14px !important; }
        :root.sep-site #content table.masthead tr.topic td.mast-left { padding-left: 0 !important; }
        :root.sep-site #content table.masthead td.mast-left {
            text-align: left !important; text-transform: none !important; letter-spacing: 0 !important; font-variant: normal !important;
        }
        :root.sep-site #content table.masthead tr td.mast-left { padding-right: 28px !important; }
        :root.sep-site #content table.masthead td.mast-right { text-align: left !important; padding-left: 0 !important; }
        :root.sep-site #content .notice > h3:first-child, :root.sep-site #content > h3, :root.sep-site #content > div > h3 {
            font: 600 20px/1.3 var(--site-font) !important; color: var(--text) !important; margin: 36px 0 12px !important; border: none !important;
        }
        :root.sep-site #content .notice > h3:first-child { margin-top: 0 !important; }

        /* ---------- Search results ---------- */
        :root.sep-site.sep-page-search #content > h1.sep-plain-search { position: absolute !important; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); margin: 0 !important; }
        /* Search tips (shown before any search) */
        :root.sep-site.sep-page-search #content .search_results > p { font: 15px/1.6 var(--ui) !important; color: var(--text-secondary) !important; margin: 32px 0 8px !important; }
        :root.sep-site.sep-page-search #content .search_results > ul { list-style: none !important; padding: 0 !important; margin: 0 !important; }
        :root.sep-site.sep-page-search #content .search_results > ul > li {
            padding: 16px 0 !important; margin: 0 !important; border-top: 1px solid var(--border);
            font: 15.5px/1.65 var(--site-font) !important; color: var(--text-secondary) !important;
        }
        :root.sep-site.sep-page-search #content .search_results .cap-label { display: block; font: 600 15px/1.4 var(--ui) !important; color: var(--text) !important; text-transform: none !important; letter-spacing: 0 !important; }
        :root.sep-site.sep-page-search #content .search_results .cap-label + br { display: none; }
        :root.sep-site.sep-page-search #content .search_results u { text-decoration: none; font: 500 13px var(--ui); color: var(--text-muted); }
        :root.sep-site.sep-page-search #content .search_results .ex-search {
            font: 13.5px var(--mono) !important; color: var(--text) !important; background: var(--bg-toc);
            padding: 1px 6px; border-radius: 5px; white-space: nowrap;
        }
        :root.sep-site.sep-page-search .searchpage, :root.sep-site.sep-page-search .searchpage #search, :root.sep-site.sep-page-search .search_results {
            display: block !important; float: none !important; width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important;
            background: none !important; border: none !important; box-shadow: none !important;
        }
        :root.sep-site.sep-page-search .searchpage #search { position: relative !important; }
        /* SEP's typeahead wraps the field in a shrink-to-fit span (and adds a hint field and
           its own dropdown); make the field full width and leave suggestions to ours. */
        :root.sep-site.sep-page-search .searchpage #search-form, :root.sep-site.sep-page-search .searchpage .twitter-typeahead {
            display: block !important; width: 100% !important; max-width: none !important; float: none !important;
        }
        :root.sep-site.sep-page-search .searchpage .tt-hint, :root.sep-site.sep-page-search .searchpage .tt-menu, :root.sep-site.sep-page-search .searchpage .tt-dropdown-menu { display: none !important; }
        :root.sep-site.sep-page-search .searchpage #search input[type="search"] { width: 100% !important; max-width: none !important; position: relative !important; }
        :root.sep-site.sep-page-search .searchpage #search input[type="search"] {
            height: 46px !important; padding: 0 52px 0 46px !important; font-size: 16px !important;
            border-radius: 999px !important; border-color: var(--border) !important;
        }
        :root.sep-site.sep-page-search .searchpage .search-btn-wrapper { left: 12px !important; }
        :root.sep-site.sep-page-search .searchpage .btn.search-btn .sep-ico { width: 17px; height: 17px; }
        :root.sep-site.sep-page-search .searchpage .sep-kbd { right: 15px; }
        :root.sep-site.sep-page-search .searchpage .sep-clear { right: 12px; }
        /* Search pages: one column that the field and the results share exactly, a little
           narrower than other pages so snippet lines stay a comfortable length. SEP's own
           stylesheet narrows the results on their own; undo that so both edges line up. */
        :root.sep-site.sep-page-search #content { max-width: calc(680px + 2 * var(--pad-base)) !important; }
        :root.sep-site.sep-page-search .result_listing, :root.sep-site.sep-page-search .result_listing > div,
        :root.sep-site.sep-page-search .search_total, :root.sep-site.sep-page-search .PagingNav {
            width: auto !important; max-width: none !important; box-sizing: border-box !important;
        }
        :root.sep-site.sep-page-search .search_total { font: 13.5px var(--ui) !important; color: var(--text-muted) !important; margin: 28px 0 0 !important; padding: 0 0 12px !important; }
        :root.sep-site.sep-page-search .result_listing {
            display: flex; flex-direction: column; margin: 0 !important; padding: 20px 0 !important;
            border-top: 1px solid var(--border); background: none !important;
        }
        :root.sep-site.sep-page-search .result_title { order: 1; margin: 0 !important; }
        :root.sep-site.sep-page-search .result_title a { font: 600 20px/1.3 var(--site-font) !important; color: var(--text) !important; }
        :root.sep-site.sep-page-search .result_title a:hover { color: var(--link) !important; text-decoration: none !important; }
        /* The whole title is already semibold, so a matched word there is marked with a soft
           highlighter tint rather than an even heavier weight. */
        :root.sep-site.sep-page-search .result_title b, :root.sep-site.sep-page-search .result_title strong {
            font-weight: inherit !important; border-radius: 4px; padding: 0 3px; margin: 0 -1px;
            background: color-mix(in srgb, var(--link) 13%, transparent);
            -webkit-box-decoration-break: clone; box-decoration-break: clone;
        }
        :root.sep-site.sep-page-search .result_author { order: 2; margin: 3px 0 0 !important; font: 13.5px/1.5 var(--ui) !important; color: var(--text-muted) !important; }
        :root.sep-site.sep-page-search .result_snippet { order: 3; margin: 8px 0 0 !important; font: 15.5px/1.6 var(--site-font) !important; color: var(--text-secondary) !important; }
:root.sep-site.sep-page-search .result_snippet b { font-weight: 600 !important; color: var(--text) !important; }
        .result_snippet .sep-tex { font-style: italic; }
        .result_snippet .sep-tex sub, .result_snippet .sep-tex sup { font-size: 0.72em; line-height: 0; }
        :root.sep-site.sep-page-search .result_url { display: none !important; }
        :root.sep-site.sep-page-search .PagingNav {
            display: flex !important; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px; width: auto !important;
            margin: 12px 0 0 !important; padding-top: 20px; border-top: 1px solid var(--border);
            font: 400 14px var(--ui) !important; color: var(--text-muted) !important;
        }
        :root.sep-site.sep-page-search .PagingNav > a, :root.sep-site.sep-page-search .PagingNav > span {
            /* SEP's own stylesheet gives these fixed widths and padding; reset them so each page
               number is a compact square and the current one's fill hugs its number. */
            display: inline-flex !important; align-items: center; justify-content: center; box-sizing: border-box !important;
            width: auto !important; min-width: 32px !important; height: 32px !important; padding: 0 9px !important; margin: 0 !important;
            float: none !important; border: none !important; box-shadow: none !important; background-image: none !important;
            border-radius: 8px; color: var(--text-secondary) !important; text-decoration: none !important; font-weight: 400 !important;
        }
        :root.sep-site.sep-page-search .PagingNav > a:hover { background: var(--active-bg); color: var(--text) !important; }
        :root.sep-site.sep-page-search .PagingNav > span { background: var(--bg-toc); color: var(--text) !important; font-weight: 600 !important; }

        /* ---------- Table of contents ---------- */
        /* Title block and list share exactly the same box, so their left edges line up. */
        :root.sep-site.sep-page-toc #toc-wrapper, :root.sep-site.sep-page-toc #content {
            box-sizing: border-box !important; width: auto !important; max-width: calc(1040px + 2 * var(--pad-base)) !important;
            margin: 0 auto !important; padding-left: var(--pad-base) !important; padding-right: var(--pad-base) !important;
            float: none !important; position: static !important;
        }
        :root.sep-site.sep-page-toc #toc-wrapper { padding-top: 40px !important; padding-bottom: 0 !important; background: none !important; border: none !important; }
        :root.sep-site.sep-page-toc #toc-wrapper > h1 { margin-bottom: 8px !important; }
        /* SEP's own letter bar, and the spacer its sticky script leaves behind */
        :root.sep-site.sep-page-toc #toc-wrapper .sticky, :root.sep-site.sep-page-toc #toc-wrapper .sticky-wrapper, :root.sep-site.sep-page-toc #toc-nav { display: none !important; }
        :root.sep-site.sep-page-toc #toc-wrapper { height: auto !important; min-height: 0 !important; }
        :root.sep-site.sep-page-toc #toc-wrapper > h1 { padding: 0 !important; }
        :root.sep-site.sep-page-toc #content { padding-top: 0 !important; }
        :root.sep-site.sep-page-toc #sep-toc-bar {
            position: sticky; top: 0; z-index: 60; display: flex; align-items: center; flex-wrap: wrap; gap: 10px 20px;
            margin: 0 calc(-1 * var(--pad-base)) 0; padding: 14px var(--pad-base) 12px;
            background: var(--bg); border-bottom: 1px solid var(--border);
        }
        :root.sep-site.sep-page-toc #sep-toc-filter-wrap { position: relative; flex: 0 1 240px; margin-left: auto; order: 2; }
        :root.sep-site.sep-page-toc #sep-toc-filter-wrap .sep-ico { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); width: 15px; height: 15px; color: var(--text-muted); pointer-events: none; }
        :root.sep-site.sep-page-toc #content #sep-toc-filter {
            width: 100%; height: 34px !important; box-sizing: border-box; padding: 0 12px 0 34px !important; margin: 0;
            font: 14px var(--ui) !important; color: var(--text) !important; background: var(--bg-toc) !important;
            border: 1px solid transparent !important; border-radius: 999px !important; outline: none; -webkit-appearance: none; appearance: none;
        }
        :root.sep-site.sep-page-toc #content #sep-toc-filter:focus { background: var(--bg) !important; border-color: color-mix(in srgb, var(--link) 40%, var(--border)) !important; box-shadow: var(--focus-lift) !important; }
        :root.sep-site.sep-page-toc #sep-toc-filter::placeholder { color: var(--text-muted); }
        :root.sep-site.sep-page-toc #sep-letters { display: flex; flex-wrap: wrap; gap: 0; order: 1; margin-left: -8px; }
        :root.sep-site.sep-page-toc #sep-letters a {
            display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 28px; border-radius: 6px;
            font: 500 13px var(--ui); color: var(--text-secondary) !important; text-decoration: none !important;
        }
        :root.sep-site.sep-page-toc #sep-letters a:hover { background: var(--active-bg); color: var(--text) !important; }
        :root.sep-site.sep-page-toc #sep-letters a.is-empty { opacity: 0.3; pointer-events: none; }
        /* Back to top: right after Z, only once the bar has stuck to the top */
        :root.sep-site.sep-page-toc #sep-toc-up {
            order: 1; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px;
            margin-left: -14px; padding: 0; border: none; border-radius: 6px; background: none; cursor: pointer;
            color: var(--text-secondary); opacity: 0; visibility: hidden; transition: opacity .15s, visibility .15s;
        }
        :root.sep-site.sep-page-toc #sep-toc-up .sep-ico { width: 16px; height: 16px; }
        :root.sep-site.sep-page-toc #sep-toc-up:hover { background: var(--active-bg); color: var(--text); }
        :root.sep-site.sep-page-toc #sep-toc-bar.is-stuck #sep-toc-up { opacity: 1; visibility: visible; }
        /* The bar's dividing line only appears once it sticks and text scrolls under it;
           at rest the "A" heading's rule is the only line. */
        :root.sep-site.sep-page-toc #sep-toc-bar { border-bottom-color: transparent !important; transition: border-color .15s; }
        :root.sep-site.sep-page-toc #sep-toc-bar.is-stuck { border-bottom-color: var(--border) !important; }
        @media (max-width: 700px) {
            /* Phones: filter field on top, letters in one row that scrolls sideways */
            :root.sep-site.sep-page-toc #sep-toc-bar { gap: 8px; padding-top: 10px; padding-bottom: 8px; }
            :root.sep-site.sep-page-toc #sep-toc-filter-wrap { order: 0; flex: 1 1 100%; margin-left: 0; }
            :root.sep-site.sep-page-toc #sep-letters {
                order: 1; flex-wrap: nowrap; overflow-x: auto; margin: 0 calc(-1 * var(--pad-base)); padding: 0 var(--pad-base);
                scrollbar-width: none; -webkit-overflow-scrolling: touch;
            }
            :root.sep-site.sep-page-toc #sep-letters::-webkit-scrollbar { display: none; }
            :root.sep-site.sep-page-toc #sep-letters a { flex: none; width: 30px; height: 32px; }
            :root.sep-site.sep-page-toc #sep-toc-up { display: none; } /* phones have the round back-to-top button */
            :root.sep-site.sep-page-archives .sep-ed-year { grid-template-columns: 52px repeat(4, minmax(0, 1fr)); gap: 4px; }
            :root.sep-site.sep-page-archives .sep-ed-list a { padding: 0 4px; font-size: 13.5px !important; }
        }
        :root.sep-site.sep-page-toc #content > hr { display: none !important; }
        /* SEP pads its letter anchors to clear a fixed bar; ours don't need it */
        :root.sep-site.sep-page-toc #content > a[id]:empty {
            display: block !important; height: 0 !important; margin: 0 !important; padding: 0 !important;
            position: static !important; top: auto !important; visibility: visible !important;
            /* The hair of padding stops the heading's top margin from collapsing through this empty
               anchor into the bar's, which put A 8px higher than every other letter. */
            padding-top: 0.05px !important;
            /* A letter link lands with its heading just under the stuck letter bar; the end of the
               previous letter's list sits behind the bar instead of peeking out above. The anchor
               is 40px above its heading (the heading's top margin): bar height − 40px + 20px gap. */
            scroll-margin-top: calc(var(--sep-toc-bar-h, 69px) - 20px);
        }
        @media (max-width: 700px) { :root.sep-site.sep-page-toc { --sep-toc-bar-h: 101px; } }
        :root.sep-site.sep-page-toc #content > h2 {
            font: 600 24px/1.2 var(--site-font) !important; color: var(--text) !important;
            margin: 40px 0 20px !important; padding: 0 0 10px !important; border-bottom: 1px solid var(--border) !important; scroll-margin-top: 72px;
        }
        :root.sep-site.sep-page-toc #content > h2 a[href="#pagetopright"] { display: none !important; }
        :root.sep-site.sep-page-toc #content > ul { list-style: none !important; padding: 0 !important; margin: 0 !important; columns: 2 340px; column-gap: 48px; }
        :root.sep-site.sep-page-toc #content > ul > li { break-inside: avoid; margin: 0 0 9px !important; }
        :root.sep-site.sep-page-toc #content li { list-style: none !important; font: 13.5px/1.45 var(--ui) !important; color: var(--text-muted) !important; }
        :root.sep-site.sep-page-toc #content li > a { color: var(--link) !important; }
        :root.sep-site.sep-page-toc #content li > a:has(> strong) { color: var(--text) !important; }
        :root.sep-site.sep-page-toc #content li > a:has(> strong):hover { color: var(--link) !important; text-decoration: none !important; }
        :root.sep-site.sep-page-toc #content li > a > strong { font: 600 16px/1.35 var(--site-font); }
        :root.sep-site.sep-page-toc #content li ul { padding: 2px 0 0 12px !important; margin: 4px 0 0 2px !important; border-left: 1px solid var(--border); }
        :root.sep-site.sep-page-toc #content li li { margin: 0 0 3px !important; }
        :root.sep-site.sep-page-toc #content li li > a > strong { font-size: 15px; }
        /* Group headings ("animal", "Averroes — see Ibn Rushd", "Beardsley, Monroe C."): a name
           with entries under it but no entry of its own. The name is set as a label in the
           interface face, so it can't be mistaken for an entry title (serif, clickable). */
        :root.sep-site.sep-page-toc #content .sep-toc-group {
            font: 600 14px/1.4 var(--ui); color: var(--text-secondary); letter-spacing: 0.005em;
        }
        :root.sep-site.sep-page-toc #content > ul > li > ul > li { font: 13.5px/1.45 var(--ui) !important; color: var(--text-muted) !important; }
        :root.sep-site.sep-page-toc #content > h3 { font: 14px var(--ui) !important; margin: 48px 0 0 !important; }
        :root.sep-site.sep-page-toc #sep-toc-empty { margin: 40px 0; font: 15px var(--ui); color: var(--text-muted); }

        /* ---------- Lists of entries: What's New, Chronological ---------- */
        :root.sep-site.sep-page-list #content > h3 { font: 15px/1.5 var(--ui) !important; color: var(--text-secondary) !important; margin: -12px 0 6px !important; }
        :root.sep-site.sep-page-list #content > h3:last-child { margin: 36px 0 0 !important; font-size: 14px !important; }
        :root.sep-site.sep-page-list #content > p { font: 13px/1.5 var(--ui) !important; color: var(--text-muted) !important; margin: 0 0 2px !important; }
        :root.sep-site.sep-page-list #content > p em { font-style: normal; }
        :root.sep-site.sep-page-list #content ul.sep-rows { list-style: none !important; padding: 0 !important; margin: 24px 0 0 !important; border-top: 1px solid var(--border); }
        /* Each row is one target: the title link stretches over the whole row, and the row
           lights up as a soft card. Its dividing line is drawn inset, so the card can reach
           a little past the text on both sides. */
        :root.sep-site.sep-page-list #content li.sep-row {
            position: relative; display: flex; justify-content: space-between; align-items: baseline; gap: 24px;
            margin: 0 -14px !important; padding: 14px 14px !important; border-radius: 10px; list-style: none !important;
            background: linear-gradient(var(--border), var(--border)) bottom center / calc(100% - 28px) 1px no-repeat;
            transition: background-color .12s;
        }
        :root.sep-site.sep-page-list #content li.sep-row:hover { background: var(--bg-toc); }
        :root.sep-site.sep-page-list #content li.sep-row:has(+ li.sep-row:hover) { background-size: 0 0; }
        :root.sep-site.sep-page-list .sep-row-main > a::after { content: ""; position: absolute; inset: 0; border-radius: 10px; }
        :root.sep-site.sep-page-list .sep-row-main .small a { position: relative; z-index: 1; }
        :root.sep-site.sep-page-list .sep-row-main { min-width: 0; }
        :root.sep-site.sep-page-list .sep-row-main > a { font: 600 17px/1.35 var(--site-font) !important; color: var(--text) !important; }
        :root.sep-site.sep-page-list .sep-row-main > a:hover { text-decoration: none !important; }
        :root.sep-site.sep-page-list .sep-row-main > a strong { font-weight: inherit; }
        :root.sep-site.sep-page-list .sep-row-authors { display: block; margin-top: 2px; font: 13.5px/1.5 var(--ui); color: var(--text-muted); }
        :root.sep-site.sep-page-list .sep-row-main .small { margin-top: 3px; font: 12.5px/1.5 var(--ui) !important; color: var(--text-muted) !important; }
        :root.sep-site.sep-page-list .sep-row-meta {
            flex: none; display: flex; align-items: baseline; gap: 10px; white-space: nowrap;
            font: 13px var(--ui); color: var(--text-muted); font-variant-numeric: tabular-nums;
        }
        /* Both labels are translucent tints, so they read the same on the page and on a hovered row */
        :root.sep-site.sep-page-list .sep-tag { font: 600 11px/1 var(--ui); padding: 4px 8px; border-radius: 999px; background: color-mix(in srgb, var(--text) 8%, transparent); color: var(--text-secondary); }
        :root.sep-site.sep-page-list .sep-tag-new { background: color-mix(in srgb, var(--link) 14%, transparent); color: var(--link); }
        @media (max-width: 600px) {
            :root.sep-site.sep-page-list #content li.sep-row { flex-direction: column; gap: 4px; }
        }

        /* ---------- Archives: editions grouped by year ---------- */
        :root.sep-site.sep-page-archives #sep-editions { border-top: 1px solid var(--border); margin-top: 8px; }
        :root.sep-site.sep-page-archives .sep-ed-year {
            display: grid; grid-template-columns: 96px repeat(4, minmax(0, 1fr)); align-items: center; gap: 6px;
            padding: 6px 0; border-bottom: 1px solid var(--border);
        }
        :root.sep-site.sep-page-archives .sep-ed-year > span { font: 600 17px var(--site-font); color: var(--text); font-variant-numeric: lining-nums; }
        :root.sep-site.sep-page-archives .sep-ed-list { display: contents; }
        :root.sep-site.sep-page-archives .sep-ed-list a[data-season="winter"] { grid-column: 2; }
        :root.sep-site.sep-page-archives .sep-ed-list a[data-season="fall"] { grid-column: 3; }
        :root.sep-site.sep-page-archives .sep-ed-list a[data-season="summer"] { grid-column: 4; }
        :root.sep-site.sep-page-archives .sep-ed-list a[data-season="spring"] { grid-column: 5; }
        :root.sep-site.sep-page-archives .sep-ed-year > span { grid-column: 1; grid-row: 1; }
        /* Each edition fills its whole cell, so the target is the column, not just the word */
        :root.sep-site.sep-page-archives .sep-ed-list a {
            grid-row: 1; justify-self: stretch;
            display: flex; align-items: center; justify-content: center; height: 38px; padding: 0 8px; border-radius: 8px;
            font: 14px var(--ui) !important; color: var(--text-secondary) !important; text-decoration: none !important;
        }
        :root.sep-site.sep-page-archives .sep-ed-list a:hover { background: var(--bg-toc); color: var(--text) !important; }

        /* ---------- Tools (header and sticky bar) ---------- */
        .sep-tools { display: flex; align-items: center; gap: 2px; flex: none; }
        .sep-tool {
            width: 34px; height: 34px; padding: 0;
            display: inline-flex; align-items: center; justify-content: center;
            border: none; border-radius: 8px; background: none;
            color: var(--text-secondary); font: 15px var(--ui); line-height: 1; cursor: pointer;
        }
        .sep-tool:hover { background: var(--active-bg); color: var(--text); }
        .sep-tool[aria-expanded="true"] { background: var(--active-bg); color: var(--text); }
        /* Contents toggles: no "pressed" background while the contents are open. */
        .sep-tool.sep-toc-toggle[aria-expanded="true"] { background: none; color: var(--text-secondary); }
        .sep-tool.sep-toc-toggle:hover { background: var(--active-bg); color: var(--text); }
        .sep-ico-fill { fill: currentColor; stroke: none; }
        .sep-tool .sep-ico-glyph { width: auto; height: 11px; }
        .sep-menu { display: none; }
        :root.sep-entry .sep-menu { display: inline-flex; }

        #sep-sticky {
            position: fixed; top: 0; left: 0; right: 0; z-index: 9500;
            background: var(--bg);
            border-bottom: 1px solid var(--chrome-line, var(--border));
            transform: translateY(-101%); transition: transform .2s ease;
        }
        :root.sep-stuck #sep-sticky { transform: none; }
        .sep-sticky-inner { box-sizing: border-box; margin: 0; padding: 0 var(--pad) 0 var(--head-l); height: 48px; display: flex; align-items: center; gap: 8px; }
        .sep-sticky-inner > .sep-menu { margin-left: -8px; }
        /* Pull the last button out (the quote glyph is narrow, so by 10px) to match the first, so the
           icons (not the invisible button boxes) sit the same distance from both edges. */
        @media (min-width: 860px) {
            #header > .sep-tools, .sep-sticky-inner > .sep-tools { margin-right: -10px; }
        }
        .sep-sticky-title { flex: 1; min-width: 0; font-family: var(--ui); font-size: 15px; font-weight: 500; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }

        /* ---------- Contents: a thin rail ---------- */
        #sep-side {
            grid-area: toc;
            margin-top: var(--toc-offset, 0px);
            position: sticky; top: 28px;
            max-height: calc(100vh - 56px);
            display: flex; flex-direction: column; min-width: 0;
            font-family: var(--ui);
            transition: top .2s;
        }
        :root.sep-stuck #sep-side { top: 76px; max-height: calc(100vh - 100px); }
        /* Hidden: a slim rail keeps just the toggle, sticky, left of the text. */
        :root.sep-toc-hidden #sep-side { grid-area: text; justify-self: start; width: 34px; margin-left: -58px; }
        :root.sep-toc-hidden #sep-toc { display: none; }
        #sep-toc-open { display: none; }
        :root.sep-toc-hidden #sep-toc-open { display: inline-flex; }
        :root.sep-stuck.sep-toc-hidden #sep-side { visibility: hidden; } /* the sticky bar has one */
        /* Extra 32px on the left (pulled back with a negative margin) holds the guide line
           and the collapse arrows outside the text column, without being clipped. */
        #sep-toc { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; font-size: 14px; padding: 2px 6px 32px 32px; margin-left: -32px; scrollbar-width: thin; }
        /* "Contents" as a heading: a little larger than the links, with space before the list
           (no rule under it, so it doesn't compete with the guide line) */
        #sep-toc-head {
            display: flex; align-items: center; justify-content: space-between;
            margin: 0 0 16px; padding: 0;
        }
        #sep-toc-head span { font-weight: 600; font-size: 14.5px; color: var(--text); letter-spacing: -0.005em; }
        #sep-toc-head .sep-tool { width: 28px; height: 28px; margin: -6px -4px -6px 0; color: var(--text-muted); }
        #sep-toc-head .sep-tool .sep-ico { width: 16px; height: 16px; }
        #sep-toc-head .sep-tool:hover { color: var(--text); }
        /* Once the sticky bar is showing, its button does this job; one is enough. */
        #sep-toc-head .sep-tool { transition: opacity .15s, visibility .15s; }
        :root.sep-stuck #sep-toc-head .sep-tool { opacity: 0; visibility: hidden; }
        .sep-textbtn { background: none; border: none; padding: 2px 4px; font: inherit; font-size: 12.5px; color: var(--text-muted); cursor: pointer; border-radius: 4px; }
        .sep-textbtn:hover { color: var(--text); }
        /* Shortcuts sits at the far right, exactly where Back appears in the shortcuts view, so
           going there and back is one spot; Reset is a small rewind icon beside it, out of that path. */
        .sep-panel-tools { display: inline-flex; align-items: center; gap: 6px; }
        .sep-iconbtn { display: inline-flex; align-items: center; justify-content: center; padding: 3px; }
        .sep-iconbtn .sep-ico { width: 14px; height: 14px; }
        .sep-iconbtn:hover { background: var(--bg-toc); }
        #sep-toc ul { list-style: none !important; margin: 0 !important; padding: 0 !important; }
        #sep-toc li { margin: 0 !important; }
        /* The guide line sits in the margin, so the entries line up with "Contents". */
        /* The guide line sits in the margin, so the entries line up with "Contents". */
        #sep-toc > ul { border-left: 1px solid var(--border); margin-left: -14px !important; }
        #sep-toc .sep-toc-row { display: flex; align-items: flex-start; position: relative; }
        #sep-toc a {
            flex: 1; display: block; margin-left: -1px;
            padding: 3px 6px 3px 14px; line-height: 1.4;
            color: var(--text-secondary) !important; text-decoration: none !important;
            border-left: 2px solid transparent;
        }
        #sep-toc a:hover { color: var(--text) !important; }
        #sep-toc a.active { color: var(--text) !important; border-left-color: var(--text) !important; font-weight: 600; }
        #sep-toc a.active-ancestor { color: var(--text) !important; }
        #sep-toc .toc-sub a { padding-left: 26px; font-size: 13.5px; color: var(--text-muted) !important; }
        #sep-toc .toc-sub a:hover, #sep-toc .toc-sub a.active { color: var(--text) !important; }
        #sep-toc li.collapsed > .toc-sub { display: none; }
        .sep-toc-caret { position: absolute; left: -18px; top: 1px; width: 16px; height: 20px; padding: 0; background: none; border: none; color: var(--text-muted); cursor: pointer; border-radius: 5px; display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity .15s, transform .15s; }
        .sep-toc-caret .sep-ico { width: 14px; height: 14px; }
        .sep-toc-row:hover .sep-toc-caret, .sep-toc-caret:focus-visible, li.collapsed > .sep-toc-row .sep-toc-caret { opacity: 1; }
        .sep-toc-caret:hover { color: var(--text); background: var(--active-bg); }
        li.collapsed > .sep-toc-row .sep-toc-caret { transform: rotate(-90deg); }
        #sep-toc .toc-label { font-size: 13px; font-weight: 600; color: var(--text); margin: 22px 0 8px; }
        #sep-toc li.toc-endmatter-first { margin-top: 10px !important; }
        #sep-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.3); z-index: 100001; display: none; }

        /* ---------- Appearance panel ---------- */
        #sep-panel {
            display: none;
            position: fixed; width: 600px; max-width: calc(100vw - 24px); box-sizing: border-box; z-index: 10001;
            max-height: calc(100vh - 80px); overflow-y: auto;
            font-family: var(--ui); font-size: 12.5px; color: var(--text-secondary);
            background: var(--bg); border: 1px solid var(--border); border-radius: 14px;
            box-shadow: var(--shadow);
            padding: 14px 16px 16px;
        }
        #sep-panel.open { display: block; }
        .sep-panel-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px; }
        /* Two columns, so the whole panel fits without scrolling */
        .sep-panel-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 28px; }
        @media (max-width: 640px) { .sep-panel-cols { grid-template-columns: minmax(0, 1fr); } }
        .sep-panel-head strong { font-size: 13.5px; color: var(--text); font-weight: 600; }
        .sep-group { padding-top: 14px; }
        .sep-group-label { display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 500; color: var(--text-muted); margin-bottom: 7px; }
        .sep-group-label output { font-variant-numeric: tabular-nums; }
        .sep-seg { display: flex; gap: 2px; padding: 2px; background: var(--bg-toc); border-radius: 9px; }
        .sep-seg button {
            flex: 1 1 0; min-width: 0; padding: 6px 4px;
            background: transparent; color: var(--text-secondary);
            border: none; border-radius: 7px;
            font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap;
        }
        .sep-seg button:hover { color: var(--text); }
        .sep-seg button.active { background: var(--seg-active, var(--bg)); color: var(--text); box-shadow: var(--seg-shadow); font-weight: 500; }
        .sep-seg.sep-fonts { display: grid; grid-template-columns: 1fr 1fr; }
        .sep-seg.sep-fonts button { padding: 9px 10px; text-align: left; line-height: 1.2; text-box: trim-both cap alphabetic; }
        .sep-seg.sep-swatches { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; background: none; padding: 0; }
        .sep-seg.sep-swatches button {
            width: 28px; height: 28px; padding: 0; justify-self: center;
            border-radius: 50%; border: 1px solid color-mix(in srgb, var(--text) 24%, transparent);
            font-family: Georgia, serif; font-size: 12px; line-height: 1;
        }
        .sep-seg.sep-swatches button.active { box-shadow: 0 0 0 2px var(--bg), 0 0 0 3.5px var(--text); font-weight: 400; }
        .sep-swatch-name { font-weight: 400; }
        .sep-range { display: flex; align-items: center; gap: 10px; }
        .sep-range input { flex: 1; accent-color: var(--text); margin: 0; }
        .sep-check { display: flex; align-items: center; gap: 8px; margin-top: 9px; cursor: pointer; font-size: 12px; }
        .sep-check input { accent-color: var(--text); margin: 0; }

        /* ---------- Margin notes (optional) ---------- */
        #sep-margin { display: none; }
        :root.sep-margin-on #sep-margin {
            display: block; grid-area: notes; align-self: stretch; position: relative;
            font-family: var(--ui); font-size: calc(var(--fs) * 0.68); line-height: 1.55; color: var(--text-secondary);
        }
        .sep-mnote { position: absolute; left: 0; right: 0; padding-left: 12px; border-left: 1px solid var(--border); text-align: left; hyphens: auto; -webkit-hyphens: auto; transition: border-color .15s, color .15s; }
        .sep-mnote.active { border-left-color: var(--text); color: var(--text); }
        /* a reader's note: the highlight's colour down its side, in the text colour, and clickable */
        .sep-mnote.sep-mnote-reader { border-left: 2.5px solid var(--sw); padding-left: 11px; color: var(--text); cursor: pointer; white-space: pre-wrap;
            display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
        .sep-mnote.sep-mnote-reader.active, .sep-mnote.sep-mnote-reader:hover { border-left-color: var(--sw); color: var(--text); background: color-mix(in srgb, var(--sw) 10%, transparent); }
        .sep-mnote-num { font-weight: 600; color: var(--text); margin-right: 4px; }
        .sep-mnote.clamped .sep-mnote-body { max-height: 8.5em; overflow: hidden; -webkit-mask-image: linear-gradient(#000 55%, transparent); mask-image: linear-gradient(#000 55%, transparent); }
        .sep-mnote-more { display: none; margin-top: 2px; padding: 0; font-size: 12px; }
        .sep-mnote.clampable .sep-mnote-more { display: inline-block; }
        :root.sep-margin-on sup a.sep-ref-active { background: var(--link) !important; color: var(--bg) !important; }

        /* Notes with more than one paragraph */
        .sep-note-content p, .sep-mnote-body p, #sep-tip-text p { margin: 0 !important; }
        .sep-note-content p + p, .sep-mnote-body p + p, #sep-tip-text p + p { margin-top: 0.5em !important; }
        #sep-tip-text strong + p { margin-top: 4px !important; }
        #sep-tip-text .sep-tip-loading { color: var(--text-muted); }
        #sep-tip.sep-tip-pending { visibility: hidden !important; }
        #sep-scrim { display: none; position: fixed; inset: 0; z-index: 10000; background: rgba(0, 0, 0, 0.32); touch-action: none; }
        #sep-tip .sep-goto { margin-top: 10px; }
        #sep-tip .sep-ref-actions + .sep-goto { margin-top: 6px; padding-top: 0; border-top: none; }
        /* Nothing in the text may make the page wider than the screen (on a phone the whole page
           would then slide sideways): long web addresses break, and wide tables and displayed
           formulas scroll sideways within their own space. */
        #aueditable :is(p, li, dd, dt, div, blockquote, td) { overflow-wrap: break-word; }
        /* (a displayed formula scrolls only when it really is wider than the column, which is
           checked once it's typeset; a scroll box on every formula showed a scrollbar under
           each one, as the numbered ones are a pixel or two wider than their space) */
        @media screen { #aueditable .sep-math-scroll { max-width: 100%; overflow-x: auto; overflow-y: hidden; } }
        @media screen and (max-width: 859px) {   /* (screens only: a printed page is narrow too) */
            /* (and as a last guard, nothing in the article can widen the page on a phone; "clip",
               unlike "hidden", leaves the sticky bars working) */
            body { overflow-x: clip; }
            :is(#container, #article, #aueditable, #main-text, #preamble, #sep-notes) { overflow-x: clip; }
            #aueditable .MathJax_Preview { display: inline-block; max-width: 100%; overflow-x: auto; vertical-align: bottom; }
            #main-text table:not(:is(td, th) table):not(.sep-table-scroll table) { display: block; width: max-content; max-width: 100%; overflow-x: auto; }
            #main-text table.sep-table-center:not(:is(td, th) table) { margin-left: auto !important; margin-right: auto !important; }
        }
        /* SEP colours its maths purple while the older renderer is still working on it (the quick
           first draft it shows before the finished formula). In the text colour instead, the
           draft reads as ordinary maths and the switch to the final version is barely noticed;
           purple also clashes with the coloured and dark backgrounds. */
        .MathJax_Preview, .MathJax_Preview *, .MathJax_PHTML, .MathJax_PHTML * { color: var(--text) !important; }
        /* Figure and table previews: a copy of the figure itself, scaled to the card. */
        #sep-tip.sep-tip-wide { max-width: min(796px, calc(100vw - 24px)); }
        /* (SEP sizes figures as a share of the space around them, 85% or 100%; in a card that would
           stretch the card to its widest, so the copy is sized by its picture instead) */
        #sep-tip .sep-tip-figure { margin: 0 auto !important; padding: 0 !important; border: none !important; text-align: center; font-size: 0.88em; max-height: 70vh; overflow: auto;
            width: auto !important; max-width: 100% !important; display: table; }
        #sep-tip .sep-tip-figure img, #sep-tip .sep-tip-figure svg { max-width: 100% !important; height: auto !important; display: block; margin: 0 auto; }
        #sep-tip:not(.sep-tip-wide) .sep-tip-figure { font-size: 1em; }
        #sep-tip .sep-tip-figure table { margin: 0 auto !important; }
        #sep-tip .sep-tip-figure p { margin: 0.4em 0 0 !important; text-indent: 0 !important; }
        /* (a passage, "Theorem 1 …", reads as text: left-aligned, the card's own size) */
        #sep-tip .sep-tip-passage { display: block; text-align: left; font-size: 1em; max-height: 60vh; }
        #sep-tip .sep-tip-passage > :first-child { margin-top: 0 !important; }
        #sep-tip .sep-tip-passage :is(ol, ul) { margin: 0.4em 0 0 !important; padding-left: 1.4em !important; }
        #sep-tip-text mjx-merror, #sep-tip-text .merror, #sep-tip-text [data-mjx-error] { color: inherit !important; background: none !important; border: none !important; }
        #sep-tip-text > strong { color: var(--text); }

        /* ---------- Title block: a journal article opening ---------- */
        #sep-header { margin: 0.6em 0 2.4em; text-align: center; }
        #sep-print-brand { display: none; }
        .sep-title-row { position: relative; display: flex; justify-content: center; }
        #sep-header h1 {
            font-family: var(--title-font) !important;
            font-size: clamp(1.9em, 1.3em + 1.4vw, 2.6em) !important;
            font-weight: 650 !important;
            line-height: 1.12 !important;
            letter-spacing: -0.015em !important;
            color: var(--text) !important;
            margin: 0 auto 0.5em !important; max-width: 22em;
            text-align: center !important; hyphens: manual !important;
            text-wrap: balance;
        }
        .sep-byline { font-family: var(--title-font); color: var(--text); line-height: 1.4; }
        .sep-byline .authors { font-size: 1em; font-variant-caps: small-caps; letter-spacing: 0.04em; }
        .sep-byline .authors:empty { min-height: 1.4em; }
        /* Author names that link to the author's page: in the name's own colour, rather than
           link blue in the title block, plain at rest; pointed at, a faint underline appears. */
        #sep-header .sep-byline .authors a, .sep-byline .authors a {
            /* (no underline at all at rest, rather than a transparent one: selected text paints its
               underlines in the selection's colour, so a hidden one showed up dark) */
            color: var(--text) !important; text-decoration: none !important; text-decoration-thickness: 1px !important; text-underline-offset: 0.22em;
        }
        :root.sep-sans .sep-byline .authors { font-variant-caps: normal; letter-spacing: 0; font-size: 1em; font-weight: 500; }
        #sep-header .sep-byline .authors a:hover, .sep-byline .authors a:hover { color: var(--text) !important; text-decoration: underline !important; text-decoration-thickness: 1px !important; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent) !important; }
        /* The dates are reference information, not part of the title: small, upright, in the
           interface type, so they sit quietly under the authors instead of competing with them. */
        .sep-byline .dates { margin-top: 0.55em; font: 400 12.5px/1.5 var(--ui); letter-spacing: 0.01em; color: var(--text-muted); }
        .sep-rule { width: 3em; height: 1px; margin: 1.7em auto 0; background: var(--border-section); }
        :root.sep-entry #aueditable > h1:first-of-type, :root.sep-entry #pubinfo { display: none !important; }

        /* ---------- Body text ---------- */
        #aueditable { font-family: var(--body-font) !important; font-size: var(--fs) !important; line-height: var(--lh) !important; color: var(--text) !important; }
        #preamble, #main-text, #sep-notes, #bibliography { text-align: var(--align); hyphens: var(--hyph); -webkit-hyphens: var(--hyph); }
        #preamble p, #main-text p { text-wrap: pretty; }
        #aueditable h2, #aueditable h3, #aueditable h4 { text-align: left; hyphens: manual; scroll-margin-top: 72px; font-family: var(--body-font) !important; color: var(--text) !important; }
        #sep-notes, #bibliography, #academic-tools, #other-internet-resources, #related-entries { scroll-margin-top: 72px; }
        #aueditable h2 { font-size: 1.5em !important; font-weight: 600 !important; margin: 2.4em 0 0.7em !important; padding-bottom: 0.3em !important; border-bottom: 1px solid var(--border) !important; line-height: 1.25 !important; letter-spacing: -0.005em; }
        #aueditable h3 { font-size: 1.18em !important; font-weight: 600 !important; margin: 1.9em 0 0.55em !important; line-height: 1.3 !important; }
        #aueditable h4 { font-size: 1em !important; font-weight: 600 !important; font-style: italic; margin: 1.6em 0 0.5em !important; }
        #aueditable h2 a, #aueditable h3 a { color: inherit !important; text-decoration: none !important; pointer-events: none; }
        .sep-hnum::after { content: "\\a0"; }
        a { color: var(--link) !important; text-decoration: none !important; }
        a:hover { text-decoration: underline !important; text-underline-offset: 3px; }
        :focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
        /* SEP's Bootstrap draws a focus ring on every click (a:focus); keep it for keyboard use only. */
        a:focus:not(:focus-visible), button:focus:not(:focus-visible), input:focus:not(:focus-visible) { outline: none !important; }
        #navigation a:focus-visible { outline: 2px solid var(--link) !important; outline-offset: 1px; }
        sup a { font-family: var(--ui); font-size: 0.66em !important; font-weight: 500; padding: 1px 2px; border-radius: 3px; }
        /* (on a touch screen the small number gets an invisible margin of tap area around it,
           so a fingertip needn't land exactly on it) */
        @media (pointer: coarse) {
            sup a { position: relative; }
            sup a::before { content: ""; position: absolute; inset: -12px -8px; }
        }
        /* (only where there's a real pointer: a touch screen keeps "hover" after a tap, which
           left a tall blue block on the number) */
        @media (hover: hover) { sup a:hover { background: var(--link) !important; color: var(--bg) !important; text-decoration: none !important; } }
        /* Links that open a card on a tap don't flash the browser's tap highlight: the card is
           the response. */
        :is(sup a, .sep-cite, a.sep-secref, a.sep-biblink) { -webkit-tap-highlight-color: transparent; }
        /* Displays (a table or a one-line formula set off on its own) are centred, like
           displayed formulas and tables in print, and have no quotation rule. */
        blockquote.sep-bq-numbered { border-left: none !important; color: var(--text) !important; font-size: 1em; }
        blockquote.sep-bq-numbered table { margin-left: 0 !important; margin-right: auto !important; }
        blockquote.sep-bq-display { border-left: none !important; padding-left: 0 !important; text-align: center !important; }
        #aueditable table + :is(p, div).center + table, #aueditable table + table, #aueditable .figure + .figure { margin-top: 1.6em !important; }
        /* (a caption above its table, "Table 1" then the table, stays close to it) */
        #aueditable :is(p, div).center:not(table + *) + table { margin-top: 0.75em !important; }
        /* (the same when the caption is an old <center> line, and the table sits in its own
           <center> just after it) */
        #aueditable center:not(:has(table, img)) + :is(table, center:has(> table:first-child)) { margin-top: 0 !important; }
        #aueditable center:not(:has(table, img)) + center > table:first-child, #aueditable center:not(:has(table, img)) + table { margin-top: 0.35em !important; }
        #aueditable :is(h3, h4) + center:not(:has(table, img)) { margin-top: 0.9em !important; }
        /* (captions written as the table's own <caption>: the same small gap, above or below) */
        #main-text caption { padding: 0 0 0.6em !important; }
        #main-text caption.capbottom, #main-text table[style*="caption-side: bottom"] caption { padding: 0.6em 0 0 !important; }
        /* Any table in the text has room above and below, so it doesn't run into the paragraphs
           around it, and lines within a cell aren't squeezed together. */
        /* (not for tables inside a quotation or a figure box, which have room of their own) */
        #main-text :is(table, .sep-table-scroll):not(:is(td, th, li, blockquote, .figure) *) { margin-top: 1.4em; margin-bottom: 1.4em; }
        /* (SEP's stylesheet sets cells to "normal" line spacing, tighter than the text) */
        #main-text :is(td, th) { line-height: 1.45 !important; }
        /* A list or paragraph in a cell starts at the cell's top, level with its neighbours. */
        #main-text :is(td, th) > :first-child { margin-top: 0 !important; }
        #aueditable table.sep-grid > * > tr > :is(td, th), #aueditable table.sep-grid > tr > :is(td, th) { padding: 0.35em 0.65em !important; }
        #main-text :is(td, th) > :last-child { margin-bottom: 0 !important; }
        /* (a caption under its table, not touching the table's bottom rule) */
        #aueditable table + :is(p, div).center, #aueditable table + p:has(.figlabel), #aueditable .sep-table-scroll + :is(p, div).center { margin-top: 0.6em !important; }
        /* Captions are centred under (or over) what they caption: SEP marks some as centred
           and leaves others to its own stylesheet, which the justified text would override. */
        #aueditable .figure p:has(.figlabel), #aueditable p:has(> .figlabel:first-child), #aueditable :is(p, div).center, #aueditable p[align="center" i],
        #aueditable .figure > p:only-of-type { text-align: center !important; text-align-last: center !important; text-indent: 0 !important; hyphens: manual !important; }
        /* A figure's caption sits a little apart from the picture above it. */
        #aueditable .figure :is(p, div).center, #aueditable .figure p:has(.figlabel),
        #aueditable :is(img, p.sep-fig-block) + :is(p, div).center, #aueditable blockquote.sep-bq-display :is(p, div):has(.figlabel) { margin-top: 0.8em !important; }
        /* Room after a figure or table (and its caption) before the text carries on. */
        #main-text .figure, #preamble .figure { margin-bottom: 1.6em !important; }
        /* …and before it, even straight after a heading */
        #main-text :is(.figure, p.sep-fig-block, blockquote.sep-bq-display), #main-text table.sep-table-center:not(:is(p, div).center + table, table + table) { margin-top: 1.4em !important; }
        #main-text table.sep-table-center + :is(p, div).center, #main-text table.sep-table-center + p:has(.figlabel) { margin-bottom: 1.6em !important; }
        #main-text table.sep-table-center:not(:has(+ :is(p, div).center)) { margin-bottom: 1.6em !important; }
        #main-text blockquote.sep-bq-display { margin-bottom: 1.6em !important; }
        /* Academic Tools: a plain list of links lined up with its heading, not an indented
           quotation; SEP's small icons beside each line are left out. */
        #academic-tools blockquote { border-left: none !important; padding-left: 0 !important; margin-left: 0 !important; margin-right: 0 !important; color: var(--text) !important; font-size: 1em; }
        #academic-tools table { margin: 0 !important; }
        #academic-tools td:has(> img:only-child), #academic-tools td:has(> a:only-child > img:only-child) { display: none !important; }
        #academic-tools td { padding: 0.15em 0 !important; }
        .sep-table-scroll { overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch; }
        #aueditable p.sep-fig-block { text-align: center !important; text-indent: 0 !important; }
        blockquote.sep-bq-display img { display: inline-block; }
        blockquote.sep-bq-display table, #aueditable table.sep-table-center { margin-left: auto !important; margin-right: auto !important; text-align: left; }
        /* (a caption SEP marks align="left" is centred with its table) */
        blockquote.sep-bq-display :is(div, p, span)[align] { text-align: center !important; }
        /* (a formula display is centred as a block, so a several-line argument keeps its lines
           aligned with each other) */
        blockquote.sep-bq-formula { display: table; margin-left: auto !important; margin-right: auto !important; text-align: left !important; font-size: 1em; color: var(--text) !important; }
        #aueditable table.sep-framed > * > tr > :first-child, #aueditable table.sep-framed > tr > :first-child { padding-left: 0.7em !important; }
        #aueditable table.sep-framed > * > tr > :last-child, #aueditable table.sep-framed > tr > :last-child { padding-right: 0.7em !important; }
        #aueditable table.sep-framed > * > tr:first-child > *, #aueditable table.sep-framed > tr:first-child > * { padding-top: 0.35em !important; }
        #aueditable table.sep-framed > * > tr:last-child > *, #aueditable table.sep-framed > tr:last-child > * { padding-bottom: 0.35em !important; }
        blockquote { margin: 1.4em 0 !important; padding: 0 0 0 1.25em !important; background: none !important; border: none !important; border-left: 2px solid var(--border-section) !important; border-radius: 0 !important; color: var(--text-secondary) !important; font-style: normal; font-size: 0.96em; }

        /* Named anchors (SEP's "<a name>" targets, e.g. on bibliography entries) aren't links. */
        #aueditable a:not([href]), #sep-tip-text a:not([href]) { color: inherit !important; text-decoration: none !important; cursor: inherit; }
        #aueditable .sep-inpage-toc { display: none !important; }
        .sep-cite, a.sep-biblink { color: var(--link) !important; cursor: pointer; text-decoration: underline !important; text-decoration-style: dotted !important; text-decoration-color: color-mix(in srgb, var(--link) 55%, transparent) !important; text-underline-offset: 3px; text-decoration-thickness: 1px; }
        .sep-cite:hover, a.sep-biblink:hover { text-decoration-style: solid !important; text-decoration-color: currentColor !important; }

        #sep-tip { position: absolute; box-sizing: border-box; max-width: min(516px, calc(100vw - 24px)); padding: 14px 18px; background: var(--bg-tooltip); color: var(--text); border-radius: 12px; font-family: var(--ui); font-size: 14px; line-height: 1.6; z-index: 9400; box-shadow: var(--shadow); border: 1px solid var(--border); opacity: 0; visibility: hidden; pointer-events: none; text-align: left; }
        #sep-tip.show { opacity: 1; visibility: visible; pointer-events: auto; }
        #sep-tip-label { font-weight: 500; font-size: 12px; color: var(--text-muted); margin-bottom: 5px; }
        #sep-tip-text { color: var(--text-secondary); max-height: 400px; overflow-y: auto; }
        #sep-tip-text em, #sep-tip-text i { font-style: italic !important; }
        #sep-tip-text strong, #sep-tip-text b { font-weight: bold !important; }
        .sep-tip-entry { padding: 10px 0; border-bottom: 1px solid var(--border); }
        /* Under a reference: where to look it up (link-coloured, like any link), and Copy set
           apart on the right with its icon, since it does something different. */
        .sep-ref-actions {
            display: flex; flex-wrap: wrap; align-items: center; margin-top: 10px;
            font: 500 12.5px/1.5 var(--ui); color: var(--text-muted);
        }
        .sep-ref-actions a, .sep-ref-actions button {
            color: var(--link) !important; text-decoration: none !important; background: none; border: none; padding: 0;
            font: inherit; cursor: pointer;
        }
        .sep-ref-actions a:hover { text-decoration: underline !important; text-underline-offset: 2px; }
        .sep-ref-actions .sep-ref-copy { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; color: var(--text-muted) !important; padding: 2px 8px; border-radius: 6px; }
        .sep-ref-actions .sep-ref-copy:hover { color: var(--text) !important; background: var(--bg-toc); }
        .sep-ref-actions .sep-ref-copy .sep-ico { width: 13px; height: 13px; }
        .sep-ref-actions .sep-ref-copy::before { content: none !important; }
        /* DOIs read like every other link in the list (the URL just above them, say): the
           reference's own typeface and size in link colour, rather than grey code type. */
        #bibliography code, #bibliography tt, #bibliography kbd, #bibliography samp,
        #bibliography a[href*="doi.org"], #bibliography a[href*="doi.org"] * {
            font-family: inherit !important; font-size: inherit !important; letter-spacing: normal !important;
            background: none !important; padding: 0 !important; border: none !important;
        }
        #bibliography a[href*="doi.org"], #bibliography a[href*="doi.org"] * { color: var(--link) !important; }
        #bibliography code, #bibliography tt { color: inherit !important; }
        /* (an inline-block, so a link's hover underline doesn't run under the dot) */
        .sep-ref-actions > * + *::before { content: '·'; display: inline-block; margin: 0 7px; color: var(--text-muted); text-decoration: none; pointer-events: none; }

        #bibliography li > .sep-ref-actions * { text-indent: 0; }
        @media print { .sep-ref-actions { display: none !important; } }
        .sep-tip-entry:last-child { border-bottom: none; padding-bottom: 0; }
        .sep-tip-entry:first-child { padding-top: 0; }

        /* ---------- Notes, bibliography, end matter ---------- */
        #sep-notes { margin-top: 64px; }
        #sep-notes h2, #bibliography h2 { margin-top: 0 !important; }
        .sep-note-item { display: flex; gap: 12px; padding: 0.45em 0 !important; font-size: 0.84em !important; line-height: 1.65 !important; color: var(--text-secondary) !important; }
        .sep-note-num { flex: 0 0 2em; font-family: var(--ui); font-size: 0.9em; font-weight: 600; color: var(--text); text-align: right; padding-top: 0.1em; }
        .sep-note-content { flex: 1; min-width: 0; }
        .sep-note-back { font-family: var(--ui); font-size: 0.85em; margin-left: 6px; opacity: 0.55; }
        #bibliography { margin-top: 64px; }
        #bibliography ul { padding: 0 !important; margin: 0 !important; }
        #bibliography li { padding: 0.4em 0 0.4em 2em !important; margin: 0 !important; font-size: 0.84em !important; line-height: 1.6 !important; list-style: none !important; color: var(--text-secondary) !important; text-indent: -2em; }
        #bibliography li em, #bibliography li i { color: var(--text) !important; font-style: italic !important; }
        #bibliography img { display: none !important; }
        #academic-tools, #other-internet-resources, #related-entries, #acknowledgments { margin-top: 48px; font-size: 0.9em; }
        #academic-tools h2, #other-internet-resources h2, #related-entries h2, #acknowledgments h2 { font-size: 1.25em !important; }
        #academic-tools img { display: none !important; }
        #article-copyright { margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--border) !important; color: var(--text-muted) !important; font-size: 13px !important; font-family: var(--ui) !important; }
        #article-copyright a { color: var(--text-secondary) !important; }

        /* ---------- Modals, progress ---------- */
        /* Figures on dark backgrounds: many SEP diagrams are black lines on a transparent
           image, so they get a white card. Small inline images (symbols) are left alone. */
        :root[data-sep-theme="dusk"] #aueditable img.sep-fig, :root[data-sep-theme="dark"] #aueditable img.sep-fig,
        :root[data-sep-theme="black"] #aueditable img.sep-fig { background: #fff; padding: 8px; border-radius: 6px; box-sizing: content-box; }
        /* Tables, matrices and framed boxes: SEP draws all their rules in black, which vanishes
           on the dark backgrounds and is heavy on the light ones. They take a theme colour
           instead, a softened version of the text colour; shaded cells likewise. */
        :root { --sep-rule: color-mix(in srgb, var(--text) 55%, transparent); }
        #aueditable table, #aueditable tr, #aueditable th, #aueditable td, #aueditable caption,
        #aueditable .rule-below, #aueditable .rule-above, #aueditable .ubar, #aueditable span.obar,
        #aueditable div.frame, #aueditable div.frame-smallpad { border-color: var(--sep-rule) !important; }
        #aueditable table { color: inherit; }
        /* Text in table cells is set ragged-right and unhyphenated: justified across a narrow
           cell it spreads into wide gaps. Cells without SEP padding classes get some breathing
           room between columns (zero-specificity, so SEP's own cellpad-* classes still win). */
        #aueditable table { text-align: left; hyphens: manual; -webkit-hyphens: manual; }
        :where(#aueditable) :where(table:not([cellpadding])) :where(td, th) { padding: 0.3em 1.1em 0.3em 0; vertical-align: top; }
        :where(#aueditable) :where(table:not([cellpadding])) :where(td, th):last-child { padding-right: 0; }
        /* (a grid, where every cell has its own border, gets even room on all sides instead) */
        :where(#aueditable) :where(table[border]:not([border="0"]):not([cellpadding])) :where(td, th) { padding: 0.3em 0.6em; }
        #aueditable .bgltgray { background-color: color-mix(in srgb, var(--text) 10%, transparent) !important; }
        #aueditable .bggray { background-color: color-mix(in srgb, var(--text) 22%, transparent) !important; }
        #aueditable table.striped tbody tr:nth-child(odd) { background-color: color-mix(in srgb, var(--text) 6%, transparent) !important; }
        #aueditable span.note { color: var(--text-muted) !important; }
        @media print {
            :root { --sep-rule: #222; }
            /* (old border="1" tables print as a double-ruled grid; one thin rule per edge instead) */
            #aueditable table { border-collapse: collapse !important; border-spacing: 0 !important; }
            /* (hairlines, lighter inside than around, in keeping with the rest of the page) */
            #aueditable table[border]:not([border="0"]) { border: 0.5pt solid #777 !important; }
            #aueditable table[border]:not([border="0"]) :is(td, th) { border: 0.35pt solid #a6a6a6 !important; }
        }

        /* Keyboard shortcuts card (press ?) */
        #sep-keys-backdrop { position: fixed; inset: 0; z-index: 100004; background: rgba(0,0,0,0.25); display: none; }
        #sep-keys-backdrop.open { display: block; }
        #sep-keys {
            position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 100005;
            width: min(380px, calc(100vw - 32px)); box-sizing: border-box; padding: 16px 18px 12px;
            background: var(--bg); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow);
            font-family: var(--ui); font-size: 13px; color: var(--text-secondary); display: none;
        }
        #sep-keys.open { display: block; }
        #sep-keys .sep-panel-head { margin-bottom: 8px; }
        #sep-panel .sep-panel-keys { display: none; }
        #sep-panel.showing-keys .sep-panel-main { display: none; }
        #sep-panel.showing-keys .sep-panel-keys { display: block; }
        #sep-panel .sep-panel-keys .sep-panel-head { margin-bottom: 8px; }
        #sep-panel .sep-keys-list { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 28px; }
        :root.sep-site #sep-panel .sep-keys-list { grid-template-columns: minmax(0, 1fr); }
        @media (max-width: 640px) { #sep-panel .sep-keys-list { grid-template-columns: minmax(0, 1fr); } }
        .sep-keys-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 6px 0; border-top: 1px solid var(--border); }
        .sep-keys-row span:last-child { display: flex; gap: 4px; flex: none; }
        .sep-keys-row kbd {
            min-width: 22px; height: 22px; padding: 0 6px; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
            font: 500 12px/1 var(--ui); color: var(--text); background: var(--bg-toc); border: 1px solid var(--border); border-radius: 6px;
        }
        #sep-back-top { position: fixed; bottom: 20px; right: 20px; width: 42px; height: 42px; border: 1px solid var(--border); border-radius: 50%; background: var(--bg); color: var(--text); cursor: pointer; display: none; align-items: center; justify-content: center; box-shadow: var(--shadow); z-index: 9999; }
        /* Cite popover: same surface, head and segmented control as the Appearance panel */
        /* Highlights: the colour bar, the card for one highlight, the entry's list, and the bands
           behind formulas and footnote marks in a highlight (colours for the highlights themselves
           are set where the highlights are drawn) */
        #sep-hl-bar, #sep-hl-edit { position: fixed; left: 0; top: 0; will-change: transform; z-index: 10002; display: none; font-family: var(--ui);
            background: var(--bg); border: 1px solid var(--border); border-radius: 999px; box-shadow: 0 6px 22px rgba(0, 0, 0, 0.16), 0 1px 4px rgba(0, 0, 0, 0.10); }
        #sep-hl-bar.show { display: flex; gap: 3px; padding: 3px 8px; }
        #sep-hl-edit { border-radius: 14px; }
        #sep-hl-edit.show { display: block; width: max-content; padding: 3px 8px 6px; }
        .sep-hl-edit-row { display: flex; justify-content: center; gap: 3px; }
        .sep-hl-swatch, .sep-hl-filter { padding: 0; border: none; border-radius: 50%; cursor: pointer; background: transparent; display: inline-grid; place-items: center; }
        .sep-hl-swatch { width: 28px; height: 28px; }
        .sep-hl-filter { width: 20px; height: 20px; }
        :is(.sep-hl-swatch, .sep-hl-filter)::before, :is(.sep-hl-swatch, .sep-hl-filter)::after { content: ""; grid-area: 1 / 1; border-radius: 50%; box-sizing: border-box; }
        .sep-hl-swatch::before { width: 16px; height: 16px; background: var(--sw); }
        .sep-hl-swatch::after { width: 24px; height: 24px; border: 2px solid var(--sw); opacity: 0; }
        .sep-hl-filter::before { width: 10px; height: 10px; background: var(--sw); }
        .sep-hl-filter::after { width: 16px; height: 16px; border: 1.5px solid var(--sw); opacity: 0; }
        :is(.sep-hl-swatch, .sep-hl-filter):is(:hover, .on)::after { opacity: 1; }
        .sep-hl-swatch:focus-visible { outline: 2px solid var(--link); }
        /* (the note in a soft grey box: the highlight is selected and Delete removes it; a plain field
           while writing) */
        #sep-hl-edit textarea, #sep-hl-edit textarea:focus { display: block; width: 100%; min-width: 0; box-sizing: border-box; margin: 6px 0 4px; padding: 8px 10px;
            font: 13.5px/1.45 var(--ui); color: var(--text) !important; background: var(--bg-toc) !important; border: none !important; border-radius: 8px !important;
            resize: none; outline: none !important; box-shadow: none !important; }
        #sep-hl-edit textarea:is(:focus, :placeholder-shown) { background: transparent !important; }
        #sep-hl-edit textarea::placeholder { color: var(--text-muted); }
        .sep-hl-hint { margin: 2px; font-size: 12px; color: var(--text-muted); }
        #sep-hl-list { display: none; position: fixed; width: 360px; z-index: 10001; max-height: calc(100vh - 80px); overflow-y: auto; box-sizing: border-box;
            font: 13px var(--ui); color: var(--text-secondary); background: var(--bg); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow); padding: 14px 16px 10px; }
        #sep-hl-list.open { display: block; }
        .sep-hl-list-head { align-items: center; gap: 8px; margin-bottom: 4px; }
        .sep-hl-list-head strong { margin-right: auto; }
        .sep-hl-count { font-weight: 500; color: var(--text-muted); margin-left: 4px; }
        .sep-hl-filters { display: inline-flex; gap: 2px; }
        .sep-hl-icon { width: 26px; height: 26px; padding: 0; border: none; border-radius: 6px; background: none; color: var(--text-muted); cursor: pointer; display: inline-grid; place-items: center; }
        .sep-hl-icon:hover { color: var(--text); background: var(--bg-toc); }
        .sep-hl-icon .sep-ico { width: 15px; height: 15px; }
        .sep-hl-section { margin: 12px 0 3px; font-size: 11.5px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .sep-hl-item { padding: 5px 8px; margin: 0 -8px; border-radius: 8px; cursor: pointer; }
        .sep-hl-item:hover { background: var(--bg-toc); }
        .sep-hl-item.gone { cursor: default; }
        .sep-hl-quote, .sep-hl-note { line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .sep-hl-quote { font-size: 13.5px; color: var(--text); border-left: 2.5px solid var(--sw); padding-left: 10px; }
        .sep-hl-item.gone .sep-hl-quote { color: var(--text-muted); border-left-color: color-mix(in srgb, var(--sw) 40%, transparent); }
        .sep-hl-note, .sep-hl-status { margin-top: 3px; padding-left: 12.5px; }
        .sep-hl-note { white-space: pre-wrap; }
        .sep-hl-status { display: block; font-size: 12px; color: var(--text-muted); }
        .sep-tool[hidden] { display: none !important; }
        /* (a folded corner on a highlight that has a note) */
        .sep-hl-markhost { position: relative; }
        .sep-hl-notemark { position: absolute; z-index: 1; pointer-events: none; width: 0; height: 0; margin: -2px 0 0 -2px; border-style: solid; border-width: 11px 11px 0 0;
            border-color: color-mix(in srgb, var(--sw) 55%, var(--text)) transparent transparent transparent; border-radius: 2px 0 0 0; }
        @media print { .sep-hl-notemark { display: none; } }
        .sep-tool[data-act="highlights"][aria-expanded="true"] { background: var(--active-bg); color: var(--text); }
        /* (the band behind a formula or mark: a layer of its own, so it can be the line's height even
           when the formula is shorter (α) or taller; it reaches into a space beside it, never over a
           letter or comma) */
        #aueditable .sep-hl-math { --hlc: color-mix(in srgb, var(--sw) 42%, var(--bg)); position: relative; isolation: isolate;
            padding-left: var(--pl, 0px) !important; margin-left: calc(-1 * var(--pl, 0px)) !important;
            padding-right: var(--pr, 0px) !important; margin-right: calc(-1 * var(--pr, 0px)) !important; }
        #aueditable .sep-hl-math.sep-hl-math-sel { --hlc: color-mix(in srgb, var(--sw) 55%, var(--bg)); }
        #aueditable .sep-hl-math::before { content: ""; position: absolute; left: 0; right: 0; z-index: -1; pointer-events: none;
            top: var(--bt, calc(50% - 0.6em)); height: var(--bh, 1.2em); background: var(--hlc); }
        #aueditable .sep-hl-math-block { padding: 0 !important; margin-left: 0 !important; margin-right: 0 !important; }
        #aueditable .sep-hl-math-block::before { left: var(--bl, 0px); right: auto; width: var(--bw, 100%); border-radius: 3px; }
        #aueditable .sep-hl-math-label { display: inline-block; padding: 0 0.15em !important; margin: 0 -0.15em !important; }
        #aueditable .sep-hl-math-label::before { top: 0; height: 100%; border-radius: 3px; }
        #aueditable :is(.MathJax_CHTML, .mjx-chtml, mjx-container):focus:not(:focus-visible) { outline: none !important; }
        @media print { #sep-hl-bar, #sep-hl-edit, #sep-hl-list { display: none !important; } #aueditable .sep-hl-math::before { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        #sep-cite {
            display: none; position: fixed; width: 420px; z-index: 10001;
            max-height: calc(100vh - 80px); overflow-y: auto; box-sizing: border-box;
            font-family: var(--ui); font-size: 13px; color: var(--text-secondary);
            background: var(--bg); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow);
            padding: 14px 16px;
        }
        #sep-cite.open { display: block; }
        #sep-cite .sep-cite-formats { margin: 10px 0 12px; }
        .sep-cite-out {
            font-family: var(--body-font); font-size: 14.5px; line-height: 1.55; color: var(--text);
            background: var(--bg-toc); border-radius: 10px; padding: 12px 14px;
            user-select: text; overflow-wrap: anywhere; outline: none;
        }
        .sep-cite-out i { font-style: italic; }
        .sep-cite-out.sep-cite-mono { font-family: var(--mono); font-size: 11.5px; line-height: 1.55; white-space: pre-wrap; }
        .sep-cite-out.sep-cite-wait { font-family: var(--ui); font-size: 13px; color: var(--text-muted); }
        .sep-cite-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 10px; }
        .sep-cite-note { font-size: 12px; line-height: 1.4; color: var(--text-muted); }
        .sep-copy {
            flex: none; display: inline-flex; align-items: center; gap: 6px;
            height: 30px; padding: 0 12px; border-radius: 8px;
            border: 1px solid var(--border); background: var(--bg); color: var(--text);
            font: 500 13px var(--ui); cursor: pointer; transition: color .15s, border-color .15s;
        }
        .sep-copy:hover { background: var(--active-bg); }
        .sep-copy:disabled { opacity: 0.45; cursor: default; }
        .sep-copy.done { color: var(--link); border-color: color-mix(in srgb, var(--link) 40%, var(--border)); }
        .sep-copy .sep-ico { width: 14px; height: 14px; }
        .sep-tool[data-act="cite"][aria-expanded="true"] { background: var(--active-bg); color: var(--text); }
        #sep-progress { position: fixed; top: 0; left: 0; height: 2px; background: var(--link); opacity: 0.7; z-index: 99999; width: 100%; transform: scaleX(0); transform-origin: 0 50%; will-change: transform; pointer-events: none; }

        /* In-page jumps are animated by glideTo(), which is quicker than the browser's own
           smooth scrolling. */
        html { scroll-behavior: auto !important; }
        @media (prefers-reduced-motion: reduce) {
            html { scroll-behavior: auto; }
            #sep-sticky, #sep-side, #sep-toc, .sep-toc-caret { transition: none !important; }
        }

        /* ---------- Medium screens: drop the nav links before anything else ---------- */
        @media (max-width: 1079px) {
            #header > #navigation { display: none !important; }
            #header > #search { margin-left: auto !important; }
            :root { --toc-w: 180px; --gap: 32px; }
        }

        /* ---------- Small screens: contents become a drawer ---------- */
        @media (max-width: 859px) {
            :root { --pad: 16px; --pad-base: 16px; --head-l: 16px; }
            :root.sep-entry #header > .sep-menu { display: inline-flex !important; }
            #site-title { display: none !important; }
            #header > #search { flex: 1 1 auto; margin-left: 2px !important; }
            :root.sep-entry #content { display: block !important; padding-top: 24px !important; }
            :root.sep-entry #article { max-width: var(--measure) !important; margin: 0 auto !important; }
            #sep-side, :root.sep-toc-hidden #sep-side { display: contents; margin-top: 0; }
            #sep-toc-open, :root.sep-toc-hidden #sep-toc-open { display: none; }
            :root.sep-toc-hidden #sep-toc { display: block; }
            :root.sep-stuck.sep-toc-hidden #sep-side { visibility: visible; }
            #sep-toc {
                /* A sheet that rises from the bottom of the screen */
                position: fixed; left: 0; right: 0; bottom: 0; top: auto;
                width: auto; max-height: 78vh; max-height: 78dvh; box-sizing: border-box;
                padding: 0 20px calc(28px + env(safe-area-inset-bottom, 0px)) 38px; margin: 0;
                background: var(--bg); border-radius: 18px 18px 0 0;
                box-shadow: 0 -10px 40px rgba(0,0,0,0.18);
                z-index: 100002; overscroll-behavior: contain;
                transform: translateY(105%); transition: transform .28s cubic-bezier(.2, .8, .2, 1);
                font-size: 15px;
            }
            :root.sep-toc-drawer #sep-toc { transform: none; }
            #sep-toc.sep-dragging { transition: none; }
            /* The sheet's top bar stays put while the list scrolls under it */
            #sep-toc-head {
                position: sticky; top: 0; z-index: 2; background: var(--bg);
                margin: 0 -20px 8px -38px; padding: 22px 16px 10px 38px;
                touch-action: none;
            }
            #sep-toc-head::before {
                content: ""; position: absolute; top: 8px; left: 50%; width: 36px; height: 4px; margin-left: -18px;
                border-radius: 2px; background: var(--border-section);
            }
            #sep-toc-head span { font-size: 15px; }
            #sep-toc-head .sep-tool { display: none; } /* the sheet closes by dragging or tapping outside */
            /* Bigger touch targets in the header and sticky bar */
            #header .sep-tool, .sep-sticky-inner .sep-tool { width: 42px; height: 42px; border-radius: 10px; }
            #header > .sep-menu, .sep-sticky-inner > .sep-menu { margin-left: -12px; }
            /* Phone header: contents, logo, search, Aa, cite in one evenly spaced row.
               No divider before the tools, so both ends have the same rhythm. */
            #header { gap: 4px; padding-right: 4px !important; }
            #header > .sep-menu { flex: none; }
            #header > .sep-tools, #header:not(:has(> #search)) > .sep-tools { margin-left: 2px; padding-left: 0; border-left: none; gap: 0; }
            #header > #branding { padding: 0 6px !important; }
            #site-logo img { height: 24px !important; }
            /* (Top) isn't needed on phones: tapping the status bar scrolls to the top */
            #sep-toc li:has(#sep-toc-top) { display: none; }
            .sep-tool .sep-ico { width: 20px; height: 20px; }
            .sep-tool .sep-ico-glyph { width: auto; height: 12px; }
            #sep-toc .toc-sub a { font-size: 14px; }
            #sep-toc a { padding-top: 5px; padding-bottom: 5px; }
            :root.sep-toc-drawer #sep-backdrop { display: block; }
            #sep-panel { left: 12px !important; right: 12px; width: auto; }
            #sep-cite { left: 12px !important; right: 12px; width: auto; }
            #sep-back-top.show { display: flex; }
        }
        /* On phones, the Appearance panel, Cite this entry and the cards for citations, notes
           and links open as a box in the middle of the screen over the dimmed page, rather than
           hanging from a button or a word, where they'd be squeezed against the screen's edge
           or cover the very lines being read. A tap on the page closes them. */
        @media screen and (max-width: 600px) and (pointer: coarse) {
            #sep-panel, #sep-cite, #sep-tip {
                position: fixed !important; top: 50% !important; left: 50% !important; right: auto !important; bottom: auto !important;
                transform: translate(-50%, -50%) !important;
                width: calc(100vw - 32px) !important; max-width: 440px !important; max-height: 76vh !important; overflow-y: auto !important;
                border-radius: 16px !important; z-index: 10001 !important;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.18) !important;
            }
            /* (the page behind is covered by a dimmed layer, so nothing on it can be tapped while
               a box is open; a tap on that layer closes the box) */
            :root.sep-modal-open #sep-scrim { display: block; }
            #sep-tip { max-height: 64vh !important; padding: 16px 18px !important; font-size: 15px; }
            /* (the Appearance panel fits on the screen whole: Width and Notes in the margin don't
               apply on a phone, and there's no keyboard for Shortcuts) */
            #sep-panel { max-height: 92vh !important; padding: 12px 14px 14px !important; }
            #sep-panel, #sep-cite, #sep-tip { overscroll-behavior: contain; }
            #sep-panel :is(.sep-group-width, .sep-group-notes), #sep-panel #sep-keys-btn { display: none !important; }
            /* (nor a "/" key hint in the search field: phones have no such key to press) */
            #search .sep-kbd { display: none !important; }
            #sep-panel .sep-group { padding-top: 9px; }
            #sep-panel .sep-group-label { margin-bottom: 5px; }
            #sep-panel .sep-seg.sep-fonts button { padding: 11px 10px; }
            #sep-panel .sep-check { margin-top: 6px !important; }
            #sep-tip.sep-tip-wide { max-width: 440px !important; }
            :root.sep-modal-open { overflow: hidden; }
            :root.sep-modal-open #sep-back-top { display: none !important; }
            #sep-header h1 { font-size: 1.8em !important; }
        }

        /* ---------- Print: typeset like a journal paper ----------
           A book face, a ~140mm text block, centred title block, small-caps
           section heads, italic subsection heads, first-line indents, plain
           superscript note numbers. Page margins, running heads and page
           numbers live in updatePrintPage(). */
        @media print {
            :root[data-sep-theme] {
                --bg: #fff; --bg-toc: #f2f2f2; --text: #000; --text-secondary: #111; --text-muted: #444;
                --link: #000; --border: #bbb; --border-section: #777;
            }
            html, body { background: #fff !important; }
            /* (no browser margin around the page body: the text block's edges are the page's
               margins, flush with the running heads above it) */
            html, body, #container, #content, #article { margin-left: 0 !important; margin-right: 0 !important; padding-left: 0 !important; padding-right: 0 !important; }
            #header-wrapper, #footer, #sep-side, #sep-panel, #sep-margin, #sep-backdrop, #sep-back-top,
            #sep-progress, #sep-tip, #sep-cite, #sep-sticky, #sep-search-backdrop, .sep-tools, .sep-menu, .sep-rule,
            #academic-tools, #other-internet-resources, #related-entries, .sep-note-back { display: none !important; }
            :root.sep-entry #content { display: block !important; padding: 0 !important; margin: 0 !important; max-width: none !important; }
            :root.sep-entry #article { max-width: none !important; margin: 0 !important; }

            #aueditable {
                font-family: var(--print-font) !important;
                font-size: var(--print-size) !important; line-height: var(--print-lh) !important; color: #000 !important;
                font-weight: 400;
                font-kerning: normal; font-variant-ligatures: common-ligatures;
                font-variant-numeric: oldstyle-nums proportional-nums; font-optical-sizing: auto;
            }
            #aueditable h1, #aueditable h2, #aueditable h3, #aueditable h4, .sep-byline, #sep-print-brand,
            .sep-note-item, .sep-note-num, #bibliography li, #aueditable blockquote, #article-copyright, sup a { font-family: var(--print-font) !important; }
            #preamble, #main-text, #sep-notes, #bibliography {
                text-align: justify; hyphens: auto; -webkit-hyphens: auto; hyphenate-limit-chars: 6 3 2;
                /* (a hair's breadth of room on the right: an italic letter ending a justified line,
                   the f of "of", leans past the line's end, and the printed page cuts off whatever
                   crosses into its margin) */
                padding-right: 0.15em !important;
            }

            /* Paragraphs: indents, no gaps */
            #aueditable p { margin: 0 !important; text-indent: 1.25em; orphans: 3; widows: 3; }
            /* Paragraphs, list items and quotations may run over to the next page (keeping at least
               two lines on each side). SEP's own print styles keep a paragraph whole, which can
               leave a third of a page empty before a long one. */
            #aueditable p, #aueditable li, #aueditable dd, #aueditable blockquote { break-inside: auto !important; page-break-inside: auto !important; }
            #preamble > p:first-of-type, #main-text > p:first-child,
            #aueditable h2 + p, #aueditable h3 + p, #aueditable h4 + p,
            #aueditable blockquote p, #aueditable li p, .sep-note-content p,
            #aueditable blockquote + p, #aueditable ul + p, #aueditable ol + p, #aueditable table + p { text-indent: 0 !important; }

            /* Headings */
            #aueditable h2, #aueditable h3, #aueditable h4 { break-after: avoid; page-break-after: avoid; break-inside: avoid; color: #000 !important; text-align: left !important; }
            /* Headings as in current philosophy papers: section heads upright, semibold and a
               step larger than the text; subsection heads italic. The number hangs in its own
               slot, so a title that wraps lines up under its first word, not under the number. */
            #aueditable h2 {
                font-size: 1.1em !important; font-weight: 600 !important;
                font-variant-caps: normal; letter-spacing: 0 !important; text-wrap: balance;
                line-height: 1.25 !important; margin: 1.8em 0 0.6em !important; border: none !important;
                padding: 0 !important; text-indent: 0;
            }
            #aueditable h3 {
                font-size: 1em !important; font-weight: 400 !important; font-style: italic; letter-spacing: 0 !important; text-wrap: balance;
                line-height: 1.3 !important; margin: 1.5em 0 0.5em !important; padding: 0 !important; text-indent: 0;
            }
            /* (the number sits before the title with an ordinary word space and a little more,
               as in a printed paper, not in a wide slot of its own) */
            #aueditable :is(h2, h3) .sep-hnum { display: inline; min-width: 0; margin-right: 0.45em; }
            #aueditable h2:not(:has(.sep-hnum)), #aueditable h3:not(:has(.sep-hnum)) { padding-left: 0 !important; text-indent: 0; }
            #aueditable h4 { font-size: 1em !important; font-weight: 400 !important; font-style: italic; letter-spacing: 0 !important; margin: 1em 0 0.3em !important; }

            /* First-page head: a letterhead (the SEP figure, the name in small capitals and the
               entry's address, over a fine rule), like the first page of a journal article; then
               a centred title block. */
            #sep-print-brand {
                display: flex !important; align-items: center; gap: 5pt;
                padding-bottom: 4pt; margin-bottom: 44pt; border-bottom: 0.3pt solid #666;
                color: #222;
            }
            #sep-print-brand img { height: 10pt; width: auto; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            #sep-print-brand .name { font-size: 7.5pt; font-variant-caps: all-small-caps; letter-spacing: 0.09em; font-weight: 400; }
            #sep-print-brand .url { margin-left: auto; font-size: 7pt; letter-spacing: 0.01em; color: #444; }
            #sep-header { text-align: center !important; margin: 0 0 34pt !important; padding: 0 !important; border: none !important; }
            .sep-title-row { justify-content: center !important; }
            #sep-header h1 {
                font-size: 1.7em !important; font-weight: 600 !important; line-height: 1.15 !important;
                letter-spacing: 0 !important; text-align: center !important;
                margin: 0 auto 9pt !important; max-width: 85% !important; text-wrap: balance;
            }
            .sep-byline { color: #000; }
            .sep-byline { line-height: 1.35 !important; }
            .sep-byline .authors { font-size: 0.96em !important; font-weight: 400 !important; font-variant-caps: small-caps !important; letter-spacing: 0.05em !important; }
            /* Same quiet treatment as on screen (small, upright, grey), but in the page's own
               EB Garamond: a sans line under a Garamond title would look pasted in. */
            .sep-byline .dates { margin-top: 3pt; font: 400 0.76em/1.4 var(--print-font) !important; font-style: normal !important; letter-spacing: 0.01em; color: #555; }

            /* Inline */
            a, .sep-cite { color: #000 !important; text-decoration: none !important; }
            a[href]:after { content: none !important; }
            /* Note markers: plain superscript numbers, without SEP's brackets */
            sup:has(> a[href*="note"]) { font-size: 0 !important; line-height: 0; }
            sup:has(> a[href*="note"]) > a { font-size: calc(var(--print-size) * 0.64) !important; padding: 0 0 0 0.04em !important; background: none !important; }
            #aueditable blockquote { margin: 0.75em 2em !important; padding: 0 !important; border: none !important; background: none !important; font-size: 0.92em !important; line-height: 1.38 !important; color: #000 !important; break-inside: avoid; }
            img, svg, table, pre { break-inside: avoid; max-width: 100% !important; }

            /* Notes and bibliography */
            #sep-notes, #bibliography { margin-top: 2.2em !important; }
            .sep-note-item { display: flex; gap: 0.5em; font-size: 0.84em !important; line-height: 1.36 !important; padding: 0.15em 0 !important; color: #000 !important; }
            .sep-note-num { flex: 0 0 1.5em; font-size: 1em; font-weight: 400; text-align: right; padding: 0; }
            #bibliography li { font-size: 0.84em !important; line-height: 1.36 !important; padding: 0.15em 0 0.15em 1.5em !important; text-indent: -1.5em; color: #000 !important; }
            /* (references are set ragged-right, as journals set them: justified, a long URL or
               title stretched the spaces of its line wide open) */
            #bibliography, #bibliography li { text-align: left !important; hyphens: manual !important; -webkit-hyphens: manual !important; }
            /* (a paragraph that carries on the sentence before a displayed formula or quotation,
               "where X is…", "and", is not a new paragraph and gets no indent) */
            #aueditable p.sep-cont { text-indent: 0 !important; }
            /* (a stated definition or theorem starts flush, with a little room above, rather than
               with a paragraph indent that set its bold label further in than the lines under it;
               the list that may follow it hangs from the same edge) */
            #aueditable p.sep-statement { text-indent: 0 !important; margin-top: 0.6em !important; }
            #aueditable p.sep-statement + :is(ol, ul) { margin-top: 0.35em !important; margin-bottom: 0.6em !important; }
            #bibliography li em, #bibliography li i { color: #000 !important; }
            #bibliography a[href*="doi"] { font-family: var(--print-font) !important; font-size: 1em !important; color: #000 !important; }
            /* The copyright notice prints as journals print theirs: one small line at the end,
               "© 2021 Franz Dietrich and Kai Spiekermann", without the rule, the centring or the
               authors' (scrambled) e-mail addresses. */
            #article-copyright:has(.sep-print-copyright) > :not(.sep-print-copyright) { display: none !important; }
            #article-copyright { margin-top: 2.2em !important; padding: 0 !important; border: none !important; text-align: left !important; }
            #article-copyright .sep-print-copyright { display: block !important; font-size: 0.78em !important; color: #333 !important; text-indent: 0 !important; }
        }
    `;

    // At document-start the <html> element may not exist yet; wait for it.
    function whenRoot(fn) {
        if (document.documentElement) return fn();
        const mo = new MutationObserver(() => {
            if (document.documentElement) { mo.disconnect(); fn(); }
        });
        mo.observe(document, { childList: true });
    }

    const style = document.createElement('style');
    style.textContent = css;

    /* ------------------------------------------------------------------
     * Helpers
     * ------------------------------------------------------------------ */

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function updatePanelUI() {
        const panel = document.getElementById('sep-panel');
        if (!panel) return;
        const current = { ...settings, theme: resolvedTheme(), align: effectiveAlign() };
        panel.querySelectorAll('.sep-seg').forEach(seg => {
            const key = seg.dataset.key;
            seg.querySelectorAll('button').forEach(b => {
                const on = String(current[key]) === b.dataset.val;
                b.classList.toggle('active', on);
                b.setAttribute('aria-pressed', on);
            });
        });
        panel.querySelectorAll('input[type="range"]').forEach(inp => {
            const key = inp.dataset.key;
            inp.value = key === 'size' ? effectiveSize() : settings[key];
            const out = panel.querySelector(`output[data-for="${key}"]`);
            if (out) out.textContent = key === 'size' ? effectiveSize() + 'px' : Number(settings.lh).toFixed(2);
        });
        const hy = panel.querySelector('#sep-hyph');
        if (hy) hy.checked = settings.hyphens === 'on';
        const auto = panel.querySelector('#sep-auto');
        if (auto) auto.checked = !!settings.auto;
        const sw = panel.querySelector('.sep-swatch-name');
        if (sw) sw.textContent = THEMES[resolvedTheme()].label;
    }

    // SEP's pages load a Google Fonts stylesheet in their head. Better SEP doesn't use it, and
    // where Google is slow or blocked it holds up everything after it, the maths renderer
    // included, for as long as the request hangs (ten seconds or more). It's removed as soon as
    // it appears, before it can block anything.
    // (Only nodes just added are looked at, and watching stops once the <body> begins: the
    // stylesheet is always in the head.)
    whenRoot(() => {
        // (Two more of SEP's stylesheets only ever served Internet Explorer; dropping them saves two
        // requests to SEP's server, which, far from California, can take a second each.)
        const isGF = n => n.nodeType === 1 && n.tagName === 'LINK' && /fonts\.googleapis\.com|\/css\/(?:ie|font-awesome-ie7(?:\.min)?)\.css/.test(n.getAttribute('href') || '');
        document.querySelectorAll('link[href*="fonts.googleapis.com"], link[href$="/ie.css"], link[href*="font-awesome-ie7"]').forEach(l => l.remove());
        const mo = new MutationObserver(records => {
            for (const r of records) for (const n of r.addedNodes) {
                if (isGF(n)) n.remove();
                else if (n.nodeType === 1 && n.tagName === 'BODY') mo.disconnect();
            }
        });
        mo.observe(document.documentElement, { childList: true, subtree: true });
        document.addEventListener('DOMContentLoaded', () => mo.disconnect(), { once: true });
    });

    // An entry's notes live on a separate page (notes.html). Its download starts right away,
    // while the entry itself is still arriving, rather than once the entry is in.
    const earlyNotes = IS_ENTRY && /^\/entries\/[^/]+\/(?:index\.html?)?$/i.test(location.pathname)
        ? fetch(location.origin + location.pathname.replace(/index\.html?$/i, '') + 'notes.html').catch(() => null)
        : null;

    // Apply settings before the page paints, so there is no flash.
    whenRoot(() => {
        // 'sep-theme-switching' turns transitions off; kept on while the page is being set up,
        // so restyled elements (SEP's grey buttons becoming chips, say) don't fade on load.
        document.documentElement.classList.add(IS_ENTRY ? 'sep-entry' : 'sep-site', 'sep-page-' + PAGE, 'sep-theme-switching');
        // Open the connection to the font server now, so the web fonts arrive sooner.
        const parent = document.head || document.documentElement;
        [['https://cdn.jsdelivr.net', true]].forEach(([href, cors]) => {
            const l = document.createElement('link');
            l.rel = 'preconnect';
            l.href = href;
            if (cors) l.crossOrigin = 'anonymous';
            parent.appendChild(l);
        });
        parent.appendChild(style);
        if (IS_ENTRY) setTimeout(() => document.documentElement.classList.add('sep-reveal'), 1200);
        applySettings();
    });

    /* ---------- Entry title block (built as early as possible) ---------- */

    // The one-line notice that stands in for SEP's copyright block in print.
    // (the names are the authors as read for the title block, linked or not)
    function buildPrintCopyright(authors) {
        const box = document.getElementById('article-copyright');
        if (!box || box.querySelector('.sep-print-copyright')) return;
        const year = ((box.textContent.match(/Copyright\s*©\s*(\d{4})/) || [])[1]) || '';
        const names = (authors || []).map(a => a.name.replace(/\s+/g, ' ').trim()).filter(Boolean);
        if (!names.length) return;
        const list = names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
        const line = document.createElement('p');
        line.className = 'sep-print-copyright';
        line.style.display = 'none';
        line.textContent = `Copyright © ${year ? year + ' ' : ''}${list}`;
        box.appendChild(line);
    }

    function extractAuthors() {
        const copyright = document.getElementById('article-copyright');
        if (!copyright) return [];
        const authors = [];
        const lines = copyright.innerHTML.replace(/<p class="sep-print-copyright"[\s\S]*?<\/p>/g, '').split(/<br\s*\/?>/gi);
        for (const line of lines) {
            if (line.includes('Copyright') || line.trim() === '') continue;
            const temp = document.createElement('div');
            temp.innerHTML = line;
            temp.querySelectorAll('a[href^="mailto"], a[href^="m"]').forEach(el => {
                const node = el;
                while (node.previousSibling && node.previousSibling.textContent.includes('<')) {
                    node.previousSibling.textContent = node.previousSibling.textContent.replace(/&lt;|</, '');
                }
                while (node.nextSibling && node.nextSibling.textContent.includes('>')) {
                    node.nextSibling.textContent = node.nextSibling.textContent.replace(/&gt;|>/, '');
                }
                el.remove();
            });
            const text = temp.textContent.replace(/[<>]/g, '').trim();
            if (!text) continue;
            const profileLink = temp.querySelector('a[href^="http"], a[href^="/"]');
            authors.push({ name: text, url: profileLink ? profileLink.href : null });
        }
        return authors;
    }

    function createHeader() {
        // Built early (as soon as the title and dates have arrived) and finished later.
        if (document.getElementById('sep-header')) { fillAuthors(); return; }
        const h1 = document.querySelector('#aueditable > h1');
        const pubinfo = document.getElementById('pubinfo');
        const aueditable = document.getElementById('aueditable');
        if (!h1 || !aueditable) return;

        const header = document.createElement('div');
        header.id = 'sep-header';

        // Masthead shown only when printing.
        const brand = document.createElement('div');
        brand.id = 'sep-print-brand';
        const logo = document.querySelector('#site-logo img');
        if (logo) {
            const img = document.createElement('img');
            img.src = logo.currentSrc || logo.src;
            img.alt = '';
            brand.appendChild(img);
        }
        brand.appendChild(Object.assign(document.createElement('span'), { className: 'name', textContent: 'Stanford Encyclopedia of Philosophy' }));
        brand.appendChild(Object.assign(document.createElement('span'), { className: 'url', textContent: location.host + location.pathname.replace(/index\.html$/, '') }));
        header.appendChild(brand);

        const row = document.createElement('div');
        row.className = 'sep-title-row';
        const title = document.createElement('h1');
        title.textContent = h1.textContent.trim();
        printTitle = title.textContent;
        updatePrintPage();
        row.appendChild(title);
        header.appendChild(row);

        // Journal-style byline: author in small caps, publication history in italic.
        const bar = document.createElement('div');
        bar.id = 'sep-toolbar';
        bar.className = 'sep-byline';

        // The authors are listed at the very end of SEP's page, so early on this line is
        // an empty placeholder of the right height, filled in once the page has arrived.
        bar.appendChild(Object.assign(document.createElement('div'), { className: 'authors' }));

        // "First published Mon Feb 25, 2013; substantive revision Tue Mar 31, 2020"
        const raw = pubinfo ? pubinfo.textContent.trim().replace(/\s+/g, ' ') : '';
        // "Feb 22, 2007" → "22 February 2007". A month table gives the same text as
        // toLocaleDateString('en-GB') without loading the browser's locale data.
        const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const fmt = str => {
            const m = str.match(/^([A-Za-z]{3})[A-Za-z]*\.? (\d{1,2}), (\d{4})$/);
            const mi = m ? MONTHS.findIndex(name => name.slice(0, 3).toLowerCase() === m[1].toLowerCase()) : -1;
            const day = m ? parseInt(m[2], 10) : 0;
            if (mi >= 0 && day >= 1 && day <= new Date(Date.UTC(+m[3], mi + 1, 0)).getUTCDate()) return `${day} ${MONTHS[mi]} ${m[3]}`;
            const d = new Date(str);
            return isNaN(d) ? str : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        };
        const pub = raw.match(/first published\s+(?:[A-Za-z]{3}\s+)?([A-Za-z]{3,9}\.? \d{1,2}, \d{4})/i);
        const rev = raw.match(/substantive revision\s+(?:[A-Za-z]{3}\s+)?([A-Za-z]{3,9}\.? \d{1,2}, \d{4})/i);
        const dates = pub
            ? 'Published ' + fmt(pub[1]) + (rev ? ', revised ' + fmt(rev[1]) : '')
            : raw;
        if (dates) bar.appendChild(Object.assign(document.createElement('div'), { className: 'dates', textContent: dates }));

        header.appendChild(bar);
        header.appendChild(Object.assign(document.createElement('div'), { className: 'sep-rule' }));

        aueditable.insertBefore(header, aueditable.firstChild);
        if (!aueditable.closest('[lang]')) aueditable.lang = 'en'; // needed for hyphenation
        fillAuthors();
    }

    function fillAuthors() {
        const span = document.querySelector('#sep-header .authors');
        if (!span || span.dataset.filled) return;
        if (!document.getElementById('article-copyright')) return; // not arrived yet
        span.dataset.filled = '1';
        const authors = extractAuthors();
        // (the print line is added only after the authors are read from the notice, so it
        // can't be mistaken for part of it)
        buildPrintCopyright(authors);
        if (!authors.length) { span.remove(); return; }
        authors.forEach((author, i) => {
            const el = document.createElement(author.url ? 'a' : 'span');
            if (author.url) { el.href = author.url; el.target = '_blank'; }
            el.textContent = author.name;
            span.appendChild(el);
            if (i < authors.length - 1) span.appendChild(document.createTextNode(i === authors.length - 2 ? ' and ' : ', '));
        });
    }


    // Build the title block as soon as SEP's title and dates have been parsed, instead of
    // waiting for the whole page: the text then never jumps down when the title goes in,
    // and nothing has to be hidden while a long entry downloads.
    if (IS_ENTRY) {
        const early = new MutationObserver(() => {
            if (document.getElementById('preamble') || document.getElementById('main-text')) {
                early.disconnect();
                try { createHeader(); } catch (e) {}
            }
        });
        whenRoot(() => early.observe(document.documentElement, { childList: true, subtree: true }));
        document.addEventListener('DOMContentLoaded', () => early.disconnect());
    }

    /* ---------- Contents page letter bar (built as early as possible) ---------- */

    // Put the letter bar and filter field in place as soon as the list's container exists,
    // instead of after the whole (long) page has arrived. Wired up later in initTocPage.
    function buildTocBar() {
        const content = document.getElementById('content');
        if (!content || document.getElementById('sep-toc-bar')) return document.getElementById('sep-toc-bar');
        const oldNav = document.getElementById('toc-nav');
        const bar = document.createElement('div');
        bar.id = 'sep-toc-bar';
        bar.innerHTML = `<div id="sep-toc-filter-wrap">${ICONS.search}<input id="sep-toc-filter" type="search" placeholder="Filter entries" autocomplete="off" spellcheck="false" aria-label="Filter entries"></div><nav id="sep-letters" aria-label="Letters"></nav>`;
        const letters = bar.querySelector('#sep-letters');
        const up = Object.assign(document.createElement('button'), { type: 'button', id: 'sep-toc-up', title: 'Back to top (T)', innerHTML: ICONS.up });
        up.setAttribute('aria-label', 'Back to top');
        letters.after(up);
        const ls = oldNav ? [...oldNav.querySelectorAll('a[href^="#"]')].map(a => [a.getAttribute('href'), a.textContent.trim()])
            : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => ['#' + c.toLowerCase(), c]);
        ls.forEach(([href, text]) => letters.appendChild(Object.assign(document.createElement('a'), { href, textContent: text })));
        content.insertBefore(bar, content.firstChild);
        return bar;
    }
    // Group names ("animal") and cross-references get their label style as the list arrives,
    // not only once the whole page has loaded: each entry is styled as soon as the next one
    // starts (which means it's complete); the last few are done when the page finishes.
    function wrapTocGroup(li) {
        if (li.dataset.sepGroup) return;
        li.dataset.sepGroup = '1';
        if (li.querySelector(':scope > a > strong')) return;
        const lead = [];
        for (let n = li.firstChild; n && !(n.nodeType === 1 && /^(A|UL)$/.test(n.tagName)); n = n.nextSibling) lead.push(n);
        if (!lead.length || !lead.map(n => n.textContent).join('').trim()) return;
        const span = document.createElement('span');
        span.className = 'sep-toc-group';
        li.insertBefore(span, lead[0]);
        lead.forEach(n => span.appendChild(n));
        // Move a trailing "— see" (and the space before it) back out of the label.
        const last = span.lastChild;
        if (last && last.nodeType === 3) {
            const m = last.textContent.match(/^([\s\S]*?)(\s*[—–-]\s*see\s*)$/);
            if (m) {
                last.textContent = m[1];
                span.after(document.createTextNode(' ' + m[2].trim() + ' '));
            }
        }
        if (span.firstChild && span.firstChild.nodeType === 3) span.firstChild.textContent = span.firstChild.textContent.replace(/^\s+/, '');
        if (span.lastChild && span.lastChild.nodeType === 3) span.lastChild.textContent = span.lastChild.textContent.replace(/\s+$/, '');
    }

    if (PAGE === 'toc') {
        const early = new MutationObserver(records => {
            const content = document.getElementById('content');
            if (!content) return;
            if (!document.getElementById('sep-toc-bar')) { try { buildTocBar(); } catch (e) {} }
            for (const r of records) for (const n of r.addedNodes) {
                if (n.nodeType !== 1) continue;
                if (n.tagName === 'LI' && n.parentElement && n.parentElement.parentElement === content && n.previousElementSibling) {
                    try { wrapTocGroup(n.previousElementSibling); } catch (e) {}
                } else if (n.parentElement === content && n.previousElementSibling) {
                    // A new heading or list: the previous list is complete, so finish it and show it.
                    const prev = [...content.querySelectorAll(':scope > ul:not([data-sep-done])')].filter(u => u.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING);
                    prev.forEach(ul => {
                        const last = ul.lastElementChild;
                        if (last && last.tagName === 'LI') { try { wrapTocGroup(last); } catch (e) {} }
                        ul.dataset.sepDone = '1';
                    });
                }
            }
        });
        whenRoot(() => early.observe(document.documentElement, { childList: true, subtree: true }));
        document.addEventListener('DOMContentLoaded', () => early.disconnect());
    }

    /* ---------- What's New / Chronological rows (built as the list arrives) ---------- */

    // "December 15, 2026" → "15 Dec 2026"
    function shortDate(str) {
        const m = String(str).trim().match(/^([A-Za-z]{3})[A-Za-z]*\.? (\d{1,2}), (\d{4})$/);
        return m ? `${parseInt(m[2], 10)} ${m[1]} ${m[3]}` : String(str).trim();
    }

    // One entry of SEP's list becomes a row: title and authors on the left, tag and date on the right.
    function buildListRow(li) {
        if (li.tagName !== 'LI' || li.dataset.sepRow) return;
        li.dataset.sepRow = '1';
        const a = li.querySelector(':scope > a');
        if (!a) return;
        const em = [...li.querySelectorAll(':scope > em')].pop();
        const small = li.querySelector(':scope > .small');
        let rest = '';
        li.childNodes.forEach(n => { if (n.nodeType === 3) rest += n.textContent; });
        const authors = (rest.match(/\(([^)]*)\)/) || [])[1];
        const status = (rest.match(/\b(NEW|REVISED)\b/) || [])[1];
        li.className = 'sep-row';
        li.innerHTML = '<div class="sep-row-main">' + a.outerHTML +
            (authors ? `<span class="sep-row-authors">${escapeHtml(authors.trim())}</span>` : '') +
            (small ? small.outerHTML : '') + '</div><div class="sep-row-meta">' +
            (status ? `<span class="sep-tag${status === 'NEW' ? ' sep-tag-new' : ''}">${status === 'NEW' ? 'New' : 'Revised'}</span>` : '') +
            (em ? `<time>${escapeHtml(shortDate(em.textContent))}</time>` : '') + '</div>';
    }

    // Rows are built while the page is still arriving: each entry as soon as the next one
    // starts (so it's complete). The list shows progressively, like a normal page, instead of
    // staying blank until the whole (long) list has downloaded.
    if (PAGE === 'list') {
        const early = new MutationObserver(records => {
            for (const r of records) for (const n of r.addedNodes) {
                if (n.nodeType === 1 && n.tagName === 'LI' && n.previousElementSibling && n.parentElement &&
                    n.parentElement.parentElement && n.parentElement.parentElement.id === 'content') {
                    n.parentElement.classList.add('sep-rows');
                    try { buildListRow(n.previousElementSibling); } catch (e) {}
                }
            }
        });
        whenRoot(() => early.observe(document.documentElement, { childList: true, subtree: true }));
        document.addEventListener('DOMContentLoaded', () => early.disconnect());
    }

    /* ------------------------------------------------------------------
     * Main
     * ------------------------------------------------------------------ */

    function main() {
        const notesData = {};   // note number → HTML for hover cards
        const notesParas = {};  // note number → its paragraphs, as HTML
        const bibEntries = [];
        const bibAuthors = {};
        const yearIndex = {};
        const primaryByYear = {};   // the entry subject's own works, by year
        const citeData = new WeakMap();
        let entryMode = false;
        let notesPromise = Promise.resolve(false);

        const excludeWords = new Set([
            'see', 'also', 'but', 'and', 'the', 'for', 'that', 'this', 'with', 'from',
            'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being', 'which', 'what',
            'when', 'where', 'who', 'whom', 'whose', 'why', 'how', 'all', 'each', 'every',
            'both', 'few', 'more', 'most', 'other', 'some', 'such', 'than', 'too', 'very',
            'just', 'only', 'own', 'same', 'into', 'over', 'after', 'before', 'between',
            'under', 'again', 'further', 'then', 'once', 'here', 'there', 'above', 'below',
            'during', 'about', 'against', 'among', 'through', 'while', 'since', 'until',
            'unless', 'although', 'though', 'because', 'therefore', 'however', 'thus',
            'hence', 'moreover', 'furthermore', 'nevertheless', 'nonetheless', 'otherwise',
            'indeed', 'certainly', 'perhaps', 'maybe', 'probably', 'possibly', 'actually',
            'really', 'simply', 'merely', 'especially', 'particularly', 'specifically',
            'generally', 'usually', 'often', 'always', 'never', 'sometimes', 'rarely',
            'according', 'following', 'including', 'regarding', 'concerning', 'given',
            'provided', 'assuming', 'considering', 'note', 'notes', 'section', 'chapter',
            'part', 'volume', 'page', 'pages', 'figure', 'table', 'example', 'examples',
            'case', 'cases', 'point', 'points', 'first', 'second', 'third', 'fourth', 'fifth',
            'last', 'next', 'previous', 'former', 'latter', 'one', 'two', 'three', 'four', 'five'
        ]);

        function toggleDark() {
            const dark = THEMES[resolvedTheme()].dark;
            settings.auto = false;
            setSetting('theme', dark ? settings.lightTheme : settings.darkTheme);
        }

        /* ---------- Header ---------- */

        // Wrap the leading number of each section heading ("2.", "2.1") in a span, so print
        // can set it apart from the title the way papers do.
        function markHeadingNumbers() {
            document.querySelectorAll('#main-text h2, #main-text h3, #main-text h4').forEach(h => {
                const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
                let t = walk.nextNode();
                while (t && !t.textContent.trim()) t = walk.nextNode();
                if (!t) return;
                const m = t.textContent.match(/^(\s*)(\d+(?:\.\d+)*\.?)\s+/);
                if (!m) return;
                const rest = t.splitText(m[0].length);
                const num = document.createElement('span');
                num.className = 'sep-hnum';
                num.textContent = m[2];
                t.textContent = m[1];
                rest.before(num); // the space after the number comes from CSS (see .sep-hnum)
            });
        }

        /* ---------- Notes ---------- */

        // A note as HTML: one paragraph stays inline; several become <p>s. The prefix
        // and suffix go inside the first and last paragraph, so a number or a back
        // link never ends up on a line of its own.
        function noteHtml(num, prefix = '', suffix = '') {
            const paras = notesParas[num] || [];
            if (paras.length <= 1) return prefix + (paras[0] || '') + suffix;
            // (a list or other block inside a note is kept as it is, not wrapped as a paragraph)
            const isBlock = h => /^\s*<(ul|ol|dl|blockquote|table|div|pre|center)\b/i.test(h);
            return paras.map((h, i) => {
                const inner = `${i === 0 ? prefix : ''}${h}${i === paras.length - 1 && !isBlock(h) ? suffix : ''}`;
                return isBlock(h) ? inner + (i === paras.length - 1 ? `<p>${suffix}</p>` : '') : `<p>${inner}</p>`;
            }).join('');
        }

        async function fetchNotes() {
            try {
                let basePath = window.location.pathname;
                if (/\.html?$/i.test(basePath)) basePath = basePath.replace(/[^/]*$/, '');
                else if (!basePath.endsWith('/')) basePath += '/';
                // (a full address: Firefox resolves a bare path in an extension's script differently;
                // on an entry's main page the request was already made at the start)
                const res = (earlyNotes && await earlyNotes) || await fetch(location.origin + basePath + 'notes.html');
                if (!res.ok) return false;

                const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
                let noteDivs = [...doc.querySelectorAll('div[id^="note-"]')];
                // Older entries (Bayes' Theorem, say) write their notes page differently: no box
                // per note, just paragraphs, each opening with a numbered anchor ("<a name="1">1.</a>"),
                // a note running on until the next numbered anchor. Those are gathered into the
                // same shape as the newer notes.
                if (!noteDivs.length) {
                    const root = doc.getElementById('aueditable') || doc.body;
                    const starts = [...root.querySelectorAll('a[name]')].filter(a => /^\d+$/.test(a.getAttribute('name')) && a.closest('p, dd, li, div'));
                    const startBlocks = new Set(starts.map(a => { let b = a.closest('p, dd, li, div'); while (b.parentElement && b.parentElement !== root && !b.parentElement.matches('div#aueditable')) b = b.parentElement; return b; }));
                    noteDivs = starts.map(a => {
                        let b = a.closest('p, dd, li, div');
                        while (b.parentElement && b.parentElement !== root) b = b.parentElement;
                        const box = doc.createElement('div');
                        box.id = 'note-' + a.getAttribute('name');
                        for (let n = b; n; n = n.nextElementSibling) {
                            if (n !== b && (startBlocks.has(n) || /^(H[1-6]|HR)$/.test(n.tagName))) break;
                            if (/back to text/i.test(n.textContent) && n.textContent.trim().length < 40) break;
                            box.appendChild(n.cloneNode(true));
                        }
                        return box;
                    });
                }
                if (!noteDivs.length) return false;

                const section = document.createElement('div');
                section.id = 'sep-notes';
                section.innerHTML = '<h2 id="notes">Notes</h2>';
                const list = document.createElement('div');
                list.id = 'sep-notes-list';

                // One innerHTML write for the whole list rather than one per note.
                let items = '';
                noteDivs.forEach(div => {
                    const num = div.id.replace('note-', '');
                    // Every paragraph of the note, not only the first (and any list or other block in it).
                    const paras = [...div.children].some(c => !/^(P)$/.test(c.tagName) && /^(UL|OL|DL|BLOCKQUOTE|TABLE|PRE|CENTER)$/.test(c.tagName))
                        ? [...div.children].map(c => c.tagName === 'P' ? c.innerHTML : c.outerHTML).filter(h => h.trim())
                        : [...div.querySelectorAll('p')].map(p => p.innerHTML);
                    if (!paras.length) return;
                    paras[0] = paras[0].replace(/^\s*<a[^>]*>\s*\d+\.?\s*<\/a>\s*\.?\s*/, '');
                    notesParas[num] = paras;
                    notesData[num] = noteHtml(num);
                    const back = `<a href="#ref-${escapeHtml(num)}" class="sep-note-back" aria-label="Back to text">↩</a>`;
                    items += `<div class="sep-note-item" id="${escapeHtml(div.id)}"><span class="sep-note-num">${escapeHtml(num)}.</span><span class="sep-note-content">${noteHtml(num, '', back)}</span></div>`;
                });
                list.innerHTML = items;

                section.appendChild(list);
                const bib = document.getElementById('bibliography');
                if (bib) bib.parentNode.insertBefore(section, bib);

                document.querySelectorAll('a[href*="notes.html#"]').forEach(a => {
                    // ("notes.html#note-3" on newer entries, "notes.html#3" on older ones)
                    const m = a.href.match(/#note-?(\d+)$/) || a.href.match(/#(\d+)$/);
                    if (!m) return;
                    a.href = '#note-' + m[1];
                    // (older entries name the place in the text "note-3" rather than giving it the
                    // "ref-3" the ↩ back-links look for)
                    if (a.closest('sup') && !document.getElementById('ref-' + m[1])) a.id = 'ref-' + m[1];
                });
                return true;
            } catch (e) { return false; }
        }

        /* ---------- Table of contents ---------- */

        const usedIds = new Set();
        function ensureId(h) {
            if (h.id) { usedIds.add(h.id); return h.id; }
            const anchor = h.querySelector('a[name]');
            const id = anchor && anchor.name ? anchor.name
                : 'section-' + h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
            let unique = id, n = 2;
            while (usedIds.has(unique) || (document.getElementById(unique) && document.getElementById(unique) !== h)) unique = id + '-' + n++;
            usedIds.add(unique);
            h.id = unique;
            return unique;
        }

        function tocLink(id, text) {
            const a = document.createElement('a');
            a.href = '#' + id;
            a.textContent = text;
            return a;
        }

        function spacer() { return document.createTextNode(''); }

        function tocEntryRow(el, text, cls) {
            const li = document.createElement('li');
            if (cls) li.className = cls;
            const row = document.createElement('div');
            row.className = 'sep-toc-row';
            row.append(spacer(), tocLink(el.id, text));
            li.appendChild(row);
            return li;
        }

        // Notes arrive after the contents are built: slot "Notes" in before "Bibliography".
        function addNotesToToc() {
            const toc = document.getElementById('sep-toc');
            const list = toc && toc.querySelector(':scope > ul');
            const el = document.getElementById('notes');
            if (!list || !el || toc.querySelector('a[href="#notes"]')) return;
            const li = tocEntryRow(el, 'Notes', 'toc-endmatter toc-endmatter-first');
            const bib = list.querySelector(':scope > li.toc-endmatter');
            if (bib) { bib.classList.remove('toc-endmatter-first'); list.insertBefore(li, bib); }
            else list.appendChild(li);
        }

        function buildTOC(hasNotes) {
            const aueditable = document.getElementById('aueditable');
            if (!aueditable) return null;
            const scope = document.getElementById('main-text') || aueditable;

            const toc = document.createElement('nav');
            toc.id = 'sep-toc';
            toc.setAttribute('aria-label', 'Contents');
            toc.innerHTML = '<div id="sep-toc-head"><span>Contents</span></div>';
            toc.querySelector('#sep-toc-head').appendChild(makeTocToggle());

            const list = document.createElement('ul');
            const topLi = document.createElement('li');
            const topRow = document.createElement('div');
            topRow.className = 'sep-toc-row';
            const topA = tocLink('', '(Top)');
            topA.id = 'sep-toc-top';
            topA.addEventListener('click', e => {
                e.preventDefault();
                goTop();
                history.replaceState(null, '', location.pathname + location.search);
            });
            topRow.append(spacer(), topA);
            topLi.appendChild(topRow);
            list.appendChild(topLi);

            let currentLi = null, currentSub = null;
            scope.querySelectorAll('h2, h3').forEach(h => {
                const text = h.textContent.trim();
                if (!text) return;
                const id = ensureId(h);
                const row = document.createElement('div');
                row.className = 'sep-toc-row';
                const a = tocLink(id, text);

                if (h.tagName === 'H2' || !currentLi) {
                    const li = document.createElement('li');
                    row.append(spacer(), a);
                    li.appendChild(row);
                    list.appendChild(li);
                    currentLi = li;
                    currentSub = null;
                } else {
                    if (!currentSub) {
                        currentSub = document.createElement('ul');
                        currentSub.className = 'toc-sub';
                        currentLi.appendChild(currentSub);
                        const caret = document.createElement('button');
                        caret.type = 'button';
                        caret.className = 'sep-toc-caret';
                        caret.innerHTML = ICONS.chevron;
                        caret.setAttribute('aria-expanded', 'true');
                        caret.setAttribute('aria-label', 'Toggle subsections');
                        const li = currentLi;
                        caret.addEventListener('click', () => {
                            const collapsed = li.classList.toggle('collapsed');
                            caret.setAttribute('aria-expanded', String(!collapsed));
                        });
                        currentLi.querySelector('.sep-toc-row').appendChild(caret);
                    }
                    const li = document.createElement('li');
                    row.appendChild(a);
                    li.appendChild(row);
                    currentSub.appendChild(li);
                }
            });
            toc.appendChild(list);

            const entryRow = tocEntryRow;
            const find = item => document.getElementById(item.id) || document.getElementById(item.alt);

            // Notes and bibliography belong to the entry: they close the main list,
            // unnumbered, after a little space.
            let first = true;
            [
                hasNotes && { id: 'notes', text: 'Notes' },
                { id: 'Bib', alt: 'bibliography', text: 'Bibliography' }
            ].filter(Boolean).forEach(item => {
                const el = find(item);
                if (!el) return;
                list.appendChild(entryRow(el, item.text, first ? 'toc-endmatter toc-endmatter-first' : 'toc-endmatter'));
                first = false;
            });

            // SEP's own apparatus and links elsewhere stay in a separate group.
            const res = document.createElement('ul');
            [
                { id: 'Aca', alt: 'academic-tools', text: 'Academic tools' },
                { id: 'Oth', alt: 'other-internet-resources', text: 'Other internet resources' },
                { id: 'Rel', alt: 'related-entries', text: 'Related entries' }
            ].forEach(item => {
                const el = find(item);
                if (el) res.appendChild(entryRow(el, item.text));
            });
            if (res.children.length) {
                toc.appendChild(Object.assign(document.createElement('div'), { className: 'toc-label', textContent: 'Further Resources' }));
                toc.appendChild(res);
            }

            toc.addEventListener('click', e => {
                if (e.target.closest('a')) {
                    document.documentElement.classList.remove('sep-toc-drawer');
                    updateMenuButtons();
                }
            });
            return toc;
        }

        function toggleToc() {
            if (narrowQuery.matches) {
                const open = document.documentElement.classList.toggle('sep-toc-drawer');
                updateMenuButtons();
                // Open the sheet with the current section in view.
                // Start at the top of the list; only scroll if the current section would be out of view.
                const toc = document.getElementById('sep-toc');
                const cur = toc && toc.querySelector('a.active');
                if (open && toc) {
                    toc.scrollTop = 0;
                    if (cur) {
                        const y = cur.getBoundingClientRect().top - toc.getBoundingClientRect().top;
                        if (y + cur.offsetHeight > toc.clientHeight - 48) toc.scrollTop = y - toc.clientHeight / 2;
                    }
                }
            } else setSetting('toc', settings.toc === 'hide' ? 'show' : 'hide');
        }

        // On phones the contents sheet can be dragged down by its top bar to close it.
        function initSheetDrag() {
            const toc = document.getElementById('sep-toc');
            const head = toc && toc.querySelector('#sep-toc-head');
            if (!head) return;
            let y0 = null, dy = 0;
            head.addEventListener('touchstart', e => {
                if (!narrowQuery.matches || e.touches.length !== 1) return;
                y0 = e.touches[0].clientY; dy = 0;
                toc.classList.add('sep-dragging');
            }, { passive: true });
            head.addEventListener('touchmove', e => {
                if (y0 === null) return;
                dy = Math.max(0, e.touches[0].clientY - y0);
                toc.style.transform = `translateY(${dy}px)`;
            }, { passive: true });
            const end = () => {
                if (y0 === null) return;
                y0 = null;
                toc.classList.remove('sep-dragging');
                toc.style.transform = '';
                if (dy > 80) { document.documentElement.classList.remove('sep-toc-drawer'); updateMenuButtons(); }
            };
            head.addEventListener('touchend', end);
            head.addEventListener('touchcancel', end);
        }

        /* ---------- Contents column, article tools, sticky bar ---------- */

        function buildSide(toc) {
            const content = document.getElementById('content');
            if (!content) return;
            const side = document.createElement('div');
            side.id = 'sep-side';
            // Shown in place of the contents while they are hidden.
            const open = makeTocToggle();
            open.id = 'sep-toc-open';
            side.appendChild(open);
            if (toc) side.appendChild(toc);
            content.insertBefore(side, content.firstChild);

            const backdrop = document.createElement('div');
            backdrop.id = 'sep-backdrop';
            backdrop.addEventListener('click', () => {
                document.documentElement.classList.remove('sep-toc-drawer');
                updateMenuButtons();
            });
            document.body.appendChild(backdrop);
        }

        function makeTocToggle() {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sep-tool sep-toc-toggle';
            b.setAttribute('aria-controls', 'sep-toc');
            b.innerHTML = ICONS.menu;
            b.addEventListener('click', toggleToc);
            return b;
        }

        // The toggle in the sticky bar, and in the header on small screens.
        function makeMenuButton() {
            const b = makeTocToggle();
            b.classList.add('sep-menu');
            return b;
        }

        function makeTools(withCite) {
            const t = document.createElement('div');
            t.className = 'sep-tools';
            t.innerHTML =
                `<button type="button" class="sep-tool" data-act="appearance" title="Appearance (A)" aria-label="Appearance" aria-expanded="false">${ICONS.aa}</button>` +
                (withCite && hlSupported ? `<button type="button" class="sep-tool" data-act="highlights" title="Highlights" aria-label="Highlights" aria-expanded="false" hidden>${ICONS.highlighter}</button>` : '') +
                (withCite ? `<button type="button" class="sep-tool" data-act="cite" title="Cite this entry (C)" aria-label="Cite this entry" aria-expanded="false">${ICONS.quote}</button>` : '');
            t.addEventListener('click', e => {
                const b = e.target.closest('[data-act]');
                if (!b) return;
                if (b.dataset.act === 'cite') toggleCite(b);
                else if (b.dataset.act === 'appearance') togglePanel(b);
                else if (b.dataset.act === 'highlights' && window.sepToggleHighlights) window.sepToggleHighlights(b);
            });
            return t;
        }

        // Tools at the right end of the site header, as Wikipedia's appearance icon does.
        // Entries also get a contents button, shown only on small screens.
        function initSiteHeader(entry) {
            const header = document.getElementById('header');
            if (!header) return;
            const btn = header.querySelector('#search .search-btn');
            if (btn) btn.innerHTML = ICONS.search;
            if (entry) header.insertBefore(makeMenuButton(), header.firstChild);
            header.appendChild(makeTools(entry));

            // Own click-to-open menus, so nothing depends on SEP's no-JS styles
            // or its Bootstrap/jQuery dropdowns (which ship with class="open").
            const items = [...header.querySelectorAll('#navigation li.dropdown')];
            items.forEach(li => li.classList.remove('open'));
            const closeAll = () => items.forEach(li => li.classList.remove('sep-open'));
            header.querySelectorAll('#navigation .dropdown-toggle').forEach(a => {
                a.addEventListener('click', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    const li = a.parentElement;
                    const wasOpen = li.classList.contains('sep-open');
                    closeAll();
                    if (!wasOpen) li.classList.add('sep-open');
                }, true);
            });
            document.addEventListener('click', e => { if (!e.target.closest('#navigation')) closeAll(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
        }

        // The contents column starts level with the first paragraph rather than
        // the title, then sticks to the top as you scroll.
        function initTocOffset() {
            const header = document.getElementById('sep-header');
            if (!header) return;
            // Writing a variable on the page root restyles the whole document, so only
            // write when the value actually changes.
            let last = null;
            const update = () => {
                const cs = window.getComputedStyle(header);
                const off = Math.round(header.offsetHeight + parseFloat(cs.marginTop || 0) + parseFloat(cs.marginBottom || 0));
                if (off === last) return;
                last = off;
                document.documentElement.style.setProperty('--toc-offset', off + 'px');
            };
            // The ResizeObserver reports the header's first size right after the browser's
            // own first layout (before paint), so no measuring mid-build is needed.
            // The observer also catches window resizes and web fonts arriving, since both
            // change the header's size; no separate listeners (or forced layouts) needed.
            if (window.ResizeObserver) new ResizeObserver(update).observe(header);
            else { update(); window.addEventListener('resize', update, { passive: true }); }
        }

        // Footer: link columns; mirrors as plain links; the logo leads the credits line.
        function initFooter() {
            const footer = document.getElementById('footer');
            if (!footer) return;
            const credits = footer.querySelector('#site-credits p');
            const logo = document.querySelector('#site-logo img');
            if (credits && logo) {
                const img = document.createElement('img');
                img.className = 'sep-foot-logo';
                img.src = logo.currentSrc || logo.src;
                img.alt = '';
                credits.insertBefore(img, credits.firstChild);
            }
            footer.querySelectorAll('.open').forEach(el => el.classList.remove('open'));
            footer.querySelectorAll('.dropdown-toggle').forEach(a => a.removeAttribute('data-toggle'));
        }

        /* ---------- Search: entry suggestions, keyboard, floating mode ---------- */

        // "Search tips" opens over the page instead of leaving it: the reader is in the middle
        // of a search (or of an entry) and only needs a glance. The tips are SEP's own, read
        // from its search page once per visit. ⌘/Ctrl-click still opens that page in a new tab.
        let tipsBox = null, tipsHtml = null, tipsReturn = null, tipsFloat = false;
        function closeSearchTips() {
            if (!tipsBox || !tipsBox.classList.contains('show')) return;
            tipsBox.classList.remove('show');
            document.documentElement.classList.remove('sep-tips-open');
            // Back to the search field it was opened from, caret at the end of the query,
            // so the search carries on where it was.
            const field = tipsReturn;
            tipsReturn = null;
            if (field && field.isConnected) {
                // (if the search was floating over the page, it floats again, rather than the
                // page jumping back up to the field in the header)
                if (tipsFloat) document.documentElement.classList.add('sep-search-float');
                field.focus({ preventScroll: true });
                const n = field.value.length;
                try { field.setSelectionRange(n, n); } catch (e) {}
                field.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
        function openSearchTips() {
            const url = location.origin + '/search/searcher.py';
            if (!tipsBox) {
                tipsBox = document.createElement('div');
                tipsBox.id = 'sep-tips';
                tipsBox.innerHTML = '<div class="sep-tips-card" role="dialog" aria-modal="true" aria-labelledby="sep-tips-title" tabindex="-1">' +
                    '<div class="sep-tips-head"><h2 id="sep-tips-title">Search tips</h2>' +
                    '<button type="button" class="sep-tips-close" aria-label="Close">' + ICONS.close + '</button></div>' +
                    '<div class="sep-tips-body"><p class="sep-tips-wait">Loading…</p></div></div>';
                document.body.appendChild(tipsBox);
                tipsBox.addEventListener('click', e => { if (e.target === tipsBox || e.target.closest('.sep-tips-close')) closeSearchTips(); });
                document.addEventListener('keydown', e => {
                    if (e.key === 'Escape' && tipsBox.classList.contains('show')) { e.stopPropagation(); e.preventDefault(); closeSearchTips(); }
                }, true);
            }
            tipsBox.classList.add('show');
            document.documentElement.classList.add('sep-tips-open');
            const body = tipsBox.querySelector('.sep-tips-body');
            (tipsHtml || (tipsHtml = fetch(url).then(r => r.ok ? r.text() : Promise.reject()).then(html => {
                const box = new DOMParser().parseFromString(html, 'text/html').querySelector('.search_results');
                if (!box) throw new Error('no tips');
                box.querySelectorAll('script, form, input, button').forEach(x => x.remove());
                return box.innerHTML;
            }))).then(html => { body.innerHTML = html; body.scrollTop = 0; }, () => {
                tipsHtml = null;
                body.innerHTML = `<p>The tips couldn’t be loaded. <a href="${url}" target="_blank" rel="noopener">Open them on SEP’s search page</a>.</p>`;
            });
            // (focus goes to the panel itself, not its close button, which would otherwise light up
            // with a focus ring as if it had been tabbed to)
            tipsBox.querySelector('.sep-tips-card').focus({ preventScroll: true });
        }
        document.addEventListener('click', e => {
            const t = e.target.closest && e.target.closest('a.sep-sg-tips');
            if (!t || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
            e.preventDefault();
            // (the field the tips were opened from, to return to when they close)
            const wrap = t.closest('#search, form, [role="search"]') || document;
            const active = document.activeElement;
            tipsReturn = (active && active.matches && active.matches('input') ? active : null) || wrap.querySelector('input[type="search"], input[type="text"]');
            tipsFloat = document.documentElement.classList.contains('sep-search-float');
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
            openSearchTips();
        }, true);

        // A passage of HTML with TeX formulas in it → the same with each formula as readable text.
        // Works on text between tags only, so search highlights (<b>) inside formulas survive.
        const TEX_SYMBOLS = {
            alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
            iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', tau: 'τ', upsilon: 'υ',
            phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
            Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
            to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
            supset: '⊃', subset: '⊂', subseteq: '⊆', supseteq: '⊇', in: '∈', notin: '∉', ni: '∋', cup: '∪', cap: '∩', setminus: '∖',
            neg: '¬', lnot: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨', forall: '∀', exists: '∃', top: '⊤', bot: '⊥',
            vdash: '⊢', dashv: '⊣', models: '⊨', equiv: '≡', approx: '≈', sim: '~', simeq: '≃', cong: '≅', ne: '≠', neq: '≠',
            le: '≤', leq: '≤', ge: '≥', geq: '≥', ll: '≪', gg: '≫', times: '×', cdot: '·', circ: '∘', pm: '±', mp: '∓', div: '÷',
            infty: '∞', emptyset: '∅', varnothing: '∅', partial: '∂', nabla: '∇', ldots: '…', dots: '…', cdots: '⋯',
            Box: '□', Diamond: '◇', square: '□', mid: '|', langle: '⟨', rangle: '⟩', lbrace: '{', rbrace: '}', aleph: 'ℵ',
            prime: '′', sum: 'Σ', prod: 'Π', int: '∫', sqrt: '√', oplus: '⊕', otimes: '⊗', star: '⋆', ast: '∗',
            quad: ' ', qquad: ' ', gt: '>', lt: '<'
        };
        function texToReadable(html) {
            const conv = tex => {
                // only the text between tags is rewritten
                return tex.split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part : part
                    .replace(/\\\{/g, '\uE000').replace(/\\\}/g, '\uE001')   // (literal braces, kept)
                    .replace(/\\(?:mathbf|mathit|mathrm|mathsf|mathcal|mathbb|mathfrak|textrm|textit|textbf|text|operatorname|boldsymbol)\s*\{([^{}]*)\}/g, '$1')
                    .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2')
                    .replace(/\\([A-Za-z]+)/g, (m, name) => TEX_SYMBOLS[name] !== undefined ? TEX_SYMBOLS[name] : '')
                    .replace(/\\([{}%&$#_ ,;:!|])/g, (m, c) => /[,;:! ]/.test(c) ? ' ' : c)
                    .replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>')
                    .replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>').replace(/\^([A-Za-z0-9*′])/g, '<sup>$1</sup>')
                    .replace(/[{}]/g, '').replace(/\uE000/g, '{').replace(/\uE001/g, '}')
                    .replace(/([¬~∀∃]) +/g, '$1')).join('');
            };
            return html
                .replace(/\\\(([\s\S]*?)(?:\\\)|$)/g, (m, tex) => `<span class="sep-tex">${conv(tex)}</span>`)
                .replace(/\\\[([\s\S]*?)(?:\\\]|$)/g, (m, tex) => `<span class="sep-tex">${conv(tex)}</span>`)
                .replace(/\\[)\]]/g, '');   // the closing half of a formula whose opening was cut off
        }

        function initSearch() {
            const wrap = document.getElementById('search');
            const form = document.getElementById('search-form');
            const input = form && form.querySelector('input[type="search"]');
            if (!wrap || !form || !input) return;
            const root = document.documentElement;

            // (on a narrow screen the long wording gets cut off mid-word, so it's just "Search")
            const setPlaceholder = () => {
                input.placeholder = narrowQuery.matches ? 'Search' : form.querySelector('input[name="archive"]') ? 'Search the archives' : 'Search the encyclopedia';
            };
            setPlaceholder();
            narrowQuery.addEventListener && narrowQuery.addEventListener('change', setPlaceholder);
            wrap.classList.toggle('sep-has-value', !!input.value);
            const sbtn = wrap.querySelector('.search-btn');
            if (sbtn && !sbtn.querySelector('.sep-ico')) sbtn.innerHTML = ICONS.search;
            input.setAttribute('autocomplete', 'off');
            input.setAttribute('spellcheck', 'false');
            input.setAttribute('role', 'combobox');
            input.setAttribute('aria-autocomplete', 'list');
            input.setAttribute('aria-controls', 'sep-suggest');
            input.setAttribute('aria-expanded', 'false');

            const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
            const kbd = Object.assign(document.createElement('kbd'), { className: 'sep-kbd', textContent: '/' });
            kbd.title = `Press / or ${isMac ? '⌘' : 'Ctrl+'}K to search`;
            const clear = Object.assign(document.createElement('button'), { type: 'button', className: 'sep-clear', innerHTML: ICONS.close });
            clear.setAttribute('aria-label', 'Clear search');
            const box = document.createElement('div');
            box.id = 'sep-suggest';
            box.setAttribute('role', 'listbox');
            form.append(kbd, clear, box);

            const backdrop = document.createElement('div');
            backdrop.id = 'sep-search-backdrop';
            document.body.appendChild(backdrop);

            // ----- Entry index, cached for a week -----
            // One row per entry: its real title (from SEP's chronological list) and authors;
            // the Table of Contents' index labels and cross-references count as keywords.
            const CACHE_KEY = 'sep-entry-index-v2';
            try { localStorage.removeItem('sep-entry-index-v1'); } catch (e) {}
            const WEEK = 7 * 24 * 3600 * 1000;
            const norm = str => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
            let index = null, loading = null;

            const leadText = li => {
                let t = '';
                for (const n of li.childNodes) {
                    if (n.nodeType === 1 && (n.tagName === 'UL' || n.tagName === 'OL')) break;
                    t += n.textContent;
                }
                return t.replace(/\s+/g, ' ').trim();
            };

            function parseContents(html) {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const out = [];
                const seen = new Set();
                doc.querySelectorAll('a[href^="entries/"]').forEach(a => {
                    const m = a.getAttribute('href').match(/^entries\/([^/#]+)/);
                    const li = a.closest('li');
                    if (!m || !li) return;
                    const slug = m[1];
                    const parentLi = li.parentElement && li.parentElement.closest('li');
                    const parentStrong = parentLi && parentLi.querySelector(':scope > a > strong');
                    const parent = parentLi ? (parentStrong ? parentStrong.textContent : leadText(parentLi).replace(/\(.*$/, '')).replace(/[\s:—–-]+$/, '').trim() : '';
                    const strong = a.querySelector('strong');
                    let t, sub = '', see = 0;
                    if (strong) {
                        t = strong.textContent.replace(/\s+/g, ' ').trim();
                        if (parent) t = parent + ': ' + t;
                        const tail = li.textContent.slice(li.textContent.indexOf(strong.textContent) + strong.textContent.length);
                        const am = tail.match(/^\s*\(([^)]*)\)/);
                        if (am) sub = am[1].replace(/\s+/g, ' ').trim();
                    } else {
                        // "accidental properties — see essential vs. accidental properties"
                        const lead = leadText(li).split(/\s+[—–]\s+see\b/i)[0].trim();
                        if (!lead) return;
                        t = (parent ? parent + ': ' : '') + lead;
                        sub = 'See ' + a.textContent.replace(/\s+/g, ' ').trim();
                        see = 1;
                    }
                    const key = slug + '|' + t;
                    if (seen.has(key)) return;
                    seen.add(key);
                    out.push({ t, s: slug, a: sub, x: see });
                });
                return out;
            }

            function parsePublished(html) {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const titles = new Map();
                doc.querySelectorAll('a[href*="entries/"] > strong').forEach(st => {
                    const m = st.parentElement.getAttribute('href').match(/entries\/([^/#]+)/);
                    if (m && !titles.has(m[1])) titles.set(m[1], st.textContent.replace(/\s+/g, ' ').trim());
                });
                return titles;
            }

            function buildIndex(indexItems, titles) {
                const bySlug = new Map();
                for (const it of indexItems) {
                    const r = bySlug.get(it.s) || { s: it.s, t: '', a: '', k: [] };
                    r.k.push(it.t);
                    if (!it.x && it.a && !r.a) r.a = it.a;
                    if (!it.x && !r.label) r.label = it.t;
                    bySlug.set(it.s, r);
                }
                titles.forEach((t, slug) => {
                    const r = bySlug.get(slug) || { s: slug, t: '', a: '', k: [] };
                    r.t = t;
                    bySlug.set(slug, r);
                });
                const out = [];
                bySlug.forEach(r => {
                    const t = r.t || r.label || r.k[0];
                    if (t) out.push({ s: r.s, t, a: r.a, k: [...new Set(r.k)].filter(k => k !== t).join('|') });
                });
                return out;
            }

            function prepare(list) {
                return list.map(e => {
                    const n = norm(e.t);
                    const keys = (e.k ? e.k.split('|') : []).map(norm).filter(Boolean);
                    return { ...e, n, w: n.split(' '), keys, kw: keys.map(k => k.split(' ')), na: norm(e.a) };
                });
            }

            function loadIndex() {
                if (index || loading) return loading;
                try {
                    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
                    if (c && Date.now() - c.ts < WEEK && Array.isArray(c.d) && c.d.length) {
                        index = prepare(c.d);
                        return Promise.resolve();
                    }
                } catch (e) {}
                const get = path => fetch(location.origin + path).then(r => r.ok ? r.text() : '').catch(() => '');
                loading = Promise.all([get('/contents.html'), get('/published.html')])
                    .then(([contents, published]) => {
                        const list = buildIndex(contents ? parseContents(contents) : [], published ? parsePublished(published) : new Map());
                        index = prepare(list);
                        if (list.length) try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), d: list })); } catch (e) {}
                    })
                    .catch(() => { index = []; })
                    .finally(() => { loading = null; render(); });
                return loading;
            }

            function search(q) {
                const qn = norm(q);
                if (!qn || !index) return [];
                const toks = qn.split(' ');
                const prefixAll = words => toks.every(tk => words.some(w => w.startsWith(tk)));
                const res = [];
                for (const e of index) {
                    let score;
                    if (e.s === qn.replace(/ /g, '-')) score = -1; // "kant" → Immanuel Kant, "carnap" → Rudolf Carnap
                    else if (e.n.startsWith(qn)) score = 0;
                    else if (prefixAll(e.w)) score = e.w[0].startsWith(toks[0]) ? 1 : 2;
                    else if (e.keys.some(k => k.startsWith(qn)) || e.kw.some(prefixAll)) score = 2.5;
                    else if (e.n.includes(qn)) score = 3;
                    else if (e.keys.some(k => k.includes(qn))) score = 3.5;
                    else if (toks.every(tk => e.na.includes(tk))) score = 4; // author
                    else continue;
                    res.push([score, e.t.length, e]);
                }
                res.sort((p, q2) => p[0] - q2[0] || p[1] - q2[1]);
                return res.slice(0, 7).map(r => r[2]);
            }

            const esc = str => str.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
            function mark(title, q) {
                let html = esc(title);
                norm(q).split(' ').filter(Boolean).forEach(tk => {
                    html = html.replace(new RegExp('(^|[\\s(:,/-])(' + tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '$1<b>$2</b>');
                });
                return html;
            }

            // ----- Rendering and keyboard navigation -----
            let items = [];
            let active = -1;

            function setActive(i) {
                active = i;
                items.forEach((el, j) => el.setAttribute('aria-selected', j === i ? 'true' : 'false'));
                if (items[i]) {
                    input.setAttribute('aria-activedescendant', items[i].id);
                    items[i].scrollIntoView({ block: 'nearest' });
                } else input.removeAttribute('aria-activedescendant');
            }

            function open(on) {
                box.classList.toggle('open', on);
                input.setAttribute('aria-expanded', on ? 'true' : 'false');
                if (!on) setActive(-1);
            }

            function render() {
                const q = input.value.trim();
                wrap.classList.toggle('sep-has-value', !!input.value);
                if (!q || document.activeElement !== input) { open(false); return; }
                const found = search(q);
                // Top row: what the list shows on the left, the link to the search tips on the right.
                const tips = `<a class="sep-sg-tips" href="${location.origin}/search/searcher.py">Search tips</a>`;
                let html = `<div class="sep-sg-head"><span class="sep-sg-label">${found.length ? 'Entries' : ''}</span>${tips}</div>`;
                if (found.length) {
                    html += found.map((e, i) =>
                        `<a class="sep-sg-item" role="option" id="sep-sg-${i}" href="${location.origin}/entries/${encodeURIComponent(e.s)}/">` +
                        `<span class="t">${mark(e.t, q)}</span>${e.a ? `<span class="a">${esc(e.a)}</span>` : ''}</a>`).join('');
                    html += '<div class="sep-sg-sep"></div>';
                } else if (!index) {
                    html += '<div class="sep-sg-note">Loading entries…</div>';
                }
                html += `<a class="sep-sg-item sep-sg-search" role="option" id="sep-sg-all" href="#">${ICONS.search}<span class="t">Search all of SEP for “${esc(q)}”</span><span class="sep-kbd-inline">↵</span></a>`;
                box.innerHTML = html;
                items = [...box.querySelectorAll('.sep-sg-item')];
                open(true);
                setActive(-1);
            }

            function submitFull() {
                closeFloat();
                if (form.requestSubmit) form.requestSubmit(); else form.submit();
            }

            input.addEventListener('input', render);
            input.addEventListener('focus', () => { loadIndex(); render(); });
            input.addEventListener('keydown', e => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    if (!box.classList.contains('open')) return;
                    e.preventDefault();
                    const n = items.length;
                    setActive(e.key === 'ArrowDown' ? (active + 1) % n : (active - 1 + n) % n);
                } else if (e.key === 'Enter') {
                    const el = items[active];
                    if (el && !el.classList.contains('sep-sg-search')) { e.preventDefault(); location.href = el.href; }
                    else { e.preventDefault(); if (input.value.trim()) submitFull(); }
                } else if (e.key === 'Escape') {
                    // (one Esc closes the search, suggestions and all, whether or not it has text in it)
                    e.preventDefault();
                    open(false); input.blur(); closeFloat();
                }
            });
            // Keep focus in the field while clicking a suggestion.
            box.addEventListener('mousedown', e => e.preventDefault());
            box.addEventListener('click', e => {
                const el = e.target.closest('.sep-sg-item');
                if (el && el.classList.contains('sep-sg-search')) { e.preventDefault(); submitFull(); }
            });
            box.addEventListener('mousemove', e => {
                const i = items.indexOf(e.target.closest('.sep-sg-item'));
                if (i >= 0 && i !== active) setActive(i);
            });
            clear.addEventListener('mousedown', e => e.preventDefault());
            clear.addEventListener('click', () => { input.value = ''; input.focus(); render(); });
            form.addEventListener('focusout', e => {
                if (form.contains(e.relatedTarget)) return;
                open(false);
                closeFloat();
            });

            // ----- "/" and ⌘K / Ctrl+K: focus search, floating once the header is out of view -----
            function headerVisible() {
                const h = document.getElementById('header-wrapper');
                return h && h.getBoundingClientRect().bottom > 0;
            }
            function openFloat() {
                root.classList.add('sep-search-float');
                input.focus();
                input.select();
            }
            function closeFloat() { root.classList.remove('sep-search-float'); }
            window.sepOpenSearch = () => { if (headerVisible()) { input.focus(); input.select(); } else openFloat(); };
            backdrop.addEventListener('click', () => { input.blur(); closeFloat(); });
            document.addEventListener('keydown', e => {
                const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
                const cmdK = (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k';
                if ((e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) || cmdK) {
                    e.preventDefault();
                    window.sepOpenSearch();
                }
            });
        }

        // Slim sticky bar that slides in once the site header scrolls away.
        function initSticky() {
            const bar = document.createElement('div');
            bar.id = 'sep-sticky';
            const inner = document.createElement('div');
            inner.className = 'sep-sticky-inner';
            const title = document.createElement('span');
            title.className = 'sep-sticky-title';
            const h = document.querySelector('#sep-header h1') || document.querySelector('#aueditable > h1');
            // (a supplement has no h1: its page title, without the encyclopedia's name, does)
            title.textContent = h ? h.textContent.trim() : document.title.replace(/\s*\(Stanford Encyclopedia of Philosophy\)\s*$/i, '').trim();
            title.title = 'Back to top';
            title.addEventListener('click', () => goTop());
            const findBtn = document.createElement('button');
            findBtn.type = 'button';
            findBtn.className = 'sep-tool';
            findBtn.title = 'Search (/)';
            findBtn.setAttribute('aria-label', 'Search');
            findBtn.innerHTML = ICONS.search;
            findBtn.addEventListener('click', () => window.sepOpenSearch && window.sepOpenSearch());
            inner.append(makeMenuButton(), title, findBtn, makeTools(true));
            bar.appendChild(inner);
            document.body.appendChild(bar);

            const toolbar = document.getElementById('header-wrapper') || document.getElementById('sep-toolbar');
            const setStuck = on => {
                const r = document.documentElement;
                if (r.classList.contains('sep-stuck') === on) return;
                r.classList.toggle('sep-stuck', on);
                closePanel();
                closeCite();
            };
            if (toolbar && window.IntersectionObserver) {
                new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0)).observe(toolbar);
            } else {
                window.addEventListener('scroll', () => setStuck(scrollY > 300), { passive: true });
            }
        }

        let refreshActive = () => {};

        function initActive(toc) {
            if (!toc) return;
            const topLink = toc.querySelector('#sep-toc-top');
            let sections = [];
            let tops = null;      // page positions of the sections, measured only after layout changes
            let current = null;
            const collect = () => {
                sections = [...toc.querySelectorAll('a')].filter(a => a.id !== 'sep-toc-top')
                    .map(a => ({ a, el: document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))) }))
                    .filter(s => s.el);
                tops = null;
            };
            const measure = () => {
                const y = window.scrollY;
                tops = sections.map(s => s.el.getBoundingClientRect().top + y);
            };

            // Keep the current section in view in the list, sliding the list rather than jumping.
            const keepVisible = a => {
                if (narrowQuery.matches) return; // phones: the sheet is placed when it opens
                const tr = toc.getBoundingClientRect();
                const ar = a.getBoundingClientRect();
                let d = 0;
                if (ar.top < tr.top + 48) d = ar.top - (tr.top + 48);
                else if (ar.bottom > tr.bottom - 48) d = ar.bottom - (tr.bottom - 48);
                if (d) toc.scrollBy({ top: d, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
            };

            const mark = (cur, follow) => {
                if (cur === current) return;
                current = cur;
                toc.querySelectorAll('a.active, a.active-ancestor').forEach(a => a.classList.remove('active', 'active-ancestor'));
                if (!cur) return;
                cur.classList.add('active');
                const sub = cur.closest('.toc-sub');
                if (sub) {
                    const parentA = sub.parentElement.querySelector(':scope > .sep-toc-row a');
                    if (parentA) parentA.classList.add('active-ancestor');
                }
                if (follow) keepVisible(cur);
            };

            // After a click in the contents, the highlight still moves down (or up) through
            // each section the page passes, but the list itself stays where you left it while
            // the page travels; it only scrolls again once the page has arrived. (Otherwise the
            // list first jumped back to the old section, off-screen, and then followed along.)
            let travelling = false, settle = null;
            const settleSoon = () => {
                clearTimeout(settle);
                settle = setTimeout(() => {
                    travelling = false;
                    update(window.scrollY);
                    if (current) keepVisible(current); // now slide the list to the arrival point if needed
                }, 160);
            };
            toc.addEventListener('click', e => {
                if (!e.target.closest('a[href^="#"]')) return;
                travelling = true;
                clearTimeout(settle);
                settle = setTimeout(() => { travelling = false; }, 1200); // in case the page doesn't move
            });

            const update = (y, follow = true) => {
                if (travelling) { settleSoon(); follow = false; }
                if (!tops) measure();
                const line = y + 140;
                let cur = topLink;
                for (let i = 0; i < tops.length; i++) {
                    if (tops[i] < line) cur = sections[i].a; else break;
                }
                mark(cur, follow);
            };
            collect();
            onLayoutChange(() => { tops = null; });
            onScroll(update);
            refreshActive = () => { collect(); current = null; window.requestAnimationFrame(() => update(window.scrollY)); };
            // First highlight on the next frame, after the browser has laid the page out.
            window.requestAnimationFrame(() => update(window.scrollY));
        }

        /* ---------- Appearance panel ---------- */

        function seg(key, options, extraClass) {
            return `<div class="sep-seg${extraClass ? ' ' + extraClass : ''}" data-key="${key}" role="group">` +
                options.map(([val, label, styleAttr, name]) =>
                    `<button type="button" data-val="${val}"${styleAttr ? ` style="${styleAttr}"` : ''}${name ? ` title="${name}" aria-label="${name}"` : ''}>${label}</button>`
                ).join('') + '</div>';
        }

        function initPanel() {
            const content = (entryMode && document.getElementById('content')) || document.body;
            const panel = document.createElement('aside');
            panel.id = 'sep-panel';
            panel.setAttribute('aria-label', 'Appearance');

            // Each preview at its reading scale, so the names look the same size.
            const fontOptions = Object.entries(FONTS).filter(([k, f]) => !f.printOnly).map(([k, f]) => [k, f.label,
                `font-family:${previewFamily(k)}, ${f.stack.replace(/"/g, "'")}; font-size:${(13.5 * (f.scale || 1)).toFixed(1)}px`]);
            const swatches = Object.entries(THEMES).map(([k, t]) => [k, '', `background:${t.bg}`, t.label]);

            panel.innerHTML = `<div class="sep-panel-main">
                <div class="sep-panel-head">
                    <strong>Appearance</strong>
                    <span class="sep-panel-tools"><button type="button" class="sep-textbtn sep-iconbtn" id="sep-reset" title="Reset to defaults" aria-label="Reset to defaults">${ICONS.reset}</button><button type="button" class="sep-textbtn" id="sep-keys-btn">Shortcuts</button></span>
                </div>
                <div class="sep-panel-cols"><div class="sep-panel-col">
                <div class="sep-group">
                    <div class="sep-group-label">Background <span class="sep-swatch-name"></span></div>
                    ${seg('theme', swatches, 'sep-swatches')}
                    <label class="sep-check"><input type="checkbox" id="sep-auto"> Match system light/dark</label>
                </div>
                <div class="sep-group" data-entry>
                    <div class="sep-group-label">Typeface</div>
                    ${seg('font', fontOptions, 'sep-fonts')}
                </div>
                </div><div class="sep-panel-col">
                <div class="sep-group" data-entry>
                    <div class="sep-group-label">Text size <output data-for="size"></output></div>
                    <div class="sep-range">
                        <input type="range" min="14" max="26" step="1" data-key="size" aria-label="Text size">
                    </div>
                </div>
                <div class="sep-group" data-entry>
                    <div class="sep-group-label">Line spacing <output data-for="lh"></output></div>
                    <div class="sep-range">
                        <input type="range" min="1.4" max="2.2" step="0.05" data-key="lh" aria-label="Line spacing">
                    </div>
                </div>
                <div class="sep-group sep-group-width" data-entry>
                    <div class="sep-group-label">Width</div>
                    ${seg('width', [['narrow', 'Narrow'], ['standard', 'Standard'], ['wide', 'Wide']])}
                </div>
                <div class="sep-group" data-entry>
                    <div class="sep-group-label">Alignment</div>
                    ${seg('align', [['justify', 'Justified'], ['left', 'Left']])}
                    <label class="sep-check"><input type="checkbox" id="sep-hyph"> Hyphenate words</label>
                </div>
                <div class="sep-group sep-group-notes" data-entry>
                    <div class="sep-group-label">Notes</div>
                    ${seg('notes', [['end', 'On hover'], ['margin', 'In margin']])}
                </div>
                </div></div></div>
                <div class="sep-panel-keys">
                    <div class="sep-panel-head">
                        <strong>Keyboard shortcuts</strong>
                        <button type="button" class="sep-textbtn" id="sep-keys-back">Back</button>
                    </div>
                    <div class="sep-keys-list">${shortcutRowsHtml()}</div>
                </div>`;

            content.appendChild(panel);

            panel.addEventListener('click', e => {
                const opt = e.target.closest('.sep-seg button');
                if (opt) { setSetting(opt.parentElement.dataset.key, opt.dataset.val); return; }
            });
            // Start fetching a typeface as soon as the pointer rests on its button, so by the
            // time it's clicked it's usually already here.
            panel.addEventListener('pointerover', e => {
                const b = e.target.closest('.sep-fonts button');
                if (b && FONTS[b.dataset.val] && entryMode && !b.dataset.fetched) { b.dataset.fetched = '1'; loadFontFiles(b.dataset.val); }
            });
            panel.addEventListener('input', e => {
                if (e.target.matches('input[type="range"]')) setSetting(e.target.dataset.key, parseFloat(e.target.value));
            });
            panel.querySelector('#sep-hyph').addEventListener('change', e => setSetting('hyphens', e.target.checked ? 'on' : 'off'));
            panel.querySelector('#sep-auto').addEventListener('change', e => setSetting('auto', e.target.checked));
            // Shortcuts open inside the panel, in place of the settings, with Back to return.
            panel.querySelector('#sep-keys-btn').addEventListener('click', () => { panel.classList.add('showing-keys'); positionPanel(); });
            panel.querySelector('#sep-keys-back').addEventListener('click', () => { panel.classList.remove('showing-keys'); positionPanel(); });
            panel.querySelector('#sep-reset').addEventListener('click', () => {
                // Off entries the panel only shows the background, so only that is reset.
                if (!entryMode) {
                    ['theme', 'lightTheme', 'darkTheme', 'auto'].forEach(k => { settings[k] = DEFAULTS[k]; });
                    saveSettings();
                    applySettings();
                    return;
                }
                Object.assign(settings, DEFAULTS);
                settings.alignChosen = false;
                settings.sizeChosen = false;
                saveSettings();
                applySettings();
            });

            document.addEventListener('click', e => {
                if (!panel.classList.contains('open')) return;
                if (e.target.closest('#sep-panel, [data-act="appearance"]')) return;
                closePanel();
            });
            window.addEventListener('resize', () => { if (panel.classList.contains('open')) positionPanel(); });

            updatePanelUI();
        }

        let panelAnchor = null;

        function visibleAppearanceButton() {
            const btns = [...document.querySelectorAll('[data-act="appearance"]')];
            return btns.find(b => {
                const r = b.getBoundingClientRect();
                return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
            }) || btns[0] || null;
        }

        // Drops down from the Aa button that opened it, right-aligned to it.
        function positionPanel() {
            const panel = document.getElementById('sep-panel');
            const btn = panelAnchor || visibleAppearanceButton();
            if (!panel || !btn) return;
            const b = btn.getBoundingClientRect();
            panel.style.top = Math.max(12, b.bottom + 8) + 'px';
            if (narrowQuery.matches) { panel.style.left = ''; return; }
            const w = panel.offsetWidth || 600;
            panel.style.left = Math.max(12, Math.min(b.right - w, window.innerWidth - w - 12)) + 'px';
        }

        function closePanel() {
            const panel = document.getElementById('sep-panel');
            if (panel) panel.classList.remove('open', 'showing-keys');
            document.querySelectorAll('[data-act="appearance"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        }

        function togglePanel(btn) {
            const panel = document.getElementById('sep-panel');
            if (!panel) return;
            if (panel.classList.contains('open')) { closePanel(); return; }
            closeCite();
            loadFontPreviews();
            panelAnchor = btn && btn.nodeType === 1 ? btn : visibleAppearanceButton();
            panel.classList.add('open');
            if (panelAnchor) panelAnchor.setAttribute('aria-expanded', 'true');
            positionPanel();
        }

        /* ---------- Margin notes ---------- */

        function initMarginNotes() {
            const content = document.getElementById('content');
            if (!content || document.getElementById('sep-margin')) return;

            const margin = document.createElement('aside');
            margin.id = 'sep-margin';
            margin.setAttribute('aria-label', 'Notes');
            content.appendChild(margin);

            const items = [];
            const seen = new Set();
            if (hasNotesFlag) document.querySelectorAll('#preamble sup a, #main-text sup a').forEach(ref => {
                const m = (ref.getAttribute('href') || '').match(/#note-?(\d+)/);
                if (!m || !notesData[m[1]] || seen.has(m[1])) return;
                seen.add(m[1]);
                const num = m[1];
                const note = document.createElement('div');
                note.className = 'sep-mnote';
                note.dataset.num = num;
                note.innerHTML = `<div class="sep-mnote-body">${noteHtml(num, `<span class="sep-mnote-num">${escapeHtml(num)}</span>`)}</div><button type="button" class="sep-textbtn sep-mnote-more">Show more</button>`;
                margin.appendChild(note);
                items.push({ ref, note, num });

                const on = () => { note.classList.add('active'); ref.classList.add('sep-ref-active'); };
                const off = () => { note.classList.remove('active'); ref.classList.remove('sep-ref-active'); };
                ref.addEventListener('mouseenter', on);
                ref.addEventListener('mouseleave', off);
                note.addEventListener('mouseenter', on);
                note.addEventListener('mouseleave', off);
                // In margin mode the note is already beside the text: highlight instead of jumping.
                ref.addEventListener('click', e => {
                    if (!document.documentElement.classList.contains('sep-margin-on')) return;
                    e.preventDefault();
                    on();
                    setTimeout(off, 1500);
                });
                note.querySelector('.sep-mnote-more').addEventListener('click', e => {
                    const open = note.classList.toggle('clamped') === false;
                    e.currentTarget.textContent = open ? 'Show less' : 'Show more';
                    scheduleMarginLayout();
                });
            });

            let measured = false;
            const layout = () => {
                if (!document.documentElement.classList.contains('sep-margin-on')) return;
                if (!measured) {
                    // Clip notes taller than about eight lines.
                    const limit = parseFloat(window.getComputedStyle(margin).fontSize) * 1.55 * 8;
                    items.forEach(({ note }) => {
                        if (note.querySelector('.sep-mnote-body').scrollHeight > limit + 4) note.classList.add('clampable', 'clamped');
                    });
                    measured = true;
                }
                const base = margin.getBoundingClientRect().top;
                let next = 0;
                // SEP's notes and the reader's notes, each beside its place in the text, in order
                const all = items.map(({ ref, note }) => ({ note, want: ref.getBoundingClientRect().top - base - 2 }))
                    .concat(marginExtras().map(x => ({ note: x.note, want: x.top() - base - 2 })))
                    .sort((a, b) => a.want - b.want);
                all.forEach(({ note, want }) => {
                    const top = Math.max(want, next);
                    note.style.top = top + 'px';
                    next = top + note.offsetHeight + 14;
                });
                margin.style.minHeight = next + 'px';
            };

            let pending = false;
            scheduleMarginLayout = () => {
                if (pending) return;
                pending = true;
                window.requestAnimationFrame(() => { pending = false; layout(); });
            };

            if (window.ResizeObserver) {
                const article = document.getElementById('article');
                if (article) new ResizeObserver(scheduleMarginLayout).observe(article);
            }
            window.addEventListener('resize', scheduleMarginLayout, { passive: true });
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleMarginLayout);
            updateRail();
        }

        /* ---------- Bibliography matching ---------- */

        function normalize(str) {
            return str.toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .replace(/[‘’`]/g, "'")
                .replace(/[-–—]/g, '-')
                .trim();
        }

        function buildBibIndex() {
            let currentAuthorFull = '';
            let prevEntryHtml = '';
            const seenEntries = new Set();
            // Entries on a person list that person's own works first, with no author, just
            // "1960, Word and Object". Those are filed under the person the entry is about.
            // DOIs written as plain text ("doi:10.1016/…") become links to the work.
            const bibEl = document.getElementById('bibliography');
            // (a nicety: if it fails for any reason, the bibliography is still indexed below)
            if (bibEl) try {
                // (The filter is passed as a plain function: Firefox won't let the page read a
                // method off an object made by an extension's script, and would throw here.)
                const w = document.createTreeWalker(bibEl, NodeFilter.SHOW_TEXT,
                    n => /10\.\d{4,9}\//.test(n.data) && !n.parentElement.closest('a') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT);
                const hits = [];
                while (w.nextNode()) hits.push(w.currentNode);
                hits.forEach(n => {
                    const re = /10\.\d{4,9}\/[^\s"<>]+/g;
                    const frag = document.createDocumentFragment();
                    let pos = 0, m;
                    while ((m = re.exec(n.data))) {
                        const doi = m[0].replace(/[.,;)\]]+$/, '');
                        frag.append(n.data.slice(pos, m.index));
                        frag.append(Object.assign(document.createElement('a'), { href: 'https://doi.org/' + doi, target: '_blank', rel: 'noopener', textContent: doi }));
                        pos = m.index + doi.length;
                    }
                    frag.append(n.data.slice(pos));
                    n.replaceWith(frag);
                });
            } catch (e) {}
            const h1 = document.querySelector('#aueditable > h1, #aueditable h1');
            const subjectWords = h1 ? (h1.textContent.match(/[A-ZÀ-ÖØ-Þ][\wÀ-ÖØ-öø-ÿ'’-]+/g) || []) : [];
            const subject = subjectWords.length ? subjectWords[subjectWords.length - 1] : '';

            document.querySelectorAll('#bibliography li').forEach((li, i) => {
                li.id = li.id || 'bib-' + i;
                // Line breaks in SEP's source are collapsed first: the author pattern can't cross
                // a newline, so any entry whose year began a new source line used to be skipped.
                const text = li.textContent.replace(/\s+/g, ' ').trim();
                const htmlContent = li.innerHTML;
                const isContinuation = /^[–—-]{2,}/.test(text);

                let authorFull;
                let primary = false;
                let displayHtml = htmlContent;

                if (isContinuation) {
                    authorFull = currentAuthorFull;
                    const prevAuthorMatch = prevEntryHtml.match(/^([^,]+(?:,\s*[^,]+)?)\s*[,.]?\s*(?:\d{4}|\()/);
                    if (prevAuthorMatch) {
                        displayHtml = htmlContent.replace(/^[–—-]{2,}[,.]?\s*/, prevAuthorMatch[1] + ', ');
                    }
                } else if (/^\(?\d{4}/.test(text)) {
                    // A primary work of the entry's subject ("1960, Word and Object"). The card
                    // names the author, since out of the list it would otherwise start with a year.
                    authorFull = subject;
                    primary = true;
                    if (h1) displayHtml = escapeHtml(h1.textContent.replace(/\s+/g, ' ').trim()) + ', ' + htmlContent;
                } else {
                    // The author part ends at the year, "(ed.)/(eds.)" or "forthcoming" etc. as whole
                    // words: matching "ed" inside a name ("Wedgwood", "Bedau") used to cut it short.
                    const authorMatch = text.match(/^(.+?)\s*[,.]?\s*(?:\b\d{4}[a-z]?\b|\(\s*eds?\.?\s*\)|\b(?:eds?\.|forthcoming|manuscript|unpublished|in press)(?![\w]))/i);
                    if (authorMatch) {
                        authorFull = authorMatch[1].trim();
                        currentAuthorFull = authorFull;
                        prevEntryHtml = htmlContent;
                    }
                }
                if (!authorFull) return;

                const yearMatch = text.match(/\b(1[5-9]\d{2}|20\d{2})([a-z])?\b/);
                if (!yearMatch) return;
                const year = yearMatch[1] + (yearMatch[2] || '');
                const yearClean = yearMatch[1];

                const entryKey = normalize(authorFull) + '|' + year + '|' + li.id;
                if (seenEntries.has(entryKey)) return;
                seenEntries.add(entryKey);

                const surnames = [];
                const authorNorm = authorFull.replace(/\b(van|von|de|du|la|le|der|den|di)\s+/gi, m => m.toLowerCase());
                const authorParts = authorNorm.split(/\s*(?:,\s*(?:and\s+)?|&|\s+and\s+)\s*/i);
                authorParts.forEach(part => {
                    const surname = part.split(',')[0].trim();
                    if (!surname) return;
                    const prefixMatch = surname.match(/^(van|von|de|du|la|le|der|den|di)\s+(.+)$/i);
                    if (prefixMatch) {
                        surnames.push(normalize(prefixMatch[1] + ' ' + prefixMatch[2]));
                        surnames.push(normalize(prefixMatch[2]));
                    } else {
                        surnames.push(normalize(surname));
                    }
                });

                const entry = { el: li, authorFull, year, yearClean, text: displayHtml, surnames, primary };
                bibEntries.push(entry);
                if (primary) (primaryByYear[year] = primaryByYear[year] || []).push(entry);
                if (primary && year !== yearClean) (primaryByYear[yearClean] = primaryByYear[yearClean] || []).push(entry);

                (yearIndex[year] = yearIndex[year] || []).push(entry);
                if (year !== yearClean) (yearIndex[yearClean] = yearIndex[yearClean] || []).push(entry);

                surnames.forEach(sn => {
                    const key = sn + '|' + year;
                    (bibAuthors[key] = bibAuthors[key] || []).push(entry);
                    if (year !== yearClean) {
                        const keyClean = sn + '|' + yearClean;
                        bibAuthors[keyClean] = bibAuthors[keyClean] || [];
                        if (!bibAuthors[keyClean].includes(entry)) bibAuthors[keyClean].push(entry);
                    }
                });
            });
        }

        function isExcludedWord(word) {
            return excludeWords.has(word.toLowerCase());
        }

        // Author keys grouped by year (suffix dropped), in the same order as bibAuthors,
        // so the fallback search looks at one year's entries instead of all of them.
        let bibByYear = null;
        const findMemo = new Map();
        function yearBuckets() {
            bibByYear = new Map();
            for (const k in bibAuthors) {
                const [sn, y] = k.split('|');
                const yc = y.replace(/[a-z]$/i, '');
                if (!bibByYear.has(yc)) bibByYear.set(yc, []);
                bibByYear.get(yc).push([sn, y, k]);
            }
        }

        function findEntry(authorText, year) {
            if (authorText) authorText = authorText.replace(/['’]s?$/, '');   // "Quine’s" → "Quine", "Parsons’" → "Parsons"
            if (!authorText || !year || isExcludedWord(authorText)) return null;
            const memoKey = authorText + '|' + year;
            if (findMemo.has(memoKey)) return findMemo.get(memoKey);
            const result = findEntryUncached(authorText, year);
            findMemo.set(memoKey, result);
            return result;
        }

        function findEntryUncached(authorText, year) {
            const authNorm = normalize(authorText);
            const yearClean = year.replace(/[a-z]$/i, '');
            if (authNorm.length < 3) return null;

            if (bibAuthors[authNorm + '|' + year]) return bibAuthors[authNorm + '|' + year][0];
            if (bibAuthors[authNorm + '|' + yearClean]) return bibAuthors[authNorm + '|' + yearClean][0];

            if (!bibByYear) yearBuckets();
            for (const [sn, y, k] of bibByYear.get(yearClean) || []) {
                if (y !== year && y !== yearClean) continue;
                if (sn === authNorm || sn.endsWith(' ' + authNorm) || authNorm.endsWith(' ' + sn) || sn.startsWith(authNorm + ' ')) return bibAuthors[k][0];
            }
            return null;
        }

        function findEntriesByAuthorYears(authorText, years) {
            if (!authorText || !years || !years.length || isExcludedWord(authorText)) return [];
            return years.map(y => findEntry(authorText, y)).filter(Boolean);
        }

        function makeCiteLink(entries, linkText) {
            const seen = new Set();
            const unique = entries.filter(e => !seen.has(e.el.id) && seen.add(e.el.id));
            const link = document.createElement('a');
            link.href = (borrowedBibURL && entries[0].el.closest('.sep-borrowed-bib') ? borrowedBibURL : '') + '#' + entries[0].el.id;
            link.className = 'sep-cite';
            link.textContent = linkText;
            citeData.set(link, unique.map(e => ({ author: e.authorFull, year: e.year, text: e.text })));
            return link;
        }

        const NAME = "[A-ZÀ-ÖØ-Þ\u0100-\u017F][a-zA-ZÀ-ÖØ-öø-ÿ\u0100-\u024F'’-]+";
        const YEAR = '(?:1[5-9]\\d{2}|20\\d{2})';

        // Compiled once, not once per year found in the text.
        const RE = {
            multiYear: new RegExp(`(${NAME})\\s*\\(\\s*(${YEAR}[a-z]?(?:\\s*(?:[,;]|and)\\s*${YEAR}[a-z]?)+)\\s*\\)`, 'g'),
            names: new RegExp(`(?:\\b(?:van|von|de|du|la|le|der|den|di)\\s+)?${NAME}`, 'g'),
            yearIn: new RegExp(`${YEAR}[a-z]?`, 'g'),
            year: new RegExp(`\\b(${YEAR})([a-z])?\\b`, 'g'),
            etAl: new RegExp(`(${NAME})\\s+et\\s+al\\.?,?\\s*\\(?\\s*$`, 'i'),
            three: new RegExp(`(${NAME}),\\s+(${NAME}),?\\s+(?:&|and)\\s+(${NAME}),?\\s*\\(?\\s*$`, 'i'),
            two: new RegExp(`(${NAME})\\s+(?:&|and)\\s+(${NAME}),?\\s*\\(?\\s*$`, 'i'),
            prefix: new RegExp(`(\\b(?:van|von|de|du|la|le|der|den|di)\\s+${NAME}),?\\s*\\(?\\s*$`, 'i'),
            single: new RegExp(`(${NAME})['’]?s?,?\\s*\\(?\\s*$`),
            // What may sit between one citation and a further year by the same author:
            // "Dennett 1991, 1992", "Harding 1986, 1991 and 1993", "Kim 1998, p. 40; 1999".
            gap: /^(?:[\s,;:()\[\]\d.–—-]|pp?\.|ff\.?|and\b|ch\.|chap\.|sect?\.|§|n\.|nn\.|vol\.|[a-z](?=[,;\s)]))*$/i,
            // A year that names a time, not a work: "in 1930", "from 1930–1935".
            temporal: /\b(?:in|from|since|until|till|by|after|before|around|circa|c\.|between|during|of|to)\s*$/i,
            bracketFirst: new RegExp(`(${NAME})['’]?s?\\s*\\(?\\s*\\[(${YEAR})[a-z]?\\]\\s*$`),
            nameParen: new RegExp(`(${NAME})['’]?s?,?\\s*\\(\\s*$`),
            bareOpen: /\(\s*(?:(?:see|cf\.?|compare|e\.\s?g\.|i\.\s?e\.|esp\.|especially|also|see also|see esp\.)\s*,?\s*)?$/i,
            sentence: /[.!?]["”’)]?\s+(?=[A-Z“"‘(])/g
        };
        // How far back from a year to look for author names (three names and "and" fit easily).
        const LOOKBACK = 200;

        // Long entries have thousands of text nodes, so the work is done in slices of a few
        // milliseconds, giving the browser room to scroll and paint in between.
        function linkCitations(selectors = ['#main-text', '#preamble', '#sep-notes-list', '#sep-margin']) {
            if (bibEntries.length === 0) return Promise.resolve();
            const nodes = [];
            let texSkipped = 0;
            selectors.forEach(sel => {
                const container = document.querySelector(sel);
                if (!container) return;
                const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT,
                    // Only text with a year in it can hold a citation; skip the rest at once.
                    // Text that still holds LaTeX source (\( … \), \[ … \], $$ … $$) is left alone:
                    // the page's math renderer works on those same pieces of text, and splitting
                    // them while it runs can leave formulas unrendered.
                    n => {
                        if (!/\d{4}|\bibid\b|§|\bsect(?:ion|\.)|\bsec\.|\d+\.\d+,?\s+(?:above|below)/i.test(n.data) || n.parentElement.closest('a, script, style, h1, h2, h3, h4, sup, .sep-cite, .MathJax, .MathJax_Display, mjx-container, .MathJax_Preview')) return NodeFilter.FILTER_REJECT;
                        if (/\\[([]|\$\$/.test(n.data)) { texSkipped++; return NodeFilter.FILTER_REJECT; }
                        return NodeFilter.FILTER_ACCEPT;
                    });
                while (walker.nextNode()) nodes.push(walker.currentNode);
            });
            return new Promise(resolve => {
                let i = 0;
                const slice = deadline => {
                    const end = performance.now() + 8;
                    while (i < nodes.length) {
                        if (deadline && deadline.timeRemaining ? deadline.timeRemaining() < 1 : performance.now() > end) break;
                        if (nodes[i].parentNode) linkNode(nodes[i]);
                        i++;
                    }
                    if (i < nodes.length) (window.requestIdleCallback ? window.requestIdleCallback(slice, { timeout: 200 }) : setTimeout(slice, 0));
                    else {
                        // Text still waiting for the page's maths renderer was skipped. Once the
                        // formulas have been typeset, the citations around them are plain text
                        // again: look once more a little later (and again, for very long pages).
                        if (texSkipped && (linkCitations.retries = (linkCitations.retries || 0) + 1) <= 3) {
                            setTimeout(() => linkCitations(selectors), [4000, 9000, 18000][linkCitations.retries - 1]);
                        }
                        resolve();
                    }
                };
                slice();
            });
        }

        // The text just before a text node within its paragraph: a title in italics, or a name
        // in a link, sits in its own element, separate from the "(1781)" that follows it.
        function textBeforeNode(node, max = 160) {
            let out = '', n = node;
            while (out.length < max) {
                while (n && !n.previousSibling) {
                    n = n.parentNode;
                    if (!n || /^(P|LI|DD|DT|BLOCKQUOTE|DIV|TD|TH|BODY)$/.test(n.nodeName)) return out.slice(-max);
                }
                if (!n) break;
                n = n.previousSibling;
                out = (n.textContent || '') + out;
            }
            return out.slice(-max);
        }

        // This entry's numbered sections, "2.4" → the heading's anchor, for references in the
        // text like "see Section 3" or "(see 2.4, above)" that SEP doesn't link.
        let sectionIds = null;
        function sectionId(num) {
            if (!sectionIds) {
                sectionIds = new Map();
                document.querySelectorAll('#main-text h2, #main-text h3, #main-text h4').forEach((h, i) => {
                    // (the number may sit in its own span with no space after it)
                    const m = h.textContent.trim().match(/^(\d+(?:\.\d+)*)\.?(?=\s|[^\d.\s])/);
                    if (!m || sectionIds.has(m[1])) return;
                    const named = h.querySelector('a[name], a[id]');
                    let id = h.id || (named && (named.id || named.getAttribute('name')));
                    if (!id) { id = 'sep-sec-' + i; h.id = id; }
                    sectionIds.set(m[1], id);
                });
            }
            return sectionIds.get(num.replace(/\.$/, ''));
        }
        const SECTION_REF = /\b(?:[Ss]ections?|[Ss]ect\.|[Ss]ec\.)\s*(\d+(?:\.\d+)*)|§§?\s*(\d+(?:\.\d+)*)|\b(\d+(?:\.\d+)+)(?=,?\s+(?:above|below)\b)/g;

        // The author most recently cited in each paragraph, so that a later "(2018, 192–195)" in
        // the same paragraph, with no name of its own, goes to that author's 2018 work.
        const paraAuthor = new WeakMap();
        const blockOf = n => n.parentElement && n.parentElement.closest('p, li, blockquote, dd, td');

        function linkNode(node) {
                {
                    const text = node.textContent;
                    const replacements = [];

                    // Author (year, year) / Author (year; year) / Author (year and year)
                    const multiYearPat = RE.multiYear;
                    multiYearPat.lastIndex = 0;
                    let match;
                    while ((match = multiYearPat.exec(text)) !== null) {
                        const author = match[1];
                        if (isExcludedWord(author)) continue;
                        const years = match[2].match(RE.yearIn) || [];
                        const entries = findEntriesByAuthorYears(author, years);
                        if (entries.length) {
                            replacements.push({ start: match.index, end: match.index + match[0].length, entries, el: makeCiteLink(entries, match[0]) });
                        }
                    }

                    // The author of the last citation in this text, and where it ended, so that
                    // a following bare year ("Dennett 1991, 1992") goes to the same author.
                    let lastAuthor = null, lastEnd = -1;
                    let prevText = null;   // text before this node, fetched only if needed
                    const yearRegex = RE.year;
                    yearRegex.lastIndex = 0;
                    while ((match = yearRegex.exec(text)) !== null) {
                        if (replacements.some(r => match.index >= r.start && match.index < r.end)) continue;

                        if (match[2] === 's') continue;   // "the 1990s": a decade, not a work
                        const year = match[1] + (match[2] || '');
                        const yearStart = match.index;
                        const yearEnd = yearStart + match[0].length;
                        // Only the stretch just before and after the year can hold its author
                        // names or page reference; slicing keeps the regexes from rescanning
                        // the whole paragraph for every year.
                        const bStart = Math.max(0, yearStart - LOOKBACK);
                        const before = text.slice(bStart, yearStart);
                        const after = text.slice(yearEnd, yearEnd + 120);

                        let linkStart = yearStart;
                        let linkEnd = yearEnd;
                        let entries = [];
                        let usedAuthor = null;
                        let m;

                        // Author et al. (year)
                        m = before.match(RE.etAl);
                        if (m && !isExcludedWord(m[1])) {
                            const e = findEntry(m[1], year);
                            if (e) { entries = [e]; usedAuthor = m[1]; linkStart = bStart + before.lastIndexOf(m[1]); }
                        }
                        // Author, Author, & Author (year)
                        if (!entries.length) {
                            m = before.match(RE.three);
                            if (m && ![m[1], m[2], m[3]].some(isExcludedWord)) {
                                const e = findEntry(m[1], year) || findEntry(m[2], year) || findEntry(m[3], year);
                                if (e) { entries = [e]; usedAuthor = m[1]; linkStart = bStart + before.lastIndexOf(m[1]); }
                            }
                        }
                        // Author & Author (year)
                        if (!entries.length) {
                            m = before.match(RE.two);
                            if (m && !isExcludedWord(m[1]) && !isExcludedWord(m[2])) {
                                const e = findEntry(m[1], year) || findEntry(m[2], year);
                                if (e) { entries = [e]; usedAuthor = m[1]; linkStart = bStart + before.lastIndexOf(m[1]); }
                            }
                        }
                        // Original date in brackets first: "Duhem [1906] 1991", "Hume [1739] 1978"
                        if (!entries.length) {
                            m = before.match(RE.bracketFirst);
                            if (m && !isExcludedWord(m[1])) {
                                const e = findEntry(m[1], year) || findEntry(m[1], m[2]);
                                if (e) { entries = [e]; usedAuthor = m[1]; linkStart = bStart + before.length - m[0].length; }
                            }
                        }
                        // van Fraassen, de Finetti, ...
                        if (!entries.length) {
                            m = before.match(RE.prefix);
                            if (m) {
                                const e = findEntry(m[1], year);
                                if (e) { entries = [e]; usedAuthor = m[1]; linkStart = bStart + before.length - m[0].length; }
                            }
                        }
                        // Single author (incl. possessive)
                        let adjacentName = false;   // a name right before the year that isn't in the bibliography
                        if (!entries.length) {
                            m = before.match(RE.single);
                            if (m && !isExcludedWord(m[1].replace(/['’]s$/, '')) && m[1].length >= 3) adjacentName = true;
                            if (!m && RE.etAl.test(before)) adjacentName = true;
                            if (m && !isExcludedWord(m[1]) && m[1].length >= 3) {
                                const e = findEntry(m[1], year);
                                if (e) { entries = [e]; usedAuthor = m[1]; linkStart = bStart + before.lastIndexOf(m[1]); }
                            }
                        }
                        // A further year by the author just cited: "Dennett 1991, 1992", "(Lewis 1986, 1994)".
                        if (!entries.length && lastAuthor && lastEnd <= yearStart && RE.gap.test(text.slice(lastEnd, yearStart))) {
                            const e = findEntry(lastAuthor, year);
                            if (e) { entries = [e]; usedAuthor = lastAuthor; }
                        }
                        // The nearest name earlier in the same sentence that has a work from this year:
                        // "Kripke’s metaphor (1972, 153)", "Weierstrass’s 1872 paper", "Henkin (1950)".
                        // Not for years that read as dates ("in 1930", "from 1930–1935").
                        const wide = () => {
                            if (bStart > 0 || before.length >= 120) return before;
                            if (prevText === null) prevText = textBeforeNode(node);
                            return prevText + before;
                        };
                        if (!entries.length && !adjacentName && !RE.temporal.test(before) && !/^\s*[–—-]\s*\d/.test(after)) {
                            const ctx = wide();
                            let sStart = 0, sm;
                            RE.sentence.lastIndex = 0;
                            while ((sm = RE.sentence.exec(ctx))) sStart = sm.index + sm[0].length;
                            const sentence = ctx.slice(sStart);
                            const names = sentence.match(RE.names) || [];
                            for (let k = names.length - 1; k >= 0; k--) {
                                const nm = names[k];
                                if (nm.length < 3 || isExcludedWord(nm.replace(/['’]s$/, ''))) continue;
                                const e = findEntry(nm, year);
                                if (e) { entries = [e]; usedAuthor = nm; break; }
                            }
                        }
                        // The author named just after the year, in the same sentence:
                        // "In his 1989 paper, Harnad writes", "a 2002 second look, Searle…".
                        if (!entries.length && !adjacentName && !RE.temporal.test(before) && !/^\s*[–—-]\s*\d/.test(after)) {
                            const ahead = after.slice(0, 70).split(/[.!?;]\s/)[0];
                            const names = ahead.match(RE.names) || [];
                            for (const nm of names) {
                                if (nm.length < 3 || isExcludedWord(nm.replace(/['’]s$/, ''))) continue;
                                const e = findEntry(nm, year);
                                if (e) { entries = [e]; usedAuthor = nm; break; }
                            }
                        }
                        // Bare "(year)" with no author given. When a name stands right before it
                        // ("Block (1980)") the work simply isn't in the bibliography, so leave it.
                        // Otherwise it usually means a work by the entry's subject ("In (1974) he
                        // writes"); if there's no such work, it's left unlinked rather than guessed.
                        // (A lead-in like "see", "cf.", "e.g." inside the bracket is allowed: "(see 1995, 49)".)
                        // (Page parts like "34f.", "pp. 3–5" may follow; a capitalised short word such as
                        // "In (1974)" is not a name.)
                        const nameBefore = before.match(RE.nameParen);
                        const realName = nameBefore && nameBefore[1].length >= 3 && !isExcludedWord(nameBefore[1]);
                        if (!entries.length && RE.bareOpen.test(before) && /^[a-z]?(?:[\s:,\d–-]|ff?\.?|pp?\.|nn?\.|ch\.|§)*[);]/.test(after) && !realName) {
                            if (primaryByYear[year]) entries = primaryByYear[year].slice(0, 1);
                        }
                        // A bracketed year with no name, where this paragraph has already cited an
                        // author with a work from that year: "Linnebo … (2012, 147) … “…” (2018, 192)".
                        if (!entries.length && !realName && (RE.bareOpen.test(before) || /\b(?:his|her|their)\s+$/i.test(before))) {
                            const blk = blockOf(node);
                            const pa = blk && paraAuthor.get(blk);
                            if (pa) { const e = findEntry(pa, year); if (e) { entries = [e]; usedAuthor = pa; } }
                            // …or the nearest name earlier in the paragraph with a work from that year
                            // ("This view, as Linnebo himself admits, … (2018, 197)").
                            if (!entries.length) {
                                const ctx = textBeforeNode(node, 900) + before;
                                const names = ctx.match(RE.names) || [];
                                for (let k = names.length - 1; k >= 0; k--) {
                                    const nm = names[k];
                                    if (nm.length < 3 || isExcludedWord(nm.replace(/['’]s?$/, ''))) continue;
                                    const e = findEntry(nm, year);
                                    if (e) { entries = [e]; usedAuthor = nm; break; }
                                }
                            }
                        }
                        // A work named by its title: "the Critique of Pure Reason (1781)". The last few
                        // words before the bracket must appear in exactly one listed work of that year.
                        if (!entries.length && /\(\s*$/.test(before) && yearIndex[year]) {
                            const tail = wide().replace(/\(\s*$/, '').split(/[,;:.!?]\s/).pop();
                            const words = normalize(tail).replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).filter(Boolean).slice(-4);
                            const phrase = words.join(' ');
                            if (words.length >= 2 && phrase.length >= 10) {
                                // (each reference's flattened text is worked out once and kept)
                                const flat = e => e.flat || (e.flat = normalize(e.el.textContent).replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' '));
                                const hits = yearIndex[year].filter(e => flat(e).includes(phrase));
                                if (hits.length === 1) entries = hits;
                            }
                        }

                        if (entries.length) {
                            // Year suffix, [orig. year], page ("1966: 12", "1966, 226", "1966, pp. 3–15"), chapter, ff.
                            const extraMatch = after.match(/^([a-z])?(\/\d{2,4}[a-z]?)?((?:[-–](?:1[5-9]|20)\d{2}|[-–]\d{2}(?![\d.]))[a-z]?)?(\s*\[(?:\d{4}[a-z]?(?:\s*[:,]\s*(?:(?:pp?|chs?|sects?|vols?)\.\s*|§§?\s*)?[\dixvlc]+(?:n\d*)?(?:\s*[-–]\s*[\dixvlc]+(?:n\d*)?)?)?|(?:pp?\.\s*)?[\dixvlc]{1,4}(?:n\d*)?(?:\s*[-–]\s*[\dixvlc]+)?)\])?((?::\s*(?:(?:chs?|chap|chapters?|pp?|sects?|vols?|nn?)\.?\s*|§§?\s*)?(?:\d+(?:\.\d+)*(?:n\d*|ff?\.?)?|[ixvlc]+(?![a-z]))|,\s*(?:pp?\.\s*)?\d{1,3}(?!\d)(?:n\d*)?|,\s*(?:[Pp]art|[Bb]ook|[Ll]ecture|[Ee]ssay|[Aa]ppendix|[Vv]ol\.|[Cc]hapter)\s+[A-Za-z0-9]+)(?:[-–]\d{1,4}(?:n\d*)?)?(?:,\s*(?:pp?\.\s*)?\d{1,3}(?!\d)(?:n\d*)?(?:[-–]\d{1,4})?)*)?(\s*(?:ch\.?|chapter|sect?\.?|§)\s*[\d.]+)?(ff?\.?)?/i);
                            if (extraMatch && extraMatch[0]) linkEnd = yearEnd + extraMatch[0].length;
                            if (text.slice(linkStart, linkEnd).includes('(') && text[linkEnd] === ')') linkEnd++;
                            replacements.push({ start: linkStart, end: linkEnd, entries, el: makeCiteLink(entries, text.slice(linkStart, linkEnd)) });
                            if (usedAuthor) {
                                lastAuthor = usedAuthor; lastEnd = linkEnd;
                                const blk = blockOf(node);
                                if (blk) paraAuthor.set(blk, usedAuthor);
                            }
                        }
                    }

                    // Section references → links to that section (which then get a section preview).
                    SECTION_REF.lastIndex = 0;
                    while ((match = SECTION_REF.exec(text)) !== null) {
                        const num = match[1] || match[2] || match[3];
                        const id = num && sectionId(num);
                        if (!id || replacements.some(r => match.index < r.end && match.index + match[0].length > r.start)) continue;
                        // "Bennett 2017, sect. 3.2", "Kim 1998: §4" point into the cited work, not this entry.
                        if (/(?:1[5-9]|20)\d{2}[a-z]?\)?\s*[,:;]?\s*(?:(?:pp?\.|ch\.)\s*[\d–-]+\s*,?\s*)?$/.test(text.slice(Math.max(0, match.index - 40), match.index))) continue;
                        const el = Object.assign(document.createElement('a'), { href: '#' + id, textContent: match[0], className: 'sep-secref' });
                        replacements.push({ start: match.index, end: match.index + match[0].length, el });
                    }

                    // "ibid." / "Ibid., 23" refers to the work cited just before, but SEP often uses it
                    // after a primary-text reference ("T 1.3.2") that isn't a citation we link. So it
                    // is linked only when the previous reference is one of ours, in the same piece of
                    // text, with no other bracketed reference in between.
                    const ibidRe = /\b[Ii]bid\.?(?:,?\s*(?:pp?\.\s*)?\d+(?:\s*[–-]\s*\d+)?)?/g;
                    while ((match = ibidRe.exec(text)) !== null) {
                        const prior = replacements.filter(r => r.entries && r.end <= match.index).sort((x, y) => y.end - x.end)[0];
                        if (!prior) continue;
                        const between = text.slice(prior.end, match.index);
                        if ((between.match(/\(/g) || []).length > 1 || /\)[^(]*\(/.test(between.replace(/\($/, ''))) continue;
                        replacements.push({ start: match.index, end: match.index + match[0].length, entries: prior.entries, el: makeCiteLink(prior.entries, match[0]) });
                    }

                    if (!replacements.length) return;

                    // Keep non-overlapping matches, then rebuild the node from text + elements
                    // (building from text nodes avoids re-parsing the page text as HTML).
                    replacements.sort((a, b) => b.start - a.start);
                    const kept = [];
                    let minStart = Infinity;
                    for (const r of replacements) {
                        if (r.end <= minStart) { kept.push(r); minStart = r.start; }
                    }
                    kept.reverse();

                    const frag = document.createDocumentFragment();
                    let pos = 0;
                    for (const r of kept) {
                        if (r.start > pos) frag.appendChild(document.createTextNode(text.slice(pos, r.start)));
                        frag.appendChild(r.el);
                        pos = r.end;
                    }
                    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
                    node.parentNode.replaceChild(frag, node);
                }
        }

        /* ---------- Link previews: other entries and sections ---------- */

        // Which links get a preview card: links in the text (and notes) that go to another SEP
        // entry, optionally to a section of it, or to a section of this entry. Notes and
        // citations have their own cards; everything else (the sidebar, the header) has none.
        const ENTRY_PATH = /\/entries\/[^/#?]+\/?(?:index\.html)?$/i;
        // The figure or table a link like "Figure 3" or "Table 2" points to: the anchor sits in
        // it, or (an empty <a name>) just before it.
        function findFigure(tgt) {
            if (/^H[1-6]$/.test(tgt.tagName)) return null;
            // An equation numbered by the maths renderer itself (\label{…} and \eqref{…} in the
            // entry's TeX): the link points inside the rendered formula ("#mjx-eqn-eqmaxwell"), so
            // the whole displayed formula it sits in is what's shown.
            const inMath = tgt.closest('mjx-container, .MathJax_Display, .MJXc-display, .MathJax_CHTML, .MathJax_SVG_Display, .MathJax');
            if (inMath) {
                const disp = tgt.closest('.MJXc-display, .MathJax_Display, .MathJax_SVG_Display, mjx-container[display="true"]') || inMath;
                return disp;
            }
            // a displayed equation: an element holding nothing but display maths
            // (its text, apart from the maths itself, rendered or not, is next to nothing)
            const textBesideMath = el => {
                const c = el.cloneNode(true);
                c.querySelectorAll('mjx-container, .MathJax, .MathJax_Display, .MathJax_Preview, .MathJax_CHTML, script').forEach(x => x.remove());
                return c.textContent.replace(/\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$/g, '').replace(/\s+/g, '');
            };
            const isEq = el => el && el.nodeType === 1 && el.matches('div, p, span, td, center') &&
                (el.querySelector('mjx-container, .MathJax_Display, .MathJax_CHTML') || /\\\[|\$\$|\\begin\{/.test(el.textContent)) &&
                textBesideMath(el).length < 40 && !el.querySelector('p p');
            if (isEq(tgt)) return tgt;
            const eqParent = tgt.parentElement && !tgt.textContent.trim() && isEq(tgt.parentElement) ? tgt.parentElement : null;
            if (eqParent) return eqParent;
            const isFig = el => el && el.nodeType === 1 && (el.matches('.figure, figure, table') || (el.matches('div, p, blockquote, center') && el.querySelector('img, svg, table') && el.textContent.trim().length < 600));
            const inside = tgt.closest('.figure, figure, table');
            if (inside && inside.closest('#main-text, #preamble')) return inside.closest('.figure, figure') || inside;
            if (tgt.textContent.trim()) return null;
            let n = tgt.nextElementSibling || (tgt.parentElement && !tgt.parentElement.textContent.trim() ? tgt.parentElement.nextElementSibling : null);
            if (!n && tgt.parentElement) n = tgt.parentElement.nextElementSibling;
            return isFig(n) ? n : null;
        }

        // A link to a passage of this page rather than a section, "Theorem 1", "Definition 3",
        // "(P2)": the passage itself (a block, or the paragraph the anchor sits in) is shown,
        // as it is, formulas included. Not for headings, and not for long stretches of text.
        function findPassage(tgt) {
            if (/^H[1-6]$/.test(tgt.tagName) || tgt.closest('h1, h2, h3, h4, h5, h6, #bibliography, #sep-notes')) return null;
            let el = tgt;
            if (!el.textContent.trim()) el = el.nextElementSibling || (el.parentElement && el.parentElement.closest('p, li, blockquote, dd'));
            if (!el || /^H[1-6]$/.test(el.tagName)) return null;
            el = el.closest('p, li, blockquote, dd, div') === el ? el : (el.closest('p, li, blockquote, dd') || el);
            if (!el.closest('#main-text, #preamble') || el.matches('#main-text, #preamble, #aueditable')) return null;
            if (el.querySelector('h1, h2, h3, h4, h5, h6')) return null;
            const n = el.textContent.replace(/\s+/g, ' ').trim().length;
            return n > 10 && n < 1800 ? el : null;
        }
        function passageLabel(a, el) {
            const m = (a.textContent + ' ' + el.textContent).trim().match(/^(theorem|lemma|definition|proposition|corollary|example|principle|axiom|claim|conjecture|condition|observation|fact|premise|thesis|argument|rule|law)\b/i);
            return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() : 'Passage';
        }

        function previewKind(a) {
            if (!a.closest('#preamble, #main-text, #sep-notes, #related-entries, .sep-mnote')) return null;
            const raw = a.getAttribute('href');
            if (!raw || /^(javascript|mailto):/i.test(raw)) return null;
            let u;
            try { u = new URL(raw, location.href); } catch (e) { return null; }
            if (u.origin !== location.origin) return null;
            const norm = path => path.replace(/index\.html$/i, '').replace(/\/?$/, '/');
            const hash = u.hash ? decodeURIComponent(u.hash.slice(1)) : '';
            if (norm(u.pathname) === norm(location.pathname)) {
                if (!hash || /^note/i.test(hash)) return null;
                // Some entries link their citations to the bibliography themselves
                // ("<a href="#Neu44">von Neumann and Morgenstern (1944)</a>"): those get the
                // reference card, not a section preview.
                const tgt = document.getElementById(hash) || document.getElementsByName(hash)[0];
                const bibItem = tgt && tgt.closest('#bibliography') && !tgt.matches('h1, h2, h3, h4, #bibliography') && tgt.closest('#bibliography li, #bibliography p, #bibliography dd');
                if (bibItem) return { type: 'bib', hash, el: bibItem };
                if (tgt && tgt.closest('#bibliography')) return null;   // "see the Bibliography": just a link
                const fig = tgt && findFigure(tgt);
                if (fig) return { type: 'figure', hash, el: fig };
                const blk = tgt && findPassage(tgt);
                if (blk) return { type: 'figure', hash, el: blk, label: passageLabel(a, blk) };
                return { type: 'section', hash };
            }
            if (ENTRY_PATH.test(u.pathname)) return { type: 'entry', url: u.origin + norm(u.pathname), hash };
            // a supplement page of an entry ("extended description of Figure 1")
            if (/\/entries\/[^/]+\/(?!notes\.html?$)[^/]+\.html?$/i.test(u.pathname)) return { type: 'entry', url: u.origin + u.pathname, hash };
            return null;
        }

        // A short passage for the card: the heading and opening of the section the link points
        // to, or, for a whole entry, its opening paragraph. Cut at a sentence end near 500 chars.
        function previewExcerpt(doc, hash) {
            const clean = t => (t || '').replace(/\s+/g, ' ').trim();
            const cut = t => {
                t = clean(t);
                if (t.length <= 520) return t;
                const i = t.lastIndexOf('. ', 520);
                return (i > 260 ? t.slice(0, i + 1) : t.slice(0, 520)) + ' …';
            };
            const isHead = el => el && /^H[1-4]$/.test(el.tagName);
            const firstPara = start => {
                for (let n = start; n; n = n.nextElementSibling) {
                    if (isHead(n)) return null;
                    if (n.tagName === 'P' && clean(n.textContent).length > 30) return n;
                    const inner = n.querySelector && n.querySelector('p');
                    if (inner && clean(inner.textContent).length > 30) return inner;
                }
                return null;
            };
            if (hash) {
                const target = doc.getElementById(hash) || doc.querySelector(`a[name="${CSS.escape(hash)}"]`);
                if (target) {
                    let head = isHead(target) ? target : target.closest('h1, h2, h3, h4');
                    if (!head && isHead(target.nextElementSibling)) head = target.nextElementSibling;
                    if (!head && isHead(target.firstElementChild)) head = target.firstElementChild;   // <div id="fig1"><h3>…
                    if (head) {
                        const para = firstPara(head.nextElementSibling);
                        // (the heading number sits in its own span here, so restore the space after it)
                        const heading = clean(head.textContent).replace(/^(\d+(?:\.\d+)*\.?)(?=[^\s.\d])/, '$1 ');
                        return { heading, text: para ? cut(para.textContent) : '' };
                    }
                    const block = target.closest('p, li, blockquote, dd');
                    return { heading: '', text: block ? cut(block.textContent) : '' };
                }
            }
            // (a supplement page has no preamble or main-text: its first real paragraph will do)
            const p = [...doc.querySelectorAll('#preamble p, #main-text p')].find(x => clean(x.textContent).length > 40)
                || [...doc.querySelectorAll('#aueditable p')].find(x => clean(x.textContent).length > 40 && !x.closest('#bibliography, #academic-tools, #other-internet-resources, #related-entries, #article-copyright'));
            return { heading: '', text: p ? cut(p.textContent) : '' };
        }

        // Other entries are fetched once and kept for the visit (the last dozen).
        const previewDocs = new Map();
        function loadEntryDoc(url) {
            if (previewDocs.has(url)) return previewDocs.get(url);
            const pr = fetch(url).then(r => r.ok ? r.text() : Promise.reject())
                .then(html => new DOMParser().parseFromString(html, 'text/html'));
            pr.catch(() => previewDocs.delete(url));
            previewDocs.set(url, pr);
            if (previewDocs.size > 12) previewDocs.delete(previewDocs.keys().next().value);
            return pr;
        }

        // A preview's content ({ title, ex }) for a link to another entry. Kept for the visit and
        // in the tab's session storage, so a link hovered before is instant even on other pages.
        // For an entry's opening only the start of the page is downloaded (the opening paragraph
        // sits near the top), which is several times quicker than fetching the whole entry.
        const previewData = new Map();
        // The "macros: { name: "…", name: ["…", 2], … }" part of an entry's MathJax settings,
        // read as text (never run): name → [definition, number of arguments].
        function parseTexMacros(js) {
            const out = {};
            const at = js.search(/macros\s*:\s*\{/);
            if (at < 0) return out;
            const str = '("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\')';
            const re = new RegExp('([A-Za-z]+)\\s*:\\s*(?:' + str + '|\\[\\s*' + str + '\\s*(?:,\\s*(\\d+))?[^\\]]*\\])', 'g');
            const unq = q => q.slice(1, -1).replace(/\\(.)/g, '$1');
            re.lastIndex = at;
            let m;
            while ((m = re.exec(js))) {
                const def = m[2] || m[3];
                if (def) out[m[1]] = [unq(def), m[4] ? +m[4] : 0];
            }
            return out;
        }
        // Spell out such shortcuts in a passage of TeX: "\name" (with its {arguments}) becomes its
        // definition, a few times over for shortcuts built from others.
        function expandTexMacros(text, macros) {
            if (!macros || !text) return text;
            const names = Object.keys(macros).sort((a, b) => b.length - a.length);
            if (!names.length) return text;
            const head = new RegExp('\\\\(' + names.join('|') + ')(?![A-Za-z])', 'g');
            for (let pass = 0; pass < 3; pass++) {
                let out = '', last = 0, changed = false, m;
                head.lastIndex = 0;
                while ((m = head.exec(text))) {
                    const [def, n] = macros[m[1]];
                    let pos = m.index + m[0].length, args = [];
                    for (let a = 0; a < n; a++) {
                        while (text[pos] === ' ') pos++;
                        if (text[pos] !== '{') { args.push(text[pos] || ''); pos++; continue; }
                        let depth = 0, start = pos;
                        for (; pos < text.length; pos++) { if (text[pos] === '{') depth++; else if (text[pos] === '}' && --depth === 0) break; }
                        args.push(text.slice(start + 1, pos)); pos++;
                    }
                    out += text.slice(last, m.index) + '{' + def.replace(/#(\d)/g, (_, d) => args[d - 1] || '') + '}';
                    last = pos; head.lastIndex = pos; changed = true;
                }
                text = out + text.slice(last);
                if (!changed) break;
            }
            return text;
        }

        function entryPreview(k) {
            const key = k.url + '#' + (k.hash || '');
            if (previewData.has(key)) return previewData.get(key);
            try {
                const stored = JSON.parse(sessionStorage.getItem('sep-prev2:' + key) || 'null');
                if (stored && stored.ex && (stored.ex.text || stored.ex.heading)) { const p = Promise.resolve(stored); previewData.set(key, p); return p; }
            } catch (e) {}
            const extract = doc => {
                const h1 = doc.querySelector('#aueditable h1, h1');
                // (a supplement has no h1; its own heading names it)
                const h2 = !h1 && doc.querySelector('#aueditable h2');
                const title = h1 ? h1.textContent : h2 ? h2.textContent : (doc.title || '').replace(/\s*\(Stanford Encyclopedia of Philosophy\)\s*$/i, '');
                return { title: title.replace(/\s+/g, ' ').trim(), ex: previewExcerpt(doc, k.hash),
                    hasLocal: !!doc.querySelector('script[src="local.js"]') };
            };
            // An entry with formulas may define its own TeX shortcuts in its local.js (\Lrightarrow,
            // \const{…}); this page's MathJax doesn't know them, so they're read here and spelled
            // out in the preview's text before it is typeset.
            const withMacros = d => !d.hasLocal || !/\\[([]/.test(d.ex.text || '') ? d
                : fetch(new URL('local.js', k.url)).then(r => r.ok ? r.text() : '').then(js => ({ ...d, macros: parseTexMacros(js) }), () => d);
            const full = () => loadEntryDoc(k.url).then(extract);
            const pr = (k.hash ? full()
                : fetch(k.url, { headers: { Range: 'bytes=0-65535' } })
                    .then(r => (r.ok || r.status === 206) ? r.text() : Promise.reject())
                    .then(html => { const d = extract(new DOMParser().parseFromString(html, 'text/html')); return d.ex.text && d.title ? d : full(); })
                    .catch(full))
                .then(withMacros)
                // (an empty result isn't kept, so a later visit can try again)
                .then(d => { try { if (d.ex && (d.ex.text || d.ex.heading)) sessionStorage.setItem('sep-prev2:' + key, JSON.stringify(d)); } catch (e) {} return d; });
            pr.catch(() => previewData.delete(key));
            previewData.set(key, pr);
            return pr;
        }

        // Actions under a reference: look it up on PhilPapers or Google Scholar (a search for the
        // author's surname and the title, which puts the right item first without guessing at a
        // record), open its DOI when the reference gives one, or copy it as plain text.
        function refActions(e, withCopy = true) {
            const box = document.createElement('div');
            box.innerHTML = e.text;
            const plain = box.textContent.replace(/\s+/g, ' ').trim();
            // An article's title is in quotes (an apostrophe inside, as in “Quine’s Two Dogmas”,
            // mustn't end it); a book's is in italics. Prefer the quoted one when both appear,
            // since the italics are then the journal or collection.
            const quoted = plain.match(/“([^”]{6,})”/) || plain.match(/"([^"]{6,})"/) || plain.match(/‘(.{6,}?)’(?=[\s,.;:)]|$)/);
            const ital = box.querySelector('em, i, cite');
            const title = (quoted ? quoted[1] : ital ? ital.textContent : '').replace(/[.,;:]+$/, '').trim();
            const surname = (e.author || '').split(/[,&]|\band\b/)[0].trim().split(/\s+/).pop() || '';
            const query = (surname + ' ' + (title || plain.slice(0, 120))).trim();
            const q = encodeURIComponent(query);
            // (A DOI needs no button: the DOI in the reference itself is made a link.)
            return `<div class="sep-ref-actions">` +
                `<a href="https://philpapers.org/s/${q}" target="_blank" rel="noopener">PhilPapers</a>` +
                `<a href="https://scholar.google.com/scholar?q=${q}" target="_blank" rel="noopener">Google Scholar</a>` +
                (withCopy ? `<button type="button" class="sep-ref-copy" data-copy="${escapeHtml(plain)}">${ICONS.copy}<span>Copy</span></button>` : '') +
                `</div>`;
        }

        /* ---------- Tooltips ---------- */

        function initTooltip() {
            const tip = document.createElement('div');
            tip.id = 'sep-tip';
            tip.innerHTML = '<div id="sep-tip-label"></div><div id="sep-tip-text"></div>';
            document.body.appendChild(tip);
            const labelEl = tip.querySelector('#sep-tip-label');
            const textEl = tip.querySelector('#sep-tip-text');

            let timeout;
            // Anchors the card to the line fragment under the pointer (a link that
            // wraps has one box per line) and positions it in page coordinates, so
            // it scrolls with the text instead of staying put on screen.
            // (html may also be an element, such as a copy of a figure; wide cards are for those)
            const show = (el, label, html, ev, wide = false) => {
                clearTimeout(timeout);
                lastEl = el; lastEv = ev;
                labelEl.textContent = label;
                let needsMath = false;
                if (typeof html === 'string') {
                    textEl.innerHTML = html;
                    needsMath = /\\[([]|\$\$/.test(html);
                } else {
                    textEl.innerHTML = '';
                    textEl.appendChild(html);
                }
                tip.classList.toggle('sep-tip-wide', wide);
                // Opened by a tap, a card ends with a link to where it points (on a touch screen the
                // tap opens the card instead of following the link).
                if (touchOpen && el && el.getAttribute && el.getAttribute('href')) {
                    const href = el.getAttribute('href');
                    const u = new URL(href, location.href);
                    const samePage = u.pathname.replace(/index\.html?$/i, '') === location.pathname.replace(/index\.html?$/i, '') && !!u.hash;
                    const where = !samePage ? 'Open' : /^Note\b/.test(label) ? 'Go to note' : /^Reference|references$/.test(label) ? 'Go to bibliography' : 'Go to ' + label.toLowerCase();
                    const row = document.createElement('div');
                    row.className = 'sep-ref-actions sep-goto';
                    const go = document.createElement('a');
                    go.href = href;
                    go.textContent = where + ' →';
                    go.addEventListener('click', () => { tip.classList.remove('show'); hovered = null; });
                    row.appendChild(go);
                    textEl.appendChild(row);
                }
                const showId = ++showSeq;
                tip.classList.toggle('sep-tip-pending', needsMath);
                if (needsMath) {
                    const reveal = () => {
                        if (showId !== showSeq || !tip.classList.contains('sep-tip-pending')) return;
                        tip.style.left = '0px'; tip.style.top = '0px';   // (re-measured at its new size)
                        tip.classList.remove('sep-tip-pending');
                        position();
                    };
                    typesetMath(['sep-tip-text'], reveal);
                    setTimeout(reveal, 1500);   // (never held back longer than this)
                }
                // Measure the card at its natural width first. Left where it last was (say near
                // the right edge), it would be squeezed into the little space left there and come
                // out as a tall, narrow column.
                tip.style.left = '0px';
                tip.style.top = '0px';
                tip.classList.add('show');
                position();
            };
            let showSeq = 0, lastEl = null, lastEv = null;
            const position = () => {
                const el = lastEl, ev = lastEv;
                if (!el) return;

                const rects = [...el.getClientRects()];
                let r = rects[0] || el.getBoundingClientRect();
                if (ev && rects.length > 1) {
                    r = rects.find(q => ev.clientY >= q.top - 3 && ev.clientY <= q.bottom + 3 && ev.clientX >= q.left - 3 && ev.clientX <= q.right + 3)
                        || rects.reduce((best, q) => Math.abs(q.top - ev.clientY) < Math.abs(best.top - ev.clientY) ? q : best, r);
                }
                const h = tip.offsetHeight;
                const w = tip.offsetWidth;
                // Never above the sticky bar (or the top edge): flip above the link only if it fits there.
                const bar = document.getElementById('sep-sticky');
                const minTop = (document.documentElement.classList.contains('sep-stuck') && bar ? bar.getBoundingClientRect().bottom : 0) + 8;
                let top = r.bottom + 8;
                if (top + h > window.innerHeight - 8 && r.top - h - 8 >= minTop) top = r.top - h - 8;
                const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
                const origin = document.body.getBoundingClientRect();
                tip.style.top = (top - origin.top) + 'px';
                tip.style.left = (left - origin.left) + 'px';
            };
            const hide = () => { timeout = setTimeout(() => tip.classList.remove('show'), 250); };
            tip.onmouseenter = () => clearTimeout(timeout);
            tip.onmouseleave = hide;
            tip.addEventListener('click', ev => {
                const b = ev.target.closest('[data-copy]');
                if (!b) return;
                const done = () => { const sp = b.querySelector('span'); if (sp) { sp.textContent = 'Copied'; setTimeout(() => { sp.textContent = 'Copy'; }, 1400); } };
                (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(b.dataset.copy) : Promise.reject())
                    .then(done, () => {
                        const ta = Object.assign(document.createElement('textarea'), { value: b.dataset.copy });
                        document.body.appendChild(ta); ta.select();
                        try { document.execCommand('copy'); done(); } catch (e) {}
                        ta.remove();
                    });
            });

            // One pair of listeners for the whole page instead of one per link, so links
            // added later (notes, margin notes) get cards too, without extra work.
            const cardFor = (a, ev) => {
                if (a.classList.contains('sep-cite')) {
                    const entries = citeData.get(a);
                    if (!entries || !entries.length) return;
                    if (entries.length === 1) {
                        show(a, 'Reference', entries[0].text + refActions(entries[0]), ev);
                    } else {
                        show(a, entries.length + ' references', entries.map(e =>
                            `<div class="sep-tip-entry"><strong>${escapeHtml(e.author)} (${escapeHtml(e.year)})</strong><br>${e.text}${refActions(e)}</div>`
                        ).join(''), ev);
                    }
                    return;
                }
                const m = a.getAttribute('href') && (a.getAttribute('href').match(/#note-?(\d+)/) || a.getAttribute('href').match(/notes\.html#(\d+)$/));
                if (!m || !notesData[m[1]]) return;
                if (document.documentElement.classList.contains('sep-margin-on')) return;
                const live = document.querySelector(`#sep-notes-list [id="note-${m[1]}"] .sep-note-content, #sep-notes-list [id="note${m[1]}"] .sep-note-content`);
                if (live && live.querySelector('mjx-container, .MathJax, .MathJax_Display')) {
                    const copy = live.cloneNode(true);
                    copy.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
                    copy.querySelectorAll('.sep-note-back, a[href^="#ref"]').forEach(x => x.remove());
                    show(a, 'Note ' + m[1], copy, ev);
                    return;
                }
                show(a, 'Note ' + m[1], notesData[m[1]], ev);
            };
            // Links to another entry or a section get a preview after a short pause (0.2s), so
            // moving the pointer across the text doesn't set off a stream of cards. The download
            // starts the moment the pointer arrives, so it's usually done by the time the card
            // opens; if not, the card opens anyway with the link's own words and fills in.
            let previewTimer;
            const previewFor = (a, ev) => {
                const k = previewKind(a);
                if (!k) return;
                const pending = k.type === 'entry' ? entryPreview(k) : null;
                let ready = null;
                if (pending) pending.then(d => { ready = d; }, () => {});
                clearTimeout(previewTimer);
                if (k.type === 'figure') {
                    const copy = k.el.cloneNode(true);
                    copy.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
                    copy.removeAttribute('id');
                    copy.classList.add('sep-tip-figure');
                    if (k.label) copy.classList.add('sep-tip-passage');
                    // (called whatever the link or the caption calls it; failing that, by its content)
                    const named = (a.textContent + ' ' + ((k.el.querySelector('.figlabel, caption') || {}).textContent || '')).trim();
                    const isTable = /^table/i.test(named) || (!/^fig/i.test(named) && !k.el.querySelector('img, svg') && !!k.el.querySelector('table, tr'));
                    const isEq = /^(eq|\()/i.test(named) || (!k.el.querySelector('img, svg, table') && !!k.el.querySelector('mjx-container, .MathJax_Display, .MathJax'));
                    previewTimer = setTimeout(() => {
                        if (hovered !== a) return;
                        show(a, k.label || (isEq ? 'Equation' : isTable ? 'Table' : 'Figure'), copy, ev, !isEq && !k.label);
                    }, 0);
                    return;
                }
                if (k.type === 'bib') {
                    const e = bibEntries.find(x => x.el === k.el || x.el.contains(k.el) || k.el.contains(x.el));
                    const text = k.el.textContent.replace(/\s+/g, ' ').trim();
                    const ref = e || { text: k.el.innerHTML, author: text.split(/[,(]/)[0] };
                    show(a, 'Reference', ref.text + refActions(ref), ev);
                    return;
                }
                // (a preview of another page ends with a way to open it in a new tab, so it can be
                // read later without losing one's place here)
                const openRow = k.type === 'entry'
                    ? `<div class="sep-ref-actions"><a href="${escapeHtml(a.href)}" target="_blank" rel="noopener">Open in new tab ↗</a></div>` : '';
                const card = (label, title, ex) => {
                    if (!ex.text && !ex.heading) return;
                    const head = title ? `<strong>${escapeHtml(title)}</strong>` : '';
                    const sub = ex.heading ? `<strong>${escapeHtml(ex.heading)}</strong>` : '';
                    show(a, label, [head && !sub ? head : '', sub, ex.text ? `<p>${escapeHtml(ex.text)}</p>` : ''].filter(Boolean).join('') + openRow, ev);
                };
                const entryCard = d => card(k.hash && d.title ? d.title : /\.html?$/i.test(k.url) && !/\/index\.html?$/i.test(k.url) ? 'Supplement' : 'SEP entry', d.title,
                    d.macros ? { ...d.ex, text: expandTexMacros(d.ex.text, d.macros), heading: expandTexMacros(d.ex.heading, d.macros) } : d.ex);
                previewTimer = setTimeout(() => {
                    if (hovered !== a) return;
                    if (k.type === 'section') { card('Section', '', previewExcerpt(document, k.hash)); return; }
                    if (ready) { entryCard(ready); return; }
                    show(a, 'SEP entry', `<strong>${escapeHtml(a.textContent.replace(/\s+/g, ' ').trim())}</strong><p class="sep-tip-loading">Loading…</p>` + openRow, ev);
                    pending.then(d => { if (hovered === a) entryCard(d); }, () => { if (hovered === a) hide(); });
                }, k.type === 'section' ? 0 : 150);   // (this page's own sections show at once, like citations)
            };
            // ("see footnote 22" and the like, pointing at a note of this entry)
            const isNoteLink = a => /(^|\/|notes\.html|index\.html)#note-?\d+$/.test(a.getAttribute('href') || '') && !!a.closest('#main-text, #preamble, #sep-notes, .sep-mnote, #sep-tip');
            const target = el => {
                const a = el && el.closest && el.closest('a[href], .sep-cite');
                if (!a || tip.contains(a)) return null;
                if (a.matches('.sep-cite, sup a') || isNoteLink(a)) return a;
                return previewKind(a) ? a : null;
            };
            let hovered = null;
            // Touch screens have no hover. There, the first tap on a citation, note or preview
            // link opens its card (the browser's imitation mouse events after a tap are ignored);
            // a second tap on the same link follows it; a tap anywhere else closes the card.
            // The dimmed layer behind a box on a phone. Which box is open is watched on the three
            // boxes themselves; the layer only takes effect on phones (see the stylesheet).
            const scrim = document.createElement('div');
            scrim.id = 'sep-scrim';
            document.body.appendChild(scrim);
            const syncModal = () => {
                const open = tip.classList.contains('show') ||
                    ['sep-panel', 'sep-cite'].some(id => { const el = document.getElementById(id); return el && el.classList.contains('open'); });
                document.documentElement.classList.toggle('sep-modal-open', open);
            };
            const watched = new Set();
            const watchBoxes = () => {
                [tip, document.getElementById('sep-panel'), document.getElementById('sep-cite')].forEach(el => {
                    if (!el || watched.has(el)) return;
                    watched.add(el);
                    new MutationObserver(syncModal).observe(el, { attributes: true, attributeFilter: ['class'] });
                });
            };
            watchBoxes();
            [500, 2000, 5000].forEach(ms => setTimeout(watchBoxes, ms));
            scrim.addEventListener('click', ev => {
                ev.preventDefault();
                ev.stopPropagation();
                hovered = null;
                clearTimeout(previewTimer);
                tip.classList.remove('show');
                ['sep-panel', 'sep-cite'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el && el.classList.contains('open')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                });
                syncModal();
            });
            // While a box is open on a phone, or the contents drawer is out, the page behind stays
            // put: a drag anywhere but inside the box (or the drawer) is simply not passed on.
            // (Phones ignore the usual way of stopping a page scrolling, overflow: hidden.) Inside,
            // the box scrolls as usual and doesn't hand the scroll on to the page when it ends.
            const phoneBoxQuery = mq('screen and (max-width: 600px) and (pointer: coarse)');
            const scrollLocked = () => {
                const root = document.documentElement;
                const sug = document.getElementById('sep-suggest');
                return root.classList.contains('sep-toc-drawer') && narrowQuery.matches ||
                    root.classList.contains('sep-modal-open') && phoneBoxQuery.matches ||
                    // (the search, floating over the page or with its suggestions open, and the
                    // Search tips panel)
                    root.classList.contains('sep-search-float') || root.classList.contains('sep-tips-open') ||
                    !!(sug && sug.classList.contains('open') && phoneBoxQuery.matches);
            };
            document.addEventListener('touchmove', e => {
                if (!scrollLocked()) return;
                // (allowed only where something inside the box or drawer can itself scroll)
                const box = e.target.closest && e.target.closest('#sep-panel, #sep-cite, #sep-tip, #sep-toc, #sep-suggest, .sep-tips-card');
                for (let el = e.target; box && el && el !== box.parentElement; el = el.parentElement) {
                    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
                }
                e.preventDefault();
            }, { passive: false, capture: true });
            let lastTouch = -1e9;
            let touchOpen = false;   // (the card on screen was opened by a tap)
            let closedBy = null;     // (set when a tap just closed a card: that tap does nothing more)
            const fromTouch = () => performance.now() - lastTouch < 900;
            // A tap is handled when the finger lifts (pointerup), not on the "click" that browsers
            // send afterwards: iPhones sometimes hold that click back or send it elsewhere (to the
            // nearest link they guess the finger meant), and then nothing happened. The click that
            // follows a handled tap is swallowed, so the link isn't also followed.
            let downAt = null, tapHandled = 0;
            const openFromTap = (a, ev) => {
                hovered = a;
                touchOpen = true;
                if (a.matches('.sep-cite, sup a') || isNoteLink(a)) cardFor(a, ev);
                else previewFor(a, ev);
                // (should no card come up, for whatever reason, the tap does what it always did and
                // follows the link, rather than doing nothing at all)
                setTimeout(() => {
                    if (hovered === a && !tip.classList.contains('show') && a.href) location.assign(a.href);
                }, 800);
            };
            window.addEventListener('pointerdown', ev => {
                if (ev.pointerType !== 'touch') return;
                lastTouch = performance.now();
                downAt = { x: ev.clientX, y: ev.clientY, t: lastTouch, el: ev.target };
                // (with a card open, everything outside it is background: a tap there, the link
                // that opened it included, just closes it)
                closedBy = null;
                if (ev.target === scrim) return;   // (on a phone the dimmed layer closes it, on its own click)
                if (tip.classList.contains('show') && !tip.contains(ev.target)) {
                    closedBy = target(ev.target) || true;
                    hovered = null;
                    clearTimeout(previewTimer);
                    tip.classList.remove('show');
                }
            }, true);
            window.addEventListener('pointerup', ev => {
                if (ev.pointerType !== 'touch' || !downAt) return;
                const d = downAt;
                downAt = null;
                lastTouch = performance.now();
                if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 10 || lastTouch - d.t > 700) return;   // (a drag or a long press)
                const a = target(d.el) || target(ev.target);
                if (!a) return;
                tapHandled = lastTouch;
                if (closedBy) { closedBy = null; return; }   // (that tap only closed the card on screen)
                openFromTap(a, ev);
            }, true);
            window.addEventListener('click', ev => {
                if (!fromTouch()) return;
                // (the click that follows a tap already handled when the finger lifted, wherever
                // the browser sends it, is swallowed, once)
                if (tapHandled && performance.now() - tapHandled < 900) {
                    tapHandled = 0;
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    return;
                }
                const a = target(ev.target);
                if (!a) return;
                ev.preventDefault();
                ev.stopImmediatePropagation();
                if (closedBy) { closedBy = null; return; }
                openFromTap(a, ev);
            }, true);
            document.addEventListener('mouseover', ev => {
                if (fromTouch()) return;
                const a = target(ev.target);
                if (a) touchOpen = false;
                if (!a || a === hovered) return;
                hovered = a;
                if (a.matches('.sep-cite, sup a') || isNoteLink(a)) cardFor(a, ev);
                else previewFor(a, ev);
            });
            document.addEventListener('mouseout', ev => {
                if (!hovered || fromTouch()) return;
                if (ev.relatedTarget && hovered.contains(ev.relatedTarget)) return;
                if (target(ev.target) !== hovered) return;
                hovered = null;
                clearTimeout(previewTimer);
                hide();
            });
        }

        /* ---------- Cite this entry: a popover like the Appearance panel ---------- */

        let citeInfo = null;      // { sepHtml, sepText, bibtex, bib }
        let citeLoading = null;
        let citeCurrent = null;   // { text, html } of the format on show
        let citeAnchor = null;
        const CITE_FORMATS = [['sep', 'SEP'], ['apa', 'APA'], ['chicago', 'Chicago'], ['bibtex', 'BibTeX']];

        function initCite() {
            const pop = document.createElement('div');
            pop.id = 'sep-cite';
            pop.setAttribute('role', 'dialog');
            pop.setAttribute('aria-label', 'Cite this entry');
            pop.innerHTML = `
                <div class="sep-panel-head"><strong>Cite this entry</strong></div>
                <div class="sep-seg sep-cite-formats" role="group">${CITE_FORMATS.map(([k, l]) => `<button type="button" data-fmt="${k}">${l}</button>`).join('')}</div>
                <div class="sep-cite-out" tabindex="0"></div>
                <div class="sep-cite-foot">
                    <span class="sep-cite-note"></span>
                    <button type="button" class="sep-copy">${ICONS.copy}<span>Copy</span></button>
                </div>`;
            document.body.appendChild(pop);

            pop.querySelector('.sep-cite-formats').addEventListener('click', e => {
                const b = e.target.closest('[data-fmt]');
                if (!b) return;
                settings.citeFormat = b.dataset.fmt;
                saveSettings();
                renderCite();
            });
            pop.querySelector('.sep-copy').addEventListener('click', copyCite);
            pop.addEventListener('click', e => { if (e.target.closest('[data-retry]')) { citeInfo = null; loadCite(); renderCite(); } });

            document.addEventListener('click', e => {
                if (!pop.classList.contains('open')) return;
                if (e.target.closest('#sep-cite, [data-act="cite"]')) return;
                closeCite();
            });
            window.addEventListener('resize', () => { if (pop.classList.contains('open')) positionCite(); });
        }

        function parseBibtex(raw) {
            const f = {};
            const re = /(\w+)\s*=\s*\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g;
            let m;
            while ((m = re.exec(raw))) f[m[1].toLowerCase()] = m[2];
            for (const k in f) f[k] = f[k].replace(/\\url\{([^}]*)\}/g, '$1').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
            return f;
        }

        // Keep italics from SEP's own citation, drop every other tag.
        function citeHtml(node) {
            let out = '';
            node.childNodes.forEach(n => {
                if (n.nodeType === 3) out += escapeHtml(n.textContent);
                else if (n.nodeType === 1) {
                    const inner = citeHtml(n);
                    out += /^(EM|I|CITE)$/.test(n.tagName) ? `<i>${inner.trim()}</i>` : inner;
                }
            });
            return out.replace(/\s+/g, ' ').replace(/<i>\s*<\/i>/g, '').trim();
        }

        /* ---------- Highlights and notes ----------
           Select text in an entry and pick a colour (or press 1-8); click a highlight for its note.
           Kept in this browser only (localStorage on SEP), one record per entry, written whole.

           Revisions: each highlight keeps its text, 64 characters either side, its position, its
           section and the edition it was made in, and that record is never rewritten. On each visit
           it's looked up afresh (same place; the same text elsewhere, its surroundings deciding;
           the same text with spacing, quotes and dashes ignored; its surroundings with slightly
           reworded text between). Only an unambiguous match is shown; one that can't be found stays
           in the list with a link to the archived edition it was made in. */
        const HL_COLORS = [['Yellow', '#ffd400'], ['Red', '#ff6666'], ['Green', '#5fb236'], ['Blue', '#2ea8e5'],
            ['Purple', '#a28ae5'], ['Magenta', '#e56eee'], ['Orange', '#f19837'], ['Grey', '#aaaaaa']];
        const hlSupported = !!(window.CSS && CSS.highlights && window.Highlight);
        const hlReadable = t => (t || '').replace(/\s+/g, ' ').trim().replace(/^(\d+(?:\.\d+)*\.?)(?=\p{Lu})/u, '$1 ');
        // the SEP edition current on a date (editions begin around the 21st of Mar, Jun, Sep and Dec)
        const hlEdition = (d = new Date()) => {
            const m = d.getMonth() + (d.getDate() >= 21 ? 1 : 0), y = d.getFullYear();
            return m < 3 ? `win${y - 1}` : m < 6 ? `spr${y}` : m < 9 ? `sum${y}` : m < 12 ? `fall${y}` : `win${y}`;
        };
        const hlEditionName = c => { const m = /^(spr|sum|fall|win)(\d{4})$/.exec(c || ''); return m ? `${{ spr: 'Spring', sum: 'Summer', fall: 'Fall', win: 'Winter' }[m[1]]} ${m[2]}` : ''; };

        // One entry's record. One that can't be read is set aside under another name, never overwritten.
        function hlRead(key) {
            let raw = null;
            try { raw = localStorage.getItem(key); } catch (e) { return { items: [] }; }
            if (!raw) return { items: [] };
            try { const d = JSON.parse(raw); if (d && Array.isArray(d.items)) return d; } catch (e) {}
            try { localStorage.setItem(`sep-hl-unreadable:${key}:${Date.now()}`, raw); localStorage.removeItem(key); } catch (e) {}
            return { items: [] };
        }
        function hlMutate(key, fn) {
            const d = hlRead(key);                      // (read afresh: another tab may have saved since)
            fn(d);
            try { localStorage.setItem(key, JSON.stringify({ format: 'better-sep-highlights', v: 1, items: d.items })); return true; } catch (e) { return false; }
        }

        // The article's text as one string, with the map back to its text nodes.
        function hlModel(roots) {
            const segs = [], index = new Map();
            let text = '';
            const skip = 'script, style, mjx-assistive-mml, .MJX_Assistive_MathML, .MathJax_Preview, [data-sep-ui]';
            roots.forEach(root => {
                const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, n => n.parentElement.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
                for (let n = w.nextNode(); n; n = w.nextNode()) { index.set(n, segs.length); segs.push({ node: n, start: text.length }); text += n.data; }
                text += '\n';
            });
            return { text, segs, index };
        }
        // a point in the page → a position in the text (an element boundary: the nearest text after
        // it, or for an end, before it, skipping text that isn't the article's, like formula source)
        function hlOffset(m, node, off, atEnd) {
            const at = n => m.segs[m.index.get(n)].start;
            if (node.nodeType === 3) return m.index.has(node) ? at(node) + Math.min(off, node.data.length) : null;
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            const deepest = n => { while (n.lastChild) n = n.lastChild; return n; };
            if (!atEnd) {
                const child = node.childNodes[off];
                w.currentNode = child || deepest(node);
                if (child && m.index.has(child)) return at(child);
                for (let n = w.nextNode(); n; n = w.nextNode()) if (m.index.has(n)) return at(n);
                return null;
            }
            w.currentNode = off ? deepest(node.childNodes[off - 1]) : node;
            for (let n = w.currentNode; n; n = w.previousNode()) {
                if (m.index.has(n) && (off || node.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)) return at(n) + n.data.length;
            }
            return null;
        }
        // a position in the text → a range in the page
        function hlRange(m, start, end) {
            const point = (pos, isEnd) => {
                let lo = 0, hi = m.segs.length - 1, f = -1;
                while (lo <= hi) { const mid = (lo + hi) >> 1; if (m.segs[mid].start <= pos) { f = mid; lo = mid + 1; } else hi = mid - 1; }
                if (f < 0) return null;
                if (isEnd && f > 0 && pos === m.segs[f].start) f--;          // (an end belongs to the node before)
                const s = m.segs[f];
                return [s.node, Math.min(pos - s.start, s.node.data.length)];
            };
            const a = point(start), b = point(end, true);
            if (!a || !b) return null;
            try { const r = document.createRange(); r.setStart(...a); r.setEnd(...b); return r.collapsed ? null : r; } catch (e) { return null; }
        }

        // Finding a saved highlight in the text as it is now.
        const HL_EQUIV = { '‘': "'", '’': "'", '‚': "'", '′': "'", '“': '"', '”': '"', '„': '"', '″': '"', '‐': '-', '‑': '-', '‒': '-', '–': '-', '—': '-', '−': '-' };
        function hlNormal(s) {
            let t = ''; const map = [];
            for (let i = 0; i < s.length; i++) if (!/\s/.test(s[i])) { t += HL_EQUIV[s[i]] || s[i]; map.push(i); }
            return { text: t, map };
        }
        const commonEnd = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; };
        const commonStart = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
        // the best of several places, or none if two are equally good
        function hlBest(c) {
            c.sort((x, y) => y.ctx - x.ctx || x.dist - y.dist);
            return c[1] && c[1].ctx === c[0].ctx && c[1].dist === c[0].dist ? null : c[0] || null;
        }
        function hlAnchor(text, item) {
            const { exact, prefix, suffix } = item.quote, pos = (item.pos || {}).start ?? -1;
            const search = (hay, needle, pre, suf, back) => {
                const c = [];
                for (let i = needle ? hay.indexOf(needle) : -1; i >= 0; i = hay.indexOf(needle, i + 1)) {
                    const r = back(i, i + needle.length);
                    if (r) c.push({ ...r, ctx: commonEnd(pre, hay.slice(Math.max(0, i - pre.length), i)) + commonStart(suf, hay.slice(i + needle.length, i + needle.length + suf.length)), dist: Math.abs(r.start - pos) });
                }
                return c;
            };
            // 1-2. the same text, at its place or elsewhere
            const c2 = search(text, exact, prefix, suffix, (s, e) => ({ start: s, end: e }));
            const two = hlBest(c2);
            if (two) return { start: two.start, end: two.end, approx: false };
            if (c2.length > 1) return null;
            // 3. spacing, quote marks and dashes ignored
            const N = hlNormal(text), ne = hlNormal(exact).text, np = hlNormal(prefix).text, ns = hlNormal(suffix).text;
            const back = (s, e) => N.map[s] === undefined || N.map[e - 1] === undefined ? null : { start: N.map[s], end: N.map[e - 1] + 1 };
            const c3 = search(N.text, ne, np, ns, back);
            const three = hlBest(c3);
            if (three) return { start: three.start, end: three.end, approx: true };
            if (c3.length > 1) return null;
            // 4. its surroundings intact, slightly reworded text between them
            const pre = np.slice(-24), suf = ns.slice(0, 24), slack = Math.max(2, Math.ceil(ne.length * 0.25));
            if (pre.length < 8 || suf.length < 8 || !ne) return null;
            const c4 = [];
            for (let i = N.text.indexOf(pre); i >= 0; i = N.text.indexOf(pre, i + 1)) {
                const s = i + pre.length, j = N.text.indexOf(suf, s);
                if (j > s && Math.abs(j - s - ne.length) <= slack) { const r = back(s, j); if (r) c4.push({ ...r, ctx: 0, dist: Math.abs(r.start - pos) }); }
            }
            const four = hlBest(c4);
            return four ? { start: four.start, end: four.end, approx: true } : null;
        }

        function initHighlights() {
            const m0 = location.pathname.match(/^(?:\/archives\/([a-z]+\d{4}))?\/entries\/([^/]+)\/(?:index\.html?)?$/i);
            // (not on phones: selecting text there belongs to the phone's own menu)
            if (!m0 || !hlSupported || document.getElementById('sep-hl-bar') || mq('screen and (max-width: 600px) and (pointer: coarse)').matches) return;
            const pageEd = (m0[1] || '').toLowerCase(), slug = m0[2];
            const KEY = 'sep-hl:' + (pageEd ? pageEd + '/' : '') + slug, MAIN = 'sep-hl:' + slug;
            const roots = () => ['preamble', 'main-text'].map(id => document.getElementById(id)).filter(Boolean);
            if (!roots().length) return;
            // (formulas, including the quick stand-ins SEP's maths renderer shows before the finished
            // ones, and raised or lowered marks and indices)
            const MATH = 'mjx-container, .MathJax, .MathJax_CHTML, .mjx-chtml, .MathJax_SVG, .MathJax_Preview, sup, sub';
            const DARK = ':root:is([data-sep-theme="dusk"], [data-sep-theme="dark"], [data-sep-theme="black"])';
            const style = document.createElement('style');
            // (solid tints, mixed with the page, so overlaps can't show as seams; chosen so links keep
            // their contrast on every colour; on dark pages a quiet tint and the colour as a line)
            style.textContent = HL_COLORS.map(([, c], i) => `
                ::highlight(sep-hl-${i + 1}) { background-color: color-mix(in srgb, ${c} 42%, var(--bg)); }
                ::highlight(sep-hl-sel-${i + 1}) { background-color: color-mix(in srgb, ${c} 55%, var(--bg)); }
                @media screen { ${DARK} ::highlight(sep-hl-${i + 1}) { background-color: color-mix(in srgb, ${c} 22%, var(--bg)); text-decoration: underline 2px ${c}; text-underline-offset: 0.28em; text-decoration-skip-ink: none; }
                ${DARK} ::highlight(sep-hl-sel-${i + 1}) { background-color: color-mix(in srgb, ${c} 34%, var(--bg)); } }`).join('') + `
                @media screen {
                ${DARK} #aueditable .sep-hl-math { --hlc: color-mix(in srgb, var(--sw) 22%, var(--bg)); }
                ${DARK} #aueditable .sep-hl-math.sep-hl-math-sel { --hlc: color-mix(in srgb, var(--sw) 34%, var(--bg)); }
                ${DARK} #aueditable .sep-hl-math::before { box-shadow: inset 0 -2px 0 var(--sw); } }`;
            document.head.appendChild(style);

            let shown = [], unplaced = [];              // [{ item, home, range, approx }] / [{ item, home }]
            const records = () => hlRead(KEY).items.map(item => ({ item, home: KEY }))
                // (an archived page also shows what was made in its edition on the live entry)
                .concat(pageEd ? hlRead(MAIN).items.filter(it => it.edition && it.edition.code === pageEd).map(item => ({ item, home: MAIN })) : []);

            function draw() {
                const model = hlModel(roots());
                shown = []; unplaced = [];
                records().forEach(rec => {
                    const at = hlAnchor(model.text, rec.item), range = at && hlRange(model, at.start, at.end);
                    if (range) shown.push({ ...rec, range, approx: at.approx }); else unplaced.push(rec);
                });
                marks();
                for (let i = 1; i <= 8; i++) {
                    const rs = shown.filter(s => (s.item.color || 1) === i).flatMap(s => outsideMarks(s.range));
                    if (rs.length) CSS.highlights.set(`sep-hl-${i}`, new Highlight(...rs)); else CSS.highlights.delete(`sep-hl-${i}`);
                }
                if (editing) { const cur = shown.find(x => x.item.id === editing.item.id); if (cur) { editing = cur; select(cur); } else closeCard(); }
                marginNotes();
                noteMarks();
                renderList();
                document.querySelectorAll('[data-act="highlights"]').forEach(b => { b.hidden = !shown.length && !unplaced.length; });
            }
            // The page's text changes in the first seconds (formulas typeset, citations linked), so the
            // highlights are looked up again a few times then; nothing is done on pages without any.
            [1200, 3000, 6000, 10000, 19000].forEach(t => setTimeout(() => { if (shown.length || unplaced.length) draw(); }, t));
            // (formulas can take longer on a slow connection: while there are highlights, the count of
            // finished formulas is checked now and then for a minute, and the page redrawn when it changes)
            const formulaCount = () => document.querySelectorAll('.MathJax_CHTML, .MathJax_SVG, mjx-container').length;
            let lastCount = formulaCount(), checks = 0;
            const poll = setInterval(() => {
                if (++checks > 30) return clearInterval(poll);
                if (!shown.length && !unplaced.length) return;
                const c = formulaCount();
                if (c !== lastCount) { lastCount = c; draw(); }
            }, 2000);
            window.addEventListener('storage', e => { if (e.key === KEY || e.key === MAIN) draw(); });

            /* Formulas and footnote marks in a highlight. The browser paints highlights behind text,
               and these are boxes rather than text (or small, raised text), so they came out as broken
               patches; instead each gets a band of its own, the height of the words' highlight on its
               line. A formula on its own line gets a band over its symbols, and its number one of its
               own, each only if the highlight takes it in. */
            let marked = new Map();                     // element → band kind ('inline' | 'block' | 'label')
            const labelOf = el => el.querySelector('[id^="mjx-eqn-"], .mjx-label');
            const isBlock = el => getComputedStyle(el).display === 'block';
            function setVars(el, vars) { Object.entries(vars).forEach(([k, v]) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); }); }
            // the text letter next to an element on its line (dir -1 before, +1 after)
            function neighbour(el, dir) {
                const w = document.createTreeWalker(el.closest('p, li, td, blockquote, dd, div') || el.parentElement, NodeFilter.SHOW_TEXT);
                w.currentNode = el;
                for (let n = dir < 0 ? w.previousNode() : w.nextNode(); n; n = dir < 0 ? w.previousNode() : w.nextNode()) {
                    if (el.contains(n) || n.parentElement.closest(MATH + ', script, .MJX_Assistive_MathML, .MathJax_Preview')) continue;
                    const i = dir < 0 ? n.data.search(/\S\s*$/) : n.data.search(/\S/);
                    if (i < 0) { if (n.data.length) return { space: true }; continue; }
                    const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
                    const rects = r.getClientRects();
                    return { rect: rects[dir < 0 ? rects.length - 1 : 0], space: dir < 0 ? i < n.data.length - 1 : i > 0 };
                }
                return {};
            }
            function bandInline(el) {
                const box = el.getBoundingClientRect(), before = neighbour(el, -1), after = neighbour(el, 1);
                const ref = [before.rect, after.rect].find(q => q && q.bottom > box.top && q.top < box.bottom);
                setVars(el, { '--pl': before.space ? '0.14em' : '0px', '--pr': after.space ? '0.14em' : '0px' });
                // (in em rather than pixels, so the band keeps its place in print, where the text is smaller)
                const fs = parseFloat(getComputedStyle(el).fontSize) || 16, em = v => (v / fs).toFixed(3) + 'em';
                if (ref) setVars(el, { '--bt': em(ref.top - box.top), '--bh': em(ref.height) });
            }
            function symbols(el) {
                const label = labelOf(el);
                const rs = [...el.querySelectorAll('.mjx-char, mjx-c')].filter(c => !(label && label.contains(c))).map(c => c.getBoundingClientRect()).filter(r => r.width);
                return rs.length ? { left: Math.min(...rs.map(r => r.left)), right: Math.max(...rs.map(r => r.right)), top: Math.min(...rs.map(r => r.top)), bottom: Math.max(...rs.map(r => r.bottom)) } : null;
            }
            function bandBlock(el) {
                const box = el.getBoundingClientRect(), q = symbols(el);
                // (measured in em and from the middle of the line, since the formula is centred: so in
                // print, in a narrower column and smaller type, the band is still over the formula)
                const fs = parseFloat(getComputedStyle(el).fontSize) || 16, em = v => (v / fs).toFixed(3) + 'em';
                if (q) setVars(el, { '--bl': `calc(50% + ${em(q.left - 8 - (box.left + box.width / 2))})`, '--bw': em(q.right - q.left + 16), '--bt': em(q.top - box.top - 4), '--bh': em(q.bottom - q.top + 8) });
            }
            // the formulas and marks a range touches
            function mathIn(range) {
                let scope = range.commonAncestorContainer;
                if (scope.nodeType !== 1) scope = scope.parentElement;
                if (!scope.matches('#preamble, #main-text')) scope = scope.closest('p, li, blockquote, td, dd, div') || scope;
                return [...scope.querySelectorAll(MATH)].concat(scope.matches(MATH) ? [scope] : []).filter(el => !el.parentElement.closest(MATH) && range.intersectsNode(el));
            }
            function marks() {
                const want = new Map();                 // element → [kind, colour]
                shown.forEach(s => {
                    const c = HL_COLORS[(s.item.color || 1) - 1][1];
                    mathIn(s.range).forEach(el => {
                        if (!isBlock(el)) return want.set(el, ['inline', c]);
                        const label = labelOf(el), inner = label && (label.querySelector('.mjx-mtext, .mjx-mrow') || label);
                        if (label && s.range.intersectsNode(label)) want.set(inner, ['label', c]);
                        if (!label || [...el.querySelectorAll('.mjx-char, mjx-c')].some(ch => !label.contains(ch) && s.range.intersectsNode(ch))) want.set(el, ['block', c]);
                    });
                });
                // (only what changes is touched, so nothing is laid out again for nothing)
                marked.forEach((kind, el) => { if (!want.has(el)) { el.classList.remove('sep-hl-math', 'sep-hl-math-sel', 'sep-hl-math-block', 'sep-hl-math-label'); ['--sw', '--bt', '--bh', '--pl', '--pr', '--bl', '--bw'].forEach(v => el.style.removeProperty(v)); } });
                want.forEach(([kind, c], el) => {
                    setVars(el, { '--sw': c });
                    el.classList.add('sep-hl-math');
                    if (kind === 'block') { el.classList.add('sep-hl-math-block'); bandBlock(el); }
                    else if (kind === 'label') el.classList.add('sep-hl-math-label');
                    else bandInline(el);
                });
                marked = new Map([...want].map(([el, [kind]]) => [el, kind]));
            }
            // a highlight's range without the formulas and marks in it (they have their bands)
            function outsideMarks(range) {
                const inside = mathIn(range);
                const parts = []; let cur = range.cloneRange();
                inside.forEach(el => {
                    const before = cur.cloneRange(); before.setEndBefore(el);
                    if (!before.collapsed && before.toString()) parts.push(before);
                    cur.setStartAfter(el);
                });
                if (!cur.collapsed && cur.toString()) parts.push(cur);
                return inside.length ? parts : [range];
            }

            // ---- a highlight with a note shows a small folded corner at its start, as Zotero marks
            // them (not when the notes are out in the margin anyway) ----
            // (each corner sits inside the paragraph it marks, so it moves with the text when the
            // layout shifts, as when the contents column is hidden; a change of width, which can move
            // where the passage starts, places them again)
            function noteMarks() {
                document.querySelectorAll('.sep-hl-notemark').forEach(m => m.remove());
                if (document.documentElement.classList.contains('sep-margin-on')) return;
                shown.filter(s => (s.item.note || '').trim()).forEach(s => {
                    let r = [...s.range.getClientRects()].find(q => q.width && q.height < 80);
                    const start = s.range.startContainer;
                    // (a highlight that starts with a formula on its own line: the corner of its band)
                    const block = [...marked.keys()].find(el => marked.get(el) === 'block' && el.contains(start.nodeType === 1 ? start : start.parentElement));
                    const q = block && symbols(block);
                    if (q) r = { left: q.left - 8, top: q.top - 4, width: 1, height: 1 };
                    const host = (start.nodeType === 1 ? start : start.parentElement).closest('p, li, blockquote, dd, td, h2, h3, h4, #preamble, #main-text');
                    if (!r || !host) return;
                    host.classList.add('sep-hl-markhost');
                    const h = host.getBoundingClientRect();
                    const m = document.createElement('span');
                    m.className = 'sep-hl-notemark';
                    m.setAttribute('data-sep-ui', '');
                    m.setAttribute('aria-hidden', 'true');
                    m.style.cssText = `--sw:${HL_COLORS[(s.item.color || 1) - 1][1]};left:${Math.round(r.left - h.left - host.clientLeft)}px;top:${Math.round(r.top - h.top - host.clientTop)}px${q ? ';margin:0' : ''}`;
                    host.appendChild(m);
                });
            }
            if (window.ResizeObserver) new ResizeObserver(() => { if (document.querySelector('.sep-hl-notemark')) noteMarks(); }).observe(document.getElementById('main-text') || document.body);

            // ---- notes in the margin, when margin notes are chosen ----
            const marginEls = new Map();
            function marginNotes() {
                const noted = shown.filter(s => (s.item.note || '').trim()), had = readerNotesOn;
                readerNotesOn = noted.length > 0;
                if (readerNotesOn && !document.getElementById('sep-margin') && hasNotesFlag === false) initMarginNotes();
                const margin = document.getElementById('sep-margin');
                if (readerNotesOn && !margin) { setTimeout(marginNotes, 800); return; }   // (SEP's notes arrive first)
                const keep = new Set();
                if (margin) noted.forEach(s => {
                    keep.add(s.item.id);
                    let el = marginEls.get(s.item.id);
                    if (!el) {
                        el = Object.assign(document.createElement('div'), { className: 'sep-mnote sep-mnote-reader' });
                        el.setAttribute('data-sep-ui', '');
                        el.addEventListener('click', () => { const cur = shown.find(x => x.item.id === el.dataset.id); if (cur) openCard(cur, false); });
                        margin.appendChild(el);
                        marginEls.set(s.item.id, el);
                    }
                    el.dataset.id = s.item.id;
                    el.style.setProperty('--sw', HL_COLORS[(s.item.color || 1) - 1][1]);
                    if (el.textContent !== s.item.note.trim()) el.textContent = s.item.note.trim();
                    el._range = s.range;
                });
                marginEls.forEach((el, id) => { if (!keep.has(id)) { el.remove(); marginEls.delete(id); } });
                marginExtras = () => [...marginEls.values()].map(el => ({ note: el, top: () => (el._range.getClientRects()[0] || el._range.getBoundingClientRect()).top }));
                if (had !== readerNotesOn) updateRail();
                scheduleMarginLayout();
            }

            // ---- placing the bar and the card: under the passage, centred on it; above it when its
            // end is out of view; mid-window when it fills the window; held at the window's edge once
            // it has scrolled away. Measured once on opening, so scrolling only moves them; next to
            // the passage they're placed in the page itself, so they scroll with it exactly. ----
            const swatches = (cur) => HL_COLORS.map(([name, c], i) => `<button type="button" class="sep-hl-swatch${cur === i + 1 ? ' on' : ''}" data-color="${i + 1}" style="--sw:${c}" aria-label="${name} (${i + 1})"></button>`).join('');
            const bar = Object.assign(document.createElement('div'), { id: 'sep-hl-bar', innerHTML: swatches(0) });
            const card = Object.assign(document.createElement('div'), { id: 'sep-hl-edit' });
            [bar, card].forEach(el => { el.setAttribute('data-sep-ui', ''); document.body.appendChild(el); });
            function measure(el, range) {
                // (the lines, and for a formula on its own line its symbols: its number sits far to one side)
                const boxes = [...range.getClientRects()].filter(r => r.width && r.height && r.height < 80);
                mathIn(range).filter(isBlock).forEach(e => {
                    const label = labelOf(e), lr = label && label.getBoundingClientRect(), q = symbols(e);
                    if (lr) for (let i = boxes.length - 1; i >= 0; i--) if (boxes[i].left >= lr.left - 1 && boxes[i].right <= lr.right + 1 && boxes[i].top >= lr.top - 1 && boxes[i].bottom <= lr.bottom + 1) boxes.splice(i, 1);
                    if (q) boxes.push(q);
                });
                if (!boxes.length) boxes.push(range.getBoundingClientRect());
                const lft = Math.min(...boxes.map(b => b.left)), rgt = Math.max(...boxes.map(b => b.right));
                return { w: el.offsetWidth, h: el.offsetHeight, cx: (lft + rgt) / 2,
                    top: Math.min(...boxes.map(b => b.top)) + scrollY, bottom: Math.max(...boxes.map(b => b.bottom)) + scrollY };
            }
            function position(el, g) {
                if (!g) return;
                const vt = document.documentElement.classList.contains('sep-stuck') ? (document.getElementById('sep-sticky') || {}).offsetHeight || 0 : 0;
                const vb = innerHeight, top = g.top - scrollY, bottom = g.bottom - scrollY, { w, h } = g;
                const x = Math.max(8, Math.min(g.cx - w / 2, innerWidth - w - 8));
                let y, inPage = false;
                if (bottom < vt) y = vt + 8;
                else if (top > vb) y = vb - 8 - h;
                else if (bottom + 8 + h <= vb - 8) { y = g.bottom + 8; inPage = true; }
                else if (top - 8 - h >= vt + 8) { y = g.top - 8 - h; inPage = true; }
                else y = vt + (vb - vt - h) / 2;
                el.style.position = inPage ? 'absolute' : 'fixed';
                el.style.transform = `translate(${Math.round(inPage ? x + scrollX : x)}px, ${Math.round(y)}px)`;
            }
            const geo = new Map();
            const place = (el, range) => { geo.set(el, measure(el, range)); position(el, geo.get(el)); };
            let raf = 0;
            window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; geo.forEach((g, el) => el.classList.contains('show') && position(el, g)); }); }, { passive: true });
            window.addEventListener('resize', () => { if (pending) place(bar, pending.range); if (editing) place(card, editing.range); });

            // ---- the bar over a selection ----
            let pending = null;
            const hideBar = () => { bar.classList.remove('show'); pending = null; };
            function selectionInfo() {
                const sel = getSelection();
                if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
                const r = sel.getRangeAt(0), inRoot = n => roots().some(root => root.contains(n));
                if (!inRoot(r.startContainer) || !inRoot(r.endContainer)) return null;
                const m = hlModel(roots());
                let s = hlOffset(m, r.startContainer, r.startOffset), e = hlOffset(m, r.endContainer, r.endOffset, true);
                if (s === null || e === null || e <= s) return null;
                while (s < e && /\s/.test(m.text[s])) s++;
                while (e > s && /\s/.test(m.text[e - 1])) e--;
                // (whole words: a drag begun or ended partway through a word takes in all of it)
                const wordy = c => /[\p{L}\p{N}]/u.test(c || '');
                while (s > 0 && wordy(m.text[s - 1]) && wordy(m.text[s])) s--;
                while (e < m.text.length && wordy(m.text[e - 1]) && wordy(m.text[e])) e++;
                return e - s < 2 ? null : { m, s, e, range: hlRange(m, s, e) || r.cloneRange() };
            }
            const offerBar = () => setTimeout(() => {
                const info = selectionInfo();
                if (!info) return hideBar();
                closeCard(); pending = info; bar.classList.add('show'); place(bar, info.range);
            }, 0);
            document.addEventListener('mouseup', e => { if (!(e.target.closest && e.target.closest('#sep-hl-bar, #sep-hl-edit, #sep-hl-list'))) offerBar(); });
            document.addEventListener('keyup', e => { if (e.shiftKey && /^Arrow/.test(e.key)) offerBar(); });
            bar.addEventListener('mousedown', e => e.preventDefault());           // (keeps the selection)
            bar.addEventListener('click', e => { const sw = e.target.closest('[data-color]'); if (sw) create(+sw.dataset.color); });
            function sectionOf(range) {
                const n = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
                let last = '';
                for (const h of document.querySelectorAll('#main-text h2, #main-text h3, #main-text h4')) {
                    if (!(h.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
                    last = hlReadable(h.textContent);
                }
                return last;
            }
            function create(color) {
                if (!pending) return;
                const { m, s, e, range } = pending;
                // (the same text again just changes the colour of the highlight already there)
                const same = shown.find(x => hlOffset(m, x.range.startContainer, x.range.startOffset) === s && hlOffset(m, x.range.endContainer, x.range.endOffset, true) === e);
                const ok = same ? hlMutate(same.home, d => { const it = d.items.find(x => x.id === same.item.id); if (it) Object.assign(it, { color, updated: Date.now() }); })
                    : hlMutate(KEY, d => d.items.push({
                        id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), color, note: '',
                        quote: { exact: m.text.slice(s, e), prefix: m.text.slice(Math.max(0, s - 64), s), suffix: m.text.slice(e, e + 64) },
                        pos: { start: s, end: e }, section: sectionOf(range),
                        edition: { code: pageEd || hlEdition() }, created: Date.now(), updated: Date.now()
                    }));
                if (!ok) return alert('The highlight couldn’t be saved: this browser’s storage for SEP is full or blocked.');
                getSelection().removeAllRanges();
                hideBar();
                draw();
            }

            // ---- the card for one highlight: its colour and note ----
            // Opening a highlight without a note (by clicking it, or in the list) opens the note for
            // writing; one with a note is selected: shown deeper, its note in a grey box, and Delete
            // removes it. Delete in an empty note does too (a fresh press, not a held one).
            let editing = null, emptySince = 0;
            function select(s) {
                for (let i = 1; i <= 8; i++) CSS.highlights.delete(`sep-hl-sel-${i}`);
                marked.forEach((k, el) => el.classList.remove('sep-hl-math-sel'));
                if (!s) return;
                const sel = new Highlight(...outsideMarks(s.range)); sel.priority = 1;
                CSS.highlights.set(`sep-hl-sel-${s.item.color || 1}`, sel);
                marked.forEach((k, el) => { if (s.range.intersectsNode(el)) el.classList.add('sep-hl-math-sel'); });
            }
            function openCard(s, write) {
                editing = s;
                card.innerHTML = `<div class="sep-hl-edit-row">${swatches(s.item.color || 1)}</div>
                    <textarea placeholder="Add a note…" rows="2" aria-label="Note" writingsuggestions="false" autocomplete="off" data-gramm="false" data-enable-grammarly="false"></textarea>
                    ${s.approx ? '<div class="sep-hl-hint">The text has changed slightly since you highlighted it.</div>' : ''}`;
                const ta = card.querySelector('textarea');
                ta.value = s.item.note || '';
                emptySince = ta.value ? 0 : performance.now() - 1000;
                // (a formula is focusable for SEP's maths menu; clicking one left its focus ring)
                if (document.activeElement && document.activeElement.closest && document.activeElement.closest(MATH)) document.activeElement.blur();
                select(s);
                card.classList.add('show');
                place(card, s.range);
                if (write) ta.focus({ preventScroll: true });
            }
            function closeCard() { card.classList.remove('show'); editing = null; select(null); }
            const update = (fn) => { const { item, home } = editing; hlMutate(home, d => { const it = d.items.find(x => x.id === item.id); if (it) { fn(it); it.updated = Date.now(); } }); fn(item); };
            function remove() { const { item, home } = editing; hlMutate(home, d => { d.items = d.items.filter(x => x.id !== item.id); }); closeCard(); draw(); }
            let noteTimer = 0;
            card.addEventListener('input', e => {
                if (!editing || e.target.tagName !== 'TEXTAREA') return;
                const val = e.target.value;
                clearTimeout(noteTimer);
                noteTimer = setTimeout(() => { update(it => { it.note = val; }); renderList(); marginNotes(); noteMarks(); }, 300);
            });
            card.addEventListener('mousedown', e => { if (e.target.closest('.sep-hl-swatch')) e.preventDefault(); });  // (the cursor stays in the note)
            card.addEventListener('click', e => {
                const sw = e.target.closest('[data-color]');
                if (!sw || !editing) return;
                const id = editing.item.id;
                update(it => { it.color = +sw.dataset.color; });
                card.querySelectorAll('.sep-hl-swatch').forEach(b => b.classList.toggle('on', b === sw));
                draw();
                editing = shown.find(x => x.item.id === id) || editing;
                select(editing);
            });
            card.addEventListener('keydown', e => {
                if (e.target.tagName === 'TEXTAREA' && /^(Backspace|Delete)$/.test(e.key) && e.target.value === '' && !e.repeat && emptySince && performance.now() - emptySince > 350) { e.preventDefault(); remove(); }
            });
            card.addEventListener('keyup', e => { if (e.target.tagName === 'TEXTAREA') emptySince = e.target.value ? 0 : emptySince || performance.now(); });
            document.addEventListener('keydown', e => {
                if (bar.classList.contains('show') && /^[1-8]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); return create(+e.key); }
                // (Esc closes the card or bar only when it's what you're in: in the search field or
                // another panel, Esc belongs to that)
                if (e.key === 'Escape') {
                    const a = document.activeElement, elsewhere = a && a !== document.body && !card.contains(a) && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
                    if (!elsewhere) { hideBar(); if (editing) closeCard(); if (list.classList.contains('open')) toggleList(false); }
                    return;
                }
                if (!editing || e.metaKey || e.ctrlKey || e.altKey) return;
                const a = document.activeElement;
                if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
                // (on a selected highlight: Enter writes in its note, Delete removes it)
                if (e.key === 'Enter') { e.preventDefault(); const ta = card.querySelector('textarea'); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
                else if (/^(Backspace|Delete)$/.test(e.key)) { e.preventDefault(); remove(); }
            }, true);
            // (copying with a highlight open, nothing else selected and no note being written: the passage)
            document.addEventListener('copy', e => {
                if (!editing) return;
                const ta = card.querySelector('textarea'), inNote = document.activeElement === ta, sel = getSelection();
                if (inNote ? ta.value || ta.selectionStart !== ta.selectionEnd : sel && !sel.isCollapsed) return;
                e.preventDefault(); e.clipboardData.setData('text/plain', hlReadable(editing.item.quote.exact));
            });
            // (moving to anything else, as when "/" opens the search, closes the card)
            document.addEventListener('focusin', e => { if (editing && !card.contains(e.target) && !(e.target.closest && e.target.closest('.sep-mnote-reader'))) closeCard(); });
            document.addEventListener('mousedown', e => {
                const t = e.target.closest ? e.target : null;
                if (!(t && t.closest('#sep-hl-bar'))) bar.classList.remove('show');
                if (editing && !(t && t.closest('#sep-hl-edit, .sep-mnote-reader'))) closeCard();
                if (list.classList.contains('open') && !(t && t.closest('#sep-hl-list, [data-act="highlights"]'))) toggleList(false);
            }, true);
            document.addEventListener('click', e => {
                if (!e.target.closest || e.target.closest('#sep-hl-edit, #sep-hl-bar, #sep-hl-list, .sep-mnote-reader, a, button, input, textarea')) return;
                if (!getSelection().isCollapsed) return;
                // (a click anywhere in a highlighted line counts, including the space between lines,
                // which is wide with Better SEP's line spacing)
                const lead = r => { const lh = parseFloat(getComputedStyle(document.getElementById('aueditable') || document.body).lineHeight) || r.height; return Math.max(0, (lh - r.height) / 2) + 1; };
                // (where highlights overlap, the smallest one under the click is the one meant: a word
                // marked inside a longer highlighted passage opens the word's)
                const under = shown.filter(s => [...s.range.getClientRects()].some(r => { const p = lead(r); return e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - p && e.clientY <= r.bottom + p; }));
                const hit = under.sort((a, b) => a.item.quote.exact.length - b.item.quote.exact.length)[0]
                    || shown.find(s => [...marked.keys()].some(el => s.range.intersectsNode(el) && el.contains(e.target)));
                if (hit) openCard(hit, !(hit.item.note || '').trim());
            });

            // ---- the entry's highlights, listed (by section, with a colour filter) ----
            const list = Object.assign(document.createElement('div'), { id: 'sep-hl-list' });
            list.setAttribute('data-sep-ui', ''); list.setAttribute('role', 'dialog'); list.setAttribute('aria-label', 'Highlights');
            document.body.appendChild(list);
            let filter = 0, rows = [];
            function renderList() {
                if (!list.classList.contains('open')) return;
                // (in reading order; any no longer found in the entry come last, under a heading of their own)
                const all = shown.map(s => ({ ...s, placed: true })).sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range))
                    .concat(unplaced.map(u => ({ ...u, placed: false })).sort((a, b) => ((a.item.pos || {}).start || 0) - ((b.item.pos || {}).start || 0)));
                const used = [...new Set(all.map(s => s.item.color || 1))].sort();
                if (!used.includes(filter)) filter = 0;
                rows = all.filter(s => !filter || (s.item.color || 1) === filter);
                let section = null;
                list.innerHTML = `<div class="sep-panel-head sep-hl-list-head"><strong>Highlights <span class="sep-hl-count">${all.length}</span></strong>` +
                    (used.length > 1 ? `<span class="sep-hl-filters">${used.map(c => `<button type="button" class="sep-hl-filter${filter === c ? ' on' : ''}" data-filter="${c}" style="--sw:${HL_COLORS[c - 1][1]}" aria-label="Only ${HL_COLORS[c - 1][0].toLowerCase()}" aria-pressed="${filter === c}"></button>`).join('')}</span>` : '') +
                    `<button type="button" class="sep-hl-icon" data-act="copy" aria-label="Copy highlights" title="Copy highlights">${ICONS.copy}</button></div>` +
                    rows.map((s, i) => {
                        const sec = s.placed ? hlReadable(s.item.section) || 'Opening' : 'Not found in this version', code = (s.item.edition || {}).code;
                        const head = sec !== section ? `<div class="sep-hl-section">${escapeHtml(sec)}</div>` : '';
                        section = sec;
                        const status = s.placed ? (s.approx ? 'Text changed slightly' : '')
                            : `${code ? `<a href="${location.origin}/archives/${code}/entries/${slug}/#:~:text=${encodeURIComponent(hlReadable(s.item.quote.exact).slice(0, 300))}" target="_blank" rel="noopener">Open in the ${hlEditionName(code)} edition ↗</a>` : ''}`;
                        return head + `<div class="sep-hl-item${s.placed ? '' : ' gone'}" data-i="${i}" style="--sw:${HL_COLORS[(s.item.color || 1) - 1][1]}"><div class="sep-hl-quote">${escapeHtml(hlReadable(s.item.quote.exact))}</div>` +
                            (s.item.note ? `<div class="sep-hl-note">${escapeHtml(s.item.note)}</div>` : '') + (status ? `<span class="sep-hl-status">${status}</span>` : '') + '</div>';
                    }).join('');
            }
            // Copied as an outline that reads as plain text and pastes cleanly into Markdown notes.
            function copyAll(btn) {
                const names = extractAuthors().map(x => hlReadable(x.name)).filter(Boolean);
                const lines = [`# ${hlReadable((document.querySelector('#aueditable h1') || {}).textContent || document.title)}`,
                    [names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1], 'Stanford Encyclopedia of Philosophy'].filter(Boolean).join(', '),
                    location.origin + location.pathname.replace(/index\.html?$/, '')];
                let section = null;
                rows.forEach(s => {
                    const sec = hlReadable(s.item.section) || 'Opening';
                    if (sec !== section) lines.push('', `## ${sec}`), section = sec;
                    lines.push('', `> ${hlReadable(s.item.quote.exact)}`);
                    if ((s.item.note || '').trim()) lines.push('', ...s.item.note.trim().split('\n'));
                });
                navigator.clipboard && navigator.clipboard.writeText(lines.join('\n') + '\n').then(() => { btn.innerHTML = ICONS.check; setTimeout(() => { btn.innerHTML = ICONS.copy; }, 1400); });
            }
            list.addEventListener('click', e => {
                if (e.target.closest('a')) return;
                const f = e.target.closest('[data-filter]');
                if (f) { filter = filter === +f.dataset.filter ? 0 : +f.dataset.filter; return renderList(); }
                if (e.target.closest('[data-act="copy"]')) return copyAll(e.target.closest('[data-act="copy"]'));
                const row = e.target.closest('.sep-hl-item'), s = row && rows[+row.dataset.i];
                if (!s || !s.placed) return;
                toggleList(false);
                scrollTo({ top: s.range.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: 'smooth' });
                openCard(s, !(s.item.note || '').trim());          // (an empty note is ready to write in)
            });
            function toggleList(open, btn) {
                list.classList.toggle('open', open);
                document.querySelectorAll('[data-act="highlights"]').forEach(b => b.setAttribute('aria-expanded', String(open)));
                if (!open) return;
                renderList();
                // (under the button that's on screen: scrolled down, that's the one in the bar that
                // stays at the top, not the one in the page's header, which has scrolled away)
                const visible = [...document.querySelectorAll('[data-act="highlights"]:not([hidden])')].find(x => { const r = x.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
                const anchor = btn && btn.getBoundingClientRect().bottom > 0 ? btn : visible;
                const b = anchor ? anchor.getBoundingClientRect() : { bottom: 56, right: innerWidth - 12 }, w = list.offsetWidth || 360;
                const top = Math.max(8, b.bottom + 8);
                Object.assign(list.style, { top: top + 'px', left: Math.max(12, Math.min(b.right - w, innerWidth - w - 12)) + 'px', maxHeight: (innerHeight - top - 12) + 'px' });
            }
            window.sepToggleHighlights = btn => toggleList(!list.classList.contains('open'), btn);

            draw();
        }
        function loadCite() {
            if (citeInfo || citeLoading) return citeLoading;
            const m = location.pathname.match(/\/entries\/([^/]+)/i);
            citeLoading = fetch(`${location.origin}/cgi-bin/encyclopedia/archinfo.cgi?entry=${encodeURIComponent(m ? m[1] : '')}`)
                .then(r => r.ok ? r.text() : Promise.reject())
                .then(html => {
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    const bq = doc.querySelector('blockquote');
                    const pre = doc.querySelector('pre');
                    if (!bq && !pre) throw new Error('no citation');
                    citeInfo = {
                        sepHtml: bq ? citeHtml(bq) : '',
                        sepText: bq ? bq.textContent.replace(/\s+/g, ' ').trim() : '',
                        bibtex: pre ? pre.textContent.trim() : '',
                        bib: pre ? parseBibtex(pre.textContent) : {}
                    };
                })
                .catch(() => { citeInfo = false; })
                .finally(() => { citeLoading = null; renderCite(); });
            return citeLoading;
        }

        function citeFormats(d) {
            const f = d.bib;
            const people = str => (str || '').split(/\s+and\s+/).map(s => s.trim()).filter(Boolean).map(s => {
                if (s.includes(',')) { const [last, first = ''] = s.split(/,\s*/); return { last, first }; }
                const parts = s.split(' ');
                return { last: parts.pop(), first: parts.join(' ') };
            });
            const initials = first => first.split(/\s+/).filter(Boolean)
                .map(w => w.split('-').map(p => p.replace(/\.$/, '').charAt(0).toUpperCase() + '.').join('-')).join(' ');
            const list = (arr, amp, serial) => arr.length <= 1 ? arr.join('')
                : arr.length === 2 ? `${arr[0]}${serial ? ',' : ''} ${amp} ${arr[1]}`
                : `${arr.slice(0, -1).join(', ')}, ${amp} ${arr[arr.length - 1]}`;
            const au = people(f.author), ed = people(f.editor);
            const title = f.title || '';
            const titleP = /[?!.]$/.test(title) ? title : title + '.';
            const book = f.booktitle || 'The Stanford Encyclopedia of Philosophy';
            const bookApa = book.split(' ').map((w, i) => (i === 0 || w === 'Stanford') ? w : w.toLowerCase()).join(' ');
            const pub = f.publisher || 'Metaphysics Research Lab, Stanford University';
            // In APA and Chicago references the SEP's publisher is given as plain "Stanford
            // University" (as in the style guides' own examples), not SEP's full "Metaphysics
            // Research Lab, Stanford University", which only the BibTeX record, SEP's own data, keeps.
            const pubApa = /stanford university/i.test(pub) ? 'Stanford University' : pub;
            const url = f.howpublished || f.url || '';
            const e = escapeHtml;
            const make = html => ({ html, text: html.replace(/<\/?i>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'") });
            const out = {};
            out.sep = d.sepHtml ? { html: d.sepHtml, text: d.sepText } : make(e(d.bibtex));
            if (au.length && title) {
                const apaAu = list(au.map(p => `${p.last}, ${initials(p.first)}`), '&', true);
                const apaEd = list(ed.map(p => `${initials(p.first)} ${p.last}`), '&', false);
                out.apa = make(`${e(apaAu)} (${e(f.year || 'n.d.')}). ${e(titleP)} In ${e(apaEd)} (${ed.length > 1 ? 'Eds.' : 'Ed.'}), <i>${e(bookApa)}</i>${f.edition ? ` (${e(f.edition)} ed.)` : ''}. ${e(pubApa)}. ${e(url)}`);
                const chAu = list(au.map((p, i) => i === 0 ? `${p.last}, ${p.first}` : `${p.first} ${p.last}`), 'and', true);
                const chEd = list(ed.map(p => `${p.first} ${p.last}`), 'and', false);
                out.chicago = make(`${e(chAu)}. “${e(titleP)}” In <i>${e(book)}</i>, edited by ${e(chEd)}.${f.edition ? ` ${e(f.edition)} ed.` : ''} ${e(pubApa)}, ${e(f.year || '')}. ${e(url)}.`);
            }
            out.bibtex = make(e(d.bibtex));
            return out;
        }

        function renderCite() {
            const pop = document.getElementById('sep-cite');
            if (!pop) return;
            const fmt = settings.citeFormat && CITE_FORMATS.some(([k]) => k === settings.citeFormat) ? settings.citeFormat : 'sep';
            pop.querySelectorAll('[data-fmt]').forEach(b => {
                b.classList.toggle('active', b.dataset.fmt === fmt);
                b.setAttribute('aria-pressed', b.dataset.fmt === fmt);
            });
            const out = pop.querySelector('.sep-cite-out');
            const note = pop.querySelector('.sep-cite-note');
            const copy = pop.querySelector('.sep-copy');
            citeCurrent = null;
            if (citeLoading || citeInfo === null) {
                out.className = 'sep-cite-out sep-cite-wait';
                out.textContent = 'Fetching the citation from SEP…';
                note.textContent = '';
            } else if (citeInfo === false) {
                out.className = 'sep-cite-out sep-cite-wait';
                out.innerHTML = 'SEP’s citation service didn’t respond. <button type="button" class="sep-textbtn" data-retry>Try again</button>';
                note.textContent = '';
            } else {
                const all = citeFormats(citeInfo);
                citeCurrent = all[fmt] || all.sep;
                out.className = 'sep-cite-out' + (fmt === 'bibtex' ? ' sep-cite-mono' : '');
                out.innerHTML = citeCurrent.html;
                note.textContent = citeInfo.bib.edition ? `Cites the ${citeInfo.bib.edition} archived edition, as SEP recommends.` : '';
            }
            copy.disabled = !citeCurrent;
        }

        async function copyCite() {
            const pop = document.getElementById('sep-cite');
            const btn = pop.querySelector('.sep-copy');
            if (!citeCurrent) return;
            const { html, text } = citeCurrent;
            try {
                if (window.ClipboardItem && /<i>/.test(html)) {
                    await navigator.clipboard.write([new ClipboardItem({
                        'text/html': new Blob([html], { type: 'text/html' }),
                        'text/plain': new Blob([text], { type: 'text/plain' })
                    })]);
                } else {
                    await navigator.clipboard.writeText(text);
                }
            } catch (e) {
                const r = document.createRange();
                r.selectNodeContents(pop.querySelector('.sep-cite-out'));
                const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
                try { document.execCommand('copy'); } catch (e2) { return; }
                sel.removeAllRanges();
            }
            btn.classList.add('done');
            btn.innerHTML = `${ICONS.check}<span>Copied</span>`;
            clearTimeout(btn._t);
            btn._t = setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = `${ICONS.copy}<span>Copy</span>`; }, 1600);
        }

        function visibleCiteButton() {
            const btns = [...document.querySelectorAll('[data-act="cite"]')];
            return btns.find(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }) || btns[0] || null;
        }

        function positionCite() {
            const pop = document.getElementById('sep-cite');
            const btn = citeAnchor || visibleCiteButton();
            if (!pop || !btn) return;
            const b = btn.getBoundingClientRect();
            pop.style.top = Math.max(12, b.bottom + 8) + 'px';
            if (narrowQuery.matches) { pop.style.left = ''; return; }
            const w = pop.offsetWidth || 420;
            pop.style.left = Math.max(12, Math.min(b.right - w, innerWidth - w - 12)) + 'px';
        }

        function closeCite() {
            const pop = document.getElementById('sep-cite');
            if (pop) pop.classList.remove('open');
            document.querySelectorAll('[data-act="cite"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        }

        function toggleCite(btn) {
            const pop = document.getElementById('sep-cite');
            if (!pop) return;
            if (pop.classList.contains('open')) { closeCite(); return; }
            closePanel();
            citeAnchor = btn && btn.nodeType === 1 ? btn : visibleCiteButton();
            pop.classList.add('open');
            if (citeAnchor) citeAnchor.setAttribute('aria-expanded', 'true');
            loadCite();
            renderCite();
            positionCite();
        }

        /* ---------- Quick glide for in-page jumps ----------
           The browser's smooth scrolling takes about a second on long pages. This glide
           takes 0.3-0.7s depending on distance, starts and ends gently, and stops if you
           scroll the page yourself (scrolling the contents list doesn't count). */
        let glideRaf = null;
        const reduceMotion = mq('(prefers-reduced-motion: reduce)');
        function glideTo(y) {
            const start = window.scrollY;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const end = Math.max(0, Math.min(max, Math.round(y)));
            const d = end - start;
            window.cancelAnimationFrame(glideRaf);
            if (!d) return;
            if (!entryMode || reduceMotion.matches) { window.scrollTo(0, end); return; } // other pages jump instantly
            const dur = Math.min(700, 280 + Math.sqrt(Math.abs(d)) * 4.5);
            const t0 = performance.now();
            const off = () => { removeEventListener('wheel', stop); removeEventListener('touchstart', stop); };
            // Leftover trackpad momentum from scrolling the contents list must not cancel the glide.
            const stop = e => {
                if (e && e.target && e.target.closest && e.target.closest('#sep-toc, #sep-panel, #sep-cite, #sep-tip')) return;
                window.cancelAnimationFrame(glideRaf); glideRaf = null; off();
            };
            addEventListener('wheel', stop, { passive: true });
            addEventListener('touchstart', stop, { passive: true });
            const step = now => {
                const t = Math.min(1, (now - t0) / dur);
                const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
                window.scrollTo(0, start + d * ease);
                if (t < 1) glideRaf = window.requestAnimationFrame(step); else { glideRaf = null; off(); }
            };
            glideRaf = window.requestAnimationFrame(step);
        }
        function goTop() { glideTo(0); }

        // Links to places on the same page (contents, notes, citations, back links) glide there.
        function initGlide() {
            document.addEventListener('click', e => {
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const a = e.target.closest && e.target.closest('a[href^="#"]');
                if (!a) return;
                const id = decodeURIComponent(a.getAttribute('href').slice(1));
                const el = id && (document.getElementById(id) || document.getElementsByName(id)[0]);
                if (!el) return;
                e.preventDefault();
                const margin = parseFloat(window.getComputedStyle(el).scrollMarginTop) || 0;
                glideTo(el.getBoundingClientRect().top + window.scrollY - margin);
                if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
            });
        }

        /* ---------- One scroll loop for everything ----------
           All scroll work runs once per animation frame, and nothing in it forces a
           layout: section positions and the page height are measured only after the
           layout actually changes (a ResizeObserver on the body). */
        const scrollTasks = [];
        const layoutTasks = [];
        let scrollQueued = false;
        function onScroll(fn) { scrollTasks.push(fn); }
        function onLayoutChange(fn) { layoutTasks.push(fn); }
        window.addEventListener('scroll', () => {
            if (scrollQueued) return;
            scrollQueued = true;
            window.requestAnimationFrame(() => {
                scrollQueued = false;
                const y = window.scrollY;
                for (const fn of scrollTasks) fn(y);
            });
        }, { passive: true });
        if (window.ResizeObserver) {
            new ResizeObserver(() => { for (const fn of layoutTasks) fn(); }).observe(document.body);
        }
        window.addEventListener('resize', () => { for (const fn of layoutTasks) fn(); }, { passive: true });

        /* ---------- Controls ---------- */

        function initBackTop() {
            const back = document.createElement('button');
            back.id = 'sep-back-top';
            back.setAttribute('aria-label', 'Back to top');
            back.innerHTML = ICONS.up;
            back.onclick = () => goTop();
            document.body.appendChild(back);
            let shown = false;
            onScroll(y => { const on = y > 500; if (on !== shown) { shown = on; back.classList.toggle('show', on); } });
        }

        function initProgress() {
            const bar = document.createElement('div');
            bar.id = 'sep-progress';
            document.body.appendChild(bar);
            // Drawn with a transform, so updating it never triggers layout.
            let max = null;
            onLayoutChange(() => { max = null; });
            onScroll(y => {
                if (max === null) max = document.documentElement.scrollHeight - innerHeight;
                bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
            });
        }


        // The keyboard shortcuts, as rows for the "?" card and the Appearance panel.
        function shortcutRowsHtml() {
            const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
            const rows = [
                    ['Search', ['/']],
                    ['Search (anywhere)', [isMac ? '⌘' : 'Ctrl', 'K']],
                    ['Appearance', ['A']],
                    ['Light / dark background', ['D']],
                    ['Back to top', ['T']],
                    ...(entryMode ? [
                        ['Show or hide contents', ['[']],
                        ['Cite this entry', ['C']],
                        ['Smaller / larger text', ['−', '=']],
                        ...(hlSupported ? [
                            ['Highlight selected text', ['1–8']],
                            ['Your highlights', ['H']]
                        ] : [])
                    ] : []),
                    ['Close', ['Esc']],
                    ['Show keyboard shortcuts', ['?']]
                ];
            return rows.map(([what, keys]) => `<div class="sep-keys-row"><span>${escapeHtml(what)}</span><span>${keys.map(k => `<kbd>${escapeHtml(k)}</kbd>`).join('')}</span></div>`).join('');
        }

        // The shortcuts card, shown with "?".
        function toggleKeys(force) {
            let card = document.getElementById('sep-keys');
            if (!card && force === false) return;
            if (!card) {
                card = document.createElement('div');
                card.id = 'sep-keys';
                card.setAttribute('role', 'dialog');
                card.setAttribute('aria-label', 'Keyboard shortcuts');
                card.innerHTML = '<div class="sep-panel-head"><strong>Keyboard shortcuts</strong></div>' + shortcutRowsHtml();
                const back = document.createElement('div');
                back.id = 'sep-keys-backdrop';
                back.addEventListener('click', () => toggleKeys(false));
                document.body.append(back, card);
            }
            const on = typeof force === 'boolean' ? force : !card.classList.contains('open');
            card.classList.toggle('open', on);
            document.getElementById('sep-keys-backdrop').classList.toggle('open', on);
        }

        // Mark real figures (not inline symbols) so dark themes can give them a white card.
        // A table wider than the text column (long formulas in its cells, say) scrolls sideways
        // inside its own strip instead of running past the column. Checked again later, as
        // typeset formulas can change a table's width.
        // Displayed formulas wider than the column (on a phone, mostly) get a scroll box of their
        // own; the rest are left as they are.
        function guardWideMath() {
            document.querySelectorAll('#aueditable :is(mjx-container[display="true"], .MathJax_Display, .MJXc-display, .MJXp-display)').forEach(el => {
                const box = el.parentElement && el.parentElement.closest('#aueditable');
                if (!box) return;
                const room = el.parentElement.clientWidth;
                const need = Math.max(el.scrollWidth, ...[...el.children].map(c => c.scrollWidth));
                el.classList.toggle('sep-math-scroll', need > room + 6);
            });
        }

        function guardWideTables() {
            guardWideMath();
            const mt = document.getElementById('main-text');
            if (!mt) return;
            const limit = mt.clientWidth + 2;
            mt.querySelectorAll('table').forEach(t => {
                if (t.parentElement.closest('table') || t.parentElement.classList.contains('sep-table-scroll')) return;
                if (t.getBoundingClientRect().width <= limit) return;
                const wrap = document.createElement('div');
                wrap.className = 'sep-table-scroll';
                t.replaceWith(wrap);
                wrap.appendChild(t);
            });
        }
        [4000, 9000].forEach(ms => setTimeout(() => { if (entryMode) guardWideTables(); }, ms));
        // (formulas are typeset a moment after the page arrives, so they're checked early too)
        [1200, 2500, 18000].forEach(ms => setTimeout(() => { if (entryMode) guardWideMath(); }, ms));

        function markFigures() {
            // A paragraph that opens with a bold label, "Definition 4 (…)", "Proposition 1.", is a
            // stated definition, theorem or the like, set as a block of its own.
            document.querySelectorAll('#main-text p, #preamble p').forEach(p => {
                const first = p.firstElementChild;
                const lead = p.textContent.replace(/^[\s\u00a0]+/, '');
                if (first && /^(STRONG|B)$/.test(first.tagName) && lead.startsWith(first.textContent.trim().slice(0, 12)) &&
                    /^(Definition|Proposition|Theorem|Lemma|Corollary|Claim|Axiom|Postulate|Principle|Fact|Observation|Example|Remark|Conjecture|Thesis|Assumption|Condition)\b/i.test(first.textContent.trim())) {
                    p.classList.add('sep-statement');
                }
            });
            // Paragraphs that continue a sentence (they open in lower case: "where…", "and…").
            document.querySelectorAll('#main-text > p, #main-text div > p, #preamble > p').forEach(p => {
                const t = p.textContent.replace(/^[\s\u00a0]+/, '');
                if (/^[a-z]/.test(t) && p.previousElementSibling) p.classList.add('sep-cont');
            });
            guardWideTables();
            document.querySelectorAll('#aueditable img').forEach(img => {
                const mark = () => { if (img.naturalWidth > 80 || img.naturalHeight > 48) img.classList.add('sep-fig'); };
                if (img.complete) mark(); else img.addEventListener('load', mark, { once: true });
            });
            // Tables with a frame of their own get some room inside it (SEP's cells sit right
            // against the frame). A quotation that holds nothing but a table is a display, not
            // a quote: it loses the quotation's left rule, which beside a framed table reads
            // as a stray second line.
            // Cell shading given as an old bgcolor (#CCCCCC, #EEEEEE…) becomes a tint of the text
            // colour of matching strength, so the shading still reads on every background,
            // dark ones included, and white cells simply take the page's background.
            document.querySelectorAll('#aueditable [bgcolor]').forEach(el => {
                const c = el.getAttribute('bgcolor').trim();
                const probe = document.createElement('span');
                probe.style.color = c;
                document.body.appendChild(probe);
                const m = window.getComputedStyle(probe).color.match(/\d+(\.\d+)?/g);
                probe.remove();
                if (!m) return;
                const [r, g, b] = m.map(Number);
                const dark = 1 - (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
                el.style.setProperty('background-color', dark < 0.03 ? 'transparent' : `color-mix(in srgb, var(--text) ${Math.min(40, Math.round(dark * 45))}%, transparent)`, 'important');
            });
            // A cell whose text opens with a non-breaking space ("&nbsp;If E …") would start its
            // first line further in than the lines that wrap below it; the space is dropped.
            document.querySelectorAll('#main-text td, #main-text th').forEach(td => {
                const first = td.firstChild;
                // (also when the space stands alone before an <em>: "&nbsp;<em>Weak Likelihood …")
                if (first && first.nodeType === 3 && /^\s*\u00a0/.test(first.data)) first.data = first.data.replace(/^[\s\u00a0]+/, '');
            });
            document.querySelectorAll('#main-text table, #preamble table').forEach(t => {
                const cs = window.getComputedStyle(t);
                // (only an outer frame: a grid, whose cells have borders of their own, keeps the
                // even spacing it already has)
                const cell = t.querySelector('td, th');
                const cellBorder = cell && parseFloat(window.getComputedStyle(cell).borderLeftWidth) > 0;
                // (a grid whose cells have borders, with no spacing of its own, gets even room in
                // every cell, so text doesn't touch the lines)
                if (cellBorder && !t.hasAttribute('cellpadding') && !/cellpad/.test(t.className)) t.classList.add('sep-grid');
                if (parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== 'none' && !cellBorder) t.classList.add('sep-framed');
                const bq = t.closest('blockquote');
                // A table standing on its own in the text (not inside a quotation, list or another
                // table, and not set to the full width) is centred too, like the displays.
                if (!bq && !t.parentElement.closest('table, li, dd, #bibliography') && !/^100%$/.test(t.getAttribute('width') || '')) t.classList.add('sep-table-center');
                if (bq && bq.closest('#main-text, #preamble') && !bq.classList.contains('sep-bq-display')) {
                    // (a short caption above the table, like "NL: Sequent Calculus", still counts)
                    // (text outside the quotation's tables, other than a short caption, makes it prose)
                    const other = [...bq.childNodes].filter(n => !(n.nodeType === 1 && (n.matches('table') || n.querySelector('table'))) && (n.nodeType === 3 ? n.data.trim() : n.nodeType === 1 && n.textContent.trim()))
                        .map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
                    // A numbered statement laid out as a table, "(1.2) | Bayes' Theorem. …", is part of
                    // the argument, not a display: it stays indented on the left, like the text it
                    // belongs to, just without the quotation's rule.
                    const labels = [...t.rows].map(r => r.cells[0] ? r.cells[0].textContent.replace(/[\s\u00a0]+/g, '') : '').filter(Boolean);
                    // (a table whose first row has no label is a table with column headings, such as
                    // two translations side by side, and stays a display)
                    const firstLabel = t.rows.length && t.rows[0].cells[0] ? t.rows[0].cells[0].textContent.replace(/[\s\u00a0]+/g, '') : '';
                    const numbered = t.rows.length && t.rows[0].cells.length >= 2 && firstLabel && labels.length && labels.every(l => /^\(?[A-Za-z]?\d+(\.\d+)*[a-z]?['′*]?\)?\.?$/.test(l) || /^\([A-Za-z0-9.′'*-]{1,8}\)$/.test(l));
                    if (numbered) bq.classList.add('sep-bq-numbered');
                    else if (!other || (other.length <= 80 && !/[a-z]{2,}[.!?](\s|$)/.test(other))) bq.classList.add('sep-bq-display');
                }
            });
            // Figures set off on their own, in a quotation or a paragraph of their own (with at
            // most a short caption), are centred displays as well.
            document.querySelectorAll('#main-text blockquote:not(.sep-bq-display), #preamble blockquote:not(.sep-bq-display)').forEach(bq => {
                if (!bq.querySelector('img, svg') || bq.querySelector('blockquote')) return;
                const text = bq.textContent.replace(/\s+/g, ' ').trim();
                if (text.length <= 80 && !/[a-z]{2,}[.!?](\s|$)/.test(text)) bq.classList.add('sep-bq-display');
            });
            document.querySelectorAll('#main-text p, #preamble p').forEach(p => {
                if (p.closest('blockquote, td, li') || !p.querySelector('img, svg')) return;
                if (!p.textContent.trim()) p.classList.add('sep-fig-block');
            });
            // A one-line formula set off on its own ("A,B ::= … | A ⊙ B | …") is a display
            // too: short, no sentence in it, and mostly symbols rather than words.
            document.querySelectorAll('#main-text blockquote:not(.sep-bq-display), #preamble blockquote:not(.sep-bq-display)').forEach(bq => {
                if (bq.querySelector('blockquote, ul, ol, table, img')) return;
                const text = bq.textContent.replace(/\s+/g, ' ').trim();
                if (!text || text.length > 140 || /[a-z]{2,}[.!?](\s|$)/.test(text)) return;
                const symbols = (text.match(/[=⊢⊣→←↔⇒⇐∧∨¬∀∃∈⊆⊂∪∩×∘⊙⊗⊕↓↑≤≥<>|:]/g) || []).length;
                const words = (text.match(/\b[a-z]{4,}\b/g) || []).length;
                const hasMath = !!bq.querySelector('.MathJax, .MathJax_Display, mjx-container, script[type^="math"]') || /\\[([]/.test(text);
                if ((symbols >= 2 || hasMath) && words <= 2) bq.classList.add('sep-bq-display', 'sep-bq-formula');
            });
        }

        document.addEventListener('keydown', e => {
            if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
            if (e.key === '?') { e.preventDefault(); closePanel(); closeCite(); toggleKeys(); return; }
            if (e.key === 'Escape') {
                toggleKeys(false);
                closeCite();
                closePanel();
                document.documentElement.classList.remove('sep-toc-drawer');
                updateMenuButtons();
                return;
            }
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            // (letters work in either case, so Caps Lock doesn't switch the shortcuts off)
            switch (e.key.length === 1 ? e.key.toLowerCase() : e.key) {
                case 'd': toggleDark(); break;
                case 't': goTop(); break;
                case 'c': if (entryMode) toggleCite(); break;
                case 'h': if (entryMode && window.sepToggleHighlights && document.querySelector('[data-act="highlights"]:not([hidden])')) window.sepToggleHighlights(); break;
                case 'a': togglePanel(); break;
                case '[': if (entryMode) toggleToc(); break;
                case '-': if (entryMode) setSetting('size', Math.max(14, effectiveSize() - 1)); break;
                case '=': case '+': if (entryMode) setSetting('size', Math.min(26, effectiveSize() + 1)); break;
            }
        });

        // Home page: rebuilt as a title page (see the CSS above).
        function initHome() {
            const content = document.getElementById('content');
            if (!content || !document.documentElement.classList.contains('sep-page-home')) return;
            ensureFont('source'); // the face the name is set in
            try {
                const hero = document.createElement('div');
                hero.id = 'sep-home-hero';
                const logo = document.querySelector('#site-logo img');
                if (logo) {
                    const img = document.createElement('img');
                    img.className = 'sep-home-logo';
                    img.src = logo.currentSrc || logo.src;
                    img.alt = '';
                    hero.appendChild(img);
                }
                hero.appendChild(Object.assign(document.createElement('h1'), { textContent: 'Stanford Encyclopedia of Philosophy' }));
                const lead = content.querySelector('#mission .lead');
                content.insertBefore(hero, content.firstChild);
                // Measure the lockup (after the web font has arrived, and on resize) and give
                // the search field the same width.
                const fit = () => {
                    const w = hero.getBoundingClientRect().width;
                    if (w > 200) content.style.setProperty('--sep-lockup-w', Math.round(w) + 'px');
                };
                if (window.ResizeObserver) new ResizeObserver(fit).observe(hero); else fit();
                if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

                const iconFor = href => /contents\.html/.test(href) ? ICONS.contents
                    : /new\.html/.test(href) ? ICONS.bookmark
                    : /archives/.test(href) ? ICONS.archive
                    : /random/.test(href) ? ICONS.shuffle : '';
                content.querySelectorAll('#browse a.btn').forEach(a => {
                    const old = a.querySelector('i');
                    if (old) old.remove();
                    a.innerHTML = iconFor(a.getAttribute('href') || '') + '<span>' + escapeHtml(a.textContent.trim()) + '</span>';
                    a.className = 'sep-chip';
                });

                const ops = document.getElementById('operations');
                const meta = document.createElement('div');
                meta.id = 'sep-home-meta';
                if (lead) { lead.className = 'sep-home-lead'; meta.appendChild(lead); }
                const credits = document.createElement('div');
                credits.className = 'sep-home-credits';
                ['principal-editor', 'about-links'].forEach(id => { const el = document.getElementById(id); if (el) credits.appendChild(el); });
                meta.appendChild(credits);
                if (ops) meta.appendChild(ops);
                content.appendChild(meta);
                const mission = document.getElementById('mission');
                if (mission && !mission.textContent.trim()) mission.remove();

                // The funders list folds away behind its own heading.
                if (ops) {
                    const h = ops.querySelector('h4');
                    const details = document.createElement('details');
                    const summary = document.createElement('summary');
                    summary.innerHTML = '<span>' + escapeHtml(h ? h.textContent.replace(/[:\s]+$/, '') : 'Supported by') + '</span>' + ICONS.chevron;
                    const body = document.createElement('div');
                    body.className = 'sep-home-support';
                    [...ops.children].forEach(c => { if (c !== h) body.appendChild(c); });
                    if (h) h.remove();
                    details.append(summary, body);
                    ops.appendChild(details);
                    // While it's open, the main group keeps its place (its centring spacing is fixed
                    // at the current size), the page grows downward, and the list scrolls into view.
                    const heroEl = document.getElementById('sep-home-hero');
                    const browseEl = document.getElementById('browse');
                    // Measure before it opens (once open, the centring space has already shrunk).
                    summary.addEventListener('click', () => {
                        if (details.open) return;
                        if (heroEl) heroEl.style.setProperty('margin-top', window.getComputedStyle(heroEl).marginTop, 'important');
                        if (browseEl) browseEl.style.setProperty('margin-bottom', window.getComputedStyle(browseEl).marginBottom, 'important');
                    });
                    details.addEventListener('toggle', () => {
                        if (details.open) {
                            window.requestAnimationFrame(() => body.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' }));
                        } else {
                            if (heroEl) heroEl.style.removeProperty('margin-top');
                            if (browseEl) browseEl.style.removeProperty('margin-bottom');
                        }
                    });
                }
            } finally {
                content.classList.add('sep-home-ready');
            }
        }

        /* ---------- Other pages ---------- */

        const plain = str => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

        // Table of contents: a sticky bar with a filter field and the letters.
        function initTocPage() {
            const content = document.getElementById('content');
            if (!content) return;
            // The bar itself was put in place early (buildTocBar); here it gets wired up.
            const bar = document.getElementById('sep-toc-bar') || buildTocBar();
            if (!bar) return;
            const letters = bar.querySelector('#sep-letters');
            bar.querySelector('#sep-toc-up').addEventListener('click', () => goTop());
            // The up button shows once the bar has stuck to the top of the window.
            let barTop = null;
            onLayoutChange(() => { barTop = null; });
            onScroll(y => {
                // Measured from #content (the bar sits at its top), since a stuck bar reports 0.
                if (barTop === null) barTop = content.getBoundingClientRect().top + y + 1;
                bar.classList.toggle('is-stuck', y > barTop);
            });

            // Sections: the empty <a id="x"> anchor, its heading and its list.
            const sections = [];
            let cur = null, anchor = null;
            [...content.children].forEach(el => {
                if (el.tagName === 'A' && el.id && !el.textContent.trim()) anchor = el;
                else if (el.tagName === 'H2') { cur = { id: anchor ? anchor.id : '', h: el, ul: null, items: [] }; sections.push(cur); }
                else if (el.tagName === 'UL' && cur && !cur.ul) {
                    cur.ul = el;
                    cur.items = [...el.children].map(li => ({ li, t: plain(li.textContent) }));
                }
            });
            // Every top-level index term that isn't an entry of its own (group names like
            // "animal", and cross-references like "Aristippus — see Cyrenaics") gets its name
            // wrapped, so the name is emphasised like the entry titles around it, as a label.
            // The name is everything before the first link or sub-list, minus any "— see".
            content.querySelectorAll(':scope > ul > li').forEach(wrapTocGroup);

            const empty = Object.assign(document.createElement('p'), { id: 'sep-toc-empty', hidden: true });
            content.appendChild(empty);

            const input = bar.querySelector('#sep-toc-filter');
            let timer;
            const apply = () => {
                const q = plain(input.value.trim());
                let total = 0;
                sections.forEach(sec => {
                    let n = 0;
                    sec.items.forEach(o => { const on = !q || o.t.includes(q); o.li.hidden = !on; if (on) n++; });
                    sec.h.hidden = !n;
                    if (sec.ul) sec.ul.hidden = !n;
                    const link = sec.id && letters.querySelector(`a[href="#${CSS.escape(sec.id)}"]`);
                    if (link) link.classList.toggle('is-empty', !n);
                    total += n;
                });
                empty.hidden = total > 0;
                empty.textContent = total ? '' : `No entries match “${input.value.trim()}”.`;
            };
            input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 80); });
            input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; apply(); input.blur(); } });
        }

        // What's New and Chronological: each entry as a row, title and authors on the
        // left, status and date on the right.
        function initListPage() {
            const content = document.getElementById('content');
            if (!content) return;
            // Notes in square brackets: drop the brackets.
            content.querySelectorAll(':scope > p').forEach(p => {
                if (!/^\s*\[/.test(p.textContent) || !/\]\s*$/.test(p.textContent)) return;
                const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
                const texts = [];
                while (walk.nextNode()) texts.push(walk.currentNode);
                if (!texts.length) return;
                texts[0].textContent = texts[0].textContent.replace(/^\s*\[/, '');
                const t = texts[texts.length - 1];
                t.textContent = t.textContent.replace(/\]\s*$/, '');
            });
            // Rows are built as one block of HTML per list and written in a single step
            // (the Chronological List has about 1,800 entries; building them one by one was slow).
            // Most rows were already built while the page arrived (buildListRow); this does the rest.
            content.querySelectorAll(':scope > ul').forEach(ul => {
                ul.classList.add('sep-rows');
                [...ul.children].forEach(buildListRow);
            });
        }

        // Archives: the long list of editions, one row per year.
        function initArchivesPage() {
            const content = document.getElementById('content');
            if (!content) return;
            // "Search The Archives" and "How to Cite" become chips.
            content.querySelectorAll(':scope > div[align="center"]').forEach(d => {
                const links = [...d.querySelectorAll('a')];
                if (!links.length) return;
                const row = document.createElement('div');
                row.className = 'sep-chips';
                links.forEach(a => { a.textContent = a.textContent.trim(); row.appendChild(a); });
                d.replaceWith(row);
            });
            const eds = [...content.querySelectorAll(':scope > a[href]')].filter(a => /Edition/i.test(a.textContent));
            if (!eds.length) return;
            const years = new Map();
            eds.forEach(a => {
                const label = a.textContent.trim();
                const y = (label.match(/(\d{4})/) || [])[1] || 'Other';
                let date = '';
                for (let n = a.nextSibling; n && !(n.nodeType === 1 && n.tagName === 'A'); n = n.nextSibling) {
                    if (n.nodeType === 3) { const m = n.textContent.match(/\(([^)]*)\)/); if (m) { date = m[1]; break; } }
                }
                if (!years.has(y)) years.set(y, []);
                years.get(y).push({ href: a.getAttribute('href'), name: label.replace(/\s*\d{4}\s*Edition\s*$/i, ''), date, label });
            });
            // Clear the old list: the links, their dates and the line breaks between them.
            const first = eds[0];
            let n = first;
            while (n) {
                const next = n.nextSibling;
                if (n.nodeType === 3 || (n.nodeType === 1 && (n.tagName === 'A' || n.tagName === 'BR'))) n.remove();
                n = next;
            }
            const box = document.createElement('div');
            box.id = 'sep-editions';
            years.forEach((list, y) => {
                const row = document.createElement('div');
                row.className = 'sep-ed-year';
                row.innerHTML = `<span>${escapeHtml(y)}</span><div class="sep-ed-list">` +
                    list.map(e => `<a href="${escapeHtml(e.href)}" data-season="${escapeHtml(e.name.toLowerCase())}" title="${escapeHtml(e.label + (e.date ? ', ' + e.date : ''))}">${escapeHtml(e.name)}</a>`).join('') + '</div>';
                box.appendChild(row);
            });
            content.appendChild(box);
        }

        // Ordinary pages: a list of in-page links straight under the title becomes chips.
        function initDocPage() {
            const content = document.getElementById('content');
            const ul = content && content.querySelector(':scope > h1 + ul');
            if (!ul) return;
            const links = ul.querySelectorAll('a');
            if (links.length && [...links].every(a => (a.getAttribute('href') || '').startsWith('#'))) ul.classList.add('jump-menu');
        }

        // Every SEP page that isn't an entry: shared header, search, footer and appearance.
        function initSite() {
            const r = document.documentElement;
            r.classList.remove('sep-entry');
            r.classList.add('sep-site');
            // On the search pages SEP's markup leaves the footer inside the content area, where
            // the content styling (list indents, image sizes) spilled onto it. Put it back after.
            const footer = document.getElementById('footer');
            const contentEl = document.getElementById('content');
            if (footer && contentEl && contentEl.contains(footer)) contentEl.after(footer);
            // Not a page with SEP's usual frame (a raw file, an error page): leave it alone.
            if (!document.getElementById('header')) {
                style.remove();
                const pp = document.getElementById('sep-print-page');
                if (pp) pp.remove();
                return;
            }
            ensureFont('source'); // the fixed face these pages use
            // Some search pages have no #content box: gather the title and results into one.
            if (!document.getElementById('content') && document.querySelector('.searchpage')) {
                const sp = document.querySelector('.searchpage');
                const start = sp.previousElementSibling && sp.previousElementSibling.tagName === 'H1' ? sp.previousElementSibling : sp;
                const box = document.createElement('div');
                box.id = 'content';
                start.parentNode.insertBefore(box, start);
                for (let n = box.nextSibling; n && !(n.nodeType === 1 && n.id === 'footer');) {
                    const next = n.nextSibling;
                    box.appendChild(n);
                    n = next;
                }
                const foot = document.getElementById('footer');
                if (foot && box.contains(foot)) box.after(foot);
            }
            // Formulas in result snippets arrive as raw TeX ("\(w\) \(y\)"), often cut off
            // mid-formula. The search page has no maths renderer, so they're turned into plain
            // readable text instead: symbols for common commands, sub- and superscripts, italics.
            document.querySelectorAll('.result_snippet').forEach(sn => {
                if (/\\[()[\]]/.test(sn.innerHTML)) sn.innerHTML = texToReadable(sn.innerHTML);
            });
            // A bare "Search" heading is hidden over results (the field says it), but kept on the
            // tips page that SEP shows before any search.
            const showingTips = document.querySelector('.search_results .cap-label') && !document.querySelector('.result_listing');
            document.querySelectorAll('#content > h1').forEach(h => {
                if (/^\s*search\s*$/i.test(h.textContent)) {
                    if (showingTips) h.textContent = 'Search tips';
                    else h.classList.add('sep-plain-search');
                }
            });
            // Search pages: SEP's typeahead script wraps the field in a narrow box with its own
            // hint layer and dropdown. Take the field out of its hands (it finds the field by the
            // "typeahead" class), and undo the wrapping if it already happened.
            const plainField = () => {
                document.querySelectorAll('.searchpage input[type="search"]').forEach(inp => {
                    if (inp.classList.contains('tt-hint')) return;
                    inp.classList.remove('typeahead', 'tt-input');
                    const wrapEl = inp.closest('.twitter-typeahead');
                    if (wrapEl) {
                        wrapEl.parentNode.insertBefore(inp, wrapEl);
                        wrapEl.remove();
                    }
                    ['position', 'vertical-align', 'background-color', 'width', 'display'].forEach(k => inp.style.removeProperty(k));
                });
            };
            plainField();
            if (document.querySelector('.searchpage')) {
                window.addEventListener('load', plainField);
                setTimeout(plainField, 1500);
            }
            // Check the layout guessed from the address against the page itself.
            const page = document.querySelector('.searchpage') ? 'search'
                : document.body.classList.contains('toc') || document.getElementById('toc-wrapper') ? 'toc'
                : document.body.classList.contains('homepage') ? 'home'
                : PAGE === 'entry' ? 'doc' : PAGE;
            r.classList.remove('sep-page-' + PAGE);
            r.classList.add('sep-page-' + page);
            initSiteHeader(false);
            try {
                if (page === 'toc') initTocPage();
                else if (page === 'list') initListPage();
                else if (page === 'archives') initArchivesPage();
                else if (page === 'doc') initDocPage();
            } catch (e) { /* leave the page as SEP made it */ }
            initHome();
            initSearch();
            initFooter();
            initPanel();
            initBackTop();
            applySettings();
        }

        // Some entries' HTML closes the main text too early (a stray </div>), so that later
        // sections end up outside it: no contents entries, no citation links, no justified text
        // for them. Everything between the main text and the end-matter sections (bibliography,
        // tools, related entries…) is moved back inside.
        function repairMainText() {
            let mt = document.getElementById('main-text');
            const au = document.getElementById('aueditable');
            // (a supplement page has no main-text of its own: its text sits straight in the
            // article, so it's gathered into one, minus any end matter)
            if (!mt && au) {
                mt = document.createElement('div');
                mt.id = 'main-text';
                [...au.childNodes].forEach(n => {
                    if (n.nodeType === 1 && (n.tagName === 'H1' || (n.tagName === 'DIV' && n.id))) return;
                    mt.appendChild(n);
                });
                const after = [...au.children].find(c => c.tagName === 'DIV' && c.id);
                au.insertBefore(mt, after || null);
            }
            if (!mt || !mt.parentElement) return;
            // A list of links to this page's own sections (a contents list written into the
            // text) duplicates the contents column, so it's hidden.
            mt.querySelectorAll('ul, ol').forEach(list => {
                if (list.parentElement.closest('ul, ol')) return;
                const links = [...list.querySelectorAll('a')];
                if (links.length < 3) return;
                const toHeadings = links.every(a => {
                    const h = (a.getAttribute('href') || '').replace(/^\.\//, '');
                    if (!h.startsWith('#') || h.length < 2) return false;
                    const t = document.getElementById(decodeURIComponent(h.slice(1))) || document.getElementsByName(decodeURIComponent(h.slice(1)))[0];
                    return t && (/^H[1-6]$/.test(t.tagName) || t.closest('h1, h2, h3, h4, h5, h6') || /^H[1-6]$/.test((t.nextElementSibling || {}).tagName || ''));
                });
                const linkText = links.map(a => a.textContent).join('').replace(/\s+/g, '');
                if (toHeadings && list.textContent.replace(/\s+/g, '').length <= linkText.length + 4) list.classList.add('sep-inpage-toc');
            });
            const endMatter = /^(bibliography|academic-tools|other-internet-resources|related-entries|acknowledgments|article-copyright|sep-notes)$/i;
            let n = mt.nextSibling;
            while (n) {
                if (n.nodeType === 1 && (endMatter.test(n.id || '') || (n.tagName === 'DIV' && n.id))) break;
                const next = n.nextSibling;
                mt.appendChild(n);
                n = next;
            }
        }

        // A supplement page (entries/x/supplement.html) cites works listed in the main entry's
        // bibliography. That bibliography is fetched and kept, hidden, on this page, so its
        // citations get reference cards too; clicking one opens the main entry's bibliography.
        let borrowedBibURL = '';
        function borrowBibliography() {
            if (document.getElementById('bibliography') || !/\/entries\/[^/]+\/(?!index\.html?$)[^/]+\.html?$/i.test(location.pathname)) return Promise.resolve();
            const main = location.origin + location.pathname.replace(/[^/]*$/, '');
            return fetch(main).then(r => r.ok ? r.text() : Promise.reject()).then(html => {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const bib = doc.getElementById('bibliography');
                if (!bib) return;
                const copy = document.importNode(bib, true);
                copy.hidden = true;
                copy.classList.add('sep-borrowed-bib');
                (document.getElementById('aueditable') || document.body).appendChild(copy);
                borrowedBibURL = main;
                const h1 = doc.querySelector('#aueditable h1, h1');
                if (h1) copy.dataset.subject = h1.textContent.replace(/\s+/g, ' ').trim();
            }).catch(() => {});
        }

        async function init() {
            // Only entry pages get the reading layout; anything else (an error page,
            // an unusual supplement) gets the lighter site styling.
            if (!IS_ENTRY || !document.getElementById('content') || !document.getElementById('aueditable')) {
                initSite();
                return;
            }
            entryMode = true;
            repairMainText();
            // Build the reading layout straight away; notes.html arrives in parallel
            // and is slotted in when it does, instead of holding everything back.
            notesPromise = fetchNotes();
            createHeader();
            buildSide(buildTOC(false));
            markHeadingNumbers(); // after the contents are built from the heading text
            initSiteHeader(true);
            initSearch();
            initTocOffset();
            initFooter();
            initSticky();
            initPanel();
            initCite();
            initBackTop();
            initProgress();
            initActive(document.getElementById('sep-toc'));
            initSheetDrag();
            initGlide();
            applySettings();
            // Fetch the print face quietly in the background so it is ready when you print.
            const loadPrintFont = () => ensureFont(PRINT_FONT);
            // (called through window: Firefox refuses it when the function is taken off window first)
            (window.requestIdleCallback ? fn => window.requestIdleCallback(fn) : fn => setTimeout(fn, 2500))(loadPrintFont);
            window.addEventListener('beforeprint', loadPrintFont);
            // Hover cards and citation links: once, when the browser is idle.
            initTooltip();
            markFigures();
            const idle = window.requestIdleCallback ? fn => window.requestIdleCallback(fn, { timeout: 300 }) : fn => setTimeout(fn, 50);
            const bibReady = new Promise(resolve => idle(() => borrowBibliography().then(() => {
                buildBibIndex();
                document.querySelectorAll('#main-text a[href^="#"], #preamble a[href^="#"], #sep-notes a[href^="#"]').forEach(a => {
                    const h = decodeURIComponent(a.getAttribute('href').slice(1));
                    const t = h && (document.getElementById(h) || document.getElementsByName(h)[0]);
                    if (t && !t.matches('h1, h2, h3, h4, #bibliography') && t.closest('#bibliography li, #bibliography p, #bibliography dd')) a.classList.add('sep-biblink');
                });
                linkCitations(['#main-text', '#preamble']).then(() => { scheduleMarginLayout(); resolve(); try { initHighlights(); } catch (e) { console.warn('Better SEP highlights:', e); } });
            })));
            notesPromise.then(hasNotes => {
                hasNotesFlag = hasNotes;
                if (hasNotes) {
                    addNotesToToc();
                    initMarginNotes();
                    refreshActive();
                    typesetMath(['sep-notes-list', 'sep-margin']);
                }
                updateRail();
                return bibReady
                    .then(() => hasNotes ? linkCitations(['#sep-notes-list', '#sep-margin']) : null)
                    .then(scheduleMarginLayout);
            });
        }

        init();
    }

    const start = () => {
        try { main(); } finally {
            document.documentElement.classList.add('sep-built');
            // Transitions back on once the restyled page has been drawn.
            window.requestAnimationFrame(() => window.requestAnimationFrame(() => document.documentElement.classList.remove('sep-theme-switching')));
        }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
