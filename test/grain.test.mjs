import test from 'node:test';
import assert from 'node:assert/strict';
import { quantize, addGrain } from '../src/lib/grain.js';

const rgba = (...values) => new Uint8ClampedArray(values);

test('quantize rounds every colour channel to the nearest multiple of step', () => {
  const data = rgba(0, 1, 2, 255, 3, 5, 6, 255, 253, 254, 255, 255);
  quantize(data, 4);
  assert.deepEqual([...data], [0, 0, 4, 255, 4, 4, 8, 255, 252, 255, 255, 255]);
});

test('quantize leaves alpha alone', () => {
  const data = rgba(10, 10, 10, 123);
  quantize(data, 8);
  assert.equal(data[3], 123);
});

test('quantize with step 1 changes nothing', () => {
  const data = rgba(17, 99, 200, 255);
  quantize(data, 1);
  assert.deepEqual([...data], [17, 99, 200, 255]);
});

test('addGrain moves pixels off a flat grey', () => {
  const pixels = 4000;
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 128; data[i + 1] = 128; data[i + 2] = 128; data[i + 3] = 255;
  }

  addGrain(data, 4);

  let moved = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] !== 128) moved += 1;
  assert.ok(moved > pixels * 0.8, `expected most pixels to move, ${moved} of ${pixels} did`);
});

test('addGrain offsets red, green and blue by the same amount', () => {
  const data = new Uint8ClampedArray(400 * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 128; data[i + 1] = 128; data[i + 2] = 128; data[i + 3] = 255;
  }

  addGrain(data, 3);

  for (let i = 0; i < data.length; i += 4) {
    assert.equal(data[i], data[i + 1]);
    assert.equal(data[i + 1], data[i + 2]);
    assert.equal(data[i + 3], 255);
  }
});

test('addGrain of nothing leaves the pixels alone', () => {
  const data = rgba(40, 80, 120, 255);
  addGrain(data, 0);
  assert.deepEqual([...data], [40, 80, 120, 255]);
});

test('grain at 4 percent stays within a believable spread', () => {
  const pixels = 20000;
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 128; data[i + 1] = 128; data[i + 2] = 128; data[i + 3] = 255;
  }

  addGrain(data, 4);

  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += (data[i] - 128) ** 2;
  const spread = Math.sqrt(sum / pixels);

  // 4 percent of 255 is about 10.2. Rounding and clamping pull it slightly in.
  assert.ok(spread > 8 && spread < 12, `standard deviation was ${spread.toFixed(2)}`);
});
