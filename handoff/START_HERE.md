# CityMETER Park — Developer Handoff

Release 0.1.2 · 2026-12-25 · research register checked 2026-11-13 to 2026-12-25 (read 2026-12-25)

Start with `handoff/README.md`, then the Product Statement (`PRODUCT_STATEMENT.md` and `handoff/product-statement.json`), the product brief and the implementation plan in `handoff/`. In a bundle made by `npm run handoff:bundle` these files sit under `source/`.

Run `npm test`, then `npm start` and open http://127.0.0.1:4173/ . The section “บริบทพื้นที่” reads the files of CityMETER · Administrative Area standing beside this repository (`../administrativearea/`); without them that section is left out and the rest of the page works.

The bundle holds the source (ES modules with their contracts in comments), the data (2,227 listings of the research register with their status, 77 province frames, the build report), hashed assets, unit tests on the real data, the JSON Schema 1.5.0 of the contracts, acceptance criteria and the verification record.

Address once published: https://montri-th.github.io/park/
Repository: https://github.com/montri-th/park

This release was verified on the build machine only. `handoff/VERIFICATION.md` says what was run and what was not; its live section is filled in after publication.
