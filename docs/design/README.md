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

The old variable names (`--accent`, `--text`, `--muted`, `--border`, `--input-bg`, `--disabled-*`) are kept in `theme.css` as aliases so older markup keeps working. New code should use the `--color-*` names.

## Rules

Do:
- use tokens from `theme.css`, never raw hex in components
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
