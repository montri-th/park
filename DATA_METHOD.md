# CityMETER · Park — data and method

How `data/parks.json` is built, what one row and one figure mean, and what the demo never claims. Every number below is a snapshot of release 0.1.2 (data built from the research master as exported on 2026-12-25; the master checked 2,177 of its records on 2026-11-13 and 50 on 2026-12-25); the page computes everything from the data at run time, so these are fixtures, not constants.

## วิธีนับ — อ่านตัวเลขในหน้าอย่างไร

หน้าจอไม่มีคำเตือน ทุกบรรทัดที่มาท้ายแผงมีลิงก์ “วิธีนับ” มาที่นี่ ขอบเขตของตัวเลขอยู่ตรงนี้ที่เดียว

- **รายการ** = หนึ่งแถวของทะเบียนวิจัยสวนสาธารณะของ CityMETER (2,227 รายการในรุ่นนี้) คือสิ่งที่แหล่งข้อมูลระบุไว้ ณ วันที่ของแหล่ง ยังไม่มีการลงพื้นที่ยืนยัน ทะเบียนนี้ไม่ใช่สำมะโนสวนของประเทศ และสองรายการอาจเป็นสถานที่เดียวกันได้ เพราะทะเบียนยังไม่ได้ยืนยันตัวตนของสถานที่ทุกแห่ง
- **หน้าเว็บแสดงครบทุกรายการ ตามที่เจ้าของขอ** รวมรายการที่ทะเบียนยังตรวจไม่เสร็จ ทุกรายการมีสถานะกำกับ และกรองตามสถานะหรือเหตุผลได้
- **ผ่านเกณฑ์นับ** (81 รายการ) = รายการที่ผ่านเกณฑ์นับของทะเบียน: สวนหลักที่ทะเบียนมีหลักฐานว่าเปิดให้สาธารณะใช้ในช่วงที่แหล่งรายงาน ไม่ได้แปลว่าวันนี้เปิด เข้าฟรี หรือเดินเข้าได้ทุกเวลา
- **ยังไม่ผ่านเกณฑ์นับ** (2,146 รายการ) แบ่งเป็น **รอตรวจ** 2,131 รายการ พร้อมเหตุผล เช่น ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ และ **ไม่นับเพิ่ม** 15 รายการ ที่ทะเบียนตัดสินแล้วว่าเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือสถานที่ประเภทอื่น · รอตรวจไม่ได้แปลว่าไม่ใช่สวนหรือปิดแล้ว
- **หัวเรื่องบอกสองจำนวนคู่กันเสมอ**: รายการในทะเบียนวิจัย · รายการที่ผ่านเกณฑ์นับ ไม่มีตัวเลขใดในหน้าเป็น “จำนวนสวนของประเทศ”
- **ยอดของจังหวัด สีของแผนที่ และข้อค้นพบแรก** นับแต่ละรายการครั้งเดียว (2,107 รายการ) รายการที่ทะเบียนระบุว่าเป็นส่วนประกอบของสวนอื่น อาจเป็นส่วนประกอบหรือโครงการ เป็นรายการซ้ำ หรือเป็นสถานที่ประเภทอื่น (120 รายการ) ยังแสดงในรายชื่อ ตาราง และแผนที่พร้อมป้าย “ไม่รวมในยอดพื้นที่” แต่ไม่บวกเข้ายอด เพราะจะนับสถานที่เดียวซ้ำ
- **หมุดมีสองแบบ** สัญลักษณ์ทึบคือ **จุดอ้างอิง** ที่ทะเบียนเลือกไว้ภายในขอบเขตสวนบน OpenStreetMap (57 รายการ) สัญลักษณ์โปร่งคือ **ตำแหน่งยังไม่ยืนยัน** ซึ่งเป็นพิกัดที่แหล่งของรายการให้มาและทะเบียนยังไม่ได้ตรวจ (1,297 รายการ) หมุดทั้งสองแบบไม่ใช่ทางเข้าสวน
- **ไม่มีหมุด** (873 รายการ) = แหล่งไม่ให้พิกัด หรือพิกัดใช้ไม่ได้ รายการยังนับในจังหวัดและอยู่ในตาราง
- **จังหวัดและอำเภอ** คือชื่อที่แหล่งระบุ หน้าเว็บไม่ได้ย้ายรายการไปจังหวัดอื่นตามหมุด
- **สีของจังหวัด** = ลำดับของยอดจังหวัดในบรรดาจังหวัดที่กำลังอ่าน (สเกลจำนวน 41 ระดับของ LDS) จังหวัดที่มีแต่รายการนอกยอดแสดงเป็นศูนย์ที่วัดได้ จังหวัดที่ไม่มีรายการในตัวกรองคือยังไม่มีข้อมูล ไม่ใช่ศูนย์
- **บริบทพื้นที่** = เด็กอายุ 0–14 ปีในทะเบียนราษฎรของประเทศหรือจังหวัด เป็นจำนวนคนในพื้นที่ ไม่ใช่ผู้ใช้สวน
- จำนวนรายการไม่ใช่จำนวนผู้ใช้ ความต้องการ คุณภาพ หรือพื้นที่สีเขียวต่อคน

## 1. Source

- The research master “CityMETER Park Thailand — Research Master” (dataset registry `research.TH.park`, group Living), main tab `02_PARKS`: 2,227 rows, one record id per row. The export stays outside the repository; its SHA-256 is `890ba6b6b708baf3f03ad39d449dc2411181fb072df55e7bcc3437d042d68aee`, exported 2026-12-25. Every row carries the day the register last checked it: 2026-11-13 for 2,177 rows and 2026-12-25 for the 50 whose public use an official page then confirmed (`meta.checkedDays`). A listing's panel says its own day; every other view says the first and the last.
- The builder also reads the master's own count view (81 ids), its decision table (2,146 ids), its review tab of 315 records (for the id a duplicate points to) and its point log (for the point it holds).
- Where the listings come from, as the master records it: 2,051 rows selected from an open-data list of local-government parks and sports grounds published on data.go.th (a snapshot of 10 July 2023, 76 provinces outside Bangkok); 125 rows for Bangkok from the city's own pages (its register of main and secondary parks, 105 rows, and 20 further observations); 51 rows from other public sources (agencies, universities, operators, news). Every listing carries at least one public https link to its source: 260 distinct links on 164 hosts (272 with the 12 OpenStreetMap elements of the reference points), and 2,052 listings link to data.go.th.
- Province frames: the CityMETER production province outlines as CityMETER · Commercial District publishes them (`data/provinces.geojson`, source SHA-256 `9f5b57ef…a8ce62`, 77 provinces), copied without internal identifiers and rounded for display. Frames for navigation and counting by declared province, not a boundary certificate.

## 2. One row, the count rule and the two numbers

- One row = one record of `02_PARKS` (`park_record_id`): a source identity, not a field-verified place. The register has not yet assigned a physical-site id to any row, so two listings can describe one place.
- **Count rule** (the register's own, `scripts/dataset.json` `counted`): one count per main park for which the register holds evidence of public use in the period its source reports. In the register's columns: `eligibility_status` is `research_candidate`, `count_role` is `candidate_site_identity_pending`, `operating_status` is `source_listed_current_operation_not_verified` or `dated_opening_or_public_use_evidence`, `public_access_status` is not `public_access_not_separately_verified`, and `scope_family` is not `nonpark_adjacent_public_space`. The builder reads the rule from the columns and from the register's count view; the two sets of ids must be equal or the build stops (`data/build-report.json` `checks`).
- **The two numbers**: 2,227 listings in the research register · 81 pass the count rule. The page shows both, side by side, in the headline of the panel and in the card on the map; the 81 are one filter away (สถานะ → ผ่านเกณฑ์นับ).
- Showing every listing — including the 2,146 that do not pass the count rule — is at the owner's request. The default status filter is “ทุกรายการ”.
- The 81 lie in 12 provinces: Bangkok 69, Narathiwat 2, and one each in Chiang Mai, Chon Buri, Khon Kaen, Nakhon Pathom, Phetchaburi, Phetchabun, Samut Prakan, Ubon Ratchathani, Uttaradit and Yasothon. Bangkok leads because its parks have official pages that say who may use them; it does not mean other provinces have few parks. A province without a passing listing is not covered yet by the register's evidence; it is never a measured zero.

## 3. Status and reasons

A listing that does not pass the count rule waits for a check. Its first reason is the register's own word for it (`eligibility_status`), then the role the register gives it in the count, then the evidence still missing (public use, then current use). The reasons are compared with the register's decision table; a difference stops the build.

| First reason | Listings |
|---|---|
| ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ · No evidence yet of public use | 1,858 |
| รอตรวจประเภทและการเข้าใช้ · Type and access under review | 126 |
| ส่วนประกอบหรือโครงการของสวน · Part or project of a park | 107 |
| รอยืนยันว่าเป็นสวนแห่งใด · Identity under review | 25 |
| ชื่อคล้ายสวน รอตรวจว่าเป็นสวนจริง · Park-like name, under review | 9 |
| สวนน้ำหรือสวนสนุก รอตัดสินขอบเขต · Water or amusement park, scope under review | 7 |
| ยังไม่มีหลักฐานว่าใช้งานอยู่ในปัจจุบัน · No evidence yet of current use | 6 |
| อยู่นอกนิยามสวน หรือเป็นพื้นที่สาธารณะข้างเคียง · Outside the park definition, or an adjacent public space | 4 |
| โครงการ ยังไม่ยืนยันว่าเปิดใช้ · A project, opening not confirmed | 3 |
| ซ้ำกับอีกรายการ · Duplicate of another listing | 1 |
| Total | 2,146 |

A listing can carry more than one reason (2,124 lack evidence of public use and 2,035 lack evidence of current use, counted with every reason); the filter and the bars read the first.

Three status words on screen: “ผ่านเกณฑ์นับ” (passes, 81) · “รอตรวจ” (waits, with the reason, 2,131) · “ไม่นับเพิ่ม” (15) for a listing the register has settled as a part of another park (11), a second listing (1) or another kind of place (3).

## 4. Area totals and related listings

An area total adds a listing once. The register's `count_role` decides (`scripts/dataset.json` `areaTotals`):

| Role in the register | Listings | In area totals |
|---|---|---|
| Main-park candidate (`candidate_site_identity_pending`) | 2,107 | yes |
| อาจเป็นส่วนประกอบหรือโครงการของสวน · May be a part or a project of a park (`possible_component_or_project`) | 105 | no |
| ส่วนประกอบของสวนอื่น · Part of another park (`component_non_additive`) | 11 | no |
| สถานที่ประเภทอื่น ไม่ใช่สวน · Another kind of place, not a park (`nonpark_context_non_additive`) | 3 | no |
| รายการซ้ำของสวนเดียวกัน · A second listing of the same park (`duplicate_observation_non_additive`) | 1 | no |

- The 120 listings outside the totals stay visible everywhere with the label “ไม่รวมในยอดพื้นที่”. The 105 possible parts are kept out because the register's own policy for them is “not additive until resolved”; with them in, the totals would read 2,212. The switch is one line of `scripts/dataset.json`.
- A parent or twin is linked by record id only: one part of a Bangkok park by `parent_park_record_id`, and the duplicate by the related-record id of the register's review tab (2 links). They are listed right under their parent. Eight more parts carry a parent the register names only in words: shown as a label (“ส่วนประกอบของ …”), never joined to a row by that name.
- Every province has at least one listing in the totals (77 of 77). The three with the most: Bangkok 144 (148 listed), Nakhon Ratchasima 90 (92), Chon Buri 61 (73) — 14% of the 2,107 together.

## 5. Types

Six groups from the register's `scope_family` (`scripts/dataset.json` `groups`), each bound to an LDS series and its shape cue; nothing is re-read from a name.

| Group | Listings | Pass the count rule |
|---|---|---|
| สวนสาธารณะและสวนสุขภาพ · Public and exercise parks | 2,035 | 54 |
| ยังไม่ระบุชนิดสวน · Type not yet settled | 144 | 6 |
| สวนพฤกษศาสตร์ · Botanical gardens | 19 | 4 |
| สวนในมหาวิทยาลัย · University gardens | 16 | 15 |
| สวนในพื้นที่ประเภทอื่น · Gardens in other settings | 9 | 2 |
| สวนเรียนรู้และป่าในเมือง · Learning parks and urban forests | 4 | 0 |

## 6. Province and district

- The province is the label the listing's source declares, matched to the exact Thai name of one of the 77 province frames — never a near spelling, never the point. Every row of this release names a province; the builder stops on a row that does not, because the page has no list yet for a listing without a province.
- District (2,182 rows) and agency (2,169 rows) are the labels the source declares, shown as text. No district code, boundary or membership is inferred, so the page has one area level: the province.

## 7. Points

| Point | Listings | What it is |
|---|---|---|
| จุดอ้างอิง · Reference point | 57 | A point the register selected inside the park's own OpenStreetMap area, matched to the listing by name and place (`geometry_status` `osm_element_matched`). Read in two rounds: 12 on 2026-11-28 and 45 on 2026-12-25; a listing's panel says the day its own point was read. © OpenStreetMap contributors (ODbL). 52 are in Bangkok, 5 in other provinces, and all 57 pass the count rule. 24 listings that pass still have no reference point: OpenStreetMap has no area with their name in their district. |
| ตำแหน่งยังไม่ยืนยัน · Position not verified | 1,297 | The coordinate the listing's source gives (snapshot of 10 July 2023), which the register has not selected or verified. Drawn as an open mark with that label, at the owner's request; 3 pass the count rule. |
| ไม่มีหมุด · No point | 873 | 846 with no coordinate collected, 10 with half a pair, 11 whose coordinate lies more than 2 km outside the listing's province, 5 not written in decimal degrees, 1 the register marks invalid. A point the register's log holds as lying outside the named park is not drawn either; the log is read by a listing's newest row, and the one point held so far gave way to a reference point on 2026-12-25. |

- A point must lie in the listing's province. The frames are simplified, so a point up to 2 km outside the border is accepted (14 source coordinates, 2 m to 1,024 m outside; listed in `data/build-report.json`). Farther out it is not drawn and the listing stays in its province's counts.
- No decimal is guessed, no coordinate is moved, and no other point (an agency's office, a host building) stands in for a park.
- The open mark is the family's cue for a value that is not established. It uses no new colour and no opacity on a data colour; the label says the same in words. Street View is offered only at a reference point.
- A point is never an entrance, a boundary or the park's extent. No building is joined to a park.

## 8. What else a listing shows

- Access and operating status are the register's words in plain language (`scripts/dataset.json` `access`, `operating`): 2,124 listings have no evidence of access yet; 51 are reported free, 42 open to the public, 9 on conditions, 1 in a public zone only. 2,029 are listings of the older base, 160 are on an agency's list, 32 have a dated opening or use on record, 3 a redevelopment and 3 are projects. None of this says a park is open today.
- Opening date: only where the register judged a first opening (6 listings), at the precision it gives (a day or a year).
- Names are the source's; 27 listings carry an English name from their source. 39 names had spacing normalised; none was rewritten.
- Park area is not published: the register holds raw area values whose unit is not confirmed.

## 9. Rights and what is not published

- The register records its sources' rights in two notes: “public access is not a redistribution licence; retain publisher attribution and dated claim scope” (157 sources) and “public source access does not by itself grant bulk redistribution rights; raw original attribution retained” (93 sources). No source is recorded as forbidding use outside, and no row is excluded for a non-commercial licence, so no row is withheld in this release.
- The register's own rights rule is followed: minimal factual identity, location, status and attribution only — no images, descriptions, telephone numbers, personal data or bulk source prose.
- The register marks every row as research-only and records that its own work did not publish it. Showing these listings on a public page is the owner's decision.
- Not published (`data/parks.json` `meta.excludedFields`): researcher notes and review flags, the evidence notes, raw area values, agency role and source wording, internal ids and change marks. No telephone number, e-mail address, LINE account, street address or personal name is in any file; the builder stops on a name that is only a person's name and on any published label that carries a contact detail.
- A source link whose own text carries a telephone number, an e-mail address, a LINE account or page, or a personal account handle is not published: the listing names the site and says why, and `data/build-report.json` `checks.linksWithheld` counts it by reason. The text is read the way the address bar shows it (percent-decoded up to three rounds, Thai digits as digits, zero-width characters removed). In this release all 272 links passed: 0 withheld for a telephone number, 0 for an e-mail address, 0 for a LINE account, 0 for an account handle.
- Reference points © OpenStreetMap contributors (ODbL 1.0). Basemap © OpenMapTiles © OpenStreetMap contributors, tiles from OpenFreeMap.

## 10. What the page computes

- Headline: the two numbers of §2 under the search and type filters (the status and reason filters do not change them).
- First finding: the province with the most listings in the totals, its share of the selection with numerator and denominator, and the next province.
- Ranking: provinces by listings in the totals; each row also says how many are listed.
- Map labels: a province is labelled only when its total under the current filters (the search too) holds a listing, or when it is the selected province. A province at zero keeps its ground, the legend and its row in the table.
- Charts: provinces by the same measure, and provinces × types in equal cells (`js/chart-model.js`).
- Colour: the LDS 0.9.7 `count` scale, all 41 samples by rank among the provinces being read, the same HEX on both themes (`js/scales.js`). Measured zero is outlined; no data is hatched; neither is a level of the scale.

## 11. Area context (children aged 0–14)

- The overview and a province show “เด็กอายุ 0–14 ปี”: people aged 0–14 in the civil register of the country or the province, monthly from January 2013 to November 2026, in people. One sentence adds their share of the registered population with an age (0–14, 15–59 and 60 and over together) in the latest month all three are measured and a year earlier.
- Source: CityMETER production population (civil registration), as CityMETER · Administrative Area publishes it in `data/trend/population-pack/<CODE>.json` (schema `citymeter-trend-pack/1`), read by relative URL (`../administrativearea/…`). The retrieval date is in the page's provenance line. Before October 2017 the source did not count every district; the file marks that change of definition.
- It counts people by registered address, not people who live there, and never visitors, users or demand for a park. Direction words follow the shared trend module; there is no forecast.
- This dataset has no series of its own: only six listings carry an opening date.

## 12. Research follow-ups (reported, not patched in `data/`)

- 1,858 listings wait first for evidence of public use. 85 of them are on an agency's list and need the access evidence alone (an official page was looked for on 2026-12-25 and not found); 1,755 also need evidence of current use (1,752 listings of the older base and 3 with only a redevelopment on record); 18 also carry an access hold that the register has to lift. The evidence belongs in the register's access and operating columns, with its source.
- 105 possible parts or projects have no parent record id; one part names a parent candidate the register has not accepted.
- No row has a physical-site id yet.
- 11 source coordinates lie outside their listing's province (2 km to 77 km), 5 are not written in decimal degrees and 1 is held in the point log: `data/build-report.json` `checks.pointsLeftOut` lists the ids.

## 13. Rebuild

```sh
python3 -I scripts/build-data.py --master <xlsx export of the research master> --master-sha256 <SHA-256 of the receipt> \
  --frames <montri-th/commercialdistrict checkout>/data/provinces.geojson --areas <family>/data/area-index.json --read-on YYYY-MM-DD
python3 -I scripts/build-data.py --master … --frames … --read-on YYYY-MM-DD --check   # compare with data/ without writing
```

The builder needs `openpyxl`. Change data in the research sheet only, then export and rebuild; never edit `data/` by hand.
