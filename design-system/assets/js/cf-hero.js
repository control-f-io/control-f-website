// The poster is always underneath. Only a visible hero with motion enabled
// needs the renderer, its compressed scene, or a WebGL context.
(function mount(hero) {
  'use strict';
  if (!hero || !window.IntersectionObserver || !window.ResizeObserver || !window.DecompressionStream) return;

  async function scene(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Network scene: HTTP ${response.status}`);
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }

  function loadAssets(url) {
    if (location.protocol !== 'file:') {
      return Promise.all([import('./network-procedural.js'), scene(url)]);
    }
    // Local files cannot reliably import a module or fetch a neighbouring .bin.
    // build-site.py packages both into a classic script for file previews only.
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url.replace(/\.bin$/, '.local.js');
      script.onload = () => resolve(Promise.all([script, scene(script.sceneURL)]));
      script.onerror = () => reject(new Error(`Could not load ${script.src}`));
      document.head.appendChild(script);
    });
  }

  const media = hero.querySelector('.cf-hero__media');
  const canvas = media.querySelector('canvas');
  const toggle = hero.querySelector('.cf-hero__still');
  const motion = matchMedia('screen and (prefers-reduced-motion: no-preference)');
  let visible = false, dirty = true, loading = false;
  let gl, assets, network;
  let request = 0, last = null, elapsed = 0, previousFrame = -1;

  // Use the poster's centred cover crop. A square viewport on a rectangular
  // buffer lets the GPU skip the parts outside the hero, especially on phones.
  function resize() {
    const w = media.clientWidth, h = media.clientHeight;
    const scale = Math.min(window.devicePixelRatio, 2, 2160 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const side = Math.max(canvas.width, canvas.height);
    gl.viewport(Math.round((canvas.width - side) / 2), Math.round((canvas.height - side) / 2), side, side);
  }

  function draw(now) {
    request = 0;
    if (last !== null) elapsed += now - last;
    const frame = Math.floor(elapsed * 30 / 1000);
    if (dirty || frame !== previousFrame) {
      if (dirty) resize();
      network.draw(frame, now);
      previousFrame = frame;
      dirty = false;
      if (!hero.hasAttribute('data-animated')) hero.setAttribute('data-animated', '');
    }
    if (!hero.hasAttribute('data-paused')) {
      last = now;
      request = requestAnimationFrame(draw);
    }
  }

  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    last = null;
    network?.cancelPointer();
  }

  function sync() {
    if (!visible || document.hidden || !motion.matches) return stop();
    if (!network) {
      if (!loading) load();
      return;
    }
    // Keep a paused frame through rotation or a consent banner resize.
    if (hero.hasAttribute('data-paused')) {
      stop();
      if (!dirty) return;
    }
    if (!request) request = requestAnimationFrame(draw);
  }

  async function load() {
    loading = true;
    try {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false });
      if (!gl) return;
      assets ??= loadAssets(canvas.dataset.src);
      const [{ createNetwork }, data] = await assets;
      if (gl.isContextLost()) return;
      network = createNetwork(gl, data);
      dirty = true;
      sync();
    } catch (error) {
      // A failed download or unsupported shader leaves the initial still intact.
      console.warn('Hero animation unavailable:', error);
    }
  }

  toggle.addEventListener('click', () => {
    hero.toggleAttribute('data-paused');
    sync();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
    network = null;
    hero.removeAttribute('data-animated');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    loading = false;
    sync();
  });
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(() => {
    dirty = true;
    sync();
  }).observe(media);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(media);
})(document.querySelector('.cf-hero'));
