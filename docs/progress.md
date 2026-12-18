# Progress

A running log of where the work stands. The newest entry is at the top. The plan behind it is in the [engineering and test plan](engineering-plan.md). The goal for now is the [printer hookup roadmap](printer-hookup.md): get ready for the first session on real printers.

## Where we are

**Ready for printer session 1**, apart from two things only you can do. Everything that can be checked without hardware has been checked.

### Waiting on you

1. **Printer IPs.** Reserve an IP for each PC43t on the router, then copy `printers.example.json` to `printers.json` and put those IPs in it. Without a file, `PRINTER_HOSTS=<ip1>,<ip2>` works too.
2. **The badge logo.** The badge prints `LOGO.GRF` from the printer's own memory (`^XG LOGO.GRF`), and nothing in this repo puts it there. Is it already stored on both printers from the last event? If not, test badges print without the logo. That's fine for testing, but needs fixing before the event.

### The first session in short

1. `fnm use`, `npm ci`, `npm run build`
2. `npm run printer-probe -- <printer-ip>`, and paste the output into the [hardware test log](hardware-test-log.md)
3. `npm run test-participants -- 50`
4. `PARTICIPANTS_DIR=test-participants npm run server`
5. Open `http://localhost:3000/?admin`, then **⚙ Admin**. Check the Printers list, then run H1, H9 and H2 from the [printer hookup roadmap](printer-hookup.md#session-1-one-printer-on-the-network-about-1-hour).

## Log

### 2026-12-19: merged to main

- PRs #19 (printer readiness) and #20 (light and dark theme) are merged. No PRs are open, and `main` is the only branch.
- **Checked on main:** CI passes on Linux, macOS and Windows; locally on Node 26.15.1 the type check, 50 tests (1 skipped, the Windows-only one) and both builds pass. The homepage deployed and serves the theme button.
- Next: printer session 1, once the two questions above are answered.

### 2026-12-18 (night): light and dark theme

Branch `light-dark-theme`, built on `printer-readiness` (#19), so merge #19 first.

- **The app and the project homepage follow the system's light or dark setting.** A button switches between Auto, Light and Dark: in the top-right corner of every app page, and in the homepage header. The choice is saved per browser and applied before the page draws, so it doesn't flash.
- **Role tokens in `theme.css`:** page, surface, text, accent text, button fills, chrome, status. The printer palette stays fixed; the roles switch with the theme. All page styles moved to the roles.
- **The label stays paper:** the editor and sticker canvases and the badge on the homepage stay white with black text in both themes, as they print.
- **Dark-mode details:** the JSCC logo gets a white plate in dark (its lettering is black), the editor's text box keeps black text on the white label, and form controls and scrollbars follow the theme.
- **Contrast in dark:** all text passes WCAG AA, most passes AAA. The numbers are in the [design guide](design/README.md#light-and-dark).
- **Fixed along the way:** the editor's back link used the button blue as text colour, which broke the "blue text is the darker blue" rule. The homepage said Node 22.6; it now says Node 26.
- **Checked:** screenshots of the app, admin, editor, sticker page and homepage in both themes; the button cycle and the saved choice in the app and on the homepage. Type check, 50 tests and both builds pass.
- **Not done:** the design guide PDF and PNGs still show light only. Re-rendering them with a dark page is a follow-up.

### 2026-12-18 (evening): printer readiness

Branch `printer-readiness`, one PR.

- **Fake printer behaviours (plan 1.7)** in `server/printers/fake-printer.ts`: a network printer that is fine, hangs, drops the connection, reads slowly, or talks back. Plus a refused connection. There are 10 new tests, including 200 jobs over two printers (each printed exactly once) and jobs moving off a printer that fails.
- **Two bugs found and fixed** in the network printer code (`tcp9100-printer.ts`):
  - A printer dropping the connection partway through a job counted as **printed**.
  - The connection was closed right after writing. If the printer had sent anything back, this resets the connection and can cut off the end of a job. Now the printer's replies are read, and it gets 5 s to hang up.
- **A risk confirmed, not yet fixed:** a printer that accepts a job but never reads it (stalled, maybe lid open) has that job marked **done**. In a dry run, 10 of 20 badges went to such a printer and the server reported all 20 printed. On a Windows server it's worse: Windows takes even a large job without the printer reading it, so a stalled or disconnected printer always looks fine (CI showed this). Fixing this needs to know how a real PC43t reports its state, so printer session 3 decides, and session 5 re-checks it on Windows.
- **Printer day helpers:**
  - `npm run printer-probe -- <ip>`: asks the printer for model, firmware and status (`~HI`, `~HS`), and shows the raw replies. Read-only.
  - `npm run test-participants -- <n>`: made-up participants for bulk print, with umlauts, ß, accents, long names, hidden and family-first names, and no company.
  - `npm run fake-printers`: fake printers that save each job to `fake-printer-output/`, for rehearsing without hardware.
- **Admin printer panel:** the admin dialog now lists each printer as Ready, Printing or Down, shows the number of jobs waiting, and has a **Recover** button for a printer that is down. Before this, a down printer could only be seen and recovered with `curl`, and H4 needs it in the admin.
- **Dry run without hardware:** two fake printers, the real server, and 100 test participants. All 100 badges printed exactly once, split 50/50, with no "undefined" on any badge.
- **Docs:** the [printer hookup roadmap](printer-hookup.md) has a readiness checklist and a table of printer day commands. The plan marks 1.6 and 1.7 done and lists the new known issues.
- Tests: 50, up from 40. The type check now also covers `scripts/`.

### 2026-12-18 (afternoon)

- PRs #12, #13 and #14 merged: editor, multi-printer queue, Phase 0 foundations (CI on Linux, macOS and Windows), and security upgrades. The project homepage is live on GitHub Pages.
- PR #15: printer hookup roadmap and hardware test log.
- PR #16: badge golden files (plan 1.1). They found unescaped `^` and `~`, "undefined" for a missing company, and an ignored family-name-first setting.
- PR #17: fixed the missing company, missing tags and family-name-first.
- PR #18: a **Run workflow** button for the website deploy.
- Node 26 LTS pinned (`.nvmrc`); fnm set up on the Mac.

## Next, after printer session 1

- Sessions 2 and 3 (two printers, then failures and `~HS` status) from the [printer hookup roadmap](printer-hookup.md).
- Use what session 3 finds to close the silent-loss risk.
- API tests (plan 1.4), then milestone 2 (one label model), which also escapes `^` and `~` in badge text.
