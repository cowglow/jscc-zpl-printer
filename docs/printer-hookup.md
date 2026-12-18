# Printer hookup roadmap

When we need the real printers, what to have ready first, and what each session must prove. The test IDs (H1–H11) come from Phase 2 of the [engineering and test plan](engineering-plan.md). Results go in the [hardware test log](hardware-test-log.md).

Status as of 2026-12-18: the printer code (`tcp9100`, `cups`, `printers.json`, a queue that matches jobs to rolls) has passed tests and a dry run against fake printers only. No real printer has printed a job from the multi-printer code yet. **Ready for session 1** once the two open items below (printer IPs, logo) are checked.

## When the printers come out

| When | Why we need hardware | Sessions |
|---|---|---|
| **Next**, once the preparation below is done | Milestone 3 (printer interface) can't be marked done until it has run on real printers. | 1, 2, 3, then 4 |
| After milestone 2 (one label model) | The new renderer must print the same badge as the old one, not just produce matching ZPL. | Checkpoint A |
| Milestone 5 (editor templates) | Every template and size preset prints as previewed. | Checkpoint B |
| Milestone 6 (Windows) | The server on Windows, and the `windows-spooler` USB adapter once it exists. | 5 |
| Milestone 7 (connected apps) | A real app sends a photo through the API and it prints. | Checkpoint C |
| A week or more before the event | The full offline rehearsal. | Phase 4 of the plan |

Everything else (labels, API, queue logic, flags) is built and tested against fake printers with no hardware needed.

## Before the first session (no printer needed)

These make a hardware session count: each surprise turns into a test the same day. Progress is tracked in [progress.md](progress.md).

1. ✅ **Badge golden files (plan 1.1).** We need the expected ZPL for each badge case so a print can be checked against a known file.
2. ✅ **Fake printer behaviours (plan 1.7).** Refuses the connection, accepts and then hangs, closes early, reads slowly, talks back (`server/printers/fake-printer.ts`). When a real printer does something new, we add it there.
3. ✅ **Test badges ready.** `npm run test-participants -- 100` writes 100 made-up participants (umlauts, ß, accents, long names, hidden and family-first names, no company) to `test-participants/`, which is git-ignored.
4. ✅ **Dry run without hardware.** Sessions 1 and 2 have been run against fake printers (see [Printer day commands](#printer-day-commands)): 100 badges over two printers, each printed exactly once.
5. ⬜ **`printers.json` drafted** from `printers.example.json`, with the IPs you reserve on the router. Needs the printers' IPs.
6. ⬜ **The logo is on each printer.** The badge prints the logo with `^XG LOGO.GRF`, which only works if `LOGO.GRF` is already stored on the printer. Nothing in this repo uploads it. If a test badge has no logo, this is why.

## Printer day commands

Use Node 26 (`fnm use` in the repo folder). Build once with `npm run build`.

| What | Command |
|---|---|
| Ask a printer for its model, firmware and status (read-only) | `npm run printer-probe -- 192.168.1.50` |
| Make made-up participants for bulk print | `npm run test-participants -- 50` |
| Start the server against the printers in `printers.json`, with the test participants | `PARTICIPANTS_DIR=test-participants npm run server` |
| Same, without a `printers.json` | `PRINTER_HOSTS=192.168.1.50,192.168.1.51 PARTICIPANTS_DIR=test-participants npm run server` |
| Check every printer can be reached | `curl -X POST -H 'content-type: application/json' -d '{}' localhost:3000/test-printer` (the admin button for this is hidden for now) |
| Bulk print all test participants | Admin (open the app with `?admin`) → **Print All Participants**, or `curl -X POST -H 'content-type: application/json' -d '{}' localhost:3000/participants` |
| Watch the printers and the queue | Admin → **Printers** list (refreshes every 2 s), or `curl localhost:3000/status` |
| Rehearse without printers | `npm run fake-printers` in one terminal (jobs are saved to `fake-printer-output/`), then the server with `PRINTER_HOSTS=127.0.0.1:9101,127.0.0.1:9102` |
| Rehearse a stuck printer | `npm run fake-printers -- ok hang` |

On Windows, set the variables first (`$env:PARTICIPANTS_DIR="test-participants"` in PowerShell), then run `npm run server`.

A printer that goes down (after a failed send, or a cable pulled in H4) shows **Down** in the admin's Printers list and stays down until you press **Recover** next to it (or `curl -X POST localhost:3000/printers/<id>/recover`). It does not come back on its own. If it's still unreachable, the next job sends it straight back to Down.

## Kit

- Both PC43t printers, power supplies, and an Ethernet cable for each
- The travel router (same as at the venue; no internet uplink needed)
- One 4×3 in roll per printer, plus a 4×6 in roll for H7
- A USB cable per printer and a powered USB hub (session 4)
- The Mac as the server; a Windows 11 laptop for session 5
- A pen: write the test ID and date on the back of each test label and keep the labels with the log

## Session 1: one printer on the network (about 1 hour)

**Proves:** the basic path works end to end.

1. Do the setup check from the plan: ZPL language (ZSim), fixed IP through a DHCP reservation, `nc -vz <ip> 9100` succeeds, media calibrated, configuration label printed and kept.
2. `npm run printer-probe -- <ip>` answers, and the `test-printer` check in [Printer day commands](#printer-day-commands) reports the printer as reachable. Paste the probe output into the log.
3. Run **H1** (one badge), **H9** (non-ASCII names) and **H2** (50 badges). Note the seconds per badge.

**Done when:** H1, H2 and H9 pass and are in the log.

## Session 2: two printers on the network (about 1 hour)

**Proves:** the multi-printer queue, which has never run at an event.

1. Run **H3** (100 badges over both printers): count the labels, none missing or doubled.
2. Run **H4**: pull one printer's cable during H3. Its jobs should move to the other printer and the admin should show it as down.
3. Run **H6** (power-cycle a printer): it comes back on the same IP and takes the next job.
4. Run **H7**: put the 4×6 roll in one printer, set its `media` to match, and check that QR and badge jobs go to the printer with the right roll.

**Done when:** H3, H4, H6 and H7 pass. Then milestone 3 is done for network printers.

## Session 3: failures and printer status (about 1 hour)

**Proves:** a job is never lost without anyone noticing. This is the biggest open risk.

Today a job counts as printed once its bytes have been sent, and **Test Printer Connection** only checks that port 9100 accepts a connection. If a printer with its lid open, or out of paper, still accepts the connection, the job is lost silently. The dry run showed this with a fake printer that accepts but never reads: the server marked all 10 of its badges done (`npm run fake-printers -- ok hang` repeats it).

1. Run **H5**: open the lid, then run out of paper, each in the middle of a run. Write down exactly what happens: does the connection open? Is the job held and printed after you close the lid, or lost?
2. In each state (ready, lid open, paper out, printing), run `npm run printer-probe -- <ip>` and paste the output into the log. It sends `~HI` and `~HS` and shows the raw replies. If the printer answers, these replies are what a real status check needs and what the fake printer should copy.
3. Run **H8** (a large sticker PNG): no timeout. Note how long it takes to send and to print.
4. Run **H10** (restart the server with jobs queued) and decide whether losing in-memory jobs is acceptable for the event.

**Done when:** the log answers "can we detect lid open and paper out?" If we can't, the roadmap gets a task for it before the event (a status check with `~HS`, or a staff check after each run).

## Session 4: USB through a hub (Mac, CUPS)

**Proves:** the fallback for venues with no free router port.

1. Add a CUPS raw queue for each printer and check that the two get different names (CUPS tells same-model printers apart by serial number).
2. Run **H1**, **H2**, **H5**, **H6**, **H8** and **H9** over USB.
3. Mix them: one printer on USB and one on the network, each in `printers.json`.

**Done when:** these pass. Then milestone 3 is done for both connections.

## Session 5: Windows server (milestone 6)

1. Install Node with fnm, build, and run the server on Windows 11. Allow it through the firewall.
2. Run **H11**: H1–H4 with the server on Windows and the printers on the network.
3. Repeat H5 (lid open, paper out) from Windows. Windows accepts a whole job even when the printer isn't reading, so without a status check a stalled printer looks fine there (see the plan's known issues).
4. Once the `windows-spooler` adapter exists: repeat session 4 on Windows, including renaming the "(Copy 1)" queue.

## Later checkpoints

- **A. After milestone 2:** print each badge golden case and compare the result to the label from before the change.
- **B. Milestone 5:** print one label from each template and size preset, and compare each with the editor preview.
- **C. Milestone 7:** a test app sends a photo with an API key and it prints; the webhook fires for a printed job and for a failed one (lid open).

## After every session

- Fill in the [hardware test log](hardware-test-log.md): date, printer and firmware, roll, test ID, result, notes.
- Turn each surprise into a fake-printer behaviour (plan 1.7) and a test, in a pull request that names the test ID.
- Tick the session off here, and update milestone 3 in the [roadmap](../ROADMAP.md) when sessions 2 and 4 are done.
