# Engineering and test plan

How we get from today's branch to something we trust at the next event. [ROADMAP.md](../ROADMAP.md) says *what* we build and why. This document says *how* we build and test it, and what "done" means for each step.

Status as of 2026-12-18, branch `main` (PRs #12, #13 and #14 merged).

## Where we are

| Area | State |
|---|---|
| Printer interface | `tcp9100` and `cups` adapters, `printers.json`, queue with roll matching and retry. Unit tested with fake printers. **Not yet tested on real printers.** |
| Badge, sticker, editor pages | Work in the browser. No automated tests. |
| ZPL generation | Badge, QR and image-to-ZPL code. Badge and QR output pinned by golden files; image-to-ZPL not tested yet. |
| API routes | 10 API routes (plus 3 page routes) in `server.ts`, handlers in `server/api/`. No tests. |
| Tests | 50 tests, including fake network printers: `printQueue`, `printers`, `load-participants`, badge and QR golden files, pages and static files. |
| Type checking | `npm run typecheck` checks the client and the server. |
| CI | Every pull request: type check, tests and build on Linux; tests on macOS and Windows; the server starts with production packages only. |
| Docs | README, handbook, design guide and roadmap are current. `ARCHITECTURE.md` and `CHANGELOG.md` are out of date. |

## Principles

- **Test without a printer first.** Every printer behaviour we rely on gets a test against a fake printer (a local TCP server on a random port). Real printers confirm the fakes are right; they are not the only check.
- **Golden files for ZPL.** Label output is text. We store the expected ZPL in `test/golden/` and compare. A change to a label must change its golden file in the same pull request, so reviewers see exactly what the printer will get.
- **Every bug found on hardware becomes a test.** If a real printer surprises us, we copy the behaviour into the fake printer and add a test.
- **Same checks on Mac and Windows.** CI runs the server tests on both.
- **Offline is tested, not assumed.** The rehearsal (below) runs with no internet uplink.

## Phase 0: Foundations ✅

These unblock everything else. Done in PRs #13 and #14, now on `main`.

| # | Task | Done when |
|---|---|---|
| 0.1 | Add `"test": "vitest run"` and `"typecheck"` scripts to `package.json`. | `npm test` and `npm run typecheck` work. |
| 0.2 | Type-check the server: add `tsconfig.server.json` (includes `server/` and `server.ts`) and run it from `typecheck`. | `npm run typecheck` covers both and passes. |
| 0.3 | Fix the type error in `server/utils/generate-qr-zpl.ts` (`Uint8ClampedArray` passed where a `Buffer` is expected). | 0.2 passes; a QR golden test (1.2) shows the output didn't change. |
| 0.4 | Move the packages the server imports at run time (`fastify`, `@fastify/static`, `@fastify/cors`, `jsonc-parser`, `zpl-image`) from `devDependencies` to `dependencies`. | `npm ci --omit=dev && npm run server` starts. |
| 0.5 | CI workflow on pull requests: `npm ci`, typecheck, test, `vite build`, `build:site`. Server tests on `ubuntu-latest`, `macos-latest` and `windows-latest`. | PR #12 shows green checks on all three. |
| 0.6 | Replace the participant files in `sourceDir/` with made-up test participants. They are real attendees' registrations. | No real names or details in the repo; `load-participants` tests still pass. |
| 0.7 | Cross-platform scripts: `cross-env` and `concurrently` for `dev:server` and `dev:all`. | `npm run dev:all` works on Windows. |
| 0.8 | Retire `TODO.md` (its printer-interface work is done; the rest is in this plan). | File removed. |
| 0.9 | Bulk print reads participants from a folder set on the server (`PARTICIPANTS_DIR`, default `sourceDir`), not from a path in the request. | The route ignores any path sent by the browser. |
| 0.10 | Security upgrades: `@fastify/static` 11 (path traversal fixes; dotfiles no longer served), `fastify` 5.12, `vite` 8.4, `vitest` 4.1.12, `ws` 8.23. CI fails on high or critical `npm audit` findings. | `npm audit` finds 0 vulnerabilities; static-file tests (`server/app.test.ts`) refuse escapes from `dist/` and dotfiles. |

## Phase 1: Tests for what exists

Cover today's behaviour before we change it in milestone 2.

| # | Test | How |
|---|---|---|
| 1.1 | Badge ZPL golden files ✅ | Default badge, long name, no company, no tags, many tags, non-ASCII names (ä, ß, é, emoji), and `^`/`~` in the text. Compare to `test/golden/badge-*.zpl`. Plus the bulk-print path from a participant file. |
| 1.2 | QR label ZPL golden file ✅ | Fixed URL, fixed label size (`test/golden/qr-label-1200x900.zpl`). |
| 1.3 | Image to ZPL (`pngToZpl`) | Small fixture images: all black, all white, a checkerboard; check `^GFA` size and bytes. Rotation and scale. |
| 1.4 | API routes | `fastify.inject()` with the queue using fake printers: `/print`, `/print-qr`, `/printers`, `/status`, `/jobs/:id`, `/test-printer`, `/server-info`, jam and recover. Check status codes and bodies, including bad input (empty name, huge body, wrong types). |
| 1.5 | Config loading | `loadPrinters` with a file, with `PRINTER_HOSTS`, with neither (CUPS detect mocked), and with broken JSON. |
| 1.6 | Queue under load ✅ | 200 jobs over 2 fake printers: every job prints exactly once, and a printer that refuses or hangs hands its jobs to the other (`server/printers/fake-printer.test.ts`). Order per printer is not checked yet. |
| 1.7 | Fake printer behaviours ✅ | Refuses connection, accepts then hangs (timeout), closes early, slow reader, talks back (`server/printers/fake-printer.ts`). Each gives a clear error and a retry. |
| 1.8 | Client logic | Vitest with `happy-dom` for the editor state and the form: what gets posted for a given input. Rendering stays a manual check. |

Target: every file in `server/` has a test file, and the badge output is pinned by golden files.

### Known issues found by the tests

Pinned as they are today, so each fix shows up as a reviewed change to a test or golden file.

| Issue | Where | Fix in |
|---|---|---|
| Text is not escaped: a `^` or `~` in a name, company or tag reaches the printer as a ZPL command (for example `~JR` resets it). | `create-jscc-label.ts` | Milestone 2: encode field data with `^FH`. A full fix also means the server builds the ZPL from the data, because `/print` accepts raw ZPL from the browser today (milestones 4 and 7). |
| ~~A participant file with no `company` prints the word "undefined".~~ Fixed: it prints a blank line. A file with no `tags` no longer fails. | `createLabelDataFromParticipant` in `server/utils/helper.ts` | Done |
| ~~`placeFamilyNameFirst` in a participant file is ignored.~~ Fixed: the family name goes first. | the same | Done |
| `src/client/templates/generate-jscc-zpl.ts` is an older copy of the badge that nothing uses. | | Delete in milestone 2 |
| ~~A printer dropping the connection mid-job counted as printed.~~ Fixed: the error from `end()` was ignored. | `tcp9100-printer.ts` | Done |
| ~~The socket was closed right after writing, which resets the connection if the printer sent anything back and can cut off the end of a job.~~ Fixed: replies are read and the printer gets 5 s to hang up. | `tcp9100-printer.ts` | Done |
| A small job to a printer that accepts but never reads (stalled, maybe lid open) is marked done. **On a Windows server this happens for large jobs too**, and a dropped connection isn't noticed either: Windows takes the whole job without the printer reading it (seen in CI). | `tcp9100-printer.ts`, queue | Printer session 3 decides: a status check with `~HS`, or a staff check. Session 5 re-checks it on Windows. |
| The badge logo (`^XG LOGO.GRF`) must already be stored on each printer; nothing uploads it. | `create-jscc-label.ts` | Check before session 1 |

## Phase 2: Real printers at home

Two PC43t printers, both on the router by cable, then over a USB hub. The [printer hookup roadmap](printer-hookup.md) groups these tests into sessions, with the kit list and what to prepare first. Record results in the [hardware test log](hardware-test-log.md).

### Setup check (once per printer)

- Printer language is ZPL (ZSim), not IPL or Fingerprint.
- Fixed IP via DHCP reservation, reachable from the server (`nc -vz <ip> 9100`).
- Media calibrated for the loaded roll; a configuration label printed and kept with the log.
- `printers.json` media matches the roll.

### Test matrix

| # | Scenario | Network | USB (CUPS) | Expected |
|---|---|---|---|---|
| H1 | One badge | ✓ | ✓ | Prints once, correct layout, matches golden preview |
| H2 | 50 badges, one printer | ✓ | ✓ | All print, none twice, time per badge noted |
| H3 | 100 badges, two printers | ✓ | | Split over both, none lost or doubled |
| H4 | Unplug a printer's cable during H3 | ✓ | | Its jobs move to the other printer; admin shows it down |
| H5 | Open the lid / paper out mid-run | ✓ | ✓ | Job is not lost; resumes after recover |
| H6 | Power-cycle a printer | ✓ | ✓ | Comes back on the same IP; next job prints |
| H7 | Different rolls (4×3 and 4×6) | ✓ | | QR and badge jobs go to the printer with the right roll |
| H8 | Sticker from a photo (large PNG) | ✓ | ✓ | Prints in reasonable time; no timeout |
| H9 | Non-ASCII names | ✓ | ✓ | Umlauts and accents print correctly |
| H10 | Server restart with jobs queued | ✓ | | Documented behaviour (jobs are in memory today, so they are lost: decide if that's acceptable) |
| H11 | Windows server | ✓ | | H1–H4 pass with the server on Windows 11 |

Every surprise becomes a fake-printer behaviour (1.7) and a test.

## Phase 3: Feature work, each with its tests

Order follows the roadmap. Each milestone lands as its own pull request with these tests included.

| Milestone | Engineering | Tests that ship with it |
|---|---|---|
| 2. One label model | Label = size + elements; one renderer for canvas and ZPL; `zplFromState` replaces `createJSCCLabel`. | Golden files from 1.1 still pass unchanged. New golden files for each element type. |
| 4. Feature flags | Flag store on the server, admin screen, presets, home screen shows only enabled features. | API: a disabled feature's routes return 403. Client: hidden features not rendered. Preset switches the right flags. |
| 5. Editor as main tool | Badge and sticker become editor templates; saved templates; size presets from the printer. | Template round-trip (save, load, same ZPL). Golden files per template. |
| 6. Windows | `windows-spooler` adapter for USB; setup docs. | Adapter test with the spooler mocked; H11 on hardware; CI on `windows-latest`. |
| 7. Connected apps | API keys, `POST /api/v1/jobs`, status, webhooks, admin screen. | Key required; revoked key rejected; per-key rate limit; per-key allowed job types; webhook called on done and on failure (local test server). |
| 8. Event checklist | Packing and setup list. | Used in the rehearsal (Phase 4). |

## Phase 4: Event rehearsal

A full run at home, as if at the venue, a week or more before the event.

1. Pack from the checklist only.
2. Travel router with **no internet uplink**. Server, printers and two or three phones join it.
3. Load the real participant list; print the Wi-Fi and app QR codes.
4. Phones print badges at the same time; one bulk print of all participants.
5. Pull a printer's cable, open a lid, restart the server once.
6. Time it: setup from box to first badge, and badges per minute.

Pass: every badge prints once, nothing needs the internet, and setup takes under 30 minutes.

## Definition of done (every pull request)

- `npm run typecheck`, `npm test` and `npm run build` pass in CI on all three systems.
- New behaviour has tests; label changes update golden files.
- Hardware-facing changes list which H-tests were run, with results in the log.
- README, handbook or roadmap updated if setup or behaviour changed.
- A CHANGELOG entry.

## Next steps

1. ~~Phase 0 in one pull request.~~ Done.
2. ~~Golden files for the badge label (1.1).~~ Done, with the QR golden file (1.2).
3. ~~Fake printer behaviours (1.7).~~ Done, with a dry run of sessions 1 and 2 against fake printers.
4. Printer sessions 1–3 on the two home printers (network), then session 4 (USB). See the [printer hookup roadmap](printer-hookup.md). Then mark milestone 3 done in the roadmap.
5. API tests with `fastify.inject()` (1.4).
6. Start milestone 2 (one label model) with the golden files as the safety net.
