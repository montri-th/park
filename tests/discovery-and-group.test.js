// The family's rule: a demo stays out of search engines, and its group label follows the dataset registry
// (R01_DATASETS.dataset_group).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the page asks search engines not to index it, with no signal that contradicts it', () => {
  assert.equal((html.match(/<meta name="robots" content="noindex, nofollow">/g) || []).length, 1);
  assert.doesNotMatch(html, /<link rel="canonical"[^>]*landometer\.com/);
  assert.ok(!existsSync(new URL('../sitemap.xml', import.meta.url)), 'a noindex demo has no sitemap');
  assert.ok(!existsSync(new URL('../robots.txt', import.meta.url)), 'and no robots.txt block: the meta tag is the signal');
});

// The registry row research.TH.park is in the group Living (the research master names the same group).
test('the group label follows the dataset registry: LIVING', () => {
  assert.deepEqual(html.match(/CITYMETER · (LAND|LOCATION|LIVING)</g), ['CITYMETER · LIVING<']);
});

test('the data file and its builder name the same registry row and group as the page', () => {
  const meta = JSON.parse(readFileSync(new URL('../data/parks.json', import.meta.url), 'utf8')).meta;
  const config = JSON.parse(readFileSync(new URL('../scripts/dataset.json', import.meta.url), 'utf8'));
  assert.equal(meta.registryId, 'research.TH.park');
  assert.equal(meta.registryRole, 'Living · TH');
  assert.equal(config.registryId, meta.registryId);
  assert.equal(`${config.registryGroup} · TH`, meta.registryRole, 'the builder writes the group of its config');
  assert.match(readFileSync(new URL('../scripts/build-data.py', import.meta.url), 'utf8'), /'registryRole': f"\{cfg\['registryGroup'\]\} · TH"/);
});
