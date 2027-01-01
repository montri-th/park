# Verification record — release 0.3.8 (2027-01-01)

**Release 0.3.8 (2027-01-01, cache tag `20270101-r5`):** citymeter-shell 0.16.0. The menu lists Condo for Sale, Condo for Rent and House for Sale, a link to a condominium or an estate of theirs opens it, and the list of what opens, grows or closes near a place names the place itself “here”. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.3.7 (2027-01-01, cache tag `20270101-r4`):** citymeter-shell 0.15.0. A map that cannot start says why in plain words, a part of the page whose files a site does not hold leaves itself out, the market section says where a register does not reach, and a new block in it lists what opens, grows or closes near the place, each row with its year and the page it was read from. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.3.6 (2027-01-01, cache tag `20270101-r1`):** citymeter-shell 0.14.0. Where the page is published its register arrives in parts: the whole country at once, with every point to about a kilometre, and the exact point and the sources of a place when a reader looks at its province. A place opens on its exact point as before, and every count, name and link is the same. The line under the answer that says use is counted also names the page of terms of use of the data. This demo's own tests pass.

**Release 0.3.5 (2026-12-31, cache tag `20261231-r7`):** citymeter-shell 0.13.0. Shared code only: this page looks and works as before. This demo's own tests pass.

**Release 0.3.4 (2026-12-31, cache tag `20261231-r5`):** citymeter-shell 0.12.0: how much the page is used is counted in totals, without knowing who; a line under the answer says what is counted and turns it off. No data file changes. This demo's own tests pass.

**Release 0.3.3 (2026-12-31, cache tag `20261231-r1`):** citymeter-shell 0.11.0: a name typed opens what it means, every view has a short link to send, a place can be kept and set beside another, and the market section says its findings as cards with the people who live round a point. No data file changes. This demo's own tests pass.

**Release 0.3.2 (2026-12-26, cache tag `20261226-r1`):** citymeter-shell 0.10.1: the dataset picker lists Non-bank, in Location. No data file changes. This demo's own tests pass.

**Release 0.3.1 (2026-12-25, cache tag `20261225-r10`):** citymeter-shell 0.10.0: See whether the services keep up with the people: residents per place against the province and the country, the hours people are likely to come, and how the main age groups change by 2030; a flat first map uses the room beside the key, so the area is drawn larger; when a source is waiting for its next round the page says so under its sources, with the date its data reaches; when the main source of an answer is two rounds late, the page keeps the figures and stops giving the answer and the ranking. The whole test suite passes on this release. The data files are those of release 0.3.0; everything below was recorded for that release unless it says otherwise.

**Release 0.3.0 (2026-12-25, cache tag `20261225-r9`):** what Bangkok’s own pages state about its 106 main and secondary parks (facilities, hours, fee), beside what the map holds. `data/parks.json` gains `official` and `meta.official`; every column, outline and count of release 0.2.4 is unchanged. `data/` is what the builder writes from the export (SHA-256 `2d8e29bd7122a201…`); this demo’s own tests pass. The record of release 0.2.4 follows.

**Release 0.2.4 (2026-12-25, cache tag `20261225-r8`):** no link to GitHub on the page or in the documents it opens. No data file changes; this demo's own tests pass. The record of release 0.2.3 follows.

**Release 0.2.3 (2026-12-25, cache tag `20261225-r7`):** citymeter-shell 0.9.0: the 3D scene has the look of its family (`js/look.js` → `js/shell/scene.js`): the opened place opaque and round-cornered among solid neighbours, a modelled height never above what a footprint of that size can have; the basemap's flat building footprints lie beneath the data colours, no longer above them; `js/shell/market.js` with `market.css` (reading the market) and `js/shell/freshness.js` (sources in their rounds) are in the shell, not used by this page yet. The whole test suite passes on this release. The data files are those of release 0.2.2; everything below was recorded for that release unless it says otherwise.

**Release 0.2.2 (2026-12-25, cache tag `20261225-r6`):** citymeter-shell 0.8.2: the dataset picker also lists Road Accessibility, in Living. No page module, data file or asset changes; this demo's own tests pass. The record of release 0.2.1 follows.

**Release 0.2.1 (2026-12-25, cache tag `20261225-r5`):** citymeter-shell 0.8.1: the dataset picker also lists Resident, in Living. No page module, data file or asset changes; this demo's own tests pass. The record of release 0.2.0 follows.

**Release 0.2.0 (2026-12-25, cache tag `20261225-r4`):** a park's grounds on the map, its size, what the map holds in it, districts and subdistricts, and Bangkok's 15-minute parks in the register (2,227 → 2,722 listings, 81 → 607 passing). Everything in this section was run on the build machine on 2026-12-25; nothing is published.

- `npm test`: 285 pass, 0 fail, 0 skipped.
- `check-new-demo.mjs` of the demo hub (`--family` a published demo): 10 of 11 checks pass — files, discovery, languages, versions, identity, trend, trend-files, hygiene, campus, budget (180 of 250 files on the portal). The check `shell` fails as expected: the tree carries citymeter-shell 0.8.0 while the hub's starter and the published family member still name 0.7.8. It passes once the family carries 0.8.0.
- Shared shell: every file of `js/shell/`, `subareas.css` and `tests/shell.test.js` equals the shared folder of citymeter-shell 0.8.0 build 2, byte for byte (SHA-256 of `js/shell/manifest.json`: `babbbedb6973fec9fd52dd52602a44a1a9c9595728632808d370302ff4389584`).
- LDS parity (`scripts/check-lds-parity.mjs` against the approved LDS 0.9.7 file, SHA-256 `d3085cbc…5432d96`): 115 values equal, 0 different. The grounds use two samples of the count scale already shipped; no value was added to `assets/theme.css`.
- Data: `scripts/build-data.py --check` rebuilds `data/parks.json`, `data/build-report.json` and the 77 files of `data/grounds/` from the export (SHA-256 `90dbe764336af20beeca8bc5a5a9b9a3c45f9fc2f2d0664450a8f867357e0331`, read 2026-12-25) and the file of rings of the OpenStreetMap extract of 2026-12-24, and finds them equal, byte for byte. 607 listings pass in the register's columns and in its own count view. The decision table lags the main tab by one record and two reasons, which `scripts/dataset.json` names; the builder stops on any other difference.
- The ten 15-minute parks a district office of Bangkok (Bang Na) names in its public post of 30 March are all in the register and on the page. One of them, สวนหย่อมปาร์ค บางนา, is also found by the name of the centre it stands at (44 m from the centre's point in CityMETER · Shopping Center): a search alias with its evidence in `scripts/dataset.json`, never shown as the park's name.
- Grounds: 254 usable outlines in 56 provinces, each measuring what the register's tab states (2% or 10 sq m of tolerance; worst case 0.8%); 132 outlines under review are not in any file. 478 circles of a stated size, each measuring that size within 0.1%. 2,879 parks on the map beside the register, in no count of it. `data/grounds/`: 77 files, 1,240,777 bytes (largest 257,008).
- Source links: 470 distinct links, none withheld. 36 listings carry two links on one line in the register (“a | b”); the builder now reads them as two links.
- An opened park is seen from above: measured in the rendered page, pitch 60 · bearing 28 · field of view 14 for a park with an outline (Lumphini, zoom 16.0), with a circle (zoom 18) and with a point alone (zoom 16.5, the cap; 15.8 round a position not verified). `tests/camera.test.js` holds the preset and the fit.
- Rendered on 2026-12-25 in headless Chrome (Playwright), MapLibre 5.6.2 from the npm package, without the basemap (its hosts cannot be reached from the build machine, so only the page's own layers drew). The subdistrict outlines and the market files were read from the working copies of CityMETER · Administrative Area's branches (`subdistricts-20261225`, `market-20261225`), which are not merged yet. Views: the country (Thai, light and dark, 1440 × 900); Bangkok with its 50 districts, the listings without a district and the table of all 50 districts by known park ground per person; Bang Na as a district and Bang Na Nuea as a subdistrict; Lumphini Park and Suan Luang Rama IX opened with grounds, size and what the map holds; a 15-minute park with the circle of its stated size; Chatuchak with the parks on the map and the card of one; the size filter and the map filter with their notes of what is not known; the table with its size column; the country, Bangkok, Lumphini and Bang Na Nuea in English at 393 × 740 (light and dark). In every view: no console error of the page, no failed request for one of its own files, no sideways overflow, no text under 12 px; on the English pages `window.__citymeterI18n.missing` was empty and no Thai was left but names.
- Two more renders with a file taken away: without the market files the per-person line and table are not there and nothing else changes (no notice); without the subdistrict outlines the page stays at province level and says so (“ข้อมูลไม่ครบ”).
- Looked at as pictures, not only measured: every view named above.
- Not checked: the live page of this release; the real basemap, terrain and buildings round a park (not reachable from the build machine) — in particular how the grounds read among real streets and water, and that no tower stands in front of an opened park; the subdistrict outlines and market files on the live site (not published yet: until they are, an opened province shows the “ข้อมูลไม่ครบ” notice and no per-person figure); whether the sources' pages still open; browsers other than Chrome, real phones and screen readers.

**Release 0.1.2 (2026-12-25, cache tag `20261225-r3`):** the count the register makes went from 31 to 81 listings, and the reference points from 12 to 57.

- `npm test`: 232 pass, 0 fail. `check-new-demo.mjs` of the demo hub: all 11 checks pass (87 of 250 files).
- Data: `scripts/build-data.py --check` rebuilds the files of `data/` from the export (SHA-256 `890ba6b6b708baf3f03ad39d449dc2411181fb072df55e7bcc3437d042d68aee`, read 2026-12-25) and finds them equal, byte for byte. 81 listings pass in the register's columns and in its own count view; the other 2,146 are the listings of its decision table.
- The 45 points added on 2026-12-25 were compared with the list they were written from (nine columns, no difference). Each lies inside the OpenStreetMap area that carries the park's name. 43 lie inside the district the listing states; Benchasiri lies 15 m from the line of its district, and Nawamin Phirom stands in Bang Kapi where its source says Bueng Kum.
- Rendered on 2026-12-25 in headless Chrome without the basemap (its hosts cannot be reached from the build machine): Thailand and Bangkok in Thai at 1440 × 900, the listing of Lumphini Park, and Bangkok in English at 393 × 740. No console error, no failed request, no sideways scroll, no untranslated string; 52 pins in Bangkok. The English page reads a district by its English name (739 of 740 labels; เวียงเก่า has none in the family's area index).
- Not checked: the live page of this release, and the points among real streets.

**Release 0.1.1 (2026-12-25, cache tag `20261225-r2`):** citymeter-shell 0.7.8 (25 files; the picker lists 47 demos). `npm test`: 231 pass, 0 fail. The data files are those of release 0.1.0.

Everything below was recorded for release 0.1.0 unless it says otherwise.

## Automated

- `npm test`: 224 pass, 0 fail, 0 skipped (run 2026-12-25 on this tree).
- `check-new-demo.mjs` of the demo hub (starter 1.1.2, `--family` a published demo): all ten checks pass — files, shell (24 files of citymeter-shell 0.7.7), discovery, languages, versions, identity, trend, trend-files, hygiene, budget (87 of 250 files).
- LDS parity (`scripts/check-lds-parity.mjs` against the approved LDS 0.9.7 file, SHA-256 `d3085cbc…5432d96`): 115 values equal, 0 different.
- Data: `scripts/build-data.py --check` rebuilds the three files of `data/` from the export (SHA-256 `0717a8916b360714c8460556fa8dfa3d15f58cb43b9b1be83b5c2768c1debb84`, read 2026-12-24) and the province frames (SHA-256 `9f5b57ef…a8ce62`) and finds them equal, byte for byte.
- Counts, read from the register's columns and from its own count view: 31 listings pass the count rule in both; the other 2,196 are the listings of its decision table. 2,227 listings published, 0 withheld.
- Contact details: every text file of the tree was read with links percent-decoded, Thai digits as digits and zero-width characters removed. No telephone number, e-mail address, LINE account or personal account handle. Source links withheld for one: telephone 0 · e-mail 0 · LINE 0 · account handle 0, of 223 links.

## Rendered locally

Rendered on 2026-12-25 from the files of this release in headless Chrome (Playwright), MapLibre 5.6.2 from the npm package. The hosts of the basemap, the terrain and the buildings cannot be reached from the build machine and were answered with empty tiles, so only the page's own layers drew. The area context read the files CityMETER · Administrative Area publishes at commit a04c864.

| View | Ready after |
|---|---|
| Thai, light theme, 1440 × 900 | 1.8 s |
| English, dark theme, 1440 × 900 | 0.9 s |
| Thai, light theme, 393 × 740 | 0.9 s |
| English, dark theme, 393 × 740 | 0.7 s |

- In all four views: no console error, no failed request for one of the page's own files, no sideways scroll, no clipped text, no text smaller than 12 px, no name cut by an ellipsis, 1,309 symbols drawn (12 reference points, 1,297 positions not verified), the map card clear of the country, and the area context on the page. On the English pages `window.__citymeterI18n.missing` was empty and no Thai was left but names.
- Four walks through the page's states — English and Thai, at 1440 × 900 (26 steps) and 393 × 740 (24 steps): filters, help, country, provinces with and without a listing of the reading, listings of every kind (reference point, position not verified, no point, a part, its parent, a possible part, another kind of place), both statuses, reasons, a type, an empty search, the table and both charts. The same checks held in every state.
- A search that leaves one listing: one province label on the map (Krabi, 1) and none at zero (Thai on desktop, English on a phone); with Bangkok selected its label stays and reads “—” (Thai and English on desktop).
- Opened without the neighbour's population files: the area context and its source are left out, and the rest of the page works.
- Looked at as screenshots, not only measured: the four views and the one-listing states of this tree; the province, listing, table, chart and area-context views earlier the same night, before the last changes to labels and links. The steps of the walks were measured.

## Live

Not recorded here yet: the byte check against the live page and the walk of the live page are written into this file after the release is published.

## Not checked

- The live page, the real basemap, terrain and 3D buildings (the hosts are not reachable from the build machine), and the look of a listing's point among real streets.
- Whether the sources' pages still open: no source link was opened.
- Whether any park is open today, free or accessible (no field visit), and the 1,297 positions the register has not verified.
- Browsers other than Chrome, real phones, and screen readers.
- The right to publish: the register marks its rows research-only. That is the owner's decision (`../DATA_METHOD.md` §13).
