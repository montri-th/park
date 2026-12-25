# CityMETER Park — Developer Handoff

Release 0.2.4 · 2026-12-25 · research register checked 2026-11-13 to 2026-12-25 (read 2026-12-25) · OpenStreetMap as of 2026-12-24

Start with `handoff/README.md`, then the Product Statement (`PRODUCT_STATEMENT.md` and `handoff/product-statement.json`), the product brief and the implementation plan in `handoff/`. In a bundle made by `npm run handoff:bundle` these files sit under `source/`.

Run `npm test`, then `npm start` and open http://127.0.0.1:4173/ . Three things read the files of CityMETER · Administrative Area standing beside this repository (`../administrativearea/`): districts and subdistricts (`data/subdistricts/`), known park ground per person (`data/market/`) and the section “บริบทพื้นที่” (`data/trend/`). Without them the page stays at province level and says so, the per-person line is simply not there, and that section is left out; the rest of the page works.

The bundle holds the source (ES modules with their contracts in comments), the data (2,722 listings of the research register with their status, size and matched outline, 77 province frames, 77 files of park outlines from OpenStreetMap with their licence note, the build report), hashed assets, unit tests on the real data, the JSON Schema 1.5.0 of the contracts, acceptance criteria and the verification record.

Address once published: https://montri-th.github.io/park/
Repository: https://github.com/montri-th/park

This release was verified on the build machine only. `handoff/VERIFICATION.md` says what was run and what was not; its live section is filled in after publication.
