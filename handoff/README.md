# Handoff — CityMETER · Park

For the developer who takes this over. Read in this order: `../AGENTS.md` (rules, and what the first screen must say) → `../PRODUCT_STATEMENT.md` (who and what) → `../DATA_METHOD.md` (how each figure is made) → the JSON contracts here → `VERIFICATION.md` (what was checked, and what was not).

| File | Read it for |
|---|---|
| `product-statement.json` | users, problem, alternatives, strategy, claim boundary and the hypotheses still to test (the machine form of `../PRODUCT_STATEMENT.md`) |
| `product-brief.json` | the contracts of the screen: the two numbers of the headline with the known size, the counting unit and status, area totals, the three kinds of point, grounds and the circle of a stated size, size and its classes, what the map holds in a park, the parks on the map beside the register, districts and subdistricts, ground per person, colour, panel, charts, camera, the fixture of this release and the hashes of `../data/` |
| `implementation-plan.json` | architecture, modules, tasks (done and open), acceptance criteria and backlog |
| `handoff.schema.json` | the schema the three files satisfy (`../tests/release.test.js` validates them and ties their numbers to `../data/`) |
| `VERIFICATION.md` | tests, the hub checker, LDS parity and local renders of this release; the live section is empty until the page is published |

## Order of work

1. Change data in the research sheet only. Export the master and rebuild with `../scripts/build-data.py` (`../DATA_METHOD.md` §17); never edit `../data/` by hand. Then `node ../scripts/sheet-tables.mjs --out <a folder outside the repository>` gives the research team the tables that say what the page says.
2. `npm test`, then `npm run check:lds -- --lds <the LDS 0.9.7 file you hold>`.
3. Bump `?v=YYYYMMDD-rN` in `../index.html` together with `../package.json`, `../design-intent.json` and the JSON here (`productVersion`, `releaseTag`, `delivery.cacheTag`).
4. `node <hub>/scripts/check-new-demo.mjs .. --family <another demo>`.
5. Publish only with the owner's approval. Then `npm run handoff:manifest` (it needs the git repository), `npm run verify:live`, and walk the live page in Thai and English at 1440 and 393 px, light and dark, before saying it is done.

## Mind these

- The page shows every listing of the register, at the owner's request. Never let a headline, a finding or a description read as a number of parks in Thailand: the headline is always the pair “listings in the research register · listings that pass the count rule”.
- A listing that waits for a check is not a closed park or a non-park; a listing that passes is not a park open today. Say only what the register says.
- An area total adds a listing once (`row.total`). Parts, possible parts or projects, second listings and non-parks are listed with their label and never added.
- An open mark is a position not verified. Do not fill it, recolour it, place a listing in a subdistrict by it, draw a circle round it or offer Street View there; do not draw a point outside its listing's province.
- A park is tied to its grounds, never to a building. A size that is not known is never a zero; a sum of sizes is “อย่างน้อย” with both counts; a circle of a stated size is said to be no shape; what the map does not hold is not proof that it is not there.
- The parks on the map that the register does not list are never added to a number of the register. No score, grade or ranking of parks.
- An opened park is seen from above (`../js/grounds.js#openCamera`): the model preset, fitted to its outline or circle; never the eye-level view.
- A row without a province stops the build: write the list for such rows before the register holds one.
- The register marks its rows research-only: publication is the owner's decision each time.
- `../js/shell/` and `../subareas.css` are the shared shell (0.8.0 build 2): never edited here. MapLibre is pinned at 5.6.2 by the shell.
