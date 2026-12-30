// Markup and drawing shared by the canvas views: 3D, 2+1D and 4D.
(() => {
  const saddleNote = 'Saddle is an informal name for this shape. Its precise name is hyperbolic paraboloid.';
  const shapeCard = (attribute, key, color, name, formula, note) => `
    <button type="button" class="curve" ${attribute}="${key}" aria-pressed="false" style="--color: var(${color})"${name === 'Saddle' ? ` title="${saddleNote}"` : ''}>
      <span class="curve-top"><span class="dot"></span><span>${name}${name === 'Saddle' ? '<span aria-hidden="true">*</span>' : ''}</span></span>
      <span class="formula">${formula}</span>
      <span class="description">${note}</span>
    </button>`;
  const rangeCard = prefix => `
        <h2 class="sidebar-heading view-heading">View</h2>
        <div class="sub-card view-card"><div class="plot-controls extent-row">
          <label for="${prefix}-extent">View range</label>
          <input id="${prefix}-extent" type="range" min="2" max="6" step="0.5" value="2.5">
          <output id="${prefix}-extent-value" for="${prefix}-extent">&plusmn;2.5</output>
          <button type="button" class="reset" id="${prefix}-reset">Reset</button>
        </div></div>`;

  function context(target) {
    const size = Math.min(target.clientWidth, target.clientHeight || target.clientWidth), ratio = window.devicePixelRatio || 1;
    if (target.width !== Math.round(size * ratio)) target.width = target.height = Math.round(size * ratio);
    const ctx = target.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, size);
    return [ctx, size];
  }
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function stroke(ctx, points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function arrow(ctx, [fromX, fromY], [x, y], color, size) {
    const angle = Math.atan2(y - fromY, x - fromX);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (const side of [-.42, .42]) ctx.lineTo(x - size * Math.cos(angle + side), y - size * Math.sin(angle + side));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function dot(ctx, [x, y], radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function watermark(ctx, text, x, y, size, maximum) {
    ctx.save();
    ctx.globalAlpha = .38;
    ctx.fillStyle = css('--ink');
    ctx.textAlign = 'center';
    ctx.font = `italic ${size}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.fillText(text, x, y, maximum);
    ctx.restore();
  }
  function redrawOnChange(canvas, draw) {
    new ResizeObserver(draw).observe(canvas);
    new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  }

  // From here on, points in space are [right, up, toward viewer].
  // Turns the view with the pointer or arrow keys; `pose.dragging` is null when the pointer is up.
  function bindRotation(canvas, draw) {
    const start = { yaw: .7, pitch: .42 };
    const pose = { ...start, dragging: null, reset: () => Object.assign(pose, start) };
    const rotate = (dx, dy) => {
      pose.yaw += dx;
      pose.pitch = Math.max(-1.5, Math.min(1.5, pose.pitch + dy));
      draw();
    };
    canvas.addEventListener('pointerdown', event => {
      pose.dragging = [event.clientX, event.clientY];
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!pose.dragging) return;
      rotate((event.clientX - pose.dragging[0]) * .01, (event.clientY - pose.dragging[1]) * .01);
      pose.dragging = [event.clientX, event.clientY];
    });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { pose.dragging = null; });
    canvas.addEventListener('keydown', event => {
      const move = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[event.key];
      if (move) { event.preventDefault(); rotate(...move); }
    });
    return pose;
  }
  function projector({ yaw, pitch }, size, unit) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return ([x, y, z]) => {
      const across = x * cy - z * sy, deep = x * sy + z * cy;
      return [size / 2 + across * unit, size / 2 - (y * cp - deep * sp) * unit, y * sp + deep * cp];
    };
  }
  // `names` are the variables pointing right, away from the viewer, and up.
  function spaceAxes(ctx, project, range, names) {
    [[range, 0, 0], [0, 0, -range], [0, range, 0]].forEach((end, i) => {
      stroke(ctx, [project(end.map(n => -n)), project(end)], css('--axis'), 1);
      arrow(ctx, project([0, 0, 0]), project(end), css('--axis'), 11);
      const [x, y] = project(end.map(n => n * 1.1));
      ctx.fillStyle = css('--muted');
      ctx.font = 'italic 15px serif';
      ctx.fillText(names[i], x - 3, y + 4);
    });
  }
  // Axes of the flat slice; returns the function that maps its points to pixels.
  function sliceAxes(ctx, size, range) {
    const step = size / (2 * range);
    const at = ([across, up]) => [size / 2 + across * step, size / 2 - up * step];
    stroke(ctx, [at([-range, 0]), at([range, 0])], css('--axis'), 1);
    stroke(ctx, [at([0, -range]), at([0, range])], css('--axis'), 1);
    arrow(ctx, at([0, 0]), at([range, 0]), css('--axis'), 7);
    arrow(ctx, at([0, 0]), at([0, range]), css('--axis'), 7);
    return at;
  }

  const ease = (low, high, t) => low + (high - low) * (1 - Math.cos(Math.PI * t)) / 2;
  // Four-cornered patches of the surface point(u, v), with u and v from 0 to 1.
  function mesh(rows, columns, point) {
    const nodes = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: columns + 1 }, (_, j) => point(i / rows, j / columns)));
    const quads = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      quads.push([nodes[i][j], nodes[i + 1][j], nodes[i + 1][j + 1], nodes[i][j + 1]]);
    }
    return quads;
  }
  // Lambert shading plus a highlight, lit from the viewer's upper left.
  const unitVector = v => { const length = Math.hypot(...v) || 1; return v.map(n => n / length); };
  const sun = unitVector([-.55, .6, .6]);
  const halfway = unitVector([sun[0], sun[1], sun[2] + 1]);
  function shade(hex, points, unit) {
    const full = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1);
    const [p0, p1, p2, p3] = points.map(([x, y, z]) => [x / unit, -y / unit, z]);
    const a = p2.map((n, i) => n - p0[i]), b = p3.map((n, i) => n - p1[i]);
    let normal = unitVector([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
    if (normal[2] < 0) normal = normal.map(n => -n);
    const dot = v => Math.max(0, normal[0] * v[0] + normal[1] * v[1] + normal[2] * v[2]);
    const diffuse = Math.min(1, .25 + .9 * dot(sun)), shine = .75 * dot(halfway) ** 24;
    const rgb = [0, 2, 4].map(i => {
      const base = parseInt(full.slice(i, i + 2), 16) * diffuse;
      return Math.round(base + (255 - base) * shine);
    });
    return `rgb(${rgb.join()})`;
  }
  function paint(quads, project, unit, color, lit) {
    return quads.map(quad => {
      const points = quad.map(project);
      return lit
        ? { points, alpha: .72, color: shade(color, points, unit), edge: .25 }
        : { points, alpha: .34, color, edge: .5 };
    });
  }
  function slicingPlane(range, project, point) {
    const half = .8 * range, color = css('--section'), quads = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const points = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([m, n]) => project(point(-half + m * half / 4, -half + n * half / 4)));
      quads.push({ points, alpha: .12, color, edge: .16 });
    }
    return quads;
  }
  function fill(ctx, quads, plane = [], sections = []) {
    if (plane.length) {
      const [origin, p1, , p3] = plane[0].points;
      const a = p1.map((n, i) => n - origin[i]), b = p3.map((n, i) => n - origin[i]);
      let normal = unitVector([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
      if (normal[2] < 0) normal = normal.map(n => -n);
      const distance = point => {
        const d = point.reduce((sum, n, i) => sum + (n - origin[i]) * normal[i], 0);
        return Math.abs(d) < 1e-9 ? 0 : d;
      };
      const behind = [], ahead = [];
      // Split in projected 3D space so no patch straddles the slicing plane.
      for (const quad of quads) {
        const back = [], front = [];
        quad.points.forEach((point, i) => {
          const next = quad.points[(i + 1) % quad.points.length];
          const d = distance(point), nextD = distance(next);
          if (d <= 0) back.push(point);
          if (d >= 0) front.push(point);
          if ((d < 0 && nextD > 0) || (d > 0 && nextD < 0)) {
            const cut = point.map((n, j) => n + (next[j] - n) * d / (d - nextD));
            back.push(cut);
            front.push(cut);
          }
        });
        if (back.length >= 3) behind.push({ ...quad, points: back });
        if (front.length >= 3 && !quad.points.every(point => distance(point) === 0)) ahead.push({ ...quad, points: front });
      }
      fill(ctx, behind);
      fill(ctx, plane);
      for (const points of sections) stroke(ctx, points, plane[0].color, 3);
      fill(ctx, ahead);
      return;
    }
    for (const quad of quads) quad.depth = quad.points.reduce((sum, point) => sum + point[2], 0) / quad.points.length;
    quads.sort((a, b) => a.depth - b.depth);
    for (const quad of quads) {
      ctx.beginPath();
      quad.points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = quad.color;
      ctx.globalAlpha = quad.alpha;
      ctx.fill();
      ctx.globalAlpha = quad.edge;
      ctx.lineWidth = .6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  window.qcCanvas = {
    saddleNote, shapeCard, rangeCard, context, css, stroke, arrow, dot, watermark, redrawOnChange,
    bindRotation, projector, spaceAxes, sliceAxes, ease, mesh, paint, slicingPlane, fill
  };
})();
