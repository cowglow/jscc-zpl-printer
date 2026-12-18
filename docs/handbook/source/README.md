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

`handbook.html` holds all three pages for the PDF; the numbered files hold one page each for the PNGs, so a change goes in both. Fonts load from Google Fonts, so render with an internet connection.
