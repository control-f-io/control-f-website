// Diamond Network, adapted from network-procedural.html. The square artwork
// uses a 40 × 80 isometric grid. Each cycle has 480 samples at 30 fps.
const W = 40,
  H = 80;

// The source's model and geometry records share one gzip stream. Each record
// starts with its byte length; some payloads are not aligned for Float32Array.
function sceneData(buffer) {
  const view = new DataView(buffer);
  let pos = 0;
  function read(Type) {
    const n = view.getUint32(pos, true);
    pos += 4 + n;
    return new Type(buffer.slice(pos - n, pos));
  }
  const phase = read(Int16Array),
    wave = read(Uint8Array),
    active = read(Int16Array),
    delta = read(Uint8Array);
  const scores = read(Int8Array),
    scale = read(Float32Array),
    modes = read(Int8Array);
  const faces = read(Int16Array),
    routes = read(Int16Array);
  // Integrate the second differences for the two lighting channels.
  const signals = new Uint8Array(phase.length * 480 * 4);
  let offset = 0;
  for (let c = 0; c < 2; c++)
    for (const id of active) {
      let value = 0,
        d = 0;
      for (let t = 0; t < 480; t++) {
        d += delta[offset++];
        value += d;
        signals[(id * 480 + t) * 4 + c] = value;
      }
    }
  const nf = faces.length / 11,
    np = routes.length / 7;
  const dynamic = new Float32Array(nf * 4 * 48),
    strips = new Float32Array(Math.max(128, np) * 12),
    tiles = [];
  for (let i = 0; i < nf; i++) {
    const bits = faces[8 * nf + i],
      id = faces[10 * nf + i],
      points = [];
    let x = 0,
      y = 0,
      area = 0;
    for (let j = 0; j < 4; j++) {
      const u = faces[2 * j * nf + i] / 18000,
        v = faces[(2 * j + 1) * nf + i] / 18000;
      dynamic.set([u, v, (bits >> (2 * j)) & 1, (bits >> (2 * j + 1)) & 1], (i * 4 + j) * 48);
      const p = { x: ((u + 1) * W) / 2, y: ((1 - v) * H) / 2 };
      if (j === 3 && p.x === points[2].x && p.y === points[2].y) continue;
      points.push(p);
      x += p.x;
      y += p.y;
    }
    x /= points.length;
    y /= points.length;
    const panel = (tiles[id] ??= { faces: [], outlines: [], x: 0, y: 0, w: 0 });
    panel.faces.push(i);
    panel.x += x;
    panel.y += y;
    panel.outlines.push(
      points.map((a, j) => {
        const b = points[(j + 1) % points.length],
          nx = a.y - b.y,
          ny = b.x - a.x;
        const sign = Math.sign((x - a.x) * nx + (y - a.y) * ny);
        area += a.x * b.y - b.x * a.y;
        return { x: a.x, y: a.y, nx: nx * sign, ny: ny * sign };
      }),
    );
    panel.w += Math.abs(area) / 2;
  }
  for (const p of tiles) {
    p.x /= p.faces.length;
    p.y /= p.faces.length;
    p.w = Math.sqrt(p.w) * Math.SQRT1_2;
  }
  for (let i = 0; i < np; i++) {
    const ax = routes[i] / 18000,
      ay = routes[i + np] / 18000,
      bx = routes[i + 3 * np] / 18000,
      by = routes[i + 4 * np] / 18000;
    const a = routes[i + 2 * np] / 48,
      b = routes[i + 5 * np] / 48;
    const s = (routes[i + 6 * np] ? 0.0016 : 0.001) / Math.max(1e-8, Math.hypot(bx - ax, by - ay));
    const dx = (ay - by) * s,
      dy = (bx - ax) * s;
    strips.set(
      [ax - dx, ay - dy, a, bx - dx, by - dy, b, bx + dx, by + dy, b, ax + dx, ay + dy, a],
      i * 12,
    );
  }
  return { faces, faceCount: nf, tiles, dynamic, strips, signals, phase, wave, scores, scale, modes };
}

// Each face and each signal path is a quad drawn as two triangles.
function mesh(gl, vertices, widths, vertex, fragment, dynamic = false) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(
      shader,
      `#version 300 es
precision highp float;
uniform float tick;
${source}`,
    );
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  const stride = widths.reduce((a, b) => a + b);
  let offset = 0;
  widths.forEach((width, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, width, gl.FLOAT, false, stride * 4, offset);
    offset += width * 4;
  });
  const indices = [];
  for (let i = 0; i < vertices.length / stride; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.useProgram(program);
  const clock = gl.getUniformLocation(program, 'tick');
  return (t, strips) => {
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform1f(clock, t);
    if (dynamic) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
    }
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    if (strips?.length) {
      gl.uniform1f(clock, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let i = 0; i < strips.length; i += vertices.length) {
        const batch = new Float32Array(strips.slice(i, i + vertices.length));
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch);
        gl.drawElements(gl.TRIANGLES, batch.length / 2, gl.UNSIGNED_SHORT, 0);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
    }
  };
}

const display = `
out vec4 color;
vec3 srgb(vec3 x) {
return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));
}`;

// Rebuild the two lighting layers once. Each frame blends 14 RGB coefficients
// per face; the fragment shader evaluates the gradient across the panel.
function material(
  gl,
  { faces, faceCount: nf, dynamic, strips, signals, phase, wave, scores, scale, modes },
) {
  const rank = scale.length - 1,
    nm = phase.length;
  const signed = (x) => (x * Math.abs(x)) / (127 * 127);
  const weights = new Float32Array(2 * nm * 210);
  for (let m = 0; m <= rank; m++) {
    const basis = Float32Array.from(modes.subarray(m * 210, (m + 1) * 210), (x) => signed(x) * scale[m]);
    for (let i = 0; i < 2 * nm; i++) {
      const w = m === 0 ? 1 : signed(scores[(m - 1) * 2 * nm + i]);
      for (let j = 0; j < 210; j++) weights[i * 210 + j] += w * basis[j];
    }
  }
  const colors = new Float32Array(nm * 2 * 42);
  function shade(t, live) {
    const angle = (t * Math.PI) / 240;
    for (let layer = 0; layer < 2; layer++) {
      const a = (7 * Math.sin(2 * angle) + (layer ? -2 : 2) * Math.sin(3 * angle)) / 9;
      const b = 2 * a * a - 1,
        c = 2 * a * b - a,
        d = 2 * a * c - b;
      for (let i = layer * nm; i < (layer + 1) * nm; i++) {
        for (let j = 0; j < 42; j++) {
          const k = 210 * i + j;
          colors[42 * i + j] =
            weights[k] +
            a * weights[k + 42] +
            b * weights[k + 84] +
            c * weights[k + 126] +
            d * weights[k + 168];
        }
      }
    }
    for (let i = 0; i < nf; i++) {
      const m = faces[9 * nf + i],
        k = (m * 480 + t) * 4;
      const mix = wave[(t + 480 - phase[m]) % 480] / 255,
        base = i * 192;
      dynamic[base + 4] = Math.max(signals[k], live[2 * i]) / 255;
      dynamic[base + 5] = Math.max(signals[k + 1], live[2 * i + 1]) / 255;
      for (let j = 0; j < 42; j++) {
        dynamic[base + 6 + j] = ((1 - mix) * colors[42 * m + j] + mix * colors[42 * (m + nm) + j]) / 255;
      }
      for (let v = 1; v < 4; v++) dynamic.copyWithin(base + 48 * v + 4, base + 4, base + 48);
    }
  }
  const fields = Array.from({ length: 14 }, (_, i) => i);
  const field = mesh(
    gl,
    dynamic,
    [4, 2, ...fields.map(() => 3)],
    `
layout(location=0) in vec4 point;
layout(location=1) in vec2 light;
${fields.map((i) => `layout(location=${i + 2}) in vec3 c${i};`).join('\n')}
centroid out vec4 surface;
flat out vec3 coeff[14];
void main() {
gl_Position=vec4(point.xy,0.,1.);
surface=vec4(point.zw,light);
${fields.map((i) => `coeff[${i}]=c${i};`).join('\n')}
}`,
    display +
      `
centroid in vec4 surface;
flat in vec3 coeff[14];
void main() {
vec2 uv=clamp(surface.xy,0.,1.),state=surface.zw;
float x=uv.x*2.-1.,y=uv.y*2.-1.;
vec3 gradient=coeff[0]*1.+coeff[1]*x+coeff[2]*y+coeff[3]*x*y+coeff[4]*x*x+coeff[5]*y*y+coeff[6]*x*x*y+coeff[7]*x*y*y+coeff[8]*x*x*x+coeff[9]*y*y*y+coeff[10]*exp(12.*(x-1.))+coeff[11]*exp(12.*(-x-1.))+coeff[12]*exp(12.*(y-1.))+coeff[13]*exp(12.*(-y-1.));
vec3 base=pow(clamp(gradient,0.,1.),vec3(2.2));
float r=pow(distance(uv,vec2(.21,.35)),2.7);
vec3 edge=mix(vec3(.55834,.83077,.760525),base,clamp(2.1*r-.82,0.,1.));
vec3 core=mix(vec3(.752942,1.,0.),edge,clamp(1.55*r-.04,0.,1.));
vec3 cool=mix(.75*base,vec3(.168269,.434154,.760525),.52*state.g);
color=vec4(srgb(mix(cool,core,state.r)),1.);
}`,
    true,
  );
  const paths = mesh(
    gl,
    strips,
    [2, 1],
    `
layout(location=0) in vec2 position;
layout(location=1) in float arrival;
out float time;
void main() { gl_Position=vec4(position,0.,1.); time=arrival; }`,
    display +
      `
in float time;
void main() {
float age=mod(tick-time+960.,480.);
if(age>=18.) discard;
vec3 packet=mix(vec3(.752942,1.,0.),vec3(1.),max(0.,1.-.4*age));
color=vec4(srgb(packet),1.-age/18.);
}`,
  );
  return { field, paths, shade };
}

// Hover lights a panel. A drag sends a pulse along the crossed panels and
// branches out to nearby receivers, continuing briefly after release.
function interactiveTraces(canvas, { tiles, faceCount, signals }) {
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function receiver(p) {
    return (
      tiles.find((t) => crossing(p, p, t) !== null) ||
      tiles.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b))
    );
  }
  const pulses = [
    [1, 233, 55],
    [2, 271, 56],
    [2, 37, 57],
    [1, 327, 58],
    [14, 372, 59],
    [3, 251, 61],
    [4, 176, 62],
    [9, 386, 63],
    [10, 67, 64],
  ].map(([row, start, length]) =>
    signals.subarray((480 * row + start) * 4, (480 * row + start + length) * 4),
  );
  const live = new Uint8Array(faceCount * 2);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  let hits = [],
    lines = [],
    active;
  const traces = new Set();
  function hit(tile, arrival, amp = 1) {
    const pulse = { tile, arrival, amp, pulse: pick(pulses) };
    hits.push(pulse);
    return pulse;
  }
  function send(a, b, start, end, width = 0.0016) {
    const u = (b.x - a.x) / 2,
      v = (b.y - a.y) / 2;
    const corners = [
      { x: a.x + u + v, y: a.y + u + v },
      { x: a.x + u - v, y: a.y - u + v },
    ];
    const c = pick(corners.filter((p) => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H)) || corners[0];
    const mid = start + ((end - start) * Math.abs(c.x - a.x)) / (Math.abs(u + v) + Math.abs(u - v));
    if (c.x !== a.x) lines.push({ a, b: c, start, end: mid, width });
    if (c.x !== b.x) lines.push({ a: c, b, start: mid, end, width });
  }
  function relay(tile, arrival, start = arrival + 3) {
    hit(tile, arrival);
    const nearby = tiles.filter(
      (t) =>
        t !== tile &&
        t.w <= 2.00001 &&
        t.x > 0 &&
        t.x < W &&
        t.y > 0 &&
        t.y < H &&
        distance(tile, t) < tile.w + 6,
    );
    if (!nearby.length) {
      branch(tile, 1, 1, start, 1);
      branch(tile, 1, 1, start, -1);
    }
    const count = Math.min(nearby.length, 2 + Math.floor(Math.random() * 4));
    for (let i = 0; i < count; i++) {
      const t = pick(nearby);
      nearby.splice(nearby.indexOf(t), 1);
      const when = arrival + Math.round(6 + distance(t, tile) * 1.3) + 2 * i;
      if (i === 0 || (i === 1 && tile.w >= 4)) send(tile, t, start, when, 0.001);
      hit(t, when, i < 2 ? 0.75 + Math.random() * 0.25 : 0.32 + Math.random() * 0.36);
    }
  }
  let activeFrame = 0;
  function crossing(a, b, t) {
    let first = null;
    for (const outline of t.outlines) {
      let lo = 0,
        hi = 1;
      for (const e of outline) {
        const offset = (a.x - e.x) * e.nx + (a.y - e.y) * e.ny;
        const delta = (b.x - a.x) * e.nx + (b.y - a.y) * e.ny;
        if (Math.abs(delta) < 1e-8) {
          if (offset < -0.00001) {
            hi = -1;
            break;
          }
        } else if (delta > 0) lo = Math.max(lo, -offset / delta);
        else hi = Math.min(hi, -offset / delta);
        if (hi <= lo) break;
      }
      if (hi - lo > 1e-7 && (first === null || lo < first)) first = lo;
    }
    return first;
  }
  function branch(tile, vx, vy, start, side) {
    const norm = Math.max(Math.abs(vy), 2 * Math.abs(vx));
    const ux = (-side * vy) / norm,
      uy = (side * 2 * vx) / norm;
    let a = tile,
      time = start,
      lastHit = tile;
    const sx = Math.sign(ux) || side,
      sy = Math.sign(uy) || side;
    for (let i = 1; i <= Math.max(W, H) + 2; i++) {
      const dx = Math.abs(ux) === 1 ? sx : tile.x + i * ux >= a.x ? 1 : -1;
      const dy = Math.abs(uy) === 1 ? sy : tile.y + i * uy >= a.y ? 1 : -1;
      const b = { x: a.x + dx, y: a.y + dy };
      const end = time + 2;
      if (
        Math.max(a.x, b.x) > 0 &&
        Math.min(a.x, b.x) < W &&
        Math.max(a.y, b.y) > 0 &&
        Math.min(a.y, b.y) < H
      ) {
        lines.push({ a, b, start: time, end, width: 0.001 });
        if (i % 7 === 0) {
          const target = receiver(b);
          if (target !== lastHit && target !== tile) hit(target, end, 0.75 + 0.25 * Math.random());
          lastHit = target;
        }
      }
      if ((b.x <= 0 && ux < 0) || (b.x >= W && ux > 0) || (b.y <= 0 && uy < 0) || (b.y >= H && uy > 0))
        break;
      a = b;
      time = end;
    }
  }
  const activationChance = 0.5;
  function sweep(s, p, vx, vy) {
    const crossed = [];
    for (const t of tiles) {
      if (s.seen.has(t)) continue;
      const at = crossing(s.pointer, p, t);
      if (at === null) continue;
      s.seen.add(t);
      if (Math.random() < activationChance) crossed.push({ t, at });
    }
    crossed.sort((a, b) => a.at - b.at);
    for (const { t } of crossed) {
      const arrival = activeFrame + 6;
      if (t !== s.head) send(s.head, t, activeFrame, arrival);
      hit(t, arrival);
      for (const side of [-1, 1]) branch(t, vx, vy, arrival + 3, side);
      s.head = t;
      s.arrival = arrival;
    }
  }
  function position(e) {
    const box = canvas.getBoundingClientRect();
    // Invert the centred square viewport used for the cover crop.
    const side = Math.max(box.width, box.height);
    return {
      x: W * (0.5 + (e.clientX - box.left - box.width / 2) / side),
      y: H * (0.5 + (e.clientY - box.top - box.height / 2) / side),
    };
  }
  let hover, visited;
  function leave() {
    hover = visited = null;
  }
  function light(e) {
    if (active || e.pointerType === 'touch' || e.buttons) return;
    const p = position(e);
    if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) return leave();
    const tile = receiver(p);
    if (visited === tile) return;
    visited = tile;
    hover = Math.random() < activationChance ? hit(tile, activeFrame + 5) : null;
  }
  canvas.onpointerenter = light;
  canvas.onpointerleave = leave;
  function drag(e) {
    const s = active;
    if (!s) return light(e);
    if (s.id !== e.pointerId) return;
    const p = position(e),
      now = performance.now();
    const dx = p.x - s.pointer.x,
      dy = ((p.y - s.pointer.y) * 40) / H;
    if (Math.hypot(dx, dy) < 0.015) return;
    const dt = Math.max(0.004, (now - s.moved) / 1000);
    const blend = s.speed ? 1 - Math.exp(-dt * 30) : 1;
    const vx = s.vx * (1 - blend) + (blend * dx) / dt,
      vy = s.vy * (1 - blend) + (blend * dy) / dt;
    if (s.speed > 0) {
      const turn = Math.atan2(s.vx * vy - s.vy * vx, s.vx * vx + s.vy * vy);
      s.spin = 0.7 * s.spin + 0.3 * Math.max(-6, Math.min(6, turn / dt));
    }
    sweep(s, p, vx || vy ? vx : dx, vx || vy ? vy : dy);
    Object.assign(s, { vx, vy, speed: Math.hypot(vx, vy), pointer: p, moved: now });
  }
  canvas.onpointerdown = (e) => {
    if (active || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const pointer = position(e),
      head = receiver(pointer);
    leave();
    relay(head, activeFrame + 5, activeFrame);
    active = {
      id: e.pointerId,
      head,
      pointer,
      moved: performance.now(),
      vx: 0,
      vy: 0,
      spin: 0,
      speed: 0,
      arrival: activeFrame + 5,
      seen: new Set(),
    };
  };
  canvas.onpointermove = drag;
  function release(e) {
    if (!active || e.pointerId !== active.id) return;
    // A vertical touch scroll cancels the gesture. Do not launch a trace from it.
    if (e.type !== 'pointerup') return cancel();
    drag(e);
    const s = active;
    active = null;
    light(e);
    traces.add(s);
    s.last = performance.now();
    const recent = Math.exp(-Math.max(0, s.last - s.moved - 70) / 180);
    s.angle = s.speed ? Math.atan2(s.vy, s.vx) : -0.463648;
    s.spin *= recent;
    s.speed = Math.max(12, Math.min(125, s.speed * recent));
    s.aim = { ...s.pointer };
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;
  function cancel() {
    active = null;
    leave();
  }
  function coast(s, now) {
    const dt = Math.min(0.08, Math.max(0, (now - s.last) / 1000));
    s.last = now;
    s.angle += s.spin * dt;
    s.spin *= Math.exp(-5 * dt);
    s.speed += (9 - s.speed) * (1 - Math.exp(-0.32 * dt));
    s.aim.x += s.speed * dt * Math.cos(s.angle);
    s.aim.y += ((s.speed * dt * H) / 40) * Math.sin(s.angle);
  }
  function update(frame, now) {
    activeFrame = frame;
    if (hover) hover.arrival = Math.max(hover.arrival, frame - 3);
    for (const s of traces) {
      coast(s, now);
      if (frame < s.arrival + 4) continue;
      const p = s.aim;
      const d = distance(s.head, p);
      const outside = p.x < 0 || p.y < 0 || p.x > W || p.y > H;
      const f = Math.min(1, 10 / Math.max(0.001, d));
      const target = { x: s.head.x + (p.x - s.head.x) * f, y: s.head.y + (p.y - s.head.y) * f };
      let exit = target.x < 0 || target.x > W || target.y < 0 || target.y > H;
      let next = exit ? target : receiver(target);
      if (next === s.head && outside) {
        next = p;
        exit = true;
      }
      if (next === s.head || (!outside && d < 4 && now - s.moved < 90)) continue;
      const duration = Math.round(8 + distance(s.head, next) * 0.72);
      s.arrival = frame + duration;
      send(s.head, next, frame, s.arrival);
      if (exit) {
        traces.delete(s);
        continue;
      }
      relay(next, s.arrival);
      s.head = next;
    }
    live.fill(0);
    hits = hits.filter(({ tile, arrival, amp, pulse }) => {
      const k = (frame - arrival + 6) * 4;
      if (k >= pulse.length) return false;
      if (k >= 0)
        for (const face of tile.faces)
          for (let j = 0; j < 2; j++) {
            const index = face * 2 + j;
            live[index] = Math.max(live[index], Math.round(pulse[k + j] * amp));
          }
      return true;
    });
    lines = lines.filter((line) => frame - line.end < 18);
    const strips = [];
    for (const { a, b, start, end, width } of lines) {
      if (start > frame) continue;
      const ax = (a.x * 2) / W - 1,
        ay = 1 - (a.y * 2) / H,
        bx = (b.x * 2) / W - 1,
        by = 1 - (b.y * 2) / H;
      const scale = width / Math.hypot(bx - ax, by - ay);
      const nx = (ay - by) * scale,
        ny = (bx - ax) * scale;
      strips.push(
        ax - nx,
        ay - ny,
        start - frame,
        bx - nx,
        by - ny,
        end - frame,
        bx + nx,
        by + ny,
        end - frame,
        ax + nx,
        ay + ny,
        start - frame,
      );
    }
    return { strips, live };
  }
  return { update, cancel };
}

export function createNetwork(gl, buffer) {
  const scene = sceneData(buffer);
  const { field, paths, shade } = material(gl, scene);
  const traces = interactiveTraces(gl.canvas, scene);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function draw(frame, now) {
    const t = frame % 480;
    const { strips, live } = traces.update(frame, now);
    shade(t, live);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    field(t);
    gl.enable(gl.BLEND);
    paths(t, strips);
  }
  return { draw, cancelPointer: traces.cancel };
}
