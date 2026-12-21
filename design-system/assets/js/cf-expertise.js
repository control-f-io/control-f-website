// Control-F · Expertise. Adapted from the Blender web/index.html viewer.
// One transparent canvas and its projected floor serve all four tabs.
(() => {
'use strict';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const initial = {yaw:Math.PI/4, pitch:Math.PI/6, zoom:1, dx:0, dy:0, spin:0};

async function load(url) {
  const script = document.createElement('script');
  script.src = url;
  try {
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return decode(script.scene);
  } finally {
    script.remove();
  }
}

// Each payload contains evaluated triangles, one Blender signal row and two
// pairs of animated coverage maps. No scene images are used by the renderer.
async function decode(scene) {
  const {model} = scene;
  const raw = Uint8Array.fromBase64 ? Uint8Array.fromBase64(model.data) :
    Uint8Array.from(atob(model.data), c => c.charCodeAt(0));
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  const bytes = 36 * model.triangles;
  const vertices = new Int16Array(buffer, 0, bytes / 2);
  const signal = new Uint8Array(buffer, bytes, 3 * scene.frames);
  const maps = new Uint8Array(buffer, bytes + signal.length);
  const row = 4 * scene.size;
  if (maps.length !== row * scene.size * 19) throw Error('Incomplete reflection data');
  for (let j = 0; j < maps.length; j += row) {
    for (let k = j + 4; k < j + row; k++) maps[k] += maps[k - 4];
  }
  const facet = [];
  for (let i = 0; i < vertices.length; i += 6) {
    if ((vertices[i + 3] & 15) === 15) {
      facet.push([vertices[i]/32767, vertices[i+1]/32767, vertices[i+2]/32767]);
    }
  }
  delete model.data;
  return {scene, vertices, signal, maps, facet};
}

function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, `#version 300 es
precision highp float;
precision highp int;
${source}`);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const uniform = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i).name;
    uniform[name.split('[')[0]] = gl.getUniformLocation(p, name);
  }
  return {p, uniform};
}

// Store the visible part and its fill in a single integer. A highlighted
// pixel instead carries two 14-bit UV coordinates.
const meshVertex = `
layout(location=0) in vec3 position;
layout(location=1) in uint code;
layout(location=2) in vec2 tile;
uniform mat3 basis;
uniform vec4 fit;
uniform uvec3 rotorParts;
uniform vec3 pivot, axis;
uniform vec2 turn;
flat out uint part;
out vec2 uv;
void main() {
  uint id = code >> 4u;
  vec3 p = position;
  if ((id >= rotorParts.x && id <= rotorParts.y) || id == rotorParts.z) {
    // Rotate the blades and hub about the shaft before orbiting the camera.
    vec3 v = p - pivot;
    p = pivot + v*turn.x + cross(axis, v)*turn.y + axis*dot(axis, v)*(1.-turn.x);
  }
  p = basis * p;
  gl_Position = vec4(p.xy * fit.xy + fit.zw, -p.z * .5, 1.);
  part = code;
  uv = tile;
}`;

const meshFragment = `
flat in uint part;
in vec2 uv;
layout(location=0) out uint pixel;
void main() {
  pixel = part;
  if ((part & 15u) == 15u) {
    uvec2 q = uvec2(round(clamp(uv, 0., 1.) * 16383.));
    pixel = 0x80000000u | (q.x << 14u) | q.y;
  }
}`;

const screenVertex = `
layout(location=0) in vec2 position;
void main() {
  gl_Position = vec4(position, 0., 1.);
}`;

const paintFragment = `
uniform highp usampler2D surface;
uniform highp sampler2DArray fields;
uniform vec3 fills[16];
uniform vec3 signal;
uniform vec3 lime, cyan, grey;
uniform vec2 flow, lower, upper;
uniform float lineWeight;
out vec4 colour;

vec3 srgb(vec3 x) {
  return mix(x*12.92, 1.055*pow(x, vec3(1./2.4))-.055, step(.0031308, x));
}
vec3 network(vec2 uv) {
  // The same quintic lookup, moving fields, transmission and afterglow
  // as the three-ink Network material in the Blender project.
  vec2 p = uv*2.-1.;
  float size = float(textureSize(fields, 0).x);
  vec2 st = .5 + .5 * p * (.55 + .45*p*p*p*p) * ((size-1.)/size);
  vec2 t = floor(flow);
  vec2 a = mix(texture(fields, vec3(st, t.x)).rg, texture(fields, vec3(st, t.x+1.)).rg, fract(flow.x));
  vec2 b = mix(texture(fields, vec3(st, t.y)).ba, texture(fields, vec3(st, t.y+1.)).ba, fract(flow.y));
  vec2 mask = clamp((mix(a, b, signal.b) - lower) / (upper - lower), 0., 1.);
  vec3 power = vec3(1./2.2);
  vec3 glass = mix(pow(grey, power), pow(cyan, power), mask.x);
  vec3 base = pow(mix(glass, pow(lime, power), mask.y), vec3(2.2));
  float r = pow(distance(uv, vec2(.21, .35)), 2.7);
  vec3 edge = mix(cyan, base, clamp(2.1*r-.82, 0., 1.));
  vec3 core = mix(lime, edge, clamp(1.55*r-.04, 0., 1.));
  vec3 cool = mix(mix(base, grey, .06), cyan, .52*signal.g);
  return srgb(mix(cool, core, signal.r));
}

uint readAt(ivec2 p) {
  return texelFetch(surface, clamp(p, ivec2(0), textureSize(surface, 0)-1), 0).r;
}
uint part(uint data) { return data >= 0x80000000u ? 65535u : data >> 4u; }
vec4 paint(uint data, uint a, uint b, uint c, uint d) {
  uint id = part(data);
  bool line = id != part(a) || id != part(b) || id != part(c) || id != part(d);
  vec4 fill = vec4(0.);
  if (data >= 0x80000000u) {
    vec2 uv = vec2((data >> 14u) & 16383u, data & 16383u)/16383.;
    fill = vec4(network(uv), 1.);
  } else if (data > 0u) {
    fill = vec4(fills[int(data & 15u)], 1.);
  }
  return line ? mix(fill, vec4(.04,.04,.04,1.), lineWeight) : fill;
}
void main() {
  // Compare part IDs, not polygon boundaries, so there are no triangulation
  // lines. Resolve four samples per pixel, including along the silhouettes.
  ivec2 p = ivec2(gl_FragCoord.xy)*2;
  uint a = readAt(p), b = readAt(p+ivec2(1,0)), c = readAt(p+ivec2(0,1)), d = readAt(p+ivec2(1));
  colour = .25 * (
    paint(a,b,c,readAt(p+ivec2(-1,0)),readAt(p+ivec2(0,-1))) +
    paint(b,a,d,readAt(p+ivec2(2,0)),readAt(p+ivec2(1,-1))) +
    paint(c,a,d,readAt(p+ivec2(-1,1)),readAt(p+ivec2(0,2))) +
    paint(d,b,c,readAt(p+ivec2(2,1)),readAt(p+ivec2(1,2))));
}`;

function project(points, right, up) {
  let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
  for (const [x,y,z] of points) {
    const u = x*right[0] + y*right[1];
    const v = x*up[0] + y*up[1] + z*up[2];
    l = Math.min(l,u); r = Math.max(r,u); b = Math.min(b,v); t = Math.max(t,v);
  }
  return {l, r, b, t, w:r-l, h:t-b};
}

// Invert the viewer's camera on z=0. The plate spans two cells per axis;
// a half-cell phase puts each corner in the centre of a diamond. Paint the
// two families of lines across the stage, beyond the edges of the canvas.
function floorGrid(x, y, cellX, cellY, yaw, pitch) {
  const box = stage.getBoundingClientRect();
  const cx = x - (box.left+box.right)/2, cy = y - (box.top+box.bottom)/2;
  const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.sin(pitch);
  if (c <= .02 || !cellX || !cellY) {
    stage.style.backgroundImage = 'none';
    return;
  }
  function axis(s, t) {
    const step = 1/Math.hypot(s,t);
    if (step <= 4) return null;
    // CSS gradients measure from the top; WebGL measures from the bottom.
    // 50% is the stage centre, so only the projected origin's offset matters.
    const angle = Math.atan2(s,-t);
    const offset = ((s*cx+t*cy)%1 + .5)*step;
    const stop = d => `calc(50% + ${offset+d}px)`;
    const tFade = Math.min(1,(step-4)/8);
    // Keep both stops in legacy sRGB. Firefox shifts the repeats when
    // interpolating between transparent and the color-mix() ink token.
    const ink = `rgba(0,0,0,${.08*Math.min(1,(c-.02)/.08)*tFade*tFade*(3-2*tFade)})`;
    return `repeating-linear-gradient(${angle}rad, transparent ${stop(-1.3)},
      ${ink} ${stop(-.2)} ${stop(.2)}, transparent ${stop(1.3)} ${stop(step-1.3)})`;
  }
  const lines = [axis(b/cellX, a/(c*cellY)), axis(a/cellX, -b/(c*cellY))];
  stage.style.backgroundImage = lines.filter(Boolean).join(',') || 'none';
}

function posterFloor() {
  // The exported posters use the same hull. These are scene.cell and the
  // ground offset divided by the projected width of that hull at rest.
  const box = current.art.querySelector('img').getBoundingClientRect();
  const cell = box.width*.3543319;
  floorGrid(box.left+box.width/2, box.top+box.height/2+box.width*.122308,
            cell, cell, initial.yaw, initial.pitch);
}

function camera(asset, pose, w, h) {
  const {yaw, pitch, zoom} = pose;
  const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.sin(pitch), d = Math.cos(pitch);
  const right = [b,a,0], up = [-a*c,b*c,d];
  // The shared hull keeps all four platforms at the same scale.
  const bounds = project(asset.scene.hull, right, up);
  const cx = (bounds.l+bounds.r)/2, cy = (bounds.b+bounds.t)/2;
  let scale = .94 * Math.min(w/bounds.w, h/bounds.h);
  const rotor = asset.scene.model.rotor;
  let sweep;
  if (rotor) {
    // The exported hull contains the blades in their starting position only.
    const {l:x, b:y} = project([rotor.pivot], right, up);
    const r = rotor.radius;
    sweep = {l:x-r, r:x+r, b:y-r, t:y+r};
    scale = Math.min(scale, .49*w/(Math.abs(x-cx)+r), .49*h/(Math.abs(y-cy)+r));
  }
  scale *= zoom;
  // Keep the model in reach even if the pointer was over empty space or the
  // user switched between portrait and landscape while inspecting a detail.
  const extent = Math.max(0, .5 - .38/zoom) * scale;
  const mx = bounds.w*extent/w, my = bounds.h*extent/h;
  pose.dx = clamp(pose.dx, -mx, mx);
  pose.dy = clamp(pose.dy, -my, my);
  const tx = w*(.5+pose.dx) - cx*scale;
  const ty = h*(.5+pose.dy) - cy*scale;
  function patch(rect) {
    const left = Math.max(0, Math.floor(tx + rect.l*scale)-3);
    const bottom = Math.max(0, Math.floor(ty + rect.b*scale)-3);
    const width = Math.min(w, Math.ceil(tx + rect.r*scale)+3) - left;
    const height = Math.min(h, Math.ceil(ty + rect.t*scale)+3) - bottom;
    return width > 0 && height > 0 ? [left,bottom,width,height] : null;
  }
  // Resolve a drag on a visible rotor in the plane of its blades. A drag
  // elsewhere (or an edge-on view of the shaft) orbits the whole model.
  function grip(x, y) {
    if (!rotor) return null;
    const [ax, ay] = rotor.axis;
    const facing = a*ax-b*ay;
    if (facing*d < .2) return null;
    const centreX = tx + scale*(sweep.l+sweep.r)/2;
    const centreY = ty + scale*(sweep.b+sweep.t)/2;
    function local(px, py) {
      const u = (px-centreX)/facing;
      const v = (h-py-centreY-u*c*(b*ax+a*ay))/d;
      return {angle:Math.atan2(v,u), radius:Math.hypot(u,v)};
    }
    const start = local(x,y);
    if (start.radius > scale*rotor.radius) return null;
    const offset = pose.spin-start.angle;
    return (px,py) => offset + local(px,py).angle;
  }
  return {
    grip,
    tx, ty, cell:scale*asset.scene.cell,
    panel: c > 0 ? patch(project(asset.facet, right, up)) : null,
    rotor: sweep && patch(sweep),
    basis: [b,-a*c,a*d, a,b*c,-b*d, 0,d,c],
    fit: [2*scale/w, 2*scale/h, 2*tx/w-1, 2*ty/h-1]
  };
}

function renderer(gl) {
  const canvas = gl.canvas;
  const mesh = program(gl, meshVertex, meshFragment);
  const screen = program(gl, screenVertex, paintFragment);
  const u = screen.uniform;
  const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const depth = gl.createRenderbuffer();
  const buffer = gl.createFramebuffer();
  const surface = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, surface);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, surface, 0);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const geometry = gl.createVertexArray();
  const positions = gl.createBuffer();
  gl.bindVertexArray(geometry);
  gl.bindBuffer(gl.ARRAY_BUFFER, positions);
  for (let k = 0; k < 3; k++) gl.enableVertexAttribArray(k);
  gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0);
  gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 12, 6);
  gl.vertexAttribPointer(2, 2, gl.SHORT, true, 12, 8);
  const triangle = gl.createVertexArray();
  gl.bindVertexArray(triangle);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(screen.p);
  gl.uniform1i(u.surface, 0);
  gl.uniform1i(u.fields, 1);
  const empty = new Uint32Array(4);
  let asset, projection, allocated = false;

  function select(next) {
    asset = next;
    const {scene, vertices, maps} = asset;
    const {size, model:{rotor}} = scene;
    gl.bindBuffer(gl.ARRAY_BUFFER, positions);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, size, size, 19, 0, gl.RGBA, gl.UNSIGNED_BYTE, maps);
    gl.useProgram(mesh.p);
    gl.uniform3uiv(mesh.uniform.rotorParts, rotor ? rotor.parts : [0,0,0]);
    if (rotor) {
      gl.uniform3fv(mesh.uniform.pivot, rotor.pivot);
      gl.uniform3fv(mesh.uniform.axis, rotor.axis);
    }
    gl.useProgram(screen.p);
    gl.uniform3fv(u.fills, scene.colours.flat().map(n => n/255));
    for (const [name, rgb] of Object.entries(scene.inks)) gl.uniform3fv(u[name.toLowerCase()], rgb);
    gl.uniform2f(u.lower, scene.ranges.Cyan[0], scene.ranges.Lime[0]);
    gl.uniform2f(u.upper, scene.ranges.Cyan[1], scene.ranges.Lime[1]);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // Bound the colour + depth buffers even on a large Retina display.
    const ratio = Math.min(Math.max(1, devicePixelRatio), 2, limit/(2*Math.max(box.width, box.height)),
                           Math.sqrt(12000000 / (4*box.width*box.height)));
    const w = Math.max(1, Math.floor(box.width*ratio)), h = Math.max(1, Math.floor(box.height*ratio));
    if (canvas.width !== w || canvas.height !== h || !allocated) {
      canvas.width = w;
      canvas.height = h;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, surface);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32UI, w*2, h*2, 0, gl.RED_INTEGER, gl.UNSIGNED_INT, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w*2, h*2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('WebGL could not allocate the illustration buffer');
      allocated = true;
    }
    gl.useProgram(screen.p);
    gl.uniform1f(u.lineWeight, Math.min(.95, ratio*.48));
  }

  function draw(frame, pose, dirty) {
    const {scene, signal} = asset;
    const {width:w, height:h} = canvas;
    const phase = frame*2*Math.PI/scene.frames;
    if (dirty) {
      projection = camera(asset, pose, w, h);
      const {tx, ty, cell} = projection;
      const rect = canvas.getBoundingClientRect();
      const sx = rect.width/w, sy = rect.height/h;
      floorGrid(rect.left+tx*sx, rect.bottom-ty*sy, cell*sx, cell*sy, pose.yaw, pose.pitch);
    }
    const full = dirty && [0,0,w,h];
    const area = full || projection.rotor;
    gl.enable(gl.SCISSOR_TEST);
    if (area) {
      // Re-test depth against the housing and tower throughout the entire
      // swept disc, including pixels vacated by a blade since the last frame.
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.viewport(0, 0, w*2, h*2);
      gl.scissor(...area.map(n => n*2));
      gl.clearBufferuiv(gl.COLOR, 0, empty);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(mesh.p);
      gl.bindVertexArray(geometry);
      gl.uniformMatrix3fv(mesh.uniform.basis, false, projection.basis);
      gl.uniform4fv(mesh.uniform.fit, projection.fit);
      if (scene.model.rotor) {
        const angle = pose.spin - phase * scene.model.rotor.turns;
        gl.uniform2f(mesh.uniform.turn, Math.cos(angle), Math.sin(angle));
      }
      gl.drawArrays(gl.TRIANGLES, 0, scene.model.triangles*3);
      gl.bindVertexArray(triangle);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
    }
    gl.useProgram(screen.p);
    const a = 9+7*Math.sin(2*phase), b = 2*Math.sin(3*phase);
    gl.uniform2f(u.flow, a+b, a-b);
    const i = 3*frame;
    gl.uniform3f(u.signal, signal[i]/255, signal[i+1]/255, signal[i+2]/255);
    // With a stationary camera only the rotor and lit face need repainting.
    if (area) {
      gl.scissor(...area);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!dirty && projection.panel) {
      gl.scissor(...projection.panel);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  return {select, resize, draw};
}

const stage = document.querySelector('.v2-iso-stage');
if (!stage) return;
const views = Array.from(stage.querySelectorAll('.v2-iso-tab'), tab => {
  const panel = document.getElementById(tab.getAttribute('aria-controls'));
  return {tab, panel, art:panel.querySelector('.v2-iso-art')};
});
const canvas = document.createElement('canvas');
canvas.tabIndex = 0;
canvas.setAttribute('role', 'group');
canvas.setAttribute('aria-describedby', 'model-help');
const motion = matchMedia('screen and (prefers-reduced-motion: no-preference)');
const pose = {...initial};
let current = views[0], auto = true, timer, paused = false, drag;
let gl, gpu, unavailable = !window.DecompressionStream || !window.ResizeObserver;
let raf = 0, last = null, elapsed = 0, previous = -1, dirty = true, resize = true;
let entryYaw = 0;

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  last = null;
  drag = null;
}

function invalidate() {
  dirty = true;
  if (!raf && canvas.isConnected && current.visible && !document.hidden) {
    raf = requestAnimationFrame(paint);
  }
}

function paint(now) {
  raf = 0;
  const {fps, frames} = current.asset.scene;
  if (last !== null) elapsed += now-last;
  const frame = Math.floor(elapsed*fps/1000) % frames;
  if (entryYaw) {
    // Start the move on the first rendered frame, even on a cold download.
    // Ease to the exact isometric pose, using the same camera for the floor.
    const t = Math.min(1, elapsed/900);
    pose.yaw = initial.yaw + entryYaw * (1-t)**3 * (1+3*t);
    dirty = true;
    if (t === 1) entryYaw = 0;
  }
  try {
    if (resize) {
      gpu.resize();
      resize = false;
    }
    if (dirty || frame !== previous) {
      gpu.draw(frame, pose, dirty);
      dirty = false;
      previous = frame;
    }
  } catch (error) {
    fallback(error);
    return;
  }
  if (paused || drag?.spin) {
    last = null;
  } else {
    last = now;
    raf = requestAnimationFrame(paint);
  }
}

function fallback(error) {
  stop();
  canvas.remove();
  posterFloor();
  unavailable = true;
  console.warn('Using the Expertise stills:', error);
}

function sync() {
  clearTimeout(timer);
  if (!current.visible || document.hidden || !motion.matches) {
    stop();
    if (!motion.matches) {
      canvas.remove();
      if (entryYaw) reset();
      posterFloor();
    }
    return;
  }
  if (auto) timer = setTimeout(() => select((views.indexOf(current)+1) % views.length), 8400);
  if (unavailable || current.failed) return;
  try {
    gl ??= canvas.getContext('webgl2', {alpha:true, depth:false, antialias:false,
      premultipliedAlpha:true, preserveDrawingBuffer:true, powerPreference:'low-power'});
    if (!gl) { unavailable = true; return; }
    if (gl.isContextLost()) return;
    const view = current;
    if (!view.asset) {
      // One request per tab, even if a visitor switches away and back before
      // decompression finishes. A late response never replaces another tab.
      view.pending ??= load(view.art.dataset.src).then(asset => {
        view.asset = asset;
        if (view === current) sync();
      }, () => { view.failed = true; });
      return;
    }
    gpu ??= renderer(gl);
    if (!canvas.isConnected) {
      gpu.select(view.asset);
      canvas.setAttribute('aria-labelledby', view.tab.id);
      view.art.prepend(canvas);
      resize = true;
    }
    invalidate();
  } catch (error) {
    fallback(error);
  }
}

function select(index) {
  if (current === views[index]) return;
  stop();
  canvas.remove();
  // Only a deliberate change of tab gets the small 2.5° camera turn.
  entryYaw = !auto && !paused && motion.matches
    ? Math.sign(index-views.indexOf(current)) * Math.PI/72 : 0;
  current = views[index];
  elapsed = 0;
  Object.assign(pose, initial);
  for (const {tab, panel} of views) {
    const selected = tab === current.tab;
    tab.classList.toggle('is-active', selected);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panel.classList.toggle('is-active', selected);
  }
  posterFloor();
  sync();
}

// Keep the existing slideshow until the reader chooses a field or starts
// inspecting a model. Never switch out a focused tab or a canvas mid-drag.
function takeControl() {
  auto = false;
  clearTimeout(timer);
}
// A search result can point inside a normally hidden panel. Keep that
// field in view while the reader is looking at the matching passage.
function showLinkedField() {
  const id = location.hash.slice(1).split(':~:')[0];
  const index = views.findIndex(view => view.panel.id === id);
  if (index < 0) return;
  select(index);
  takeControl();
}
showLinkedField();
window.addEventListener('hashchange', showLinkedField);
stage.addEventListener('focusin', takeControl);
stage.addEventListener('pointerdown', takeControl);
views.forEach(({tab}, i) => {
  tab.addEventListener('click', () => { takeControl(); select(i); });
  tab.addEventListener('keydown', e => {
    const next = {ArrowLeft:(i+views.length-1)%views.length, ArrowRight:(i+1)%views.length,
                  Home:0, End:views.length-1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    takeControl();
    select(next);
    current.tab.focus();
  });
});

function reset() {
  entryYaw = 0;
  Object.assign(pose, initial);
  invalidate();
}
function orbit(dx, dy) {
  entryYaw = 0;
  pose.yaw -= dx;
  pose.pitch = clamp(pose.pitch+dy, -Math.PI/2, Math.PI/2);
  invalidate();
}
function zoom(factor, u = 0, v = 0) {
  entryYaw = 0;
  const z = clamp(pose.zoom*factor, .65, 6);
  pose.dx = z <= 1 ? 0 : u+(pose.dx-u)*z/pose.zoom;
  pose.dy = z <= 1 ? 0 : v+(pose.dy-v)*z/pose.zoom;
  pose.zoom = z;
  invalidate();
}
// The exposed floor around the canvas is part of the same view. Leave the
// copy card available for selecting text and the page for vertical scrolling.
const body = stage.querySelector('.v2-iso-body');
body.addEventListener('pointerdown', e => {
  if (!canvas.isConnected || e.target.closest('.v2-iso-card') || e.button !== 0 || !e.isPrimary || drag) return;
  entryYaw = 0;
  const box = canvas.getBoundingClientRect();
  const spin = !e.shiftKey && camera(current.asset, pose, box.width, box.height)
    .grip(e.clientX-box.left, e.clientY-box.top);
  drag = {id:e.pointerId, box, x:e.clientX, y:e.clientY, pan:e.shiftKey, spin};
  canvas.setPointerCapture(e.pointerId);
  if (spin) last = null;
});
canvas.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const {box, spin} = drag;
  const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (spin) {
    pose.spin = spin(e.clientX-box.left, e.clientY-box.top);
    invalidate();
  } else if (drag.pan) {
    pose.dx += dx/box.width;
    pose.dy -= dy/box.height;
    invalidate();
  } else {
    const speed = Math.PI / Math.max(155, box.height*1.12);
    orbit(dx*speed, dy*speed);
  }
});
function release(e) {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  invalidate();
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, release);
}
body.addEventListener('dblclick', e => {
  if (canvas.isConnected && !e.target.closest('.v2-iso-card')) reset();
});
canvas.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  takeControl();
  const box = canvas.getBoundingClientRect();
  const delta = e.deltaY * (e.deltaMode ? 16 : 1);
  zoom(Math.exp(-clamp(delta,-200,200)*.002), (e.clientX-box.left)/box.width-.5, .5-(e.clientY-box.top)/box.height);
}, {passive:false});
canvas.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  switch (e.key.toLowerCase()) {
    case 'arrowleft': orbit(-.12,0); break;
    case 'arrowright': orbit(.12,0); break;
    case 'arrowup': orbit(0,.12); break;
    case 'arrowdown': orbit(0,-.12); break;
    case '=': case '+': zoom(1.18); break;
    case '-': zoom(1/1.18); break;
    case 'r': reset(); break;
    case ' ':
      if (!e.repeat) { paused = !paused; invalidate(); }
      break;
    default: return;
  }
  e.preventDefault();
});

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  stop();
  canvas.remove();
  posterFloor();
  gpu = null;
});
canvas.addEventListener('webglcontextrestored', () => {
  unavailable = false;
  sync();
});
motion.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);
function resized() {
  resize = true;
  if (canvas.isConnected) invalidate();
  else posterFloor();
}
posterFloor();
if (window.ResizeObserver) {
  const observer = new ResizeObserver(resized);
  observer.observe(stage);
  observer.observe(canvas);
  observer.observe(views[0].art);
}
window.addEventListener('resize', resized);
if (window.IntersectionObserver) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const view = views.find(v => v.art === entry.target);
      // Ignore a sliver of empty canvas at the fold on tall screens.
      view.visible = entry.isIntersecting && entry.intersectionRatio >= .1;
    }
    sync();
  }, {threshold:.1});
  for (const {art} of views) observer.observe(art);
}
})();
