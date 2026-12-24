# Handoff — CityMETER · Park

For the developer who takes this over. Read in this order: `../AGENTS.md` (rules, and what the first screen must say) → `../PRODUCT_STATEMENT.md` (who and what) → `../DATA_METHOD.md` (how each figure is made) → the JSON contracts here → `VERIFICATION.md` (what was checked, and what was not).

| File | Read it for |
|---|---|
| `product-statement.json` | users, problem, alternatives, strategy, claim boundary and the hypotheses still to test (the machine form of `../PRODUCT_STATEMENT.md`) |
| `product-brief.json` | the contracts of the screen: the two numbers of the headline, the counting unit and status, area totals, the two kinds of point, colour, panel, charts, camera, the fixture of this release and the hashes of `../data/` |
| `implementation-plan.json` | architecture, modules, tasks (done and open), acceptance criteria and backlog |
| `handoff.schema.json` | the schema the three files satisfy (`../tests/release.test.js` validates them and ties their numbers to `../data/`) |
| `VERIFICATION.md` | tests, the hub checker, LDS parity and local renders of this release; the live section is empty until the page is published |

## Order of work

1. Change data in the research sheet only. Export the master and rebuild with `../scripts/build-data.py` (`../DATA_METHOD.md` §13); never edit `../data/` by hand.
2. `npm test`, then `npm run check:lds -- --lds <the LDS 0.9.7 file you hold>`.
3. Bump `?v=YYYYMMDD-rN` in `../index.html` together with `../package.json`, `../design-intent.json` and the JSON here (`productVersion`, `releaseTag`, `delivery.cacheTag`).
4. `node <hub>/scripts/check-new-demo.mjs .. --family <another demo>`.
5. Publish only with the owner's approval. Then `npm run handoff:manifest` (it needs the git repository), `npm run verify:live`, and walk the live page in Thai and English at 1440 and 393 px, light and dark, before saying it is done.

## Mind these

- The page shows every listing of the register, at the owner's request. Never let a headline, a finding or a description read as a number of parks in Thailand: the headline is always the pair “listings in the research register · listings that pass the count rule”.
- A listing that waits for a check is not a closed park or a non-park; a listing that passes is not a park open today. Say only what the register says.
- An area total adds a listing once (`row.total`). Parts, possible parts or projects, second listings and non-parks are listed with their label and never added.
- An open mark is a position not verified. Do not fill it, recolour it or offer Street View there; do not draw a point outside its listing's province.
- A row without a province stops the build: write the list for such rows before the register holds one.
- The register marks its rows research-only: publication is the owner's decision each time.
- `../js/shell/` is the shared shell: never edited here. MapLibre is pinned at 5.6.2 by the shell.
