#!/usr/bin/env python3
"""CityMETER · Park — the demo's data, built from the research master and the family's province frames.

    python3 -I scripts/build-data.py --master <xlsx export of the research master> \
        --frames <montri-th/commercialdistrict checkout>/data/provinces.geojson --areas <family>/data/area-index.json --read-on YYYY-MM-DD \
        [--master-sha256 <SHA-256 of the receipt>] [--out data] [--check]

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
  point     two kinds, never mixed. `reference`: the point the master selected for the listing — inside the park's own
            OpenStreetMap area, matched to an official source (`accepted`). `source`: the coordinate the listing's
            source gives, which the master has not selected or verified (`unverified`) — published as “position not
            verified”, and never for a point the master's own point log holds as in conflict (`heldBy`). Either kind
            must lie in the listing's province (`borderToleranceM` at a border, since the frames are simplified);
            otherwise it is left out and reported. No decimal is guessed and no other point is read.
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
"""
import argparse, hashlib, json, math, re, sys
from collections import Counter
from datetime import date, datetime
from pathlib import Path
from urllib.parse import unquote

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((Path(__file__).resolve().parent / 'dataset.json').read_text(encoding='utf-8'))
SCHEMA = 'citymeter-park/1'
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


def public_urls(v):
    """(links, withheld): the source links the page may show — one per line of the cell, https, never a link into a
    research workspace — and (site, reason) for each link withheld because its own text carries a contact detail."""
    out, withheld = [], []
    for line in text(v).splitlines():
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
    policy = {text(r.get('key')): text(r.get('value')) for r in policy_rows}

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
    held_ids = {text(r.get('id')) for r in decisions}
    if held_ids != set(ids) - by_columns:
        sys.exit('The decision table and the count view do not split the records the same way')

    groups = cfg['groups']
    reasons = [r['id'] for r in cfg['review']['reasons']]
    access_ids = [v['id'] for v in cfg['access']['values']]
    operating_ids = [v['id'] for v in cfg['operating']['values']]
    pt, op, at = cfg['point'], cfg['opened'], cfg['areaTotals']
    un = pt['unverified']
    role_ids = [v['id'] for v in at['values']]
    role_of = {v['id']: v for v in at['values']}
    kind_ids = [k['id'] for k in pt['kinds']]          # the point kinds, in the order the file numbers them (1, 2)
    if kind_ids != [pt['kind'], un['kind']]:
        sys.exit('scripts/dataset.json: point.kinds must name the selected kind, then the unverified kind')
    accepted_operating = set(rule['all']['operating_status'])
    known_status = set(pt['accepted'][pt['status']]) | set(un['when'][pt['status']]) | set(pt['none'])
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
                             'parentName', 'access', 'operating', 'lat', 'lon', 'pt', 'ptRef', 'ptRead', 'opened', 'checked', 'src']}
    report = Counter()
    review_primary, review_any = Counter(), Counter()
    group_counts = {'all': Counter(), 'counted': Counter(), 'review': Counter()}
    province_counts = {'all': Counter(), 'totals': Counter(), 'counted': Counter(), 'review': Counter()}
    role_counts = Counter()
    points = {k: Counter() for k in kind_ids}
    near_border, renamed = [], 0
    left_out = {'outsideProvince': [], 'outsideThailand': [], 'heldByMaster': [], 'notDecimalDegrees': [], 'invalidPerMaster': [], 'incompletePair': [], 'notCollected': 0}
    # The day the register last checked each row's evidence (a row keeps its own day; the page shows it).
    checked_on, point_days, snapshot_days, kinds_differ = Counter(day(r.get('checked_on')) for r in parks), Counter(), Counter(), []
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
    decision_of = {text(r.get('id')): text(r.get('reason_codes')) for r in decisions}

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
            # the master's decision table says the same: its specific words, and its general word for a role that adds nothing
            codes = [c.strip() for c in decision_of[rid].split(';') if c.strip()]
            _, specific, role_word = reasons_of(r, parts=True)
            if {decision_words[c] for c in codes} - {None} != specific or ('component_project_or_non_additive_role' in codes) != role_word:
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
        if holds_all(r, pt['accepted']):
            y, x = selected
            if x is None or y is None or not (TH_BOX[0] <= x <= TH_BOX[2] and TH_BOX[1] <= y <= TH_BOX[3]):
                sys.exit(f'{rid}: an accepted point without usable coordinates')
            within = inside(shape_of[code], x, y)
            off = 0 if within else metres_to(shape_of[code], x, y)
            if not within and off > pt['borderToleranceM']:
                sys.exit(f'{rid}: the point the master selected lies {round(off)} m outside {code}')
            if not within:
                near_border.append({'id': rid, 'province': code, 'kind': pt['kind'], 'metresOutside': round(off)})
            kind = 1
            lat, lon = round(y, 7), round(x, 7)
            refs = [u for u in public_urls(r.get(pt['columns']['ref']))[0] if re.match(rf"^https://{re.escape(pt['refHost'])}/", u)]
            ref = index(refs[0], urls, url_ix) if refs else -1
            read = day(r.get(pt['columns']['readOn']))
            if not read:
                sys.exit(f'{rid}: an accepted point without the day it was read')
            point_days[read] += 1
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
                    kind = 2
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
                    'invalidPerMaster': all(raw) and (degrees(raw[0]) is None or degrees(raw[1]) is None)}[bucket]
            if not fits:
                sys.exit(f'{rid}: the source coordinate {raw!r} does not fit the status {status!r}')
            if bucket == 'notCollected':
                left_out[bucket] += 1
            else:
                left_out[bucket].append(rid)
        if rid in held_points and kind == 1:
            sys.exit(f'{rid}: the master selected a point and holds one for the same listing')
        if kind:
            points[kind_ids[kind - 1]][cohort] += 1

        opened = ''
        if holds_all(r, op['when']) and text(r.get(op['precision'])) in op['precisions']:
            value = text(r.get(op['column']))
            if re.match(r'^\d{4}(-\d{2}-\d{2})?$', value):
                opened = value
                report['opened'] += 1

        links, withheld = public_urls(r.get('source_urls'))
        report['linksDropped'] += len([x for x in text(r.get('source_urls')).splitlines() if x.strip()]) - len(links) - len(withheld)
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

    # Reference points are read in rounds too: a listing keeps the day of its own point.
    read_days = sorted(point_days)
    cols['ptRead'] = [read_days.index(d) if d else -1 for d in cols['ptRead']]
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
    words = {g[k] for g in groups for k in ('th', 'short')} | {x['th'] for x in cfg['review']['reasons'] + cfg['access']['values'] + cfg['operating']['values'] + at['values'] + pt['kinds']}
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
            pt['kind']: {'n': placed[pt['kind']], 'counted': points[pt['kind']]['counted'], 'review': points[pt['kind']]['review'],
                         'readFrom': read_days[0] if read_days else '', 'readOn': read_days[-1] if read_days else '',
                         'readDays': [{'day': d, 'rows': point_days[d]} for d in read_days], 'source': 'OpenStreetMap', 'credit': pt['credit']},
            un['kind']: {'n': placed[un['kind']], 'counted': points[un['kind']]['counted'], 'review': points[un['kind']]['review'],
                         'snapshot': next(iter(snapshot_days), '')},
        },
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
    data = {'schema': SCHEMA, 'meta': meta, 'groups': [{k: g[k] for k in ('id', 'th', 'short', 'en', 'shortEn', 'series')} for g in groups],
            'provinces': provinces, 'districts': districts, 'districtsEn': districts_en, 'agencies': agencies, 'parents': parents, 'urls': urls,
            # the site of each link that is not published, by listing (empty when every link is): the page names it and says why
            'sourceSites': source_sites, 'cols': cols}
    frames = {'type': 'FeatureCollection',
              'metadata': {'source': 'CityMETER production boundaries', 'sourceRepository': 'https://github.com/montri-th/commercialdistrict',
                           'sourceFile': 'data/provinces.geojson', 'sourceSha256': frames_sha, 'retrievedOn': text(src.get('metadata', {}).get('retrievedOn')),
                           'simplification': 'as published by the source file; coordinates rounded to 4 decimals here (display only)',
                           'limits': 'Administrative frames for navigation and aggregation of this dataset; not an official boundary certificate.', 'features': len(features)},
              'features': features}
    by_count = lambda c: dict(sorted(c.items(), key=lambda kv: (-kv[1], kv[0])))
    build_report = {
        'schema': 'citymeter-park-build/2', 'readOn': a.read_on, 'masterExportSha256': master_sha, 'masterTitle': cfg['masterTitle'],
        'tabs': {tabs['parks']: n, tabs['countView']: len(view), tabs['decisions']: len(decisions), tabs['review']: len(review_rows), tabs['pointLog']: len(point_log)},
        'framesSha256': frames_sha,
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
                              un['kind']: {'n': placed[un['kind']], 'counted': points[un['kind']]['counted'], 'review': points[un['kind']]['review']}},
                   'opened': report['opened'], 'withEnglishName': sum(1 for x in cols['nameEn'] if x),
                   'withDistrictLabel': sum(1 for x in cols['district'] if x >= 0), 'withAgencyLabel': sum(1 for x in cols['agency'] if x >= 0)},
        'checks': {'countRuleByColumnsEqualsCountView': True, 'decisionTableSplitsTheSame': True,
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
    return data, frames, build_report


def dump(obj, compact=False):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n' if compact else json.dumps(obj, ensure_ascii=False, indent=1) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--master', required=True)
    ap.add_argument('--frames', required=True, help="the family's data/provinces.geojson (CityMETER · Commercial District)")
    ap.add_argument('--areas', required=True, help="the family's data/area-index.json (district names in English)")
    ap.add_argument('--read-on', required=True, help='the day the master was exported (YYYY-MM-DD)')
    ap.add_argument('--master-sha256', default='', help='stop unless the export has this SHA-256 (the receipt)')
    ap.add_argument('--out', default=str(ROOT / 'data'))
    ap.add_argument('--check', action='store_true', help='build in memory and compare with the files in --out; write nothing')
    a = ap.parse_args()
    data, frames, report = build(a)
    out = Path(a.out)
    files = {'parks.json': dump(data, compact=True), 'provinces.geojson': dump(frames, compact=True), 'build-report.json': dump(report)}
    if a.check:
        bad = [name for name, body in files.items() if not (out / name).exists() or (out / name).read_text(encoding='utf-8') != body]
        print('the files in data/ are what the builder writes' if not bad else f'differ from the build: {bad}')
        sys.exit(1 if bad else 0)
    out.mkdir(parents=True, exist_ok=True)
    for name, body in files.items():
        (out / name).write_text(body, encoding='utf-8')
    c = report['counts']
    left = report['checks']['pointsLeftOut']
    print(json.dumps({'rows': c['rows'], 'counted': c['counted'], 'review': c['review'], 'inAreaTotals': c['inAreaTotals'], 'byRole': c['byRole'],
                      'related': c['related'], 'reviewByReason': c['reviewByReason'], 'groups': c['groups'],
                      'provinces': {k: v for k, v in c['provinces'].items() if not isinstance(v, dict)}, 'placed': c['placed'],
                      'pointsLeftOut': {k: (len(v) if isinstance(v, list) else v) for k, v in left.items()},
                      'checks': {k: v for k, v in report['checks'].items() if k not in ('pointsLeftOut', 'pointsWithin2kmOutsideTheirProvince')}},
                     ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
