# Design guide

The app, the handbook and the mockups share one look: **Foundation for Sites defaults, colored with the grays and blue of the Intermec PC43t printer.** The tokens are in [`src/client/theme.css`](../../src/client/theme.css). Every stylesheet imports it.

**[Design guide as PDF](design-guide.pdf)** (3 A4 pages): colors, contrast and type, components and rules.

| | |
|---|---|
| ![Colors from the printer](design-guide-1.png) | ![Contrast and type](design-guide-2.png) |
| ![Components and rules](design-guide-3.png) | |

## Principles

1. **Foundation first.** Use Foundation's defaults before inventing anything: the Helvetica Neue stack, 16px body at 1.5 line height, normal-weight headings, global radius 0, flat surfaces, Foundation's button, input and callout styles.
2. **Works offline.** No web fonts, icon fonts or CDNs. The venue internet may not work, and nothing on screen may depend on it.
3. **Built for a kiosk.** Tap targets are at least 44px. Each screen has one solid blue action. Text must read from arm's length.

## Colors

| Token | Hex | From the printer | Use |
|---|---|---|---|
| `--color-charcoal` | `#404A58` | front cover | dark blocks, admin nav, code blocks, the "Admin" label |
| `--color-slate` | `#839098` | top deck | rules and dashed outlines only, never text (3.2:1) |
| `--color-silver` | `#C8CBCF` | side panel | borders, input outlines, switches that are off |
| `--color-mist` | `#EDEEF0` | side panel, lighter | page background, panel fills |
| `--color-paper` | `#FEFEFE` | Foundation white | cards, inputs |
| `--color-primary` | `#1779BA` | blue keys | fills only: buttons, badges, strokes, focus rings |
| `--color-primary-dark` | `#105A8C` | blue keys, darker | all blue text and links, hover fills |
| `--color-primary-tint` | `#E3EEF7` | | selected and hover backgrounds |
| `--color-ink` | `#0A0A0A` | Foundation black | body text |
| `--color-muted` | `#4D5561` | | hints and captions |
| `--color-success` / `-fill` | `#1B6B3A` / `#E1FAEA` | Foundation success | printer ready, job done |
| `--color-warning` / `-fill` | `#5C4200` / `#FFF3D9` | Foundation warning | heads-ups |
| `--color-alert` / `-fill` | `#A8321F` / `#F7E4E1` | Foundation alert | errors, jams, the demo banner |

The grays were sampled from a photo of the printer and neutralized (the photo had a warm cast). The blue keys were darkened to Foundation's primary so white text on it passes contrast.

**Blue text is always `--color-primary-dark`.** Plain `#1779BA` is 4.6:1 on white but only 4.0:1 on mist and tint, below WCAG AA.

## Light and dark

The app and the project homepage follow the system setting (**Auto**), and a button in the corner (app) or the header (homepage) switches between **Auto**, **Light** and **Dark**. The choice is saved per browser in `localStorage` (`jscc-theme`). An inline script in each page's `<head>` applies it before the first paint, and `src/client/lib/theme-toggle.ts` is the button.

Pages use **role tokens**, not the palette. The palette above is fixed. The roles switch with the theme:

| Role | Light | Dark | Use |
|---|---|---|---|
| `--bg` | mist `#EDEEF0` | `#1B1F25` | page |
| `--surface` | paper `#FEFEFE` | `#252B33` | cards, inputs, dialogs |
| `--border` | silver `#C8CBCF` | `#4A5462` | borders, input outlines |
| `--border-strong` | slate | slate | dashed outlines, rules |
| `--border-focus` | charcoal | silver | focused input |
| `--text` | ink `#0A0A0A` | `#EDEEF0` | body text |
| `--text-muted` | `#4D5561` | `#AEB5BD` | hints, captions |
| `--text-accent` | `#105A8C` | `#7DBCEB` | blue text and links |
| `--link-hover` | charcoal | paper | hovered links |
| `--fill-primary` / `-hover` | `#1779BA` / `#105A8C` | the same | buttons, with `--on-fill` (white) text |
| `--tint` | `#E3EEF7` | `#1D3A52` | selected, hover, drag-over |
| `--chrome` | charcoal `#404A58` | the same | header, footer, code blocks, dark buttons |
| `--focus` | `#1779BA` | `#4FA3DD` | focus rings |
| `--success`, `--warning`, `--alert` (+ `-fill`) | Foundation colours | `#6FD69A`, `#F2C14E`, `#FF8A75` on dark fills | status |
| `--logo-plate` | transparent | paper | backing for logos with black lettering |

Contrast in dark, on the page / on surfaces: text 14.3 / 12.3, muted 8.0 / 6.9, blue text 8.1 / 7.0, success 9.3 / 8.0, warning 9.9 / 8.5, alert 7.2 / 6.2, and blue text on tint 5.8. All pass WCAG AA; most pass AAA. Focus rings are 5.2:1 or better.

**The label stays paper.** Anything that shows the physical label (the editor and sticker canvases, the badge drawn on the homepage) uses the palette, not the roles, so it's white with black text in both themes, as it prints.

The old variable names (`--accent`, `--text`, `--muted`, `--border`, `--input-bg`, `--disabled-*`) are kept in `theme.css` as aliases so older markup keeps working. New code should use the role names.

## Rules

Do:
- use role tokens from `theme.css` (`--surface`, `--text`, …), never raw hex or palette colours in components, so dark mode works
- check new screens in both themes
- keep corners square; circles only for step badges and spinners
- make secondary actions hollow buttons
- separate areas with mist fills or 1px silver borders
- show status in words (callouts, labels), not by color alone

Don't:
- load anything from the internet
- add shadows, gradients or rounded cards
- bold headings; weight comes from size
- style the label preview with UI fonts; it shows what the printer prints
- use the JSCC purple outside the event logo

## Re-rendering

The guide is drawn with the real `theme.css`, so it changes when the tokens change. From the repo root, on a Mac:

```sh
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SRC="file://$PWD/docs/design/source/design-guide.html"
"$CHROME" --headless=new --no-pdf-header-footer --print-to-pdf=docs/design/design-guide.pdf "$SRC"
for n in 1 2 3; do
  "$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=2 --window-size=794,1123 \
    --screenshot="docs/design/design-guide-$n.png" "$SRC?page=$n"
done
```
