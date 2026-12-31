# CityMETER · Park — data and method

How `data/parks.json` and `data/grounds/` are built, what one row and one figure mean, and what the demo never claims. Every number below is a snapshot of release 0.3.1 (data built from the research master as exported on 2026-12-25; the master checked 2,141 of its records on 2026-11-13 and 581 on 2026-12-25; OpenStreetMap as of 2026-12-24); the page computes everything from the data at run time, so these are fixtures, not constants.

## วิธีนับ — อ่านตัวเลขในหน้าอย่างไร

หน้าจอไม่มีคำเตือน ทุกบรรทัดที่มาท้ายแผงมีลิงก์ “วิธีนับ” มาที่นี่ ขอบเขตของตัวเลขอยู่ตรงนี้ที่เดียว

- **รายการ** = หนึ่งแถวของทะเบียนวิจัยสวนสาธารณะของ CityMETER (2,722 รายการในรุ่นนี้) คือสิ่งที่แหล่งข้อมูลระบุไว้ ณ วันที่ของแหล่ง ยังไม่มีการลงพื้นที่ยืนยัน ทะเบียนนี้ไม่ใช่สำมะโนสวนของประเทศ และสองรายการอาจเป็นสถานที่เดียวกันได้ เพราะทะเบียนยังไม่ได้ยืนยันตัวตนของสถานที่ทุกแห่ง
- **หน้าเว็บแสดงครบทุกรายการ ตามที่เจ้าของขอ** รวมรายการที่ทะเบียนยังตรวจไม่เสร็จ ทุกรายการมีสถานะกำกับ และกรองตามสถานะหรือเหตุผลได้
- **ผ่านเกณฑ์นับ** (607 รายการ) = รายการที่ผ่านเกณฑ์นับของทะเบียน: สวนหลักที่ทะเบียนมีหลักฐานว่าเปิดให้สาธารณะใช้ในช่วงที่แหล่งรายงาน ไม่ได้แปลว่าวันนี้เปิด เข้าฟรี หรือเดินเข้าได้ทุกเวลา
- **ยังไม่ผ่านเกณฑ์นับ** (2,115 รายการ) แบ่งเป็น **รอตรวจ** 2,100 รายการ พร้อมเหตุผล เช่น ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ และ **ไม่นับเพิ่ม** 15 รายการ ที่ทะเบียนตัดสินแล้วว่าเป็นส่วนประกอบของสวนอื่น รายการซ้ำ หรือสถานที่ประเภทอื่น · รอตรวจไม่ได้แปลว่าไม่ใช่สวนหรือปิดแล้ว
- **หัวเรื่องบอกสองจำนวนคู่กันเสมอ**: รายการในทะเบียนวิจัย · รายการที่ผ่านเกณฑ์นับ ไม่มีตัวเลขใดในหน้าเป็น “จำนวนสวนของประเทศ”
- **ยอดของพื้นที่ สีของแผนที่ และข้อค้นพบแรก** นับแต่ละรายการครั้งเดียว (2,602 รายการ) รายการที่ทะเบียนระบุว่าเป็นส่วนประกอบของสวนอื่น อาจเป็นส่วนประกอบหรือโครงการ เป็นรายการซ้ำ หรือเป็นสถานที่ประเภทอื่น (120 รายการ) ยังแสดงในรายชื่อ ตาราง และแผนที่พร้อมป้าย “ไม่รวมในยอดพื้นที่” แต่ไม่บวกเข้ายอด เพราะจะนับสถานที่เดียวซ้ำ
- **ขนาดสวน** = ขนาดที่แหล่งทางการระบุ เมื่อทะเบียนยืนยันหน่วยแล้ว (619 รายการ ทั้งหมดอยู่ในกรุงเทพมหานคร) ถ้าไม่มี ใช้ขนาดที่วัดจากขอบเขตของสวนบน OpenStreetMap ที่ทะเบียนจับคู่ไว้และอนุญาตให้ใช้ (อีก 159 รายการ หน้าเว็บเขียนว่า “ประมาณ”) รายการที่เหลือ **ยังไม่รู้ขนาด** ซึ่งไม่ใช่ศูนย์ · เมื่อสองแหล่งต่างกันเกินหนึ่งในสาม หน้าเว็บแสดงทั้งสองค่าพร้อมที่มา (26 รายการ)
- **ขนาดรวมเป็นค่า “อย่างน้อย” เสมอ** เพราะบวกเฉพาะรายการในยอดพื้นที่ที่รู้ขนาด หน้าเว็บบอกจำนวนรายการที่รู้ขนาดและจำนวนทั้งหมดคู่กันทุกครั้ง ทั้งประเทศ: อย่างน้อย 21,334 ไร่ จาก 773 รายการที่รู้ขนาด ในยอดพื้นที่ 2,602 รายการ
- **ชั้นขนาด** (สวนหย่อม ไม่ถึง 2 ไร่ · สวนขนาดเล็ก 2–25 ไร่ · สวนขนาดกลาง 25–125 ไร่ · สวนขนาดใหญ่ เกิน 125 ไร่) เป็นชั้นของหน้านี้เอง ไว้อ่านการกระจาย ไม่ใช่การจัดประเภทของหน่วยงานใด
- **ขอบเขตสวนบนแผนที่** = ขอบเขตจาก OpenStreetMap ที่ทะเบียนจับคู่กับรายการตามเกณฑ์ที่เขียนไว้ในหน้าของสวนนั้น (254 รายการ ใน 56 จังหวัด) เมื่อซูมจนรูปใหญ่กว่าหมุด รูปจะแสดงแทนหมุด · รายการที่รู้เพียงขนาดทางการและมีจุดที่ทะเบียนเลือก แสดงเป็น **วงกลมเส้นประขนาดเท่าเนื้อที่ที่แหล่งระบุ ไม่ใช่รูปจริงของสวน** (478 รายการ) · รายการที่เหลือเป็นหมุด
- **สิ่งที่มีในสวนตามแผนที่** = จำนวนห้องน้ำ น้ำดื่ม สนามเด็กเล่น เครื่องออกกำลังกาย สนามกีฬา ลู่วิ่ง สระว่ายน้ำ ที่จอดรถ และที่จอดจักรยาน ที่แผนที่ลงไว้ในขอบเขตของสวน ณ 24 ธ.ค. 2569 สิ่งที่แผนที่ไม่มีไม่ได้แปลว่าไม่มีจริง · เวลาเปิดและการรองรับรถเข็นแสดงเฉพาะเมื่อแผนที่ระบุ · หน้านี้ไม่ให้คะแนนและไม่จัดอันดับสวน
- **สวนบนแผนที่ที่ยังไม่อยู่ในทะเบียน** (2,879 แห่ง) เป็นชั้นแยก เส้นขอบสีเทา ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้ จึงไม่นับรวมกับตัวเลขใดของทะเบียน ตัวกรองของทะเบียนไม่มีผลกับกลุ่มนี้
- **หมุดมีสามแบบ** สัญลักษณ์ทึบคือจุดที่ทะเบียนเลือก ได้แก่ **จุดอ้างอิง** ภายในขอบเขตสวนบน OpenStreetMap (209 รายการ) และ **จุดตามแผนที่ทางการ** จากแผนที่สวน 15 นาทีของกรุงเทพมหานคร (524 รายการ) สัญลักษณ์โปร่งคือ **ตำแหน่งยังไม่ยืนยัน** ซึ่งเป็นพิกัดที่แหล่งของรายการให้มาและทะเบียนยังไม่ได้ตรวจ (1,186 รายการ) หมุดทุกแบบไม่ใช่ทางเข้าสวน
- **ไม่มีหมุด** (803 รายการ) = แหล่งไม่ให้พิกัด หรือพิกัดใช้ไม่ได้ รายการยังนับในจังหวัดและอยู่ในตาราง
- **จังหวัด** คือชื่อที่แหล่งระบุ หน้าเว็บไม่ย้ายรายการไปจังหวัดอื่นตามหมุด · **เขต/อำเภอ** ใช้ชื่อที่แหล่งระบุเมื่อตรงกับชื่อทางการ ถ้าไม่มี ใช้เขตที่จุดซึ่งทะเบียนเลือกตั้งอยู่ · **แขวง/ตำบล** ใช้จุดที่ทะเบียนเลือกเท่านั้น ตำแหน่งที่ยังไม่ยืนยันไม่ถูกใช้จัดลงพื้นที่ · รายการที่มีเขตแต่ไม่มีจุด นับในเขตและแสดงชื่อไว้ใต้เขตว่า “ยังระบุแขวง/ตำบลไม่ได้”
- **พื้นที่สวนที่รู้ขนาดต่อคน** = ขนาดรวมที่รู้ หารด้วยจำนวนคนในทะเบียนราษฎรของพื้นที่เดียวกัน (พ.ย. 2569) เป็น **ข้อสรุปจากข้อมูล (Inference)** และเป็นค่าอย่างน้อย ไม่เทียบกับเกณฑ์ใด แสดงเฉพาะเมื่อดูทุกรายการของพื้นที่โดยไม่กรอง
- **สีของพื้นที่** = ลำดับของยอดในบรรดาพื้นที่ที่กำลังอ่าน (สเกลจำนวน 41 ระดับของ LDS) พื้นที่ที่มีแต่รายการนอกยอดแสดงเป็นศูนย์ที่วัดได้ พื้นที่ที่ไม่มีรายการในตัวกรองคือยังไม่มีข้อมูล ไม่ใช่ศูนย์
- **บริบทพื้นที่** = เด็กอายุ 0–14 ปีในทะเบียนราษฎรของประเทศหรือจังหวัด เป็นจำนวนคนในพื้นที่ ไม่ใช่ผู้ใช้สวน
- จำนวนรายการไม่ใช่จำนวนผู้ใช้ ความต้องการ หรือคุณภาพของสวน

## 1. Source

- The research master “CityMETER Park Thailand — Research Master” (dataset registry `research.TH.park`, group Living), main tab `02_PARKS`: 2,722 rows, one record id per row. The export stays outside the repository; its SHA-256 is `2d8e29bd7122a2016c05b4124c40959a331f4222dc7b04ebe45d6c3e88ca3a58`, exported 2026-12-25. Every row carries the day the register last checked it: 2026-11-13 for 2,141 rows and 2026-12-25 for 581 (`meta.checkedDays`). A listing's panel says its own day; every other view says the first and the last.
- The builder also reads the master's own count view (607 ids), its decision table (2,114 ids), its review tab of 315 records (for the id a duplicate points to), its point log (for the point it holds), its tab of what Bangkok’s own pages state about its 106 main and secondary parks (425 rows, §10), and three tabs about OpenStreetMap: the outlines matched to listings (386 rows), the parks on the map that the register does not list (2,879 rows) and the method (the rules and their counts).
- Where the listings come from, as the master records it: 2,051 rows selected from an open-data list of local-government parks and sports grounds published on data.go.th (a snapshot of 10 July 2023, 76 provinces outside Bangkok); 126 rows for Bangkok from the city's own pages and its list of main and secondary parks; 494 rows from Bangkok's 15-minute park map (read 2026-12-25), which with 36 of the rows before carry the programme “สวน 15 นาที” (530 listings); 51 rows from other public sources (agencies, universities, operators, news). Every listing carries at least one public https link to its source: 261 distinct links on 164 hosts (537 with the OpenStreetMap elements of the reference points and the city’s page of each park of its list), and 2,052 listings link to data.go.th.
- Province frames: the CityMETER production province outlines as CityMETER · Commercial District publishes them (`data/provinces.geojson`, source SHA-256 `9f5b57ef…a8ce62`, 77 provinces), copied without internal identifiers and rounded for display. Frames for navigation and counting by declared province, not a boundary certificate.
- Park outlines: rings from the OpenStreetMap extract of 2026-12-24 (21:21 UTC), one file per province in `data/grounds/` (77 files, 1.24 MB together), each with “© OpenStreetMap contributors” and the ODbL 1.0 note. The builder takes which outline belongs to which listing, its class and its size from the master's tab, and only the rings from the geometry file; it stops when a ring does not measure what the tab states (2% or 10 sq m of tolerance). Raw OpenStreetMap working files are never committed.

## 2. One row, the count rule and the two numbers

- One row = one record of `02_PARKS` (`park_record_id`): a source identity, not a field-verified place. The register has not yet assigned a physical-site id to any row, so two listings can describe one place.
- **Count rule** (the register's own, `scripts/dataset.json` `counted`): one count per main park for which the register holds evidence of public use in the period its source reports. In the register's columns: `eligibility_status` is `research_candidate`, `count_role` is `candidate_site_identity_pending`, `operating_status` is `source_listed_current_operation_not_verified` or `dated_opening_or_public_use_evidence`, `public_access_status` is not `public_access_not_separately_verified`, and `scope_family` is not `nonpark_adjacent_public_space`. The builder reads the rule from the columns and from the register's count view; the two sets of ids must be equal or the build stops (`data/build-report.json` `checks`).
- **The two numbers**: 2,722 listings in the research register · 607 pass the count rule. The page shows both, side by side, in the headline of the panel and in the card on the map; the 607 are one filter away (สถานะ → ผ่านเกณฑ์นับ).
- Showing every listing — including the 2,115 that do not pass the count rule — is at the owner's request. The default status filter is “ทุกรายการ”.
- The 607 lie in 12 provinces: Bangkok 595, Narathiwat 2, and one each in Chiang Mai, Chon Buri, Khon Kaen, Nakhon Pathom, Phetchaburi, Phetchabun, Samut Prakan, Ubon Ratchathani, Uttaradit and Yasothon. Bangkok leads because its parks have official pages and an official map that say who may use them; it does not mean other provinces have few parks. A province without a passing listing is not covered yet by the register's evidence; it is never a measured zero.

## 3. Status and reasons

A listing that does not pass the count rule waits for a check. Its first reason is the register's own word for it (`eligibility_status`), then the role the register gives it in the count, then the evidence still missing (public use, then current use). The reasons are compared with the register's decision table. In this export that table lags the main tab by one record it does not hold yet and by two whose reason the main tab has since changed; `scripts/dataset.json` names the three ids (`counted.decisions`), the builder stops on any other difference, and `data/build-report.json` lists them (§16).

| First reason | Listings |
|---|---|
| ยังไม่มีหลักฐานว่าเปิดให้สาธารณะใช้ · No evidence yet of public use | 1,826 |
| รอตรวจประเภทและการเข้าใช้ · Type and access under review | 126 |
| ส่วนประกอบหรือโครงการของสวน · Part or project of a park | 107 |
| รอยืนยันว่าเป็นสวนแห่งใด · Identity under review | 25 |
| ชื่อคล้ายสวน รอตรวจว่าเป็นสวนจริง · Park-like name, under review | 9 |
| สวนน้ำหรือสวนสนุก รอตัดสินขอบเขต · Water or amusement park, scope under review | 7 |
| ยังไม่มีหลักฐานว่าใช้งานอยู่ในปัจจุบัน · No evidence yet of current use | 7 |
| อยู่นอกนิยามสวน หรือเป็นพื้นที่สาธารณะข้างเคียง · Outside the park definition, or an adjacent public space | 4 |
| โครงการ ยังไม่ยืนยันว่าเปิดใช้ · A project, opening not confirmed | 3 |
| ซ้ำกับอีกรายการ · Duplicate of another listing | 1 |
| Total | 2,115 |

A listing can carry more than one reason (2,091 lack evidence of public use and 2,035 lack evidence of current use, counted with every reason); the filter and the bars read the first.

Three status words on screen: “ผ่านเกณฑ์นับ” (passes, 607) · “รอตรวจ” (waits, with the reason, 2,100) · “ไม่นับเพิ่ม” (15) for a listing the register has settled as a part of another park (11), a second listing (1) or another kind of place (3).

## 4. Area totals and related listings

An area total adds a listing once. The register's `count_role` decides (`scripts/dataset.json` `areaTotals`):

| Role in the register | Listings | In area totals |
|---|---|---|
| Main-park candidate (`candidate_site_identity_pending`) | 2,602 | yes |
| อาจเป็นส่วนประกอบหรือโครงการของสวน · May be a part or a project of a park (`possible_component_or_project`) | 105 | no |
| ส่วนประกอบของสวนอื่น · Part of another park (`component_non_additive`) | 11 | no |
| สถานที่ประเภทอื่น ไม่ใช่สวน · Another kind of place, not a park (`nonpark_context_non_additive`) | 3 | no |
| รายการซ้ำของสวนเดียวกัน · A second listing of the same park (`duplicate_observation_non_additive`) | 1 | no |

- The 120 listings outside the totals stay visible everywhere with the label “ไม่รวมในยอดพื้นที่”. The 105 possible parts are kept out because the register's own policy for them is “not additive until resolved”; with them in, the totals would read 2,707. The switch is one line of `scripts/dataset.json`.
- A parent or twin is linked by record id only: one part of a Bangkok park by `parent_park_record_id`, and the duplicate by the related-record id of the register's review tab (2 links). They are listed right under their parent. Nine more parts carry a parent the register names only in words: shown as a label (“ส่วนประกอบของ …”), never joined to a row by that name.
- Every province has at least one listing in the totals (77 of 77). The three with the most: Bangkok 639 (643 listed), Nakhon Ratchasima 90 (92), Chon Buri 61 (73) — 30% of the 2,602 together.
- A size sum follows the same rule: a part's ground is its parent's, so only listings an area total adds are added (§8).

## 5. Types

Six groups from the register's `scope_family` (`scripts/dataset.json` `groups`), each bound to an LDS series and its shape cue; nothing is re-read from a name.

| Group | Listings | Pass the count rule |
|---|---|---|
| สวนสาธารณะและสวนสุขภาพ · Public and exercise parks | 2,530 | 580 |
| ยังไม่ระบุชนิดสวน · Type not yet settled | 144 | 6 |
| สวนพฤกษศาสตร์ · Botanical gardens | 19 | 4 |
| สวนในมหาวิทยาลัย · University gardens | 16 | 15 |
| สวนในพื้นที่ประเภทอื่น · Gardens in other settings | 9 | 2 |
| สวนเรียนรู้และป่าในเมือง · Learning parks and urban forests | 4 | 0 |

## 6. Province, district and subdistrict

- The province is the label the listing's source declares, matched to the exact Thai name of one of the 77 province frames — never a near spelling, never the point. Every row of this release names a province; the builder stops on a row that does not, because the page has no list yet for a listing without a province.
- District (2,678 rows) and agency (2,664 rows) are the labels the source declares, shown as text.
- Below the province the page counts with the outlines of CityMETER · Administrative Area (`../administrativearea/data/subdistricts/<CODE>.json`, read by relative URL, one province when it opens) and the family's shared module (`js/shell/subareas.js`); the page's own rule is `js/levels.js`:
  - **district** — the district the source states, when that is an exact official name of a district of its province (Thai or English, “เมือง” for the capital district; never a near spelling); else the district in which the point the register selected stands;
  - **subdistrict** — the one that selected point stands in, when it lies in the same district;
  - a position nobody verified places nothing; a selected point in another district than the source states moves nothing (the listing stays in the stated district, without a subdistrict);
  - a listing with a district and no selected point counts in its district and is listed by name under it as “ยังระบุแขวง/ตำบลไม่ได้”; a listing with neither is listed under its province as “ยังระบุเขต/อำเภอไม่ได้”. No listing leaves the count of its province.
- In this release: 722 listings are placed by a selected point, 1,966 by the district their source states alone (no subdistrict), 11 keep the stated district although their point lies in another, and 23 have no district (Bangkok: 9, of which 7 are in its total).
- An area without a listing is a zero only when every listing of the area above has a place; otherwise it is hatched and the list says “ยังไม่พบ…ที่ระบุ…ได้” (the shared module's rule). When the outlines of a province cannot be read the page stays at province level and says so.
- Addresses: `at=<P>` · `at=<P>/D/<4-digit code>` · `at=<P>/S/<6-digit code>`; older links keep working.

## 7. Points

| Point | Listings | What it is |
|---|---|---|
| จุดอ้างอิง · Reference point | 209 | A point the register selected inside the park's own OpenStreetMap area (`geometry_status` `osm_element_matched`). Read in two rounds: 12 on 2026-11-28 and 197 on 2026-12-25; a listing's panel says the day its own point was read. © OpenStreetMap contributors (ODbL). 63 are in Bangkok, 146 in other provinces; 59 pass the count rule. |
| จุดตามแผนที่ทางการ · Official map point | 524 | The point Bangkok's 15-minute park map gives (`geometry_status` `official_map_point`, `point_source_type` `bma_15_minute_map_point`), read 2026-12-25. The register keeps out a point that lies outside the district the map itself states (4 listings). 521 pass the count rule. The word “ทางการ” names the map, never the listing. |
| ตำแหน่งยังไม่ยืนยัน · Position not verified | 1,186 | The coordinate the listing's source gives (snapshot of 10 July 2023), which the register has not selected or verified. Drawn as an open mark with that label, at the owner's request; 1 passes the count rule. |
| ไม่มีหมุด · No point | 803 | 773 with no coordinate collected, 9 with half a pair, 11 whose coordinate lies more than 2 km outside the listing's province, 5 not written in decimal degrees, 4 official map points outside the stated district, 1 the register marks invalid. A point the register's log holds as lying outside the named park is not drawn either (none in this release). 26 listings that pass the count rule have no point. |

- The two kinds the register selected are the page's “จุดที่ทะเบียนเลือก” (`js/model.js#verifiedPoint`): only they place a listing in a subdistrict, carry a circle of a stated size, or offer Street View.
- A point must lie in the listing's province. The frames are simplified, so a point up to 2 km outside the border is accepted (14 points: 11 source coordinates and 3 reference points, 2 m to 1,024 m outside; listed in `data/build-report.json`). Farther out it is not drawn and the listing stays in its province's counts.
- No decimal is guessed, no coordinate is moved, and no other point (an agency's office, a host building) stands in for a park.
- The open mark is the family's cue for a value that is not established. It uses no new colour and no opacity on a data colour; the label says the same in words.
- A point is never an entrance, a boundary or the park's extent. No building is joined to a park: a park is tied to its own grounds (§9).

## 8. Size

- **Official size** (`row.officialSqm`, 619 listings, all in Bangkok): `area_sqm` of the main tab, which the register fills only where the unit is confirmed, with its `area_basis` — “ขนาดที่ กทม. ระบุบนแผนที่สวน 15 นาที” (513) or “ขนาดในบัญชีสวนหลักและสวนรองของ กทม. (106 แห่ง)” (106). The builder checks each value against the raw ไร่-งาน-ตร.ว. text of the same row and stops on a difference. The raw text itself is not published.
- **Size from an outline** (159 more listings): the area of the OpenStreetMap outline the register matched to the listing and marks for use (§9). An outline drawn by map contributors carries no survey precision: the page rounds it and writes “ประมาณ”.
- **Not known** (1,944 listings): neither. Never a zero, never drawn as a shape, and said as “ยังไม่รู้ขนาด”. The older base's raw area values stay unpublished: their unit is not confirmed.
- Both sizes are known for 95 listings. Where they differ by more than a third (26 listings) the page prints both with their sources and calls neither wrong: an official size can cover ground the map does not draw, and the reverse.
- **Units**: ไร่-งาน-ตร.ว. on the Thai page (1 ไร่ = 4 งาน = 400 ตร.ว. = 1,600 ตร.ม.) — an official size to the ตร.ว. its source gives, a measured size or a sum rounded; square metres below a hectare and hectares above on the English page.
- **Sums** add a listing once (§4) and only where its size is known, so every sum is a lower bound and is printed as “ขนาดรวมอย่างน้อย N จาก M รายการที่รู้ขนาด ในยอดพื้นที่ทั้งหมด K รายการ”. The country: at least 21,334 ไร่ from 773 of 2,602 (617 official, 156 from an outline). Bangkok: at least 5,746 ไร่ from 631 of 639. Outside Bangkok: 142 of 1,963, all from outlines.
- **Size classes are this page's own** (`scripts/dataset.json` `size.classes`), a way to read the spread and not an agency's classification:

| Class | Range | Listings in area totals | Known size together |
|---|---|---|---|
| สวนหย่อม · Pocket park | under 2 ไร่ | 453 | 239 ไร่ |
| สวนขนาดเล็ก · Small park | 2–25 ไร่ | 225 | 1,908 ไร่ |
| สวนขนาดกลาง · Mid-size park | 25–125 ไร่ | 67 | 3,840 ไร่ |
| สวนขนาดใหญ่ · Large park | over 125 ไร่ | 28 | 15,347 ไร่ |
| ยังไม่รู้ขนาด · Size not known | — | 1,829 | — |

- The size filter (`#size`) shows listings of a class; since a class holds only listings of known size, the note above the view says how many listings of unknown size it leaves out, with a way to see them.

## 9. Grounds, the circle of a stated size and the parks on the map

- **Grounds**: the OpenStreetMap outline the register matched to a listing. Its tab gives every match a class; three classes are marked for use on the web (254 listings in 56 provinces) and three wait for the register's review (132), which the page names on the listing and does not draw.

| Class | Use | Listings | The register's rule |
|---|---|---|---|
| own | yes | 177 | the row's point lies inside the outline that carries the park's own name, or it is the only row inside an outline without a name and its size does not conflict with the official size |
| near | yes | 34 | the names match and the outline lies no more than 300 m from the row's point |
| name | yes | 43 | a row without an outline: its name matches exactly one park on the map in the same district (or a name of 8 characters or more that stands once in the province when the row's district is not known), one park on the map taking one row |
| check | review | 45 | the point lies inside the outline, but the name matches only in part or the size differs by more than 2.5 times |
| other | review | 83 | the point lies inside an outline that carries the name of another place |
| shared | review | 4 | several rows lie inside one outline |

- The rule is printed on the listing in the register's own words (`meta.grounds.classes`; the builder stops when the method tab says something else), with a link to the OpenStreetMap element and the day of the map data.
- **When a shape stands for a park**: from the whole zoom at which the grounds are wider on screen than the pin (the width of a circle of the same area is compared; zoom 11 at the earliest), the shape is drawn and the pin is not; below that zoom the pin (`js/size.js#shapeZoom`).
- **Opening a listing** shows its grounds from above (`js/grounds.js#openCamera`, at the owner's request for the demos of open grounds): the shared camera's `model` preset — pitch 60, bearing 28, field of view 14 — fitted to the outline, or to the circle of the stated size, with a margin, so the ground itself is seen and no tower stands in front of it. A listing without a known size is framed round its point, no closer than zoom 16.5.
- **Circle of a stated size**: a listing without a usable outline, with an official size and a point the register selected (478 listings), gets a dashed circle of exactly that area round the point, labelled “วงกลมขนาดเท่าเนื้อที่ที่แหล่งระบุ ไม่ใช่รูปจริงของสวน”. Its pin stays. Never round a position nobody verified: 46 listings with a size and no selected point keep their size in words only.
- Drawn in this release: grounds 254 · circle 478 · a point alone 1,187 · no point 803.
- **Colours**: fill and outline are two samples of the LDS `count` scale the page already uses (samples 10 and 40), the same HEX on both themes, with no opacity; the circle is the outline tone, dashed, without a fill.
- **Parks on the map that the register does not list** (2,879 in 77 provinces; 1,287 with a name): every `leisure=park` of 400 sq m or more, a garden only when it has a name, and a recreation ground, village green or common with a name or of 1,000 sq m or more, that no listing was matched to. They are a layer of their own — a thin grey outline, no fill — with a switch in the map legend and in the panel, on by default from the zoom where shapes show. Nobody has checked that they are open to the public, so they are never added to a number of the register: the panel prints their count beside it (“และอีก N แห่งบนแผนที่ ยังไม่ได้ตรวจว่าเปิดให้คนทั่วไปใช้”), and a filter of the register does not read them. A press gives the name when the map has one, the kind, the size measured from the outline, what the map holds inside, the hours, and the same caveat. One name that carries a contact detail is not published.
- A park is never tied to a building, and the shared installer that joins a place to its buildings is not used here.

## 10. What a park has: the map and the city’s own pages

- Inside a usable outline the register's tab counts what OpenStreetMap holds: toilets (in 42 listings), drinking water (7), playground (37), exercise station (26), sports pitch (48), running track (4), swimming pool (5), parking (44) and bicycle parking (6); 101 listings hold at least one. The page prints each count under “สิ่งที่มีในสวนตามแผนที่”, with the day of the map data.
- **What the map does not hold is not proof that it is not there.** The sentence stands under every such list, and a listing without a usable outline says that nothing can be counted yet.
- Hours (34 listings) and wheelchair access (1) are shown only where the map states them, each with “ตามแผนที่ OpenStreetMap ณ 24 ธ.ค. 2569”. Hours are put in words for the few forms that have one reading (24/7, sunrise to sunset, a time span every day or over a run of days); anything else is shown as the map writes it. Lighting, fee and dogs are printed only from columns of the register's tab, which does not hold them yet (§16).
- The operator and the programme (“สวน 15 นาที”, 530 listings: 356 new green spaces and 174 improved ones) come from the register; the opening date as before (§12).
- **Bangkok's own pages** (tab `28_PARK_FACILITIES_OFFICIAL`, read 2026-12-25, only pages of `bangkok.go.th`): for each of the 106 parks of the city's main and secondary list the register read the page about it. 59 pages state something: toilets (40), playground (33), parking (32), sports pitch (22), exercise stations (16), running path (14), a library or learning place (8), a dog area (6), cycling path (4), pond (4), swimming pool (1), seats, pavilions, a museum and an activity plaza (7); opening hours (43), entrance fee (40) and an opening day (2). 43 pages name nothing, and the listing says so.
- Every wording of the tab has one reading in `scripts/dataset.json` (`official.readings`), with the detail the page gives (the length of a running path, the kinds of court); the builder stops on a wording without one. 4 statements describe a design (“ออกแบบให้มี…”): what a design meant to hold is not what a park has, so they are counted in the build report and not shown.
- The two sources are never merged into one claim: a listing prints each under its own name and day, and the city's hours first; hours on the map stand beside them only when they differ. The filter `#has` and the section “สิ่งที่มีในสวน” of an area count a listing once when either source names the thing; the note says for how many listings no source does, which does not mean there is none.
- Hours of an area: of the listings whose hours are known and the same every day, how many are open by 06:00 and how many until 20:00 or later. It says when a gate is open, not when people come.
- No score, no stars, no grade and no order of merit of parks, anywhere.

## 11. Ground per person

- Known park ground per registered person = the known size of an area (§8) ÷ the people in the civil register of the same area, from the market file of CityMETER · Administrative Area (`../administrativearea/data/market/TH.json` and `areas/<CODE>.json`, schema `citymeter-market/1`, November 2026), read by relative URL.
- It is labelled **ข้อสรุปจากข้อมูล (Inference)**, always said as “อย่างน้อย” with its numerator and denominator, and compared with no standard. It is shown only for the whole register of an area — never for a selection a filter narrowed. The country: at least 0.52 sq m per person (773 listings of known size ÷ 65,627,487 people); Bangkok: at least 1.7 (631 ÷ 5,393,293).
- For Bangkok (`meta.size.capacityTable`) the province view lists all 50 districts ranked by this figure, the universe named in the heading; a district without a known size or without a number of people keeps its row and says what is missing.
- People are counted by registered address, not by where they live or which park they use. Where the market file is absent the line is simply not there.

## 12. What else a listing shows

- Access and operating status are the register's words in plain language (`scripts/dataset.json` `access`, `operating`): 2,091 listings have no evidence of access yet; 51 are reported free, 570 open to the public, 9 on conditions, 1 in a public zone only. 2,029 are listings of the older base, 655 are on an agency's list, 32 have a dated opening or use on record, 3 a redevelopment and 3 are projects. None of this says a park is open today.
- Opening date: only where the register judged a first opening (6 listings), at the precision it gives (a day or a year); where it did not and the city’s own page gives the day, that day with its source (§10).
- Names are the source's; 27 listings carry an English name from their source. 39 names had spacing normalised; none was rewritten.
- Size, grounds and what the map holds: §8 to §10.

## 13. Rights and what is not published

- The register records its sources' rights in two notes: “public access is not a redistribution licence; retain publisher attribution and dated claim scope” (157 sources), “public source access does not by itself grant bulk redistribution rights; raw original attribution retained” (95 sources) and “อ้างอิงหน้าแหล่งข้อมูลทางการ” (49 sources). No source is recorded as forbidding use outside, and no row is excluded for a non-commercial licence, so no row is withheld in this release.
- The register's own rights rule is followed: minimal factual identity, location, status and attribution only — no images, descriptions, telephone numbers, personal data or bulk source prose.
- The register marks every row as research-only and records that its own work did not publish it. Showing these listings on a public page is the owner's decision.
- Not published (`data/parks.json` `meta.excludedFields`): researcher notes and review flags, the evidence notes, raw area text (a size is published only from `area_sqm`), agency role and source wording, internal ids and change marks. No telephone number, e-mail address, LINE account, street address or personal name is in any file; the builder stops on a name that is only a person's name and on any published label that carries a contact detail.
- A source link whose own text carries a telephone number, an e-mail address, a LINE account or page, or a personal account handle is not published: the listing names the site and says why, and `data/build-report.json` `checks.linksWithheld` counts it by reason. The text is read the way the address bar shows it (percent-decoded up to three rounds, Thai digits as digits, zero-width characters removed). In this release all 537 links passed: 0 withheld for a telephone number, 0 for an e-mail address, 0 for a LINE account, 0 for an account handle.
- Reference points, park outlines and what the map holds inside them © OpenStreetMap contributors (ODbL 1.0): every file of `data/grounds/` carries the note, and the map credits it while those layers show. Basemap © OpenMapTiles © OpenStreetMap contributors, tiles from OpenFreeMap.

## 14. What the page computes

- Headline: the two numbers of §2 under the search, type, size and map filters (the status and reason filters do not change them); under them the known size together, ground per person and the parks on the map beside the register (§8, §11, §9).
- First finding: the province with the most listings in the totals, its share of the selection with numerator and denominator, and the next province.
- Ranking: provinces by listings in the totals; each row also says how many are listed. In an open province: its districts, then the subdistricts of an open district, by the same measure (§6).
- Size: the spread by the page's own classes with the listings of unknown size beside it, and the largest by name (§8).
- Map labels: a province is labelled only when its total under the current filters (the search too) holds a listing, or when it is the selected province. A province at zero keeps its ground, the legend and its row in the table. Once its districts are drawn the open province carries no label of its own.
- Charts: provinces by the same measure, and provinces × types in equal cells (`js/chart-model.js`).
- Colour: the LDS 0.9.7 `count` scale, all 41 samples by rank among the provinces being read, the same HEX on both themes (`js/scales.js`). Measured zero is outlined; no data is hatched; neither is a level of the scale.

## 15. Area context (children aged 0–14)

- The overview and a province show “เด็กอายุ 0–14 ปี”: people aged 0–14 in the civil register of the country or the province, monthly from January 2013 to November 2026, in people. One sentence adds their share of the registered population with an age (0–14, 15–59 and 60 and over together) in the latest month all three are measured and a year earlier.
- Source: CityMETER production population (civil registration), as CityMETER · Administrative Area publishes it in `data/trend/population-pack/<CODE>.json` (schema `citymeter-trend-pack/1`), read by relative URL (`../administrativearea/…`). The retrieval date is in the page's provenance line. Before October 2017 the source did not count every district; the file marks that change of definition.
- It counts people by registered address, not people who live there, and never visitors, users or demand for a park. Direction words follow the shared trend module; there is no forecast.
- This dataset has no series of its own: only six listings carry an opening date.

## 16. Research follow-ups (reported, not patched in `data/`)

- 1,826 listings wait first for evidence of public use: 54 are on an agency's list and 2 have a dated opening on record, and need the access evidence alone; 1,770 also need evidence of current use (1,768 listings of the older base and 2 with only a redevelopment on record). The evidence belongs in the register's access and operating columns, with its source.
- 105 possible parts or projects have no parent record id; one part names a parent candidate the register has not accepted.
- No row has a physical-site id yet.
- 11 source coordinates lie outside their listing's province (2 km to 77 km), 5 are not written in decimal degrees, 4 official map points lie outside the district the map states and 1 coordinate is marked invalid: `data/build-report.json` `checks.pointsLeftOut` lists the ids.
- The decision table does not hold one record of the main tab yet, and two of its reasons are behind the main tab (`checks.notInDecisionTable`, `checks.reasonsDifferFromDecisionTable`); the policy and readme tabs still state the row counts of an earlier round.
- 132 outlines wait for the register's review (classes check, other, shared). 30 parks of the “not in the register” tab lie inside a listing's usable outline and may be parts of that listing.
- Two usable outlines carry a map tag that says access is not open to all (`customers`, `private`); the page does not print that tag.
- The outline tab has no column yet for lighting, fee and dogs as the map states them; the map states a fee for six matched outlines.
- Five official sizes are under 40 sq m (1 and 2 sq m among them): printed as the source states them, to be looked at again.
- 36 listings carry two source links on one line, joined by “ | ”. The builder reads them as two links (`link_pieces`); the sheet should write one link per line.
- `scripts/sheet-tables.mjs --out <folder> [--subdistricts <folder>] [--market <folder>]` writes the tables the research sheet needs to say what the page says: the size the page uses, the class, the drawn shape and the place of every listing, and the sums of every area the page can open.

## 17. Rebuild

```sh
python3 -I scripts/build-data.py --master <xlsx export of the research master> --master-sha256 <SHA-256 of the receipt> \
  --frames <montri-th/commercialdistrict checkout>/data/provinces.geojson --areas <family>/data/area-index.json \
  --grounds <rings of the OpenStreetMap elements, one JSON line per element> --read-on YYYY-MM-DD
python3 -I scripts/build-data.py --master … --frames … --grounds … --read-on YYYY-MM-DD --check   # compare with data/ without writing
```

The builder needs `openpyxl`. `--grounds` is the file of rings prepared from the OpenStreetMap extract (a working file, never committed); `--pack` and `--names` are optional cross-checks of the same preparation. Change data in the research sheet only, then export and rebuild; never edit `data/` by hand.

## Names, links and people round a point (release 0.3.3)

- **A name typed.** The list under the search box is made in the browser from the data of this page (`js/find.js`) and from the names of provinces, districts and subdistricts of CityMETER · Administrative Area (`data/market/names.json`). A name written another way, on the other keyboard layout or with a word one or two keys off is still found; a guess stands apart under its own heading. A press opens the view the name means, and nothing in the data changes.
- **People round a point.** About how many people live within a distance of a point comes from CityMETER · Resident: the registered people of November 2026, shared over the buildings that should be homes, in squares of about 180 m. It is an estimate, rounded to two figures. It says nothing about who passes by, who buys, or tenants and workers registered elsewhere.
- **Kept places.** A place kept with «เก็บ» stays in the reader's own browser; which place it is, is never sent.

## Counting the use of the page (release 0.3.4)

When the page is left, one line of numbers goes to citymeter.pages.dev itself: which page, its language, a small or a wide screen, opened from another page of the site, by a link or by itself, first time, again or often, the seconds it was on screen, and how many times something was opened, found by typing, shared, kept, compared or followed (`js/shell/tally.js` holds the whole list). There is no name of a place in it, no words typed, no address, no code for a reader or a device, and no cookie; nothing ties one line to another. The lines are kept for up to three months, and totals after that. A line under the answer says so and turns it off for that browser; a browser that asks not to be tracked is not counted, and neither is a copy of the page on another site.

## How the published page receives the register (release 0.3.6)

- **The whole country first.** Every record with what a view of the country needs: its name, its area, its figures, and its point rounded to two decimals of a degree (about 1 km). Counts, lists, searches and shared links read this file alone.
- **The rest by province.** The exact point and what only the record's own panel says (its sources and links) come when a reader opens a record, a province or a district, or moves the map close enough for a kilometre to be seen (zoom 9). A record opens on its exact point; subdistricts are counted on exact points.
- **Nothing is dropped.** The file in this repository is whole. Where the site is put together it is divided and proved to make the same register again; a part of another release is never mixed in.
