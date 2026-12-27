'use strict';
importScripts('./shared.js', './arena.js');
let match, interval;
self.onmessage = ({ data: m }) => {
  if (m.type === 'start') {
    clearInterval(interval);
    match = new Arena(m.members, m.mode);
    const step = 1 / 60;
    let prev = performance.now(),
      elapsed = 0,
      ticks = 0;
    postMessage(match.snapshot());
    interval = setInterval(() => {
      let now = performance.now();
      elapsed += Math.min(0.25, (now - prev) / 1000);
      prev = now;
      while (elapsed >= step) {
        elapsed -= step;
        match.tick(step);
        if (++ticks % 3 === 0) {
          const state = match.snapshot();
          postMessage(state);
          if (state.phase === 'over') {
            clearInterval(interval);
            return;
          }
        }
      }
    }, 15);
  } else if (m.type === 'input') match.input(m.id, m.input);
  else if (m.type === 'remove') match.remove(m.id);
};
