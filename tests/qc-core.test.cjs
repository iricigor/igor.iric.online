const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function setup(value = -2) {
  const listeners = {}, globalListeners = {}, timers = new Map(), classes = new Set();
  let timerId = 0, applied = 0;
  const input = {
    value: String(value),
    disabled: false,
    parentElement: { classList: { add: name => classes.add(name), remove: name => classes.delete(name) } },
    addEventListener: (name, handler) => { listeners[name] = handler; }
  };
  const window = { addEventListener: (name, handler) => { globalListeners[name] = handler; } };
  vm.runInNewContext(readFileSync(path.join(__dirname, '..', '$web', 'qc', 'core.js'), 'utf8'), {
    window,
    setTimeout: (callback, delay) => { timers.set(++timerId, { callback, delay }); return timerId; },
    clearTimeout: id => timers.delete(id)
  });
  return {
    core: window.qcCore, input, listeners, globalListeners, timers, classes,
    apply: () => { applied++; },
    applied: () => applied,
    move: value => { input.value = String(value); listeners.input(); },
    releaseTimer: () => {
      const [id, timer] = timers.entries().next().value;
      timers.delete(id);
      assert.equal(timer.delay, 600);
      timer.callback();
    }
  };
}

test('time dragging holds at each landmark in either direction, then releases', () => {
  for (const stop of [-1, 0, 1]) {
    for (const direction of [-1, 1]) {
      const state = setup(stop - direction * .2);
      state.core.bindZeroDetent(state.input, state.apply, () => [-1, 0, 1]);
      state.listeners.pointerdown();
      state.move(stop + direction * .1);
      assert.equal(Number(state.input.value), stop);
      assert.ok(state.classes.has('zero-held'));
      state.move(stop + direction * .2);
      assert.equal(Number(state.input.value), stop);
      state.releaseTimer();
      assert.equal(Number(state.input.value), stop + direction * .2);
      assert.equal(state.applied(), 3);
      assert.equal(state.classes.size, 0);
    }
  }
});

test('detents preserve zero-only defaults, keyboard input, and cancellation', () => {
  const state = setup(-1.2);
  const detent = state.core.bindZeroDetent(state.input, state.apply);
  state.listeners.pointerdown();
  state.move(-.8);
  assert.equal(Number(state.input.value), -.8);
  state.move(.2);
  assert.equal(Number(state.input.value), 0);
  detent.cancel();
  assert.equal(state.timers.size, 0);
  assert.equal(state.classes.size, 0);
  state.move(.4);
  assert.equal(Number(state.input.value), .4);
  state.listeners.pointerdown();
  state.move(-.2);
  state.globalListeners.pointerup();
  assert.equal(state.timers.size, 0);
  state.move(-.4);
  assert.equal(Number(state.input.value), -.4);
});

test('playback pauses for 1200ms at all time landmarks and resumes from the selected time', () => {
  const { animationElapsed, animationValue } = setup().core;
  const stops = [-1, 0, 1], range = 2.5;
  for (const stop of stops) {
    const arrival = animationElapsed(stop, range, stops);
    assert.ok(animationValue(arrival - 1, range, stops) < stop);
    assert.equal(animationValue(arrival, range, stops), stop);
    assert.equal(animationValue(arrival + 600, range, stops), stop);
    assert.equal(animationValue(arrival + 1200, range, stops), stop);
    assert.ok(animationValue(arrival + 1201, range, stops) > stop);
  }
  for (const value of [-2.5, -1.5, -.5, .5, 1.5, 2.5]) {
    assert.ok(Math.abs(animationValue(animationElapsed(value, range, stops), range, stops) - value) < 1e-10);
  }
  assert.equal(animationValue(11600, range, stops), range);
  assert.equal(animationValue(9200, range), range);
  assert.equal(animationValue(4600, range), 0);
  assert.equal(animationValue(9200, .5, stops), .5);
});
