// Run: node --test receiptsort/app/*.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { scan, findPaperCorners } = require('./scan.js');

// A light sheet (given as corners) on a dark table, with a dark bar near its top and a shadow over its lower right.
function photo(corners, { shadow = false } = {}) {
  const width = 600, height = 800, data = new Uint8ClampedArray(width * height * 4);
  const [p, q, , s] = corners, ux = q.x - p.x, uy = q.y - p.y, vx = s.x - p.x, vy = s.y - p.y, size = ux * vy - uy * vx;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = x - p.x, dy = y - p.y, u = (dx * vy - dy * vx) / size, v = (ux * dy - uy * dx) / size;
    let level = 60 + ((x * 7 + y * 13) % 11);
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) level = u > 0.2 && u < 0.8 && v > 0.1 && v < 0.15 ? 20 : 235;
    if (shadow && x + y > 800) level *= 0.5;
    const at = (y * width + x) * 4;
    data[at] = data[at + 1] = data[at + 2] = level; data[at + 3] = 255;
  }
  return { width, height, data };
}
function sheet(degrees, w = 340, h = 560) {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => ({ x: 300 + x * c - y * s, y: 400 + x * s + y * c }));
}
const at = (img, u, v) => img.data[(Math.floor(v * img.height) * img.width + Math.floor(u * img.width)) * 4];

for (const degrees of [0, 7, -15]) {
  test(`finds the corners of a sheet turned ${degrees} degrees`, () => {
    const want = sheet(degrees), got = findPaperCorners(photo(want));
    assert.ok(got);
    got.forEach((c, i) => assert.ok(Math.hypot(c.x - want[i].x, c.y - want[i].y) < 8, `corner ${i}: ${JSON.stringify(c)}`));
  });
}
test('gives back a straight page in the right proportions, bar level, shadow gone', () => {
  const page = scan(photo(sheet(12), { shadow: true }));
  assert.ok(Math.abs(page.width / page.height - 340 / 560) < 0.04, `${page.width}x${page.height}`);
  assert.ok(at(page, 0.25, 0.125) < 60 && at(page, 0.75, 0.125) < 60, 'the bar is level');
  assert.ok(at(page, 0.1, 0.5) > 240 && at(page, 0.9, 0.9) > 240, 'paper is white in and out of the shadow');
});
test('says null when there is no sheet to find', () => {
  const data = new Uint8ClampedArray(600 * 800 * 4).fill(200);
  assert.equal(scan({ width: 600, height: 800, data }), null);
});
