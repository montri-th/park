# Verification record — release 0.1.2 (2026-12-25)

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
- The right to publish: the register marks its rows research-only. That is the owner's decision (`../DATA_METHOD.md` §9).
