# Handbook sources

Plain HTML for the printer setup handbook. Edit these, then re-render the PDF and PNGs from the repository root with Chrome (macOS path shown):

```sh
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cd docs/handbook

# PDF: all three A4 pages
"$CHROME" --headless=new --no-pdf-header-footer --virtual-time-budget=8000 \
  --print-to-pdf=printer-setup-handbook.pdf "file://$PWD/source/handbook.html"

# PNG per page, at 2x
for page in 1-setup-at-a-glance 2-label-paper-and-printers-json 3-printer-prep-and-troubleshooting; do
  "$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=2 --window-size=794,1123 \
    --virtual-time-budget=8000 --screenshot="$page.png" "file://$PWD/source/$page.html"
done
```

`handbook.html` holds all three pages for the PDF; the numbered files hold one page each for the PNGs, so a change goes in both. Everything renders offline: no web fonts.

## Style

Follows [Foundation for Sites](https://get.foundation/sites/docs/) defaults: the Helvetica Neue font stack, normal-weight headings, square corners (global radius 0), callout boxes, striped tables, and Foundation's monospace stack (with Menlo added for Macs). The colors are taken from the PC43t itself:

| Role | Color | From the printer |
|---|---|---|
| Charcoal: dark blocks, printer boxes | `#404A58` | front cover |
| Slate: rules | `#839098` | top deck |
| Silver: borders, light fills | `#C8CBCF`, `#EDEEF0` | side panel |
| Blue: fills (buttons, badges, strokes) | `#1779BA` | the blue keys, darkened so white text on it is readable; also Foundation's primary |
| Blue: text and links | `#105A8C` | same blue, darker, so it reads on gray and tint too |
| Text | `#0A0A0A`, muted `#4D5561` | |
