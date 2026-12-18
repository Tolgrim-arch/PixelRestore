// Run from the repository root with node --test tests/outline.mjs
import assert from 'node:assert/strict';
import {test, after} from 'node:test';
import {createServer} from 'vite';

const vite = await createServer({server: {middlewareMode: true, hmr: false}});
after(() => vite.close());
const {applyAutoOutline} = await vite.ssrLoadModule('/engine/finishing.ts');

for (const mode of ['4-way', '8-way']) {
  for (let thickness = 1; thickness <= 5; thickness++) {
    test(`${mode} · ${thickness}px · preserve dimensions and erode repeatedly`, () => {
      const options = {mode, thickness, style: 'fixed', fixedColor: [10, 20, 30, 255]};
      const input = {width: 256, height: 256, data: new Uint8ClampedArray(256 * 256 * 4).fill(255)};
      const run = (buffer, remove) => {
        const result = applyAutoOutline(buffer, {...options, remove});
        assert.equal(result.buffer.width, 256);
        assert.equal(result.buffer.height, 256);
        return result;
      };
      assert.equal(run(input, false).changed, 0);
      const first = run(input, true);
      const second = run(first.buffer, true);
      assert.equal(first.changed, 256 ** 2 - (256 - 2 * thickness) ** 2);
      assert.equal(second.changed, (256 - 2 * thickness) ** 2 - (256 - 4 * thickness) ** 2);
      const outlined = run(second.buffer, false);
      assert.equal(outlined.buffer.data[(128 * 256 + thickness) * 4], 10);
      assert.equal(input.data[3], 255);
    });
  }
}
