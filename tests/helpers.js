/** Shared loaders for the node tests (data files are read once per process). */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {decodeDataset, setProvinces} from '../js/model.js';
import {buildAreaIndex, attachFrames} from '../js/areas.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = new Map();
export const readJSON = path => { if (!cache.has(path)) cache.set(path, JSON.parse(readFileSync(join(ROOT, path), 'utf8'))); return cache.get(path); };
export const readText = path => readFileSync(join(ROOT, path), 'utf8');
export const readBytes = path => readFileSync(join(ROOT, path));
export const sha256 = buffer => createHash('sha256').update(buffer).digest('hex');

let loaded = null;
/** The shipped data set, decoded exactly as the browser does (outlines attached only when asked). */
export function load({frames = false} = {}) {
  if (!loaded) {
    const raw = readJSON('data/parks.json'), provincesGeo = readJSON('data/provinces.geojson');
    setProvinces(raw.provinces);
    const index = buildAreaIndex(raw.provinces);
    const data = decodeDataset(raw, index);
    loaded = {raw, data, index, provincesGeo, report: readJSON('data/build-report.json')};
  }
  if (frames) attachFrames(loaded.index, loaded.provincesGeo);
  return loaded;
}
