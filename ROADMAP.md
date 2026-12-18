# Roadmap

## Goal

**One app for printing labels and stickers on thermal printers.** You choose a label size, add text, images or QR codes, check an accurate preview, and print to whichever printers are connected. An admin decides which features guests can use.

The JSCC badge is one template in this app, not the whole app.

Mockups of the screens and user flows: https://claude.ai/artifact/WgQeqiQxYZz6P2sZbWA9FU

## Principles

- **One label model.** A label is a size plus a list of elements (text, image, QR, data field). One renderer draws it on the canvas, one generator turns it into ZPL. The badge form, sticker page, editor and API all build this model.
- **Works offline.** Nothing may need the internet at run time: no CDN fonts or scripts, no cloud APIs. See [Venue constraints](#venue-constraints).
- **Same app on Mac and Windows.** OS-specific code lives only behind the printer interface (see [Platforms and printer connections](#platforms-and-printer-connections)).
- **More than one printer.** The job queue spreads jobs over every available printer, and each printer knows which label roll it holds.
- **Lean structure.** Organise by feature. Add interfaces only where something really changes underneath: the printer connection and the label model. (This replaces the full three-tier layout in `ARCHITECTURE.md`, which will be rewritten.)

## Venue constraints

What we learned at JSCC 2026:

- **The venue internet could not be used.** The setup has to run on its own network.
- **Network printers must be plugged into a router by cable.** The printers have Ethernet and no Wi-Fi.
- **Two printers were there, but only one set of labels**, so only one printer could run. Multi-printer support only helps when there's a roll for each printer, or when each printer holds a different roll (for example badges on one, stickers on the other).

What this means for the setup:

- Bring our own **travel router**. It doesn't need an internet uplink. The server computer, the printers and guests' phones all join its network.
- The router needs enough LAN ports for the printers (plus the server if it's wired), or a small switch.
- Give each printer a fixed IP address, through a DHCP reservation on the router or a static IP on the printer.
- Print a QR code that joins the router's Wi-Fi and a second one that opens the app (the admin already has "Print WebClient QR").
- Pack one roll per printer, with spares.

## Platforms and printer connections

The server runs on a **Mac** or a **Windows** machine. A printer is connected one of two ways:

| Connection | Mac | Windows | Several printers | Printer status | Setup |
|---|---|---|---|---|---|
| **Network (raw TCP, port 9100)** | Node `net` socket | The same code | One IP per printer | Can query the printer (`~HS`) | Cable to the router, fixed IP |
| **USB through the OS print system** | CUPS raw queue, `lp -d <queue> -o raw` (what we use today) | Windows print queue in RAW mode | One queue per printer; a powered USB hub works | Send only, no status | Add a printer queue for each printer |

**Recommendation:** treat **network printing as the main path**. It's one implementation for both operating systems, needs no drivers, makes several printers easy (one IP each), and is the only option that can read printer status back. **Keep USB as a fallback** for when there's no router port or no cable. On a Mac it already works through CUPS. On Windows it needs one more piece of code (below).

All of this sits behind one interface:

```ts
interface PrinterPort {
  id: string;                    // "printer-1"
  label: string;                 // "Left desk"
  media: { widthDots: number; heightDots: number; dpi: number }; // the roll it holds
  send(zpl: string): Promise<void>;
  status(): Promise<'ready' | 'busy' | 'error' | 'offline'>;
}
```

Implementations:

- `tcp9100` (Mac and Windows): `net.Socket` to `host:9100`, with a connection timeout.
- `cups` (Mac): the current `lp`/`lpstat` code, moved here with no change in behaviour.
- `windows-spooler` (Windows, USB): send the job as RAW to a named print queue. Options to test:
  1. Share the printer and copy a temporary file to it with `copy /b`, so no ZPL ends up in a shell string.
  2. A small PowerShell helper that calls the Win32 `WritePrinter` function in RAW mode.

  Prefer option 2 if it works without extra installs.

The printers are set in a config file (or by the admin in the app) instead of only being found automatically, so you can mix them: for example one USB printer and one network printer, each with its own roll. The queue sends each job to a ready printer whose roll matches the job's label size.

Two USB printers of the same model need care. On a Mac, CUPS tells them apart by serial number. On Windows the second one is added as "(Copy 1)", so rename both queues to something clear.

## Feature flags

The flags are kept on the server and changed in the admin screen. Guests' screens pick up changes without a restart.

| Flag | What it turns on |
|---|---|
| `badges` | The badge form for guests |
| `stickers` | Sticker from an uploaded or photographed file |
| `qrLabels` | Admin: print the QR code that opens the app |
| `bulkPrint` | Admin: print a badge for every participant |
| `editor` | Free-form label editor for guests |
| `externalApps` | Lets connected apps print through the API |
| `demo` | Everything works except printing |

Presets: **JSCC day** (badges, QR labels, bulk print), **After party** (badges, stickers, QR labels), **Studio** (everything). A preset can be scheduled to switch at a set time.

## Connected apps (plug-ins)

Other apps, such as a camera or photo-booth app, print through a small versioned API:

- `POST /api/v1/jobs` with an API key. The body is an image, a template plus data, or raw ZPL (only if the key allows it). The server replies `202` with `{ jobId, status, position }`.
- `GET /api/v1/jobs/:id` for status, or an optional webhook called when the job prints or fails.
- Each key has its own allowed job types, a jobs-per-hour limit, a label size, and can be revoked. Turning off the `externalApps` flag blocks every key.

## Milestones

How each milestone is built and tested, and what "done" means, is in the [engineering and test plan](docs/engineering-plan.md).

1. **Consolidate.** ✅ The multi-printer work (PR #8) is merged into the editor branch. Still to do: rewrite `ARCHITECTURE.md`, fix the CHANGELOG (the work in v2026.2–4 never shipped to `main`), drop the `name-font-increase` and `printer-selection` branches, and merge this branch into `main`.
2. **One label model.** Text, image, QR and data-field elements, with `zplFromState` replacing `createJSCCLabel`. A golden-file test checks that the default badge produces the same ZPL as today.
3. **Printer interface.** 🚧 Code done: `PrinterPort` with `tcp9100` and `cups` (`server/printers/`), `printers.json` config, and the queue matching jobs by roll size, with tests. Still to do: test with the two PC43t printers at home over the network, then over a USB hub.
4. **Feature flags.** A flag store on the server, the admin Features screen, presets, and guests' home screen showing only what's turned on.
5. **Editor as the main tool.** The badge and sticker pages become templates in the editor, with saved templates and size presets taken from the printer.
6. **Windows.** The `windows-spooler` adapter, npm scripts that work on both systems (`cross-env`, `concurrently`), and setup docs (Node install, firewall rule, printer IPs).
7. **Connected apps.** API keys, `/api/v1/jobs`, webhooks, and the admin Connected apps screen.
8. **Event checklist.** A packing and setup list for the router, cables, rolls, QR codes, and a test print on each printer.

`TODO.md` holds the original detailed Windows/TCP 9100 task. It feeds milestones 3 and 6.
