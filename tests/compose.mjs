import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {createServer} from 'vite';

const vite = await createServer({server: {middlewareMode: true, hmr: false}});
after(() => vite.close());
const {composeSprite, readFinishes} = await vite.ssrLoadModule('/engine/compose.ts');
const {createParamsForProfile, runRestorationPipeline} = await vite.ssrLoadModule('/engine/restoration.ts');
const {applyHslContrast} = await vite.ssrLoadModule('/engine/finishing.ts');
const {HistoryManager} = await vite.ssrLoadModule('/engine/history.ts');
const source = {width: 16, height: 16, data: new Uint8ClampedArray(1024)};
for (let i = 0; i < 256; i++) source.data.set([i, 255-i, i % 45, 255], i*4);
const params = createParamsForProfile('balanced', 16, 16);
const hsl = {kind: 'hsl', adjustment: {hue: 90, lightness: 5, saturation: 10, contrast: 0}};
const palette = {kind: 'palette', colors: ['#ff0000', '#00ff00', '#0000ff']};
const render = (p, edits) => composeSprite(source, p, null, undefined, edits).buffer;

for (const patch of [
  {quantMethod: 'medianCut'}, {quantMethod: 'none'}, {targetColors: 4},
  {ditherMode: 'bayer2'}, {offsetX: 1}, {interpStrength: 10},
  {logicalW: 8, logicalH: 8}, {alphaThreshold: 100},
]) {
  test('preserve HSL after ' + JSON.stringify(patch), () => {
    const p = {...params, ...patch};
    const base = runRestorationPipeline(source, p, null).buffer;
    const adjusted = render(p, [hsl]);
    assert.notDeepEqual(adjusted.data, base.data);
    assert.deepEqual(adjusted, applyHslContrast(base, hsl.adjustment));
  });
}

test('palette uses the updated grid and preserves later HSL', () => {
  const p = {...params, logicalW: 8, logicalH: 12, ditherMode: 'bayer4'};
  const mapped = render(p, [palette]);
  assert.equal(mapped.width, 8);
  assert.equal(mapped.height, 12);
  assert.deepEqual(render(p, [palette, hsl]), applyHslContrast(mapped, hsl.adjustment));
});

test('manual pixels survive recalculation, undo, redo and JSON round trip', () => {
  const history = new HistoryManager();
  const buffer = render(params, [hsl]);
  const entry = {label: 'HSL', params, buffer, defects: [], protectMask: new Uint8Array(256)};
  history.reset({...entry, finishes: [hsl]});
  buffer.data.set([12, 34, 56, 255]);
  history.push({...entry, label: 'paint'});
  history.undo();
  assert.equal(history.getCurrentFinishes().length, 1);
  history.redo();
  const edits = readFinishes(JSON.parse(JSON.stringify(history.getCurrentFinishes(),
    (_, v) => v instanceof Uint32Array ? Array.from(v) : v)));
  const result = render({...params, quantMethod: 'medianCut'}, edits);
  assert.deepEqual([...result.data.slice(0,4)], [12, 34, 56, 255]);
  const larger = render({...params, logicalW: 32, logicalH: 32}, edits);
  assert.deepEqual([...larger.data.slice(132,136)], [12, 34, 56, 255]);
});
