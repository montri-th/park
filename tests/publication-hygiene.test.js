/**
 * Publication hygiene: the research sheet stays internal. No sheet, document, deck or Drive file id may stand in the
 * tree, in a link or bare, and no spreadsheet file either; a source is named by its title, tab, export date and SHA-256
 * (data/parks.json `meta.master`). The repository's own files (the shared shell apart, which is the family's) name no
 * production API address and none of the words kept for internal work.
 *
 * Contact details: no published file carries a telephone number, an e-mail address, a LINE account or page, or a
 * personal account handle — in the text of a link either, read the way the address bar shows it (percent-decoded up to
 * three rounds, Thai digits as ASCII digits, zero-width characters removed). A source link that would carry one is not
 * published: the listing names the site and says why (data/parks.json `sourceSites`, scripts/build-data.py).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'evidence', 'dist', '.handoff-stage', '.cache']);
const LINK = /(?:docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/|drive\.google\.com\/(?:file\/d\/|drive\/folders\/|open\?id=))[A-Za-z0-9_-]{20,}/;
const bareId = text => [...text.matchAll(/['"`](1[A-Za-z0-9_-]{32,43})['"`]/g)].some(m => /[A-Z]/.test(m[1]) && /[a-z]/.test(m[1]));
// Built from pieces so this file does not hold the words it looks for.
const WORDS = ['lando' + 'meter\\.com/api', 'city' + 'meter-pages-deploy', 'sso-city' + 'meter', 'yo' + 'lk'];
const INTERNAL = new RegExp([...WORDS, 'mon' + 'tri(?!-th)'].join('|'), 'i');
// A source's own words (a park, a road) may hold a name that is also a person's: the rows are checked for the other words only.
const INTERNAL_IN_ROWS = new RegExp(WORDS.join('|'), 'i');

const TEXT = /\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/;
// Thai telephone numbers, the forms scripts/build-data.py refuses in a link's own text (TEXT_PHONE, END_PHONE): with
// separators anywhere in a text; without separators only at the end of a link's path, of a query value or of its fragment.
const SEP = '[-\\s.\\u2010-\\u2015]', EDGE = '(?<![0-9A-Za-z])';
const PHONE_ANYWHERE = new RegExp([
  `${EDGE}\\(?02\\)?${SEP}\\d{3}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}\\(?0[3-9]\\d\\)?${SEP}\\d{3}${SEP}\\d{3,4}(?!\\d)`,
  `${EDGE}0${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}0[689]${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}(?:02${SEP}\\d{7}|0[3-9]\\d${SEP}\\d{6,7})(?!\\d)`,
  `\\+66${SEP}?\\d{1,2}(?:${SEP}?\\d{3,4}){2}(?!\\d)`,
  '\\+66\\d{8,9}(?!\\d)',
  '(?<![A-Za-z])[Tt][Ee][Ll]:\\+?[\\d\\-]{6,}',
].join('|'));
const PHONE_AT_END = new RegExp(`${EDGE}(?:0[2-9]\\d{7,8}|66[2-9]\\d{7,8})(?=/?$|\\.[A-Za-z]{2,5}$)`);
const LINK_IN_TEXT = /https?:\/\/[^\s"'<>\\)\]}]+/g;
const LINE_HOST = /(^|\.)(line\.me|lin\.ee)$/, LINE_LINK = /(?:line\.me|lin\.ee)\/\S/i, HANDLE = /\/@(?!-?\d+\.\d+,)[^/?#]+/, EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const thaiDigits = s => s.replace(/[๐-๙]/g, d => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)));
/** A text as the address bar shows it: percent-decoded (three rounds, run by run), Thai digits as ASCII digits, zero-width characters removed. */
function decoded(text) {
  let s = text;
  for (let i = 0; i < 3; i++) {
    const d = s.replace(/(?:%[0-9A-Fa-f]{2})+/g, run => { try { return decodeURIComponent(run); } catch { return run; } });
    if (d === s) break;
    s = d;
  }
  return thaiDigits(s).replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, '');
}
const phoneIn = text => PHONE_ANYWHERE.exec(thaiDigits(text)) || PHONE_ANYWHERE.exec(decoded(text));
const afterHost = link => decoded(link.replace(/^https?:\/\/[^/?#]+/, ''));
const phoneAtLinkEnd = link => afterHost(link).split(/[?#&]/).map(piece => PHONE_AT_END.exec(piece)).find(Boolean);
const siteOf = link => link.replace(/^https?:\/\//, '').split(/[/?#]/)[0].toLowerCase();
/** The contact detail a link's own text carries, or '' (the reasons of scripts/build-data.py LINK_WITHHELD). */
function linkContact(link) {
  if (phoneIn(afterHost(link)) || phoneAtLinkEnd(link)) return 'telephone';
  if (siteOf(link).includes('@') || EMAIL.test(afterHost(link))) return 'email';
  if (LINE_HOST.test(siteOf(link)) || LINE_LINK.test(afterHost(link))) return 'line_id';
  return HANDLE.test(afterHost(link).split(/[?#]/)[0]) ? 'account_handle' : '';
}

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out); else out.push(p);
  }
  return out;
}

test('no sheet, document or Drive file id and no spreadsheet file in the tree', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p);
    assert.ok(!/\.(xlsx|xls|ods)$/i.test(rel), `${rel}: no spreadsheet file`);
    if (!/\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/.test(rel) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    assert.ok(!LINK.test(text), `${rel}: a link with a Google file id`);
    assert.ok(!bareId(text), `${rel}: a bare Google file id`);
  }
});

test('the patterns catch an id and pass a placeholder or a hash', () => {
  // The hosts are built from pieces: tests/release.test.js lets no file of the tree hold them whole.
  const host = name => [name, 'google', 'com'].join('.');
  assert.ok(LINK.test(`https://${host('docs')}/spreadsheets/d/1${'aB_'.repeat(14)}/edit`));
  assert.ok(!LINK.test(`https://${host('drive')}/file/d/private/view`));
  assert.ok(bareId(`'1${'aB_'.repeat(14)}x'`));
  assert.ok(!bareId(`'${'0f'.repeat(32)}'`));
});

test('the repository’s own files name no production API address and no internal word', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (rel.startsWith('js/shell/') || rel === 'tests/shell.test.js' || rel.startsWith('assets/lds/')) continue;   // the family's shared bytes
    if (!/\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/.test(rel) || statSync(p).size > 20e6) continue;
    const hit = readFileSync(p, 'utf8').match(rel === 'data/parks.json' ? INTERNAL_IN_ROWS : INTERNAL);
    assert.ok(!hit, `${rel}: ${hit?.[0]}`);
  }
});

test('the data names its master without a link', () => {
  const {meta} = JSON.parse(readFileSync(join(ROOT, 'data/parks.json'), 'utf8'));
  assert.equal(meta.master.url, undefined);
  for (const k of ['title', 'tab', 'exportSha256', 'exportedOn', 'rows']) assert.ok(meta.master[k], k);
});

test('no published file carries a telephone number, an e-mail address or a LINE account, in the text of a link either', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p).split('\\').join('/');
    // the family's shared bytes are checked where the family is released; this file's own examples are built from pieces
    if (!TEXT.test(rel) || statSync(p).size > 20e6 || rel.startsWith('js/shell/') || rel === 'tests/shell.test.js' || rel.startsWith('assets/lds/')) continue;
    const text = readFileSync(p, 'utf8');
    const phone = phoneIn(text);
    assert.ok(!phone, `${rel}: a telephone number (${phone?.[0].replace(/\d/g, '#')})`);
    for (const link of text.match(LINK_IN_TEXT) || []) assert.equal(linkContact(link), '', `${rel}: a link to ${siteOf(link)} carries a contact detail`);
    if (rel.startsWith('data/') || /\.(md|html|txt|webmanifest)$/.test(rel)) assert.ok(!EMAIL.test(decoded(text)), `${rel}: an e-mail address`);
  }
});

test('the contact patterns catch the forms a source can write, encoded ones too, and pass ids, dates, hashes and coordinates', () => {
  const d = (n, digit = '0') => digit.repeat(n);   // digits are made here, so that this file holds no number of its own
  const mobile = `08${d(1, '1')}-${d(3)}-${d(4)}`, bangkok = `02-${d(3)}-${d(4)}`, province = `05${d(1, '3')}-${d(3)}-${d(3)}`;
  for (const n of [mobile, bangkok, province, mobile.replaceAll('-', ' '), `0-2${d(3)}-${d(4)}`, `08-1${d(3)}-${d(4)}`, `081-${d(7)}`, `+66 81 ${d(3)} ${d(4)}`, `+6681${d(7)}`])
    assert.ok(phoneIn(`สวนสาธารณะ ${n}`), n.replace(/\d/g, '#'));
  const name = encodeURIComponent('สวน'), at = '@', line = ['line', 'me'].join('.');
  const site = 'https://example.org/';
  assert.equal(linkContact(`${site}${name}-${mobile}`), 'telephone');
  assert.equal(linkContact(`${site}x?q=${mobile.replaceAll('-', '%252D')}`), 'telephone', 'encoded twice');
  const inThai = mobile.replace(/\d/g, x => '๐๑๒๓๔๕๖๗๘๙'[x]);
  assert.equal(linkContact(`${site}${encodeURIComponent(`สวน-${inThai}`)}`), 'telephone', 'in Thai digits');
  assert.equal(linkContact(`${site}a-0-2${d(3)}%E2%80%8B-${d(4)}`), 'telephone', 'with a zero-width character inside');
  assert.equal(linkContact(`${site}${name}-08${d(8)}`), 'telephone', 'without separators at the end of a path');
  assert.equal(linkContact(`${site}m?to=a.b%40example.org`), 'email');
  assert.equal(linkContact(`https://${line}/R/ti/p/abc`), 'line_id');
  assert.equal(linkContact(`${site}r?u=${encodeURIComponent(`https://${line}/abc`)}`), 'line_id', 'a LINE page inside another link');
  assert.equal(linkContact(`https://www.youtube.com/${at}someone`), 'account_handle');
  for (const ok of [`${site}fileupload/5500336773.pdf`, `${site}upload/20250715135226.pdf`, `${site}2012-06-23-13-52-46/114-2013-06-25-06-12-29`, `https://www.google.com/maps/${at}13.7,100.5,17z`, `${site}view?line=3`, `${site}newsdetail/00${d(8, '5')}`])
    assert.equal(linkContact(ok), '', ok);
  for (const ok of ['2026-12-14T07:24:57+00:00', 'PRK-DLA-00129', '13.86080, 100.70917', `สวน Park${at}Siam`, '1440×900']) assert.ok(!phoneIn(ok) && !EMAIL.test(ok), ok);
});

test('a source link whose own text carries a contact detail is withheld: the listing names the site only, and the report counts it by reason', () => {
  const data = JSON.parse(readFileSync(join(ROOT, 'data/parks.json'), 'utf8'));
  const report = JSON.parse(readFileSync(join(ROOT, 'data/build-report.json'), 'utf8')).checks.linksWithheld;
  for (const url of data.urls) { assert.match(url, /^https:\/\/\S+$/); assert.equal(linkContact(url), '', siteOf(url)); }
  assert.deepEqual(Object.keys(report.byReason), ['telephone', 'email', 'line_id', 'account_handle']);
  assert.equal(report.listings, Object.keys(data.sourceSites).length, 'every listing with a withheld link names its site');
  for (const [id, sites] of Object.entries(data.sourceSites)) {
    assert.ok(data.cols.key.includes(id), id);
    for (const s of sites) if (s) { assert.match(s, /^[a-z0-9.-]+$/, id); assert.ok(!phoneIn(s), id); }
  }
  assert.doesNotMatch(JSON.stringify(report), /https?:/, 'the report names ids and counts, never the link');
  // No published label carries one either, however it is written.
  for (const [field, values] of [['name', data.cols.name], ['nameEn', data.cols.nameEn], ['district', data.districts], ['agency', data.agencies], ['parent', data.parents]])
    for (const v of values) assert.ok(!phoneIn(v) && !EMAIL.test(decoded(v)) && !LINE_LINK.test(decoded(v)), field);
});
