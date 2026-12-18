![JSCC](public/jscc-og-image.png)

# JSCC-ZPL-Printer

An open-source project for printing JSCC (JavaScript Conference) badges using ZPL (Zebra Programming Language) on an Intermec PC43t label printer.

---

## Client App

![Client App](public/client-screenshot.png)

---

## Printer setup handbook

A three-page guide to the setup at an event: the offline network, how the label roll you load maps to `printers.json`, preparing each PC43t, and troubleshooting.

**[Download the handbook as PDF](docs/handbook/printer-setup-handbook.pdf)** (A4, print it for the event kit). Its sources and how to re-render it are in [`docs/handbook/source`](docs/handbook/source/README.md).

![Printer setup at a glance](docs/handbook/1-setup-at-a-glance.png)

![The roll you load goes in printers.json](docs/handbook/2-label-paper-and-printers-json.png)

![Each PC43t, roll changes and fixes](docs/handbook/3-printer-prep-and-troubleshooting.png)

## Design guide

The app, handbook and mockups follow Foundation for Sites defaults, colored with the grays and blue of the PC43t. The tokens are in [`src/client/theme.css`](src/client/theme.css); the rules are in [`docs/design`](docs/design/README.md).

**[Download the design guide as PDF](docs/design/design-guide.pdf)** (3 A4 pages).

![Colors from the printer](docs/design/design-guide-1.png)

---

## Hardware Setup

You need:
- A Mac mini or other Mac as the server (Windows is on the roadmap)
- One or more Intermec PC43t (300 dpi) label printers
- A travel router, with an Ethernet cable for each network printer, or USB cables and a powered hub for USB printers
- A label roll for every printer

The full setup is in the [handbook](#printer-setup-handbook) above. The USB driver steps below are only needed for USB printers.

---

## macOS Printer Driver

The Intermec PC43t requires the **Gutenprint** open-source driver on macOS. Install it via Homebrew:

```
brew install gutenprint
```

After installing, restart your Mac (or restart CUPS: `sudo launchctl stop org.cups.cupsd`) before adding the printer.

---

## Printer Setup (one-time)

1. Connect the printer to the Mac mini via USB and power it on
2. Open **System Settings → Printers & Scanners**
3. Click **+** to add the printer — it should appear as `Intermec PC43t`
4. Once added, open Terminal and run:
   ```
   lpstat -p
   ```
   This lists all printers registered with CUPS (macOS's print system). The server auto-detects installed printers and populates a dropdown in the UI — no manual copy-paste needed.

5. If the printer shows as **Paused**, re-enable it:
   ```
   cupsenable Intermec_PC43t_300_FP
   lpadmin -p Intermec_PC43t_300_FP -E
   ```

---

## Server Setup

### 0. Prerequisites

- **Node.js 26 LTS** (26.15 or newer). The version is pinned in `.nvmrc`; CI uses the same file. `node server.ts` runs TypeScript directly, with no build step.

  Easiest with [fnm](https://github.com/Schniz/fnm), which reads `.nvmrc` and works on macOS and Windows:
  ```
  brew install fnm            # macOS   (Windows: winget install Schniz.fnm)
  fnm install                 # in the repo folder: installs the version from .nvmrc
  ```
  Add `eval "$(fnm env --use-on-cd --shell zsh)"` to `~/.zshrc` so it switches automatically. On Windows, see fnm's README for the PowerShell line.

### 1. Clone and install

```
git clone <repo-url>
cd jscc-zpl-printer
npm install
```

### 2. Configure environment

Copy the example and fill in your values:
```
cp .env.example .env
```

```env
VITE_PRINTER_NAME=Intermec_PC43t_300_FP   # optional — overrides the UI printer dropdown

# Optional: override auto-detected label dimensions (in printer dots at 300dpi)
# e.g. 4"x6" = 1200x1800, 4"x3" = 1200x900, 40mm×60mm = 472x709
# LABEL_WIDTH_DOTS=1200
# LABEL_HEIGHT_DOTS=1800
```

`VITE_PRINTER_NAME` is optional. When omitted, the UI shows a dropdown of all printers detected on the machine. Label dimensions are auto-detected via IPP and only need to be overridden if auto-detection doesn't work.

### 3. Configure printers

The server prints to every printer it knows about and spreads jobs between them. It finds printers in this order:

1. **`printers.json`** (git-ignored). Copy `printers.example.json` and edit it. Each printer has an `id`, a `label`, and a `type`:
   - `"tcp9100"` (recommended): a network printer cabled to the router, given by its fixed IP in `host`. This works the same on macOS and Windows.
   - `"cups"`: a USB printer through a CUPS queue on macOS, named in `queue`. Several USB printers on a powered hub each get their own queue.

   Set `media` to the roll loaded in each printer, for example `{"widthDots": 1200, "heightDots": 900}` for 4×3 in at 300 dpi. Jobs for a different label size skip that printer.
2. **`PRINTER_HOSTS=192.168.1.50,192.168.1.51`**: a quick way to list network printers without a file.
3. **CUPS auto-detect**: with neither of the above, the first two CUPS queues on the Mac are used (the old behaviour).

In Admin Actions, **Test Printer Connection** checks the printer you've selected, or every printer when **Any available printer** is selected. To find a PC43t's IP, look on its screen; reserve that address in the router's DHCP settings so it doesn't change.

### 4. Build and run

```
npm run build
npm run server
```

The server starts on `http://localhost:3000` and serves the UI from the built `dist/` folder.

---

## Network Setup

### Recommended: bring your own router

Venue WiFi often has **client isolation** enabled, which blocks devices from reaching each other even on the same network. A travel router avoids this entirely.

```
[Participants on your WiFi] --> [Your router] --> [Mac mini]
                                     |
                                     +--(ethernet)--> [Printer 1], [Printer 2]
```

The router doesn't need an internet uplink. At JSCC 2026 the venue internet couldn't be used, so plan to run fully offline.

1. Connect the Mac mini to your router (ethernet or WiFi), and cable each network printer to a LAN port (or use USB printers on the Mac)
2. Participants connect to your router's WiFi SSID
3. That's it — no venue dependency, no IT coordination needed

### Alternative: venue WiFi

Connect the Mac mini to venue WiFi. This works only if the venue allows device-to-device traffic. Many venues block it via client isolation — test before participants arrive.

### Finding the Mac mini's IP

```
ipconfig getifaddr en0 || ipconfig getifaddr en1
```

(`en0` is typically the active interface on newer Macs; `en1` on older ones.)

Open `http://<mac-mini-ip>:3000` from any device on the same network to verify.

**Tip:** Use the **Print WebClient QR** button in Admin Actions — it prints a label with a QR code pointing to the correct IP automatically. Print one and scan it to confirm everything works before participants arrive.

---

## Participant data

Before the event, copy each participant's registration `.json` file into `sourceDir/` (or the folder named by `PARTICIPANTS_DIR`). The files are git-ignored because they hold real people's details: never commit them. Files starting with `_` are skipped. The fields used for printing are:

```json
{
  "realName": { "givenName": "Ada", "familyName": "Example", "hideFamilyNameOnWebsite": false },
  "company": "Example Analytics GmbH",
  "tags": ["TypeScript", "Node.js", "Testing"]
}
```

Made-up examples for tests are in `server/utils/fixtures/participants/`.

---

## Printing

| Action | How |
|---|---|
| Print a single badge | Fill in the form and click **Print** |
| Print all participant badges | Open Admin Actions (`?admin` in the URL) and click **Print All Participants** |
| Print the QR code label | Open Admin Actions and click **Print WebClient QR** — open the app via the Mac mini's network IP first so the QR encodes the right URL |
| Test printer connectivity | Open Admin Actions and click **Test Printer Connection** |

> Admin Actions are hidden by default. Append `?admin` to the URL to reveal the Admin button (e.g. `http://192.168.1.100:3000?admin`).

---

## Updating for next year

Change the year in one place — `src/shared/constants.ts`:

```ts
export const JSCC_YEAR = 26;
```

Then rebuild:
```
npm run build
```

---

## Development

Run the backend and frontend together (works on macOS and Windows):

```
npm run dev:all      # backend on http://localhost:3001, Vite frontend on http://localhost:3000
```

Or separately with `npm run dev:server` and `npm run dev`.

Checks (CI runs the same on every pull request, on Linux, macOS and Windows):

```
npm run typecheck    # client and server
npm test             # Vitest
```

Golden files in `test/golden/` hold the exact ZPL a label should produce. If you change a label on purpose, run `UPDATE_GOLDEN=1 npm test` and review the diff. How we build and test is in the [engineering and test plan](docs/engineering-plan.md). When and how we test on real printers is in the [printer hookup roadmap](docs/printer-hookup.md). Where the work stands right now is in [docs/progress.md](docs/progress.md).

A banner is shown in the UI when running in dev mode — print actions are simulated and no actual print job is sent.

---

## ZPL reference

Send ZPL directly from the terminal (macOS):
```
echo "^XA^FO50,50^A0N,80,80^FDTEST^FS^XZ" | lp -d Intermec_PC43t_300_FP -o raw
```

Send ZPL directly over the network (the printer's IP is shown on its screen):
```
echo "^XA^FO50,50^A0N,80,80^FDTEST^FS^XZ" | ncat <printer-ip> 9100
```