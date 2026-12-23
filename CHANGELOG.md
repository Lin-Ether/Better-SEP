# Changelog

## 3.5.2.2

- **Print:** highlighted formulas keep their highlight in place when printed
- **Shortcuts:** letter shortcuts, H included, also work with Caps Lock on
- **Highlights:** where highlights overlap, clicking opens the smaller one, such as a word marked inside a longer passage

## 3.5.2.1

- **Highlights list:** opened after scrolling down, it no longer runs off the top of the window

## 3.5.2

- **Highlights:** run evenly through formulas that are still loading (as in Social Choice Theory) and through plain subscripts; the page catches up once slow formulas finish
- **Shortcut:** H opens your highlights list

## 3.5.1

- **Typefaces:** highlights and selected text are the same, slimmer height in every typeface; in Spectral, Literata, Source Serif and others they were much taller bands than in Newsreader

## 3.5

- **Highlights and notes:** select text in an entry and pick one of eight colours (or press 1–8); click a highlight to add a note or change its colour; on a selected highlight, Enter writes in its note and Delete removes it. Highlights are kept in your browser only
- **Revisions:** highlights are found again after an entry is revised, even when the passage has moved or been lightly reworded; one that can't be found stays in the list, with a link to the archived edition it was made in
- **Highlights list:** the pencil button lists an entry's highlights by section, with a colour filter; click one to go to it. The copy button copies them, with their notes, as a Markdown outline
- **Margin notes:** with margin notes on, your notes appear in the margin beside their highlights
- **Formulas:** highlights run evenly through formulas, displayed equations, equation numbers and footnote marks
- **Print:** highlights print as they look on a light background
- **Fixes:** printing from a dark background no longer gives dark pages; one Esc now closes the search even with text in it; a selected author name no longer shows a stray underline

## 3.4.2.1

- **Formulas:** displayed formulas no longer show a scrollbar underneath; only a formula wider than the column scrolls

## 3.4.2

- **Print:** set like a journal page, in Libertinus Serif at 11.5pt on tighter lines, with restrained headings and more room under the running heads
- **Print:** references are set ragged-right; stated definitions and theorems ("Definition 4 (…)") start flush; a paragraph carrying on a sentence after a formula or quotation is not indented
- **Print:** the copyright notice is one small line at the end, without e-mail addresses; italic letters at the end of a line are no longer cut off

## 3.4.1

- **Previews:** links to equations numbered by SEP's maths renderer (e.g. in Gauge Theories in Physics) show the equation
- **Print:** set in Source Serif instead of EB Garamond, which printed thin; a little more space between lines; the text lines up with the running heads; section numbers sit close to their titles

## 3.4

- **Phones and tablets:** tap a citation, note or link to open its card in a box over the dimmed page, with a "Go to" link to follow it; tap outside to close; the Appearance panel and Cite this entry open the same way, and the page behind stays still; the Appearance panel fits on screen without scrolling; text starts at 17px; pages no longer slide sideways, as wide tables and formulas scroll within their own space
- **Notes:** older entries whose notes page uses a different layout (e.g. Bayes' Theorem) now get their notes, note cards and Notes section; links like "see footnote 22" show the note
- **Supplements:** supplementary pages get the full layout, and their citations link to the main entry's bibliography
- **Previews:** links to figures, tables, equations, theorems and supplements show cards; previews of other entries and supplements can be opened in a new tab; previews appear instantly for this page's own sections
- **Citations:** year ranges ("1910–1913"), reprint pages ("[56]") and page references with "f" are linked in full; entries that link their own citations to the bibliography (e.g. Game Theory) get reference cards
- **Cite this entry:** APA and Chicago give the publisher as Stanford University
- **Formulas:** cards with formulas appear fully rendered; formulas in search results are readable; pages wait less for SEP's maths renderer, and its unfinished maths no longer shows in purple
- **Displays and tables:** tables, figures and formulas set off on their own are centred, with captions spaced and centred; numbered statements stay on the left; cell spacing, shading and borders read well on every background, and print with light rules
- **Search:** Search tips open in a panel over the page and return you to your search
- **Fixes:** entries whose HTML ends the main text too early (e.g. Compositionality) now show in full; linked author names are underlined only on hover; Firefox fixes; contents and Academic Tools tidied

## 3.3

- **Citations:** far more references now open their bibliography card, including several years by one author ("Dennett 1991, 1992"), works named by title, an entry subject's own works, "(see 1995, 49)", "ibid.", accented names and possessives, and years whose author is named earlier in the paragraph; the link now covers the whole reference, such as "1906 [1991: 183]", "1936/37: 455", "2015, 86, 89–95" and "1997, Part Two"
- **Fewer wrong links:** works missing from the bibliography stay unlinked instead of being guessed, and decades ("the 1990s") are left alone; fixed bibliography entries being skipped when SEP's source had a line break before the year, or when an author's name contained "ed"
- **Previews:** hover a link to another entry, or to a section, to see its opening; section references in the text ("see Section 3", "2.4, above") are now links
- **Look up:** reference cards link to PhilPapers and Google Scholar and can copy the reference; DOIs in the bibliography are links
- **Formulas:** maths in notes and hover cards is now rendered, and citations next to formulas link
- **Tables:** rules and shaded cells now show on dark backgrounds; side-by-side text tables no longer stretch words apart or run their columns together
- **Loading:** entries appear in one piece, with the contents column, buttons and authors arriving together with the text
- **Title block:** the publication date is quieter, on screen and in print
- **Print:** paragraphs can run over to the next page, instead of leaving large gaps
- **Fixes:** hover cards near the right edge keep their full width; in the Appearance panel, Shortcuts and Back share one spot, and Reset is an icon beside them

## 3.2

From this version on, the userscript and the Chrome extension share one version number.

- **Narrow width:** the contents and text sit more centrally, instead of leaving a wide empty band on the right

## 3.1 (userscript) / 1.0 (Chrome extension)

- **Faster, steadier loading:** Table of Contents, What's New and Chronological show as they load; nothing jumps or flashes into place
- **Fonts:** load in one step and never flash in a stand-in typeface; switching typeface changes the text once; the home page title appears instantly
- **Search pages:** field and results share one column; tidier, centred page numbers; matched words highlighted in titles; footer fixed
- **Search bar:** clearer focus state
- **Table of Contents:** letter jumps land cleanly below the letter bar
- **Fixes:** formulas on maths-heavy entries are no longer disturbed by citation links
- First release as a Chrome extension

## 3.0

- **Whole site:** new home page, plus redesigned Table of Contents (letter bar and filter), search results, What's New, Chronological List, Archives and About/Editorial pages
- **Phones:** contents open as a sheet from the bottom; larger buttons; left-aligned text by default
- **Layout:** even margins on any screen; jumping to a section is quicker, and the contents follow along smoothly
- **Typefaces:** added Newsreader, Spectral, Lora and Source Sans (replaces Inter; switched automatically)
- **Dark backgrounds:** crisper text, more visible buttons and fields, and diagrams kept readable
- **Print:** more comfortable spacing and paper-style section headings
- **Shortcuts:** press `?` to see all keyboard shortcuts
- **Mirror sites:** now also works on SEP's mirrors in Sydney and Amsterdam
- **Fixes:** notes with several paragraphs now show in full; no more outline or underline on menu items; contents button works at all window widths; long entries stay responsive while loading
