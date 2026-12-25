#!/usr/bin/env python3
"""CityMETER · Park — the demo's data, built from the research master and the family's province frames.

    python3 -I scripts/build-data.py --master <xlsx export of the research master> \
        --frames <montri-th/commercialdistrict checkout>/data/provinces.geojson --areas <family>/data/area-index.json --read-on YYYY-MM-DD \
        --grounds <outlines.jsonl: one line per OpenStreetMap element, {osm, rings}> \
        [--pack <pack.json of the same extract>] [--master-sha256 <SHA-256 of the receipt>] [--out data] [--check]

The master (CityMETER Park Thailand — Research Master, registry research.TH.park) stays outside the repository: only the
fields the page reads are published (scripts/dataset.json `published`) — no descriptions, images, telephone numbers,
street addresses, personal names or researcher notes (the master's own rights gate: minimal factual identity, location,
status and attribution). What the builder reads is declared in scripts/dataset.json, never in code:

  listings  every row of the master's main tab that names a province is published and shown by default, at the owner's
            request: the listings the master has not finished checking too. A row without a province stops the build:
            the page has no list yet for a listing that is not placed in a province (this export has none).
  counted   the master's own count rule, as a status on each listing: one count per main park with evidence of public
            use in the period its source reports. It is read twice and the two readings must be the same set of ids, or
            the build stops: from the columns of the main tab (`all` / `none`) and from the master's own count view
            (`countView`).
  review    every other listing waits for a check, with the reason in the master's own word where it has one
            (`fromEligibility`), else the evidence that is still missing (public use, then current use). The reasons
            are compared with the master's decision table.
  totals    an area total adds only the listings the master's count role treats as a main-park candidate
            (`areaTotals`). A listing the master marks as a part of another park, a possible part or project, a second
            listing of the same park or a place that is not a park is published with that label and is not added to
            an area total: it would count a place twice. Its parent or twin is linked by the master's own record id
            only (`related`); a parent the master names in words stays a label.
  groups    the groups of the page (at most six), from the master's own scope family.
  point     three kinds, never mixed. Two are points the master selected for the listing: `reference` — inside the
            park's own OpenStreetMap area (`accepted`) — and `official` — the point an official map gives, which the
            master checked against the stated district (`official`). `source`: the coordinate the listing's source
            gives, which the master has not selected or verified (`unverified`) — published as “position not
            verified”, and never for a point the master's own point log holds as in conflict (`heldBy`). Every kind
            must lie in the listing's province (`borderToleranceM` at a border, since the frames are simplified);
            otherwise it is left out and reported. No decimal is guessed and no other point is read.
  size      the size an official source states, in square metres, only where the master holds it with a confirmed
            unit (`size`): the builder reads the master's own number and compares it with the ไร่-งาน-ตร.ว. text beside
            it. A raw value whose unit the master has not confirmed is never published.
  grounds   the OpenStreetMap area the master matched to a listing (`grounds`, the master's tab of outlines): its
            class, its size, what the map holds inside it and what the map states about it. Every value is read from
            the master's tab; the geometry file gives the rings alone, by OpenStreetMap id, and the size of the rings
            must be the size the tab states. Only the classes the master marks for use are drawn as a park's grounds.
  map parks the parks on the map that the register does not list (`mapParks`): a layer of their own, never a listing
            and never in a count or a size of the register.
  The words of the master's method tab that the page quotes are compared with scripts/dataset.json (which holds their
  English): a rule the master has rewritten stops the build until a person has read it.
  opened    the date of first public opening, only where the master judged the date (`when`), at the precision it gives.
  links     a source link is published only when its own text — read the way the address bar shows it — carries no
            telephone number, e-mail address, LINE account or page, or personal account handle. A link that carries one
            is withheld: the listing names the site alone (`sourceSites`), and the build report counts the withheld links
            by reason, with the ids of their listings and never the link. A published label that carries one stops the
            build.

Province of a listing: the label its source declares, matched to the exact Thai name of a province of the frames (never
a near spelling). District and agency are published as the labels the source declares; no district code is inferred.

Frames come from the family, never drawn here: the province outlines of CityMETER production as CityMETER · Commercial
District publishes them, copied without their internal identifiers and rounded to four decimals for display.

Outlines of parks are derived from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0). They are written to files of
their own, one per province (data/grounds/<CODE>.json), each with that note; the working files of the extract stay
outside the repository.
"""
import argparse, hashlib, json, math, re, sys
from collections import Counter
from datetime import date, datetime
from pathlib import Path
from urllib.parse import unquote

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((Path(__file__).resolve().parent / 'dataset.json').read_text(encoding='utf-8'))
SCHEMA = 'citymeter-park/2'
GROUNDS_SCHEMA = 'citymeter-park-grounds/1'
TH_BOX = (97.0, 5.3, 106.0, 20.8)
PRIVATE_HOSTS = re.compile(r'(^|\.)(docs|drive|sheets)\.google\.com$|(^|\.)googleusercontent\.com$')
PHONE = re.compile(r'(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)')
EMAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.-]+')
# Contact details in the text of a link or of a label. The text is read as a reader sees it: percent-decoded (up to
# three rounds), Thai digits as ASCII digits, zero-width characters removed.
THAI_DIGITS = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
ZERO_WIDTH = re.compile('[\u200b\u200c\u200d\u2060\ufeff]')
_SEP, _EDGE = r'[-\s.\u2010-\u2015]', r'(?<![0-9A-Za-z])'
# Thai telephone numbers written with separators (02-XXX-XXXX · 0XX-XXX-XXXX · 0XX-XXX-XXX · 0-XXXX-XXXX · 08-XXXX-XXXX ·
# 02-XXXXXXX · 0XX-XXXXXX(X)) and the +66 and tel: forms, anywhere in the text.
TEXT_PHONE = re.compile('|'.join([
    rf'{_EDGE}\(?02\)?{_SEP}\d{{3}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}\(?0[3-9]\d\)?{_SEP}\d{{3}}{_SEP}\d{{3,4}}(?!\d)',
    rf'{_EDGE}0{_SEP}\d{{4}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}0[689]{_SEP}\d{{4}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}(?:02{_SEP}\d{{7}}|0[3-9]\d{_SEP}\d{{6,7}})(?!\d)',
    rf'\+66{_SEP}?\d{{1,2}}(?:{_SEP}?\d{{3,4}}){{2}}(?!\d)',
    r'\+66\d{8,9}(?!\d)',
    r'(?<![A-Za-z])[Tt][Ee][Ll]:\+?[\d\-]{6,}',
]))
# … and without separators where it is clearly one: at the end of a link's path, of a query value or of the fragment.
END_PHONE = re.compile(rf'{_EDGE}(?:0[2-9]\d{{7,8}}|66[2-9]\d{{7,8}})(?=/?$|\.[A-Za-z]{{2,5}}$)')
LINE_HOST = re.compile(r'(^|\.)(line\.me|lin\.ee)$')    # a LINE account page: its address is the LINE id
LINE_LINK = re.compile(r'(?:line\.me|lin\.ee)/\S', re.I)
LINE_WORD = re.compile(r'(?<![A-Za-z])line\s*(?:id)?\s*[:=@]|ไลน์\s*(?:ไอดี)?\s*[:=@]', re.I)   # a LINE id written in a label
HANDLE = re.compile(r'/@(?!-?\d+\.\d+,)[^/?#]+')        # a personal account handle (a map's “@lat,lon” is not one)
LINK_WITHHELD = ('telephone', 'email', 'line_id', 'account_handle')
# A record under a person's own name (a title, a given name and a family name, nothing else) would not be published.
PERSON = re.compile(r'^\s*(?:นาย|นางสาว|นาง|น\.ส\.)\s?[ก-๙]{2,20}\s+[ก-๙]{2,25}\s*$|^\s*(?:Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+\s+[A-Z][a-z]+\s*$')
# A coordinate as its source writes it: plain decimal degrees. Anything else (no decimal point moved, no separator read) is not a number here.
DEGREES = re.compile(r'^\d{1,3}\.\d+$')
# A working note in brackets after a parent's name (it names a record id the master has not accepted).
WORKING_NOTE = re.compile(r'\s*\((?=[^)]*PRK-)[^)]*\)\s*$')
# A size as the master's source writes it: ไร่-งาน-ตารางวา (1 ไร่ = 4 งาน = 400 ตร.ว.; 1 ตร.ว. = 4 ตร.ม.).
RAI_NGAN_WA = re.compile(r'^\s*(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)(?:\s*ไร่)?\s*$')
OSM_REF = re.compile(r'^https://www\.openstreetmap\.org/(way|relation)/(\d+)$')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def text(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def one_line(v):
    """A label on one line, runs of white space as one space."""
    return re.sub(r'\s+', ' ', text(v)).strip()


def day(v):
    """A date cell as YYYY-MM-DD ('' when absent or unreadable)."""
    if isinstance(v, (datetime, date)):
        return v.strftime('%Y-%m-%d')
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', text(v))
    return f'{m[1]}-{m[2]}-{m[3]}' if m else ''


def num(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def degrees(v):
    """A source coordinate written as plain decimal degrees, else None (never a guessed decimal)."""
    s = text(v)
    return float(s) if DEGREES.match(s) else None


def rai_text_sqm(v):
    """Square metres of a size written as ไร่-งาน-ตร.ว., or None when the text is not written that way."""
    m = RAI_NGAN_WA.match(text(v))
    return (float(m[1]) * 400 + float(m[2]) * 100 + float(m[3])) * 4 if m else None


def osm_id(ref):
    """'w123' / 'r123' of an OpenStreetMap element link, '' for anything else."""
    m = OSM_REF.match(text(ref))
    return ('w' if m[1] == 'way' else 'r') + m[2] if m else ''


def whole(v, what):
    """A count of mapped things: a whole number above zero, or None for a blank cell (a blank is not a zero)."""
    if v in (None, ''):
        return None
    x = num(v)
    if x is None or x <= 0 or x != int(x):
        sys.exit(f'{what}: {v!r} is not a count')
    return int(x)


def ring_sqm(ring):
    """Ground area of a lon/lat ring in square metres (a local flat projection at the ring's own latitude)."""
    lat0 = sum(p[1] for p in ring) / len(ring)
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    total = 0.0
    for i in range(len(ring) - 1):
        total += ring[i][0] * kx * ring[i + 1][1] * ky - ring[i + 1][0] * kx * ring[i][1] * ky
    return abs(total) / 2


def shape_sqm(shape):
    """Ground area of a multi-polygon ([[outer, hole, …], …]) in square metres."""
    return sum(ring_sqm(p[0]) - sum(ring_sqm(h) for h in p[1:]) for p in shape)


def checked_shape(shape, what):
    """The rings of an element as they will be published: closed rings of at least four positions inside Thailand."""
    if not isinstance(shape, list) or not shape:
        sys.exit(f'{what}: no rings')
    for polygon in shape:
        for ring in polygon:
            if len(ring) < 4 or ring[0] != ring[-1]:
                sys.exit(f'{what}: a ring that is not closed')
            for x, y in ring:
                if not (TH_BOX[0] <= x <= TH_BOX[2] and TH_BOX[1] <= y <= TH_BOX[3]):
                    sys.exit(f'{what}: a position outside Thailand')
    return [[[[round(x, 6), round(y, 6)] for x, y in ring] for ring in polygon] for polygon in shape]


def no_phone(v):
    """A label without a telephone number or an e-mail address written into it."""
    return re.sub(r'\s{2,}', ' ', EMAIL.sub('', PHONE.sub('', one_line(v)))).strip(' -·,/|')


def parent_label(v):
    """The parent's name as the source writes it, without the working note the master keeps beside it."""
    name = no_phone(WORKING_NOTE.sub('', one_line(v)))
    if re.search(r'PRK-|candidate', name):
        sys.exit(f'A parent name still carries a working note: {name!r}')
    return name


def as_read(v):
    """A text as a reader sees it: percent-decoded, Thai digits as ASCII digits, zero-width characters removed."""
    s = text(v)
    for _ in range(3):
        d = unquote(s)
        if d == s:
            break
        s = d
    return ZERO_WIDTH.sub('', s.translate(THAI_DIGITS))


def link_contact(url):
    """The contact detail a link's own text carries (one of LINK_WITHHELD, '' when none). Such a link is not published."""
    m = re.match(r'^https://([^/?#]+)(.*)$', url, re.S)
    host, rest = m[1].lower(), as_read(m[2])
    if TEXT_PHONE.search(rest) or any(END_PHONE.search(piece) for piece in re.split(r'[?#&]', rest)):
        return 'telephone'
    if '@' in host or EMAIL.search(rest):
        return 'email'
    if LINE_HOST.search(host) or LINE_LINK.search(rest):
        return 'line_id'
    if HANDLE.search(re.split(r'[?#]', rest)[0]):
        return 'account_handle'
    return ''


def label_contact(v):
    """The contact detail a published label carries ('' when none): a label that carries one stops the build."""
    s = as_read(v)
    if TEXT_PHONE.search(s) or re.search(r'(?<![\d.])0[2-9]\d{7,8}(?![\d.])', s):
        return 'telephone'
    return 'email' if EMAIL.search(s) else 'line_id' if LINE_LINK.search(s) or LINE_WORD.search(s) else ''


def link_pieces(v):
    """The links a cell holds: one per line, and a line that holds two joined by “ | ” (as a later round of the register
    writes a second source beside the first) is two links, never one address with a bar in it."""
    return [piece.strip() for line in text(v).splitlines() for piece in re.split(r'\s+\|\s+(?=https?://)', line.strip()) if piece.strip()]


def public_urls(v):
    """(links, withheld): the source links the page may show — one per line of the cell (link_pieces), https, never a
    link into a research workspace — and (site, reason) for each link withheld because its own text carries a contact
    detail."""
    out, withheld = [], []
    for line in link_pieces(v):
        s = line.strip().replace(' ', '%20')
        m = re.match(r'^https://([^/?#]+)', s)
        if not m or PRIVATE_HOSTS.search(m[1].lower()):
            continue
        why = link_contact(s)
        if why:
            host = m[1].lower().split('@')[-1]
            site = '' if TEXT_PHONE.search(as_read(host)) else re.sub(r'^www\.', '', host)
            if (site, why) not in withheld:
                withheld.append((site, why))
        elif s not in out:
            out.append(s)
    return out, withheld


def table(wb, tab):
    """Rows of a tab as dicts keyed by the header row."""
    rows = list(wb[tab].iter_rows(values_only=True))
    while rows and all(v in (None, '') for v in rows[-1]):
        rows.pop()
    head = [text(h) for h in rows[0]]
    return head, [dict(zip(head, r)) for r in rows[1:] if any(v not in (None, '') for v in r)]


def holds_all(row, rule):
    return all(text(row.get(col)) in allowed for col, allowed in rule.items())


def holds_any(row, rule):
    return any(text(row.get(col)) in allowed for col, allowed in rule.items())


def rounded(geometry, places):
    def walk(v):
        if isinstance(v, (int, float)):
            return round(v, places)
        return [walk(x) for x in v]
    return {'type': geometry['type'], 'coordinates': walk(geometry['coordinates'])}


def polygons(geometry):
    return [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']


def in_ring(x, y, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def inside(geometry, lon, lat):
    return any(in_ring(lon, lat, p[0]) and not any(in_ring(lon, lat, h) for h in p[1:]) for p in polygons(geometry))


def metres_to(geometry, lon, lat):
    """Distance in metres from a point to the nearest edge of an outline (a local flat projection: enough near a border)."""
    kx, ky = 111320 * math.cos(math.radians(lat)), 110574
    best = float('inf')
    for p in polygons(geometry):
        for ring in p:
            for i in range(len(ring) - 1):
                ax, ay = (ring[i][0] - lon) * kx, (ring[i][1] - lat) * ky
                bx, by = (ring[i + 1][0] - lon) * kx, (ring[i + 1][1] - lat) * ky
                dx, dy = bx - ax, by - ay
                d2 = dx * dx + dy * dy
                t = 0 if d2 == 0 else max(0, min(1, -(ax * dx + ay * dy) / d2))
                best = min(best, math.hypot(ax + t * dx, ay + t * dy))
    return best


def build(a):
    cfg = CONFIG
    master_sha = sha256_file(a.master)
    if a.master_sha256 and a.master_sha256 != master_sha:
        sys.exit(f'The export is not the one of the receipt: {master_sha}')
    if not re.match(r'^\d{4}-\d{2}-\d{2}$', a.read_on):
        sys.exit('--read-on is the day the master was exported, YYYY-MM-DD')
    wb = openpyxl.load_workbook(a.master, read_only=True, data_only=True)
    tabs = cfg['tabs']
    for t in tabs.values():
        if t not in wb.sheetnames:
            sys.exit(f'The master has no tab {t}')
    head, parks = table(wb, tabs['parks'])
    for col in cfg['published']:
        if col not in head:
            sys.exit(f"{tabs['parks']}: the master has no column {col!r}")
    _, view = table(wb, tabs['countView'])
    _, decisions = table(wb, tabs['decisions'])
    _, policy_rows = table(wb, tabs['policy'])
    _, review_rows = table(wb, tabs['review'])
    _, point_log = table(wb, tabs['pointLog'])
    head25, outline_rows = table(wb, tabs['outlines'])
    head26, map_rows = table(wb, tabs['mapParks'])
    _, method_rows = table(wb, tabs['osmMethod'])
    head28, official_rows = table(wb, tabs['official'])
    policy = {text(r.get('key')): text(r.get('value')) for r in policy_rows}
    method = {text(r.get('key')): r.get('value') for r in method_rows}

    # ---- frames: the family's province outlines, without their internal identifiers ---------------------------------
    frames_sha = sha256_file(a.frames)
    src = json.load(open(a.frames, encoding='utf-8'))
    provinces, features, shape_of, by_th = [], [], {}, {}
    for f in src['features']:
        p = f['properties']
        code = p['id']
        rec = {'id': code, 'code': text(p.get('code')), 'name': p['name'], 'nameEn': p['nameEn'], 'label': p.get('label'), 'bbox': p.get('bbox')}
        provinces.append(rec)
        features.append({'type': 'Feature', 'id': code, 'geometry': rounded(f['geometry'], 4), 'properties': rec})
        shape_of[code] = f['geometry']
        by_th[p['name']] = code
    if len(provinces) != 77:
        sys.exit(f'{len(provinces)} provinces in the frames, expected 77')
    order = {p['id']: i for i, p in enumerate(provinces)}

    # ---- the count rule, read twice -----------------------------------------------------------------------------
    rule = cfg['counted']
    idcol = cfg['id']
    ids = [text(r[idcol]) for r in parks]
    if len(set(ids)) != len(ids) or not all(ids):
        sys.exit('The main tab must hold one row per record id')
    by_columns = {text(r[idcol]) for r in parks if holds_all(r, rule['all']) and not holds_any(r, rule['none'])}
    by_view = {text(r[rule['countView']['id']]) for r in view if holds_all(r, rule['countView']['where'])}
    if by_columns != by_view:
        sys.exit('The count rule reads differently from the columns and from the count view: '
                 f'only by columns {sorted(by_columns - by_view)[:8]} · only in the view {sorted(by_view - by_columns)[:8]}')
    # The decision table lists the records that do not pass. A record it leaves out is read from its own columns, as
    # every record is, and only when scripts/dataset.json names it (`decisions.absent`): any other gap stops the build,
    # and so does a named gap the master has since closed.
    dec = rule['decisions']
    held_ids = {text(r.get(dec['id'])) for r in decisions}
    not_passing = set(ids) - by_columns
    if held_ids - not_passing:
        sys.exit(f'The decision table holds records that pass the count rule or are not in the main tab: {sorted(held_ids - not_passing)[:8]}')
    absent = not_passing - held_ids
    if absent != set(dec['absent']):
        sys.exit('The decision table and the count view do not split the records the same way: '
                 f'not in the decision table {sorted(absent)[:8]} · named in scripts/dataset.json {sorted(dec["absent"])[:8]}')

    groups = cfg['groups']
    reasons = [r['id'] for r in cfg['review']['reasons']]
    access_ids = [v['id'] for v in cfg['access']['values']]
    operating_ids = [v['id'] for v in cfg['operating']['values']]
    pt, op, at = cfg['point'], cfg['opened'], cfg['areaTotals']
    un = pt['unverified']
    role_ids = [v['id'] for v in at['values']]
    role_of = {v['id']: v for v in at['values']}
    of = pt['official']
    kind_ids = [k['id'] for k in pt['kinds']]          # the point kinds, in the order the file numbers them (1, 2, 3)
    if kind_ids != [pt['kind'], of['kind'], un['kind']]:
        sys.exit('scripts/dataset.json: point.kinds must name the two selected kinds, then the unverified kind')
    # The points the master selected: (rule, kind, the host a reference link must have).
    selected_kinds = [(pt['accepted'], pt['kind'], pt['refHost']), (of['when'], of['kind'], of['refHost'])]
    accepted_operating = set(rule['all']['operating_status'])
    known_status = set(pt['accepted'][pt['status']]) | set(of['when'][pt['status']]) | set(un['when'][pt['status']]) | set(pt['none'])
    sz, pg = cfg['size'], cfg['programme']
    basis_ids = [b['id'] for b in sz['bases']]
    basis_of = {b['th']: b['id'] for b in sz['bases']}
    programme_ids = [v['id'] for v in pg['values']]
    programme_of = {v['th']: v['id'] for v in pg['values']}
    programme_status_ids = [v['id'] for v in pg['statuses']]
    programme_status_of = {v['th']: v['id'] for v in pg['statuses']}
    # The point log is a ledger, one row per decision: a listing's newest row counts (a source point held in one round
    # may give way to a reference point in a later one).
    newest_log = {text(r.get(un['heldBy']['id'])): text(r.get(un['heldBy']['column'])) for r in point_log}
    held_points = {rid for rid, state in newest_log.items() if state in un['heldBy']['values']}
    related_by_review = {text(r.get(at['related']['reviewId'])): text(r.get(at['related']['reviewColumn'])) for r in review_rows if text(r.get(at['related']['reviewColumn']))}

    def group_of(r):
        for i, g in enumerate(groups):
            if holds_any(r, g['when']):
                return i
        sys.exit(f"{text(r[idcol])}: scope family {text(r.get('scope_family'))!r} is in no group (scripts/dataset.json)")

    def reasons_of(r, parts=False):
        """Why a listing does not pass the count rule: the master's own word first, then the evidence still missing."""
        out = []
        word = cfg['review']['fromEligibility'].get(text(r.get('eligibility_status')))
        if word:
            out.append(word)
        if holds_any(r, {'scope_family': rule['none']['scope_family']}) and 'nonpark' not in out:
            out.append('nonpark')
        if text(r.get('public_access_status')) in rule['none']['public_access_status'] and 'access' not in out:
            out.append('access')
        if text(r.get('operating_status')) not in accepted_operating and 'historical' not in out:
            out.append('historical')
        specific = set(out)
        role = cfg['review']['fromCountRole'].get(text(r.get('count_role')))
        if role and role not in out:      # the role the master gives the record in the count (a part, a non-park, a duplicate)
            out.insert(1 if word else 0, role)
        return (out, specific, bool(role)) if parts else out

    urls, url_ix = [], {}
    links_withheld, source_sites = {why: [] for why in LINK_WITHHELD}, {}
    districts, district_ix = [], {}
    agencies, agency_ix = [], {}
    parents, parent_ix = [], {}

    def index(value, store, lookup):
        if not value:
            return -1
        if value not in lookup:
            lookup[value] = len(store)
            store.append(value)
        return lookup[value]

    cols = {k: [] for k in ['key', 'name', 'nameEn', 'province', 'district', 'agency', 'group', 'cohort', 'review', 'reasons', 'role', 'related',
                             'parentName', 'access', 'operating', 'lat', 'lon', 'pt', 'ptRef', 'ptRead', 'opened', 'checked', 'src',
                             'size', 'sizeBasis', 'prog', 'progStatus']}
    report = Counter()
    review_primary, review_any = Counter(), Counter()
    group_counts = {'all': Counter(), 'counted': Counter(), 'review': Counter()}
    province_counts = {'all': Counter(), 'totals': Counter(), 'counted': Counter(), 'review': Counter()}
    role_counts = Counter()
    points = {k: Counter() for k in kind_ids}
    near_border, renamed = [], 0
    left_out = {'outsideProvince': [], 'outsideThailand': [], 'heldByMaster': [], 'notDecimalDegrees': [], 'invalidPerMaster': [], 'incompletePair': [],
                'officialOutsideDistrict': [], 'notCollected': 0}
    size_by_basis, size_checked, programme_counts, programme_status_counts = Counter(), 0, Counter(), Counter()
    official_size = {}                                  # record id → the size an official source states, in square metres
    # The day the register last checked each row's evidence (a row keeps its own day; the page shows it).
    checked_on, point_days, snapshot_days, kinds_differ = Counter(day(r.get('checked_on')) for r in parks), Counter(), Counter(), []
    point_days_by_kind = {k: Counter() for k in (pt['kind'], of['kind'])}
    if '' in checked_on:
        sys.exit(f'{checked_on[""]} records carry no day of the check')
    checked_days = sorted(checked_on)
    decision_words = {'public_access_not_evidenced': 'access', 'historical_or_project_operation_hold': 'historical',
                      'native_eligibility_category_access_review': 'category', 'native_eligibility_held_component_or_project': 'component',
                      'native_eligibility_component_non_additive': 'component', 'native_eligibility_identity_review': 'identity',
                      'native_eligibility_held_public_access': 'access', 'native_eligibility_held_name_falsepositive': 'name',
                      'native_eligibility_held_water_amusement_scope': 'scope', 'adjacent_public_space_outside_selected_park_metric': 'nonpark',
                      'native_eligibility_excluded_nonpark': 'nonpark', 'native_eligibility_project_not_open_verified': 'project',
                      'native_eligibility_duplicate_observation_non_additive': 'duplicate',
                      # the decision table's general word for a role that adds nothing: read with the specific word beside it
                      'component_project_or_non_additive_role': None}
    decision_of = {text(r.get(dec['id'])): text(r.get(dec['reasons'])) for r in decisions}

    # Every row names a province of the frames. One that does not stops the build until the page has a list for it.
    unplaced = [text(r[idcol]) for r in parks if text(r.get('province')) not in by_th]
    if unplaced:
        sys.exit(f'{len(unplaced)} rows name no province of the frames (the page has no unplaced list yet): {unplaced[:8]}')
    rows = sorted(parks, key=lambda r: (order[by_th[text(r.get('province'))]], text(r[idcol])))
    position = {text(r[idcol]): i for i, r in enumerate(rows)}

    for r in rows:
        rid = text(r[idcol])
        code = by_th[text(r.get('province'))]
        raw_name = text(r.get('name_th'))
        name = no_phone(raw_name)
        if not name:
            sys.exit(f'{rid}: no name')
        if PERSON.match(name):
            sys.exit(f'{rid}: the name is a person\'s name')
        if name != raw_name:
            renamed += 1
        counted = rid in by_columns
        cohort = 'counted' if counted else 'review'
        why = [] if counted else reasons_of(r)
        if not counted and not why:
            sys.exit(f'{rid}: held without a reason')
        if counted and reasons_of(r):
            sys.exit(f'{rid}: counted with a reason to hold it {reasons_of(r)}')
        if not counted:
            review_primary[why[0]] += 1
            for w in why:
                review_any[w] += 1
            # the master's decision table says the same: its specific words, and its general word for a role that adds
            # nothing (a record the table leaves out has nothing to compare: it is reported as absent)
            codes = [c.strip() for c in decision_of.get(rid, '').split(';') if c.strip()]
            unknown = [c for c in codes if c not in decision_words]
            if unknown:
                sys.exit(f'{rid}: the decision table gives a reason the builder cannot read: {unknown}')
            _, specific, role_word = reasons_of(r, parts=True)
            if rid in decision_of and ({decision_words[c] for c in codes} - {None} != specific or ('component_project_or_non_additive_role' in codes) != role_word):
                kinds_differ.append(rid)

        # the master's count role: what an area total adds, and what stays a labelled listing beside it
        role = at['roles'].get(text(r.get(at['column'])))
        if role is None:
            sys.exit(f"{rid}: count role {text(r.get(at['column']))!r} has no reading (scripts/dataset.json areaTotals.roles)")
        if counted and not role_of[role]['total']:
            sys.exit(f'{rid}: passes the count rule under a role an area total does not add')
        role_counts[role] += 1
        related = text(r.get(at['related']['column']))
        seen = related_by_review.get(rid, '')
        if related and seen and related != seen:
            sys.exit(f'{rid}: two different related records in the master ({related}, {seen})')
        related = related or seen
        if related and (role not in at['related']['roles'] or related not in position or related == rid):
            sys.exit(f'{rid}: a related record {related!r} the builder cannot place')
        parent_name = parent_label(r.get(at['related']['name'])) if role in at['related']['roles'] else ''
        if text(r.get(at['related']['name'])) and role not in at['related']['roles']:
            sys.exit(f'{rid}: a parent name under the role {role!r}')

        g = group_of(r)
        for key in ('all', cohort):
            group_counts[key][groups[g]['id']] += 1
            province_counts[key][code] += 1
        if role_of[role]['total']:
            province_counts['totals'][code] += 1
        acc = cfg['access']['words'].get(text(r.get('public_access_status')))
        opr = cfg['operating']['words'].get(text(r.get('operating_status')))
        if acc is None or opr is None:
            sys.exit(f'{rid}: a status word with no reading (scripts/dataset.json access / operating)')

        # ---- the point: the one the master selected, else the coordinate the source gives (position not verified) ----
        lat = lon = None
        ref = -1
        read = ''
        kind = 0
        status = text(r.get(pt['status']))
        if status not in known_status:
            sys.exit(f'{rid}: point status {status!r} has no reading (scripts/dataset.json point)')
        selected = (num(r.get(pt['columns']['lat'])), num(r.get(pt['columns']['lon'])))
        chosen = next(((k, host) for when, k, host in selected_kinds if holds_all(r, when)), None)
        if chosen:
            y, x = selected
            if x is None or y is None or not (TH_BOX[0] <= x <= TH_BOX[2] and TH_BOX[1] <= y <= TH_BOX[3]):
                sys.exit(f'{rid}: an accepted point without usable coordinates')
            within = inside(shape_of[code], x, y)
            off = 0 if within else metres_to(shape_of[code], x, y)
            if not within and off > pt['borderToleranceM']:
                sys.exit(f'{rid}: the point the master selected lies {round(off)} m outside {code}')
            if not within:
                near_border.append({'id': rid, 'province': code, 'kind': chosen[0], 'metresOutside': round(off)})
            kind = kind_ids.index(chosen[0]) + 1
            lat, lon = round(y, 7), round(x, 7)
            refs = [u for u in public_urls(r.get(pt['columns']['ref']))[0] if re.match(rf"^https://{re.escape(chosen[1])}/", u)]
            ref = index(refs[0], urls, url_ix) if refs else -1
            read = day(r.get(pt['columns']['readOn']))
            if not read:
                sys.exit(f'{rid}: an accepted point without the day it was read')
            point_days[read] += 1
            point_days_by_kind[chosen[0]][read] += 1
        elif selected != (None, None):
            sys.exit(f'{rid}: selected coordinates under the status {status!r}, which the builder does not accept')
        elif holds_all(r, un['when']):
            y, x = degrees(r.get(un['columns']['lat'])), degrees(r.get(un['columns']['lon']))
            if x is None or y is None:              # whole degrees, or anything that is not a decimal coordinate
                left_out['notDecimalDegrees'].append(rid)
            elif not (TH_BOX[0] <= x <= TH_BOX[2] and TH_BOX[1] <= y <= TH_BOX[3]):
                left_out['outsideThailand'].append(rid)
            elif rid in held_points:
                left_out['heldByMaster'].append(rid)
            else:
                within = inside(shape_of[code], x, y)
                off = 0 if within else metres_to(shape_of[code], x, y)
                if within or off <= pt['borderToleranceM']:
                    kind = kind_ids.index(un['kind']) + 1
                    lat, lon = round(y, 6), round(x, 6)
                    snapshot_days[day(r.get(un['columns']['snapshot']))] += 1
                    if not within:
                        near_border.append({'id': rid, 'province': code, 'kind': un['kind'], 'metresOutside': round(off)})
                else:
                    left_out['outsideProvince'].append({'id': rid, 'province': code, 'metresOutside': round(off)})
        else:
            # no point: the master says why (nothing collected, half a pair, a value that is not a coordinate)
            raw = (text(r.get(un['columns']['lat'])), text(r.get(un['columns']['lon'])))
            bucket = pt['none'][status]
            fits = {'notCollected': not any(raw), 'incompletePair': any(raw) != all(raw),
                    'invalidPerMaster': all(raw) and (degrees(raw[0]) is None or degrees(raw[1]) is None),
                    # an official point the master read and did not select: it lies outside the district the source states
                    'officialOutsideDistrict': all(raw)}[bucket]
            if not fits:
                sys.exit(f'{rid}: the source coordinate {raw!r} does not fit the status {status!r}')
            if bucket == 'notCollected':
                left_out[bucket] += 1
            else:
                left_out[bucket].append(rid)
        if rid in held_points and chosen:
            sys.exit(f'{rid}: the master selected a point and holds one for the same listing')
        if kind:
            points[kind_ids[kind - 1]][cohort] += 1

        opened = ''
        if holds_all(r, op['when']) and text(r.get(op['precision'])) in op['precisions']:
            value = text(r.get(op['column']))
            if re.match(r'^\d{4}(-\d{2}-\d{2})?$', value):
                opened = value
                report['opened'] += 1

        # ---- the size an official source states: the master's own number, only with a unit it has confirmed --------
        size, basis = None, -1
        if r.get(sz['column']) not in (None, ''):
            size = num(r.get(sz['column']))
            stated = basis_of.get(one_line(r.get(sz['basis'])))
            if size is None or size <= 0:
                sys.exit(f'{rid}: a size that is not a number above zero ({r.get(sz["column"])!r})')
            if stated is None:
                sys.exit(f'{rid}: the basis of the size {text(r.get(sz["basis"]))!r} has no reading (scripts/dataset.json size.bases)')
            if text(r.get(sz['unit'])) != sz['unitOf']:
                sys.exit(f'{rid}: a size under the unit {text(r.get(sz["unit"]))!r}, which the builder does not accept')
            written = rai_text_sqm(r.get(sz['raw']))
            if written is None or abs(written - size) > 0.6:
                sys.exit(f'{rid}: the size {size} is not what its source text says ({text(r.get(sz["raw"]))!r})')
            size = int(size) if float(size).is_integer() else round(size, 2)
            basis = basis_ids.index(stated)
            size_by_basis[stated] += 1
            size_checked += 1
            official_size[rid] = size
        elif text(r.get(sz['basis'])):
            sys.exit(f'{rid}: a basis of size without a size')
        tag = one_line(r.get(pg['column']))
        prog = prog_status = -1
        if tag:
            if tag not in programme_of:
                sys.exit(f'{rid}: programme {tag!r} has no reading (scripts/dataset.json programme.values)')
            prog = programme_ids.index(programme_of[tag])
            programme_counts[programme_of[tag]] += 1
            state = one_line(r.get(pg['status']))
            if state:
                if state not in programme_status_of:
                    sys.exit(f'{rid}: programme status {state!r} has no reading (scripts/dataset.json programme.statuses)')
                prog_status = programme_status_ids.index(programme_status_of[state])
                programme_status_counts[programme_status_of[state]] += 1
        elif text(r.get(pg['status'])):
            sys.exit(f'{rid}: a programme status without a programme')

        links, withheld = public_urls(r.get('source_urls'))
        report['linksDropped'] += len(link_pieces(r.get('source_urls'))) - len(links) - len(withheld)
        for site, why in withheld:
            links_withheld[why].append(rid)
        if withheld:
            source_sites[rid] = [site for site, _ in withheld]

        cols['key'].append(rid)
        cols['name'].append(name)
        cols['nameEn'].append(no_phone(r.get('name_en')))
        cols['province'].append(order[code])
        cols['district'].append(index(no_phone(r.get('district')), districts, district_ix))
        cols['agency'].append(index(no_phone(r.get('agency_label_source')), agencies, agency_ix))
        cols['group'].append(g)
        cols['cohort'].append(0 if counted else 1)
        cols['review'].append(reasons.index(why[0]) if why else -1)
        cols['reasons'].append([reasons.index(w) for w in why])
        cols['role'].append(role_ids.index(role))
        cols['related'].append(position[related] if related else -1)
        cols['parentName'].append(index(parent_name, parents, parent_ix))
        cols['access'].append(access_ids.index(acc))
        cols['operating'].append(operating_ids.index(opr))
        cols['lat'].append(lat)
        cols['lon'].append(lon)
        cols['pt'].append(kind)
        cols['ptRef'].append(ref)
        cols['ptRead'].append(read)
        cols['opened'].append(opened)
        cols['checked'].append(checked_days.index(day(r.get('checked_on'))))
        cols['src'].append([index(u, urls, url_ix) for u in links])
        cols['size'].append(size)
        cols['sizeBasis'].append(basis)
        cols['prog'].append(prog)
        cols['progStatus'].append(prog_status)

    # The decision table is a ledger the master rewrites by hand: where its reasons lag behind the main tab the page
    # reads the main tab, and only for the records scripts/dataset.json names (`decisions.reasonsBehindTheMainTab`).
    if sorted(kinds_differ) != sorted(dec['reasonsBehindTheMainTab']):
        sys.exit(f"The decision table gives other reasons than the main tab for {sorted(kinds_differ)[:8]}; scripts/dataset.json names {sorted(dec['reasonsBehindTheMainTab'])[:8]}")
    # Reference points are read in rounds too: a listing keeps the day of its own point.
    read_days = sorted(point_days)
    cols['ptRead'] = [read_days.index(d) if d else -1 for d in cols['ptRead']]

    def days_of(kind):
        days = sorted(point_days_by_kind[kind])
        return {'readFrom': days[0] if days else '', 'readOn': days[-1] if days else '', 'readDays': [{'day': d, 'rows': point_days_by_kind[kind][d]} for d in days]}
    if snapshot_days and (len(snapshot_days) != 1 or '' in snapshot_days):
        sys.exit(f'The source coordinates do not carry one snapshot day: {dict(snapshot_days)}')
    if set(left_out['heldByMaster']) != held_points:
        sys.exit(f"The master's point log holds a point the builder did not meet as a source coordinate: {sorted(held_points)}")
    # A related listing stands in the same province as the one it belongs to (they are shown together).
    for i, j in enumerate(cols['related']):
        if j >= 0 and cols['province'][i] != cols['province'][j]:
            sys.exit(f"{cols['key'][i]}: its related listing is in another province")
    # A name must never read as one of the page's own labels: the English page translates the labels and leaves the
    # names as their sources write them (js/lang.js), so a name equal to a label would be translated as a word.
    words = {g[k] for g in groups for k in ('th', 'short')} | {x['th'] for x in cfg['review']['reasons'] + cfg['access']['values'] + cfg['operating']['values'] + at['values'] + pt['kinds']
                                                                     + cfg['size']['classes'] + cfg['size']['bases'] + cfg['programme']['values'] + cfg['programme']['statuses'] + cfg['grounds']['inside'] + cfg['mapParks']['kinds'] + cfg['official']['things']}
    clash = sorted({name for name in cols['name'] + parents if name in words})
    if clash:
        sys.exit(f'A park is named exactly as a label of the page: {clash} (change the label in scripts/dataset.json)')
    # No published label carries a contact detail, however it is written.
    for field, values in (('name', cols['name']), ('nameEn', cols['nameEn']), ('district', districts), ('agency', agencies), ('parent', parents)):
        for value in values:
            if label_contact(value):
                sys.exit(f'A published {field} carries a contact detail ({label_contact(value)}): fix it in the research sheet')
    n, counted_n = len(rows), len(by_columns)
    in_totals = sum(v for k, v in role_counts.items() if role_of[k]['total'])

    # ---- the master's method tab: the words the page quotes are the ones scripts/dataset.json holds with their English ----
    g, mp = cfg['grounds'], cfg['mapParks']

    def said(key, expected, what):
        value = one_line(method.get(key))
        if value != expected:
            sys.exit(f"{tabs['osmMethod']}: {what} ({key}) reads differently from scripts/dataset.json — read it and update the Thai and the English there:\n  {value}")
        return value

    extract = text(method.get(g['method']['extract']))
    if not re.match(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$', extract):
        sys.exit(f"{tabs['osmMethod']}: the day of the OpenStreetMap extract is not a UTC time ({extract!r})")
    extract_day = extract[:10]
    if num(method.get(g['method']['rows'])) != len(parks):
        sys.exit(f"{tabs['osmMethod']}: made for {method.get(g['method']['rows'])} register rows, the main tab holds {len(parks)}")
    class_ids = [c['id'] for c in g['classes']]
    class_of = {c['id']: c for c in g['classes']}
    for c in g['classes']:
        if c.get('rule'):
            said(c['rule'], c['th'], f"the rule of the class {c['id']}")
    held_classes = [c for c in g['classes'] if c['use'] != 'yes']
    said(g['reviewRule']['key'], ' · '.join([f"{c['id']} = {c['th']}" for c in held_classes] + [g['reviewRule']['closing']]), 'the rule of the classes under review')
    said(g['insideColumns']['key'], g['insideColumns']['th'], 'what is counted inside an outline')
    if g['insideColumns']['th'].split(': ', 1)[1].split(' ') != [x['th'] for x in g['inside']]:
        sys.exit('scripts/dataset.json: grounds.inside does not name the things the method tab counts, in its order')
    said(g['method']['limits']['key'], ' · '.join(g['method']['limits']['th']), 'the limits')
    said(mp['rule']['key'], mp['rule']['th'], 'the rule of the parks on the map that the register does not list')

    # ---- the rings, by OpenStreetMap id (the geometry file gives nothing else) -------------------------------------
    rings_of = {}
    with open(a.grounds, encoding='utf-8') as f:
        for line in f:
            if line.strip():
                o = json.loads(line)
                if o['osm'] in rings_of and rings_of[o['osm']] != o['rings']:
                    sys.exit(f"The geometry file gives two different outlines for {o['osm']}")
                rings_of[o['osm']] = o['rings']
    grounds_sha = sha256_file(a.grounds)
    tolerance = g['areaTolerance']

    def rings_for(oid, sqm, what):
        """The rings of an element, checked against the size the master's tab states for it."""
        if oid not in rings_of:
            sys.exit(f'{what}: the geometry file has no outline for {oid}')
        shape = checked_shape(rings_of[oid], what)
        drawn = shape_sqm(shape)
        if abs(drawn - sqm) > max(tolerance['sqm'], tolerance['share'] * sqm):
            sys.exit(f"{what}: the outline of {oid} measures {round(drawn)} sq m, the master's tab says {sqm}")
        return shape

    def facts_of(o, columns, what):
        """What the map holds inside an outline: [index of the thing, count, …] for the things it holds (a blank is not a zero)."""
        out = []
        for i, thing in enumerate(g['inside']):
            count = whole(o.get(thing['column']), f"{what} {thing['column']}")
            if count:
                out += [i, count]
        return out

    def hours_of(o, column, what):
        value = one_line(o.get(column))
        if value and (len(value) > 80 or label_contact(value) or re.search(r'[ก-๙<>]', value)):
            sys.exit(f'{what}: opening hours the builder will not publish ({value!r})')
        return value

    # ---- grounds: the OpenStreetMap area the master matched to a listing ---------------------------------------------
    for col in [g['id'], g['name'], g['province'], g['class'], g['use'], g['ref'], g['sqm'], g['officialSqm'], g['date'], g['hours']] + [x['column'] for x in g['inside']] + [x['column'] for x in g['stated'] if not x.get('optional')]:
        if col not in head25:
            sys.exit(f"{tabs['outlines']}: the master has no column {col!r}")
    stated_columns = [x for x in g['stated'] if x['column'] in head25]
    gr = {k: [] for k in ['row', 'cls', 'osm', 'm2', 'inside', 'hours'] + [x['id'] for x in stated_columns]}
    class_counts, fact_counts, stated_counts = Counter(), Counter(), Counter()
    grounds_by_province, seen_parks, taken, review_osm = {}, set(), {}, set()
    size_pairs = {'both': 0, 'differ': 0}
    for o in sorted(outline_rows, key=lambda o: position.get(text(o.get(g['id'])), -1)):
        rid, what = text(o.get(g['id'])), f"{tabs['outlines']} {text(o.get(g['id']))}"
        if rid not in position or rid in seen_parks:
            sys.exit(f'{what}: not one row of the main tab')
        seen_parks.add(rid)
        row = rows[position[rid]]
        if one_line(o.get(g['name'])) != one_line(row.get('name_th')) or text(o.get(g['province'])) != text(row.get('province')):
            sys.exit(f'{what}: the name or the province is not the one of the main tab')
        cls = text(o.get(g['class']))
        if cls not in class_of or text(o.get(g['use'])) != class_of[cls]['use']:
            sys.exit(f"{what}: class {cls!r} with use {text(o.get(g['use']))!r} has no reading (scripts/dataset.json grounds.classes)")
        oid, sqm = osm_id(o.get(g['ref'])), num(o.get(g['sqm']))
        if not oid or sqm is None or sqm <= 0:
            sys.exit(f'{what}: no OpenStreetMap element or no size')
        if day(o.get(g['date'])) != extract_day:
            sys.exit(f'{what}: read from another extract than the method tab names')
        official = num(o.get(g['officialSqm']))
        if (official is None) != (rid not in official_size) or (official is not None and abs(official - official_size[rid]) > 0.01):
            sys.exit(f'{what}: the official size is not the one of the main tab')
        class_counts[cls] += 1
        usable = class_of[cls]['use'] == 'yes'
        gr['row'].append(position[rid])
        gr['cls'].append(class_ids.index(cls))
        if not usable:
            # an outline under review is not this park's grounds: nothing of it is published but its class
            review_osm.add(oid)
            for k in gr:
                if k not in ('row', 'cls'):
                    gr[k].append(None)
            continue
        if oid in taken:
            sys.exit(f'{what}: {oid} is already the grounds of {taken[oid]}')
        taken[oid] = rid
        shape = rings_for(oid, sqm, what)
        inside_facts = facts_of(o, g['inside'], what)
        for i in inside_facts[::2]:
            fact_counts[g['inside'][i]['id']] += 1
        gr['osm'].append(oid)
        gr['m2'].append(int(sqm) if float(sqm).is_integer() else round(sqm, 1))
        gr['inside'].append(inside_facts or None)
        hours = hours_of(o, g['hours'], what)
        gr['hours'].append(hours or None)
        if hours:
            stated_counts['hours'] += 1
        for x in stated_columns:
            value = text(o.get(x['column']))
            ids_of = [v['id'] for v in x['values']]
            if value and value not in ids_of:
                sys.exit(f"{what}: {x['column']} {value!r} has no reading (scripts/dataset.json grounds.stated)")
            gr[x['id']].append(ids_of.index(value) if value else None)
            if value:
                stated_counts[x['id']] += 1
        if official is not None:
            size_pairs['both'] += 1
            if abs(sqm - official) > sz['differBy'] * official:
                size_pairs['differ'] += 1
        grounds_by_province.setdefault(by_th[text(row.get('province'))], []).append([rid, oid, shape])
    for c in g['classes']:
        if num(method.get(c['count'])) != class_counts[c['id']]:
            sys.exit(f"{tabs['osmMethod']}: {c['count']} says {method.get(c['count'])}, the outlines tab holds {class_counts[c['id']]}")
    usable_rows = {gr['row'][i] for i in range(len(gr['row'])) if gr['osm'][i]}

    # ---- the parks on the map that the register does not list: a layer of their own, never a listing ------------------
    for col in [mp['ref'], mp['nameTh'], mp['nameEn'], mp['kind'], mp['sqm'], mp['province'], mp['sub'], mp['hours'], mp['date']] + list(mp['status']) + [x['column'] for x in g['inside']]:
        if col not in head26:
            sys.exit(f"{tabs['mapParks']}: the master has no column {col!r}")
    kind_of = [k['id'] for k in mp['kinds']]
    dopa_of = {p['id']: p['code'] for p in provinces}
    map_by_province, map_counts, names_withheld = {}, Counter(), Counter()
    seen_map = set()
    for c in map_rows:
        oid, what = osm_id(c.get(mp['ref'])), f"{tabs['mapParks']} {text(c.get(mp['ref']))}"
        if not oid or oid in seen_map or oid in taken or oid in review_osm:
            sys.exit(f'{what}: not one element of its own (it may not be a listing’s outline as well)')
        seen_map.add(oid)
        if not holds_all(c, mp['status']) or day(c.get(mp['date'])) != extract_day:
            sys.exit(f'{what}: a status or an extract day the builder does not accept')
        kind, sqm, code, sub = text(c.get(mp['kind'])), num(c.get(mp['sqm'])), text(c.get(mp['province'])), text(c.get(mp['sub']))
        if kind not in kind_of:
            sys.exit(f'{what}: kind {kind!r} has no reading (scripts/dataset.json mapParks.kinds)')
        if code not in dopa_of or not re.match(r'^\d{6}$', sub) or sub[:2] != dopa_of[code]:
            sys.exit(f'{what}: province {code!r} and subdistrict {sub!r} do not belong together')
        if sqm is None or sqm <= 0:
            sys.exit(f'{what}: no size')
        shape = rings_for(oid, sqm, what)
        names = []
        for value in (one_line(c.get(mp['nameTh'])), one_line(c.get(mp['nameEn']))):
            # a name is what the map writes; one that reads as a person's name or carries a contact detail is not published
            if value and (PERSON.match(value) or label_contact(value) or len(value) > 120):
                names_withheld[oid] += 1
                value = ''
            names.append(value)
        inside_facts = facts_of(c, g['inside'], what)
        hours = hours_of(c, mp['hours'], what)
        m = map_by_province.setdefault(code, {k: [] for k in ['osm', 'name', 'nameEn', 'kind', 'm2', 'sub', 'hours', 'inside', 'rings']})
        m['osm'].append(oid); m['name'].append(names[0]); m['nameEn'].append(names[1]); m['kind'].append(kind_of.index(kind))
        m['m2'].append(int(sqm) if float(sqm).is_integer() else round(sqm, 1)); m['sub'].append(sub)
        m['hours'].append(hours or None); m['inside'].append(inside_facts or None); m['rings'].append(shape)
        map_counts['all'] += 1
        map_counts['named'] += 1 if any(names) else 0
        map_counts['withInside'] += 1 if inside_facts else 0
        map_counts['withHours'] += 1 if hours else 0
    if num(method.get(mp['count'])) != len(map_rows):
        sys.exit(f"{tabs['osmMethod']}: {mp['count']} says {method.get(mp['count'])}, the tab holds {len(map_rows)}")

    # ---- what a listing has to draw: its grounds, a circle of its stated size round a selected point, or its point ----
    selected_ix = {kind_ids.index(k) + 1 for _, k, _ in selected_kinds}
    drawn = Counter()
    for i in range(n):
        has_size, has_point = cols['size'][i] is not None, cols['pt'][i] in selected_ix
        drawn['grounds' if i in usable_rows else 'circle' if has_size and has_point else 'sizeWithoutSelectedPoint' if has_size else 'pointOnly' if cols['pt'][i] else 'none'] += 1
    known_size = sum(1 for i in range(n) if cols['size'][i] is not None or i in usable_rows)

    # ---- what the city's own page states about a park: only words the configuration has a reading for -----------------
    of_, oc = cfg['official'], cfg['official']['columns']
    for col in oc.values():
        if col not in head28:
            sys.exit(f"{tabs['official']}: the master has no column {col!r}")
    basis_at = [b['id'] for b in sz['bases']].index(of_['basis'])
    on_list = {cols['key'][i] for i in range(n) if cols['sizeBasis'][i] == basis_at}
    thing_at = {x['key']: i for i, x in enumerate(of_['things'])}
    type_of = {v: k for k, v in of_['types'].items()}
    facts, official_days, official_counts, seen_facts = {}, Counter(), Counter(), set()
    for o in official_rows:
        rid, kind, said_text, key = text(o.get(oc['id'])), type_of.get(text(o.get(oc['type']))), one_line(o.get(oc['text'])), text(o.get(oc['key']))
        what = f"{tabs['official']} {rid} {key}"
        if rid not in on_list or one_line(o.get(oc['name'])) != one_line(rows[position[rid]].get('name_th')):
            sys.exit(f"{what}: not a park of the city's list, or another name")
        if kind is None or (rid, key) in seen_facts:
            sys.exit(f'{what}: no reading for its type, or the same fact twice')
        seen_facts.add((rid, key))
        f = facts.setdefault(rid, {'has': [], 'detail': [], 'hours': None, 'fee': None, 'opened': None, 'url': None, 'none': False})
        read_on = day(o.get(oc['day']))
        if not read_on:
            sys.exit(f'{what}: no day of reading')
        official_days[read_on] += 1
        if kind == 'size':
            continue
        links, withheld = public_urls(o.get(oc['url']))
        host = re.match(r'^https://([^/]+)/', links[0]).group(1) if len(links) == 1 and not withheld else ''
        if host != of_['host'] and not host.endswith('.' + of_['host']):
            sys.exit(f"{what}: its page is not one of {of_['host']}")
        if f['url'] is not None and f['url'] != links[0]:
            sys.exit(f'{what}: two pages for one park')
        f['url'] = links[0]
        if kind == 'none':
            f['none'] = True; official_counts['none'] += 1
            continue
        if text(o.get(oc['states'])) != 'stated':
            sys.exit(f'{what}: not stated by the page')
        if one_line(o.get(oc['note'])) in of_['designNotes']:
            official_counts['designOnly'] += 1          # what a design meant to hold is not what the park has
            continue
        if kind == 'facility':
            reading = of_['readings'].get(key, {}).get(said_text)
            if reading is None:
                sys.exit(f'{what}: {said_text!r} has no reading (scripts/dataset.json official.readings)')
            at_ = thing_at[f"{key}:{reading['thing']}" if 'thing' in reading else key]
            f['has'].append(at_); f['detail'].append({'th': reading['th'], 'en': reading['en']} if 'th' in reading else None)
            official_counts['facility'] += 1
        elif kind == 'hours':
            m = re.fullmatch(r'(ทุกวัน )?(\d{2})\.(\d{2}) ?- ?(\d{2})\.(\d{2}) น\.?( ทุกวัน)?', said_text)
            if said_text != 'เปิด 24 ชั่วโมง' and not m:
                sys.exit(f'{what}: {said_text!r} has no reading')
            f['hours'] = ['24/7', 1] if not m else [f'{m[2]}:{m[3]}-{m[4]}:{m[5]}', 1 if m[1] or m[6] else 0]
            official_counts['hours'] += 1
        elif kind == 'fee':
            if said_text not in of_['fees']:
                sys.exit(f'{what}: {said_text!r} has no reading (scripts/dataset.json official.fees)')
            f['fee'] = list(of_['fees']).index(said_text); official_counts['fee'] += 1
        elif kind == 'opened':
            m = re.search(r'(\d{1,2}) (\S+) (25\d{2})$', said_text)
            months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
            if not m or m[2] not in months:
                sys.exit(f'{what}: {said_text!r} is not a day')
            f['opened'] = f'{int(m[3]) - 543}-{months.index(m[2]) + 1:02d}-{int(m[1]):02d}'; official_counts['opened'] += 1
    if set(facts) != on_list:
        sys.exit(f"{tabs['official']}: {len(facts)} parks, the city's list holds {len(on_list)}")
    off = {k: [] for k in ('row', 'has', 'detail', 'hours', 'fee', 'opened', 'url')}
    for rid in sorted(facts, key=lambda k: position[k]):
        f = facts[rid]
        if f['none'] and f['has']:
            sys.exit(f"{tabs['official']} {rid}: facts, and a row that says none was found")
        order_ = sorted(range(len(f['has'])), key=lambda i: f['has'][i])
        off['row'].append(position[rid]); off['has'].append([f['has'][i] for i in order_])
        off['detail'].append([f['detail'][i] for i in order_] if any(f['detail']) else None)
        for k in ('hours', 'fee', 'opened'):
            off[k].append(f[k])
        off['url'].append(index(f['url'], urls, url_ix) if f['url'] else -1)
    if len(official_days) != 1:
        sys.exit(f"{tabs['official']}: read on more than one day {dict(official_days)}: the page says one")
    thing_rows = Counter(i for has in off['has'] for i in has)
    described_parks = sum(1 for i in range(len(off['row'])) if off['has'][i] or off['hours'][i] or off['fee'][i] is not None)

    # ---- an optional second reading of the same extract: every value of the tabs against the pack that made them ----
    pack_checked = None
    if a.pack:
        pack = json.load(open(a.pack, encoding='utf-8'))
        if pack.get('osmBase') != extract:
            sys.exit('The pack is of another extract than the method tab names')
        inside_ids = [x['id'] for x in g['inside']]
        as_pairs = lambda d: [v for i, k in enumerate(inside_ids) if d.get(k) for v in (i, d[k])]
        differ = []
        reg = pack['register']
        by_row = {gr['row'][i]: i for i in range(len(gr['row']))}
        named = {rid: v for rid, v in json.load(open(a.names, encoding='utf-8'))['match'].items()} if a.names else {}
        candidates = {c['osm']: c for c in pack['candidates']}
        for rid, m in list(reg.items()) + [(rid, {**candidates[v['osm']], 'class': 'name'}) for rid, v in named.items()]:
            i = by_row.get(position.get(rid, -1))
            if i is None or class_ids[gr['cls'][i]] != m['class']:
                differ.append(rid); continue
            if gr['osm'][i] and (gr['osm'][i] != m['osm'] or gr['m2'][i] != m['m2'] or (gr['inside'][i] or []) != as_pairs(m['inside']) or (gr['hours'][i] or None) != (one_line(m['hours']) or None)):
                differ.append(rid)
        if len(reg) + len(named) != len(gr['row']):
            differ.append('rows')
        listed = {o: (code, j) for code, m in map_by_province.items() for j, o in enumerate(m['osm'])}
        taken_by_name = {v['osm'] for v in named.values()}
        for o, c in candidates.items():
            if o in taken_by_name:
                continue
            if o not in listed:
                differ.append(o); continue
            code, j = listed[o]; m = map_by_province[code]
            if code != c['prov'] or m['m2'][j] != c['m2'] or m['sub'][j] != str(c['sub']) or (m['inside'][j] or []) != as_pairs(c['inside']) or (m['hours'][j] or None) != (one_line(c['hours']) or None):
                differ.append(o)
        if len(listed) != len(candidates) - len(taken_by_name):
            differ.append('map rows')
        if differ:
            sys.exit(f"The master's tabs and the pack differ for {len(differ)} entries: {differ[:8]}")
        pack_checked = {'register': len(reg) + len(named), 'mapParks': len(listed)}
    placed = {k: sum(v.values()) for k, v in points.items()}
    meta = {
        'dataset': cfg['datasetName'], 'datasetTh': cfg['nameTh'], 'registryId': cfg['registryId'], 'registryRole': f"{cfg['registryGroup']} · TH",
        'productId': cfg['productId'], 'datasetKey': cfg['datasetKey'],
        'master': {'title': cfg['masterTitle'], 'tab': tabs['parks'], 'rows': n, 'exportSha256': master_sha, 'exportedOn': a.read_on},
        # The register checks its rows in rounds: the first and the last day, and how many rows carry each day.
        'checkedOn': checked_days[-1], 'checkedFrom': checked_days[0], 'checkedDays': [{'day': d, 'rows': checked_on[d]} for d in checked_days],
        'defaultView': cfg['defaultView'],
        'records': n, 'counted': counted_n, 'review': n - counted_n, 'inTotals': in_totals, 'notInTotals': n - in_totals,
        'countRule': {'th': cfg['countRuleTh'], 'en': cfg['countRuleEn'], 'unit': policy.get('count_unit', ''), 'master': policy.get('count_eligibility', '')},
        'provinces': {'frames': len(provinces), 'all': len(province_counts['all']), 'totals': len(province_counts['totals']),
                      'counted': len(province_counts['counted']), 'review': len(province_counts['review'])},
        'points': {
            'placed': sum(placed.values()), 'none': n - sum(placed.values()),
            # the days on which the master read the points it selected (a listing keeps the day of its own point)
            'readDays': [{'day': d, 'rows': point_days[d]} for d in read_days],
            pt['kind']: {'n': placed[pt['kind']], 'counted': points[pt['kind']]['counted'], 'review': points[pt['kind']]['review'],
                         **days_of(pt['kind']), 'source': 'OpenStreetMap', 'credit': pt['credit']},
            of['kind']: {'n': placed[of['kind']], 'counted': points[of['kind']]['counted'], 'review': points[of['kind']]['review'],
                         **days_of(of['kind']), 'source': of['source']},
            un['kind']: {'n': placed[un['kind']], 'counted': points[un['kind']]['counted'], 'review': points[un['kind']]['review'],
                         'snapshot': next(iter(snapshot_days), '')},
        },
        # The size an official source states (square metres), by the basis the master records for it.
        'size': {'official': size_checked, 'known': known_size, 'bases': [{**b, 'rows': size_by_basis[b['id']]} for b in sz['bases']],
                 'classes': sz['classes'], 'differBy': sz['differBy'], 'capacityTable': sz['capacityTable']},
        'programmes': [{**v, 'rows': programme_counts[v['id']]} for v in pg['values']],
        'programmeStatuses': [{**v, 'rows': programme_status_counts[v['id']]} for v in pg['statuses']],
        # Outlines from OpenStreetMap that the master matched to a listing, and what the map holds inside them.
        'grounds': {'source': 'OpenStreetMap', 'extract': extract, 'dataDate': extract_day, 'credit': g['credit'],
                    'classes': [{'id': c['id'], 'use': c['use'] == 'yes', 'th': c['th'], 'en': c['en'], 'rows': class_counts[c['id']]} for c in g['classes']],
                    'usable': len(usable_rows), 'review': len(gr['row']) - len(usable_rows),
                    'inside': [{'id': x['id'], 'th': x['th'], 'en': x['en'], 'rows': fact_counts[x['id']]} for x in g['inside']],
                    'filters': g['filters'],
                    'stated': [{'id': 'hours', 'rows': stated_counts['hours']}] + [{'id': x['id'], 'values': x['values'], 'rows': stated_counts[x['id']], 'inSheet': x in stated_columns} for x in g['stated']],
                    'limits': {'th': g['method']['limits']['th'], 'en': g['method']['limits']['en']},
                    'drawn': {k: drawn[k] for k in ('grounds', 'circle', 'sizeWithoutSelectedPoint', 'pointOnly', 'none')}},
        # What Bangkok's own page states about a park of its main and secondary list (never what it leaves out).
        'official': {'source': 'กรุงเทพมหานคร', 'readOn': next(iter(official_days)), 'parks': len(off['row']), 'described': described_parks,
                     'things': [{'id': x['id'], 'th': x['th'], 'en': x['en'], 'rows': thing_rows[i]} for i, x in enumerate(of_['things'])],
                     'filters': of_['filters'], 'fees': list(of_['fees'].values()),
                     'rows': {k: official_counts[k] for k in ('facility', 'hours', 'fee', 'opened', 'none', 'designOnly')}},
        # The parks on the map that the register does not list: never a listing, never in a count of the register.
        'mapParks': {'n': map_counts['all'], 'named': map_counts['named'], 'rule': {'th': mp['rule']['th'], 'en': mp['rule']['en']},
                     'kinds': mp['kinds'], 'byProvince': {code: len(map_by_province[code]['osm']) for code in sorted(map_by_province, key=lambda c: order[c])}},
        'frames': {'source': 'CityMETER production province outlines as CityMETER · Commercial District publishes them (data/provinces.geojson)',
                   'sourceSha256': frames_sha, 'retrievedOn': text(src.get('metadata', {}).get('retrievedOn')),
                   'limits': 'Frames for navigation and for counting this dataset by its declared province; not an official boundary certificate.'},
        'reviewReasons': cfg['review']['reasons'], 'access': cfg['access']['values'], 'operating': cfg['operating']['values'],
        'roles': at['values'], 'pointKinds': pt['kinds'],
        'limitations': cfg['limitations'],
        'excludedFields': sorted(set(head) - set(cfg['published'])),
    }
    # The English name of a district label: the family's name of the district of that exact name in the listing's
    # province ("a/b" part by part). A label without one keeps its Thai words on the English page.
    ai = json.load(open(a.areas, encoding='utf-8'))['areas']
    en_of = {(p, th): en for p, th, en in zip(ai['province'], ai['name'], ai['nameEn']) if en}
    seen_en = [set() for _ in districts]
    for p, d in zip(cols['province'], cols['district']):
        if d >= 0:
            parts = [en_of.get((provinces[p]['id'], x.strip()), '') for x in districts[d].split('/')]
            seen_en[d].add(' / '.join(parts) if all(parts) else '')
    districts_en = [next(iter(s)) if len(s) == 1 else '' for s in seen_en]
    meta['districtNames'] = {'source': 'CityMETER production base info (district names in English), as the demo family publishes them (data/area-index.json)',
                             'sha256': sha256_file(a.areas), 'labels': len(districts), 'withEnglish': sum(1 for e in districts_en if e)}
    # Search aliases: only for a listing the register holds (scripts/dataset.json).
    aliases = {k: v['names'] for k, v in cfg.get('searchAliases', {}).items() if k != 'note'}
    if set(aliases) - set(cols['key']):
        sys.exit(f"searchAliases names a listing the register does not hold: {sorted(set(aliases) - set(cols['key']))}")
    data = {'schema': SCHEMA, 'meta': meta, 'aliases': aliases, 'groups': [{k: g[k] for k in ('id', 'th', 'short', 'en', 'shortEn', 'series')} for g in groups],
            'provinces': provinces, 'districts': districts, 'districtsEn': districts_en, 'agencies': agencies, 'parents': parents, 'urls': urls,
            # the site of each link that is not published, by listing (empty when every link is): the page names it and says why
            'sourceSites': source_sites, 'cols': cols,
            # the listings the master's outlines tab names, by their position in `cols`: the class of the match, and for
            # the classes the master marks for use the OpenStreetMap element, its size, what the map holds inside it
            # ([index of the thing, count, …]) and what the map states (null = the map does not say)
            'grounds': gr,
            # what the city's own page states about a park of its list, by position in `cols`: the things it names (index into
            # meta.official.things) with a detail where it gives one, hours [span, every day], fee, opening day, the page
            'official': off}
    # One file per province for the rings (and the parks on the map that the register does not list), each with its note.
    note = {'schema': GROUNDS_SCHEMA, 'source': 'OpenStreetMap', 'credit': g['credit']['text'], 'license': g['credit']['license'], 'licenseUrl': g['credit']['url'], 'extract': extract}
    grounds_files = {}
    for code in sorted(set(grounds_by_province) | set(map_by_province), key=lambda c: order[c]):
        m = map_by_province.get(code) or {k: [] for k in ['osm', 'name', 'nameEn', 'kind', 'm2', 'sub', 'hours', 'inside', 'rings']}
        grounds_files[code] = {**note, 'province': code, 'parks': grounds_by_province.get(code, []), 'map': m}
    frames = {'type': 'FeatureCollection',
              'metadata': {'source': 'CityMETER production boundaries', 'sourceRepository': 'https://github.com/montri-th/commercialdistrict',
                           'sourceFile': 'data/provinces.geojson', 'sourceSha256': frames_sha, 'retrievedOn': text(src.get('metadata', {}).get('retrievedOn')),
                           'simplification': 'as published by the source file; coordinates rounded to 4 decimals here (display only)',
                           'limits': 'Administrative frames for navigation and aggregation of this dataset; not an official boundary certificate.', 'features': len(features)},
              'features': features}
    by_count = lambda c: dict(sorted(c.items(), key=lambda kv: (-kv[1], kv[0])))
    build_report = {
        'schema': 'citymeter-park-build/3', 'readOn': a.read_on, 'masterExportSha256': master_sha, 'masterTitle': cfg['masterTitle'],
        'tabs': {tabs['parks']: n, tabs['countView']: len(view), tabs['decisions']: len(decisions), tabs['review']: len(review_rows), tabs['pointLog']: len(point_log),
                 tabs['outlines']: len(outline_rows), tabs['mapParks']: len(map_rows), tabs['osmMethod']: len(method_rows), tabs['official']: len(official_rows)},
        'framesSha256': frames_sha, 'groundsSha256': grounds_sha, 'osmExtract': extract,
        'counts': {'rows': n, 'shownByDefault': n, 'withoutProvince': len(unplaced), 'counted': counted_n, 'review': n - counted_n,
                   'inAreaTotals': in_totals, 'notInAreaTotals': n - in_totals, 'byRole': {k: role_counts[k] for k in role_ids},
                   'related': {'byId': sum(1 for x in cols['related'] if x >= 0), 'parentNamedInWords': sum(1 for x in cols['parentName'] if x >= 0)},
                   'reviewByReason': by_count(review_primary), 'reviewByAnyReason': by_count(review_any),
                   'groups': {k: dict(v) for k, v in group_counts.items()},
                   'provinces': {'all': len(province_counts['all']), 'inAreaTotals': len(province_counts['totals']),
                                 'counted': len(province_counts['counted']), 'review': len(province_counts['review']),
                                 'countedByProvince': by_count(province_counts['counted']),
                                 'totalsByProvince': by_count(province_counts['totals']), 'allByProvince': by_count(province_counts['all'])},
                   'placed': {'all': sum(placed.values()), 'none': n - sum(placed.values()),
                              pt['kind']: {'n': placed[pt['kind']], 'counted': points[pt['kind']]['counted'], 'review': points[pt['kind']]['review']},
                              of['kind']: {'n': placed[of['kind']], 'counted': points[of['kind']]['counted'], 'review': points[of['kind']]['review']},
                              un['kind']: {'n': placed[un['kind']], 'counted': points[un['kind']]['counted'], 'review': points[un['kind']]['review']}},
                   'size': {'official': size_checked, 'byBasis': dict(size_by_basis), 'fromOutlineOnly': known_size - size_checked, 'known': known_size,
                            'officialAndOutline': size_pairs['both'], 'differByMoreThanAThird': size_pairs['differ']},
                   'programmes': dict(programme_counts), 'programmeStatuses': dict(programme_status_counts),
                   'grounds': {'byClass': {c: class_counts[c] for c in class_ids}, 'usable': len(usable_rows), 'review': len(gr['row']) - len(usable_rows),
                               'provinces': len(grounds_by_province), 'withInside': sum(1 for x in gr['inside'] if x), 'inside': {x['id']: fact_counts[x['id']] for x in g['inside']},
                               'stated': {k: stated_counts[k] for k in ['hours'] + [x['id'] for x in g['stated']]},
                               'statedColumnsNotInTheSheet': [x['column'] for x in g['stated'] if x not in stated_columns]},
                   'drawn': {k: drawn[k] for k in ('grounds', 'circle', 'sizeWithoutSelectedPoint', 'pointOnly', 'none')},
                   'mapParks': {'rows': map_counts['all'], 'named': map_counts['named'], 'withInside': map_counts['withInside'], 'withHours': map_counts['withHours'],
                                'provinces': len(map_by_province), 'namesNotPublished': len(names_withheld)},
                   'official': {'parks': len(off['row']), 'described': described_parks, **{k: official_counts[k] for k in ('facility', 'hours', 'fee', 'opened', 'none', 'designOnly')},
                                'things': {x['id']: thing_rows[i] for i, x in enumerate(of_['things'])}},
                   'opened': report['opened'], 'withEnglishName': sum(1 for x in cols['nameEn'] if x),
                   'withDistrictLabel': sum(1 for x in cols['district'] if x >= 0), 'withAgencyLabel': sum(1 for x in cols['agency'] if x >= 0)},
        'checks': {'countRuleByColumnsEqualsCountView': True, 'decisionTableSplitsTheSame': not absent,
                   # records that do not pass the count rule and that the decision table leaves out (read from their own columns)
                   'notInDecisionTable': sorted(absent),
                   'outlinesMeasureWhatTheTabStates': True, 'methodWordsEqualTheConfig': True, 'tabsEqualThePack': pack_checked,
                   'reasonsDifferFromDecisionTable': kinds_differ,
                   'pointsWithin2kmOutsideTheirProvince': near_border,
                   'pointsLeftOut': left_out,
                   'namesNormalised': renamed, 'linksDropped': report['linksDropped'],
                   # links not published because their own text carries a contact detail: counts and listing ids, never the link
                   'linksWithheld': {'listings': len(source_sites), 'byReason': {why: len(ids) for why, ids in links_withheld.items()},
                                     'ids': {why: ids for why, ids in links_withheld.items() if ids}},
                   'rowsNotPublished': len(parks) - n},
        'notPublished': meta['excludedFields'],
    }
    return data, frames, build_report, grounds_files


def dump(obj, compact=False):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n' if compact else json.dumps(obj, ensure_ascii=False, indent=1) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--master', required=True)
    ap.add_argument('--frames', required=True, help="the family's data/provinces.geojson (CityMETER · Commercial District)")
    ap.add_argument('--areas', required=True, help="the family's data/area-index.json (district names in English)")
    ap.add_argument('--read-on', required=True, help='the day the master was exported (YYYY-MM-DD)')
    ap.add_argument('--grounds', required=True, help='the outlines of the OpenStreetMap extract the master read: one JSON line per element, {osm, rings}')
    ap.add_argument('--pack', default='', help='the pack of the same extract: every value of the tabs is compared with it (a difference stops the build)')
    ap.add_argument('--names', default='', help='with --pack: the name matches of the same extract')
    ap.add_argument('--master-sha256', default='', help='stop unless the export has this SHA-256 (the receipt)')
    ap.add_argument('--out', default=str(ROOT / 'data'))
    ap.add_argument('--check', action='store_true', help='build in memory and compare with the files in --out; write nothing')
    a = ap.parse_args()
    data, frames, report, grounds = build(a)
    out = Path(a.out)
    files = {f'grounds/{code}.json': dump(doc, compact=True) for code, doc in grounds.items()}
    # what the outline files weigh, by file, in the report (the portal counts files and bytes)
    sizes = {name: len(body.encode('utf-8')) for name, body in files.items()}
    report['groundsFiles'] = {'files': len(files), 'bytes': sum(sizes.values()), 'largest': max(sizes.items(), key=lambda kv: kv[1]) if sizes else None}
    files.update({'parks.json': dump(data, compact=True), 'provinces.geojson': dump(frames, compact=True), 'build-report.json': dump(report)})
    # an outline file of an earlier build that this one does not write
    stale = sorted(f'grounds/{f.name}' for f in (out / 'grounds').glob('*.json') if f'grounds/{f.name}' not in files) if (out / 'grounds').is_dir() else []
    if a.check:
        bad = [name for name, body in files.items() if not (out / name).exists() or (out / name).read_text(encoding='utf-8') != body] + stale
        print('the files in data/ are what the builder writes' if not bad else f'differ from the build: {bad[:12]}')
        sys.exit(1 if bad else 0)
    (out / 'grounds').mkdir(parents=True, exist_ok=True)
    for name in stale:
        (out / name).unlink()
    for name, body in files.items():
        (out / name).write_text(body, encoding='utf-8')
    c = report['counts']
    left = report['checks']['pointsLeftOut']
    print(json.dumps({'rows': c['rows'], 'counted': c['counted'], 'review': c['review'], 'inAreaTotals': c['inAreaTotals'], 'byRole': c['byRole'],
                      'related': c['related'], 'reviewByReason': c['reviewByReason'], 'groups': c['groups'],
                      'provinces': {k: v for k, v in c['provinces'].items() if not isinstance(v, dict)}, 'placed': c['placed'],
                      'size': c['size'], 'grounds': c['grounds'], 'drawn': c['drawn'], 'mapParks': c['mapParks'], 'groundsFiles': report['groundsFiles'],
                      'pointsLeftOut': {k: (len(v) if isinstance(v, list) else v) for k, v in left.items()},
                      'checks': {k: v for k, v in report['checks'].items() if k not in ('pointsLeftOut', 'pointsWithin2kmOutsideTheirProvince')}},
                     ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
