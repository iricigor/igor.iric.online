const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const window = {};
runInNewContext(readFileSync(join(__dirname, '..', '$web', 'qc', 'canvas.js'), 'utf8'), { window });
const { fill, projector } = window.qcCanvas;
const patch = (points, color = 'surface') => ({ points, color, alpha: .72, edge: .25 });

function recorder() {
  const calls = [];
  let points;
  return {
    calls,
    beginPath() { points = []; },
    moveTo(x, y) { points.push([x, y]); },
    lineTo(x, y) { points.push([x, y]); },
    closePath() {},
    fill() { calls.push({ kind: 'fill', color: this.fillStyle, points }); },
    stroke() { calls.push({ kind: 'stroke', color: this.strokeStyle, points }); }
  };
}

test('splits a crossing patch exactly at the plane and places the contour between surface halves', () => {
  const ctx = recorder();
  const surface = patch([[-1, -1, -1], [1, -1, 1], [1, 1, 1], [-1, 1, -1]]);
  const plane = patch([[-2, -2, 0], [2, -2, 0], [2, 2, 0], [-2, 2, 0]], 'section');
  fill(ctx, [surface], [plane], [[[0, -1, 0], [0, 1, 0]]]);
  assert.deepEqual(ctx.calls.filter(call => call.kind === 'fill').map(call => call.color), ['surface', 'section', 'surface']);
  const back = ctx.calls[0], front = ctx.calls.at(-2);
  assert.deepEqual(back.points, [[-1, -1], [0, -1], [0, 1], [-1, 1]]);
  assert.deepEqual(front.points, [[0, -1], [1, -1], [1, 1], [0, 1]]);
  assert.equal(ctx.calls[4].kind, 'stroke');
  assert.equal(ctx.calls[4].color, 'section');
  assert.deepEqual(ctx.calls[4].points, [[0, -1], [0, 1]]);
  assert.equal(ctx.globalAlpha, 1);
  assert.equal(surface.points.length, 4);
});

test('orders horizontal and vertical cuts correctly when viewed from either side', () => {
  for (const axis of [0, 1, 2]) for (const yaw of [-2, .7, 2]) for (const pitch of [-.6, .6]) {
    const project = projector({ yaw, pitch }, 400, 60);
    const point = (u, v, depth) => {
      const result = [u, v];
      result.splice(axis, 0, depth);
      return result;
    };
    const plane = patch([[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([u, v]) => project(point(u, v, 0))), 'section');
    const center = project(point(0, 0, 1));
    const nearer = center[2] > 0 ? 1 : -1;
    const side = (depth, color) => patch([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => project(point(u, v, depth))), color);
    const ctx = recorder();
    fill(ctx, [side(nearer, 'near'), side(-nearer, 'far')], [plane]);
    assert.deepEqual(ctx.calls.filter(call => call.kind === 'fill').map(call => call.color), ['far', 'section', 'near']);
  }
});

test('paints coplanar patches once and handles edge-on planes without nonfinite coordinates', () => {
  for (const pitch of [0, .4]) {
    const project = projector({ yaw: .7, pitch }, 400, 60);
    const points = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]].map(project);
    const ctx = recorder();
    fill(ctx, [patch(points)], [patch(points, 'section')]);
    assert.deepEqual(ctx.calls.filter(call => call.kind === 'fill').map(call => call.color), ['surface', 'section']);
    assert.ok(ctx.calls.every(call => call.points.every(point => point.every(Number.isFinite))));
  }
});

test('unsliced clipped polygons sort by their true mean depth, not a four-corner assumption', () => {
  const ctx = recorder();
  const triangle = patch([[0, 0, 2], [1, 0, 2], [0, 1, 2]], 'near');
  const quad = patch([[0, 0, 1.8], [1, 0, 1.8], [1, 1, 1.8], [0, 1, 1.8]], 'far');
  fill(ctx, [triangle, quad]);
  assert.deepEqual(ctx.calls.filter(call => call.kind === 'fill').map(call => call.color), ['far', 'near']);
});
