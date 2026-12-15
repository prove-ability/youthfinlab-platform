/*
MIT License

Copyright (c) 2026 Peilin Wu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
/*
MIT License

Copyright (c) 2026 Jaume Cortés Monzón

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


*/
// Adapted from jcm-developer/liquid-glass-components 2.1.0. Refraction only.
(function (global) {
  'use strict';



  const SVG_NS = 'http://www.w3.org/2000/svg';
  const html = document.documentElement;
  const mq = (query) => global.matchMedia(query);
  /** Preferences under which refraction must stand down for the solid fallbacks. */
  const blockers = [
    mq('(prefers-reduced-transparency: reduce)'),
    mq('(forced-colors: active)'),
    mq('(prefers-contrast: more)'),
  ];
  const coarse = mq('(pointer: coarse)');

  const brands = navigator.userAgentData && navigator.userAgentData.brands;
  // backdrop-filter: url() only renders in Chromium; Safari and Firefox ignore it.
  const isChromium = !!(brands && brands.some((b) => b.brand === 'Chromium'));

  /* ── Refraction engine ── */

  const records = new Map();
  const mapCache = new Map();
  /** Maximum number of displacement maps kept in memory. */
  const MAP_CACHE_SIZE = 8;
  let defs = null;
  let uid = 0;
  let active = false;

  /**
   * Checks whether refraction may run with the current browser and preferences.
   *
   * @return {boolean} True when the SVG filter path is allowed.
   */
  function canRefract() {
    const mode = html.dataset.glassRefract;
    if (mode === 'off' || !isChromium) return false;
    if (blockers.some((m) => m.matches)) return false;
    // Touch devices skip it by default: one filter per surface costs battery.
    if (coarse.matches && mode !== 'always') return false;
    return true;
  }

  /**
   * Returns the shared hidden <defs> that holds every filter, creating it on first use.
   *
   * @return {SVGDefsElement} The defs element.
   */
  function svgDefs() {
    if (defs && defs.isConnected) return defs;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    defs = document.createElementNS(SVG_NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  /**
   * Builds the displacement map of a rounded rectangle as a PNG data URL.
   *
   * Inside the bezel each pixel samples the backdrop further inward along the edge normal,
   * which is how the rim of a convex lens bends light. Red encodes the x offset, green the
   * y offset; 128 means no displacement. Maps are cached by geometry (least recently used).
   *
   * @param {number} w - The width in CSS pixels.
   * @param {number} h - The height in CSS pixels.
   * @param {number} r - The corner radius in CSS pixels.
   * @param {number} bezel - The width of the curved edge in CSS pixels.
   * @return {string} The map as a data URL.
   */
  function displacementMap(w, h, r, bezel) {
    const key = w + 'x' + h + 'r' + r + 'b' + bezel;
    if (mapCache.has(key)) {
      const hit = mapCache.get(key);
      mapCache.delete(key);
      mapCache.set(key, hit);
      return hit;
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const hw = w / 2;
    const hh = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - hw;
        const py = y + 0.5 - hh;
        const qx = Math.abs(px) - (hw - r);
        const qy = Math.abs(py) - (hh - r);
        let dist;
        let nx = 0;
        let ny = 0;
        if (qx > 0 && qy > 0) {
          const l = Math.hypot(qx, qy);
          dist = r - l;
          nx = (qx / l) * Math.sign(px);
          ny = (qy / l) * Math.sign(py);
        } else {
          dist = r - Math.max(qx, qy);
          if (qx > qy) nx = Math.sign(px);
          else ny = Math.sign(py);
        }
        let mag = 0;
        if (dist > 0 && dist < bezel) {
          const t = 1 - dist / bezel;
          mag = t * t;
        }
        const i = (y * w + x) * 4;
        d[i] = 128 - nx * mag * 127;
        d[i + 1] = 128 - ny * mag * 127;
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL();
    mapCache.set(key, url);
    if (mapCache.size > MAP_CACHE_SIZE) mapCache.delete(mapCache.keys().next().value);
    return url;
  }

  /**
   * Creates the SVG filter for one element.
   *
   * The backdrop is displaced three times with slightly different strengths, one per colour
   * channel, and recombined: that small split is the chromatic fringe at the edge.
   *
   * @param {string} id - The filter id.
   * @return {Object} The filter element and the primitives the engine updates.
   */
  function createFilter(id) {
    svgDefs().insertAdjacentHTML('beforeend',
      '<filter id="' + id + '" x="0" y="0" width="1" height="1" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">' +
        '<feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>' +
        '<feGaussianBlur in="SourceGraphic" stdDeviation="2" edgeMode="duplicate" result="src"/>' +
        '<feDisplacementMap in="src" in2="map" xChannelSelector="R" yChannelSelector="G" result="dr"/>' +
        '<feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>' +
        '<feDisplacementMap in="src" in2="map" xChannelSelector="R" yChannelSelector="G" result="dg"/>' +
        '<feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>' +
        '<feDisplacementMap in="src" in2="map" xChannelSelector="R" yChannelSelector="G" result="db"/>' +
        '<feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>' +
        '<feBlend in="r" in2="g" mode="screen" result="rg"/>' +
        '<feBlend in="rg" in2="b" mode="screen" result="rgb"/>' +
        '<feColorMatrix in="rgb" type="saturate" values="1.8"/>' +
      '</filter>');
    const filter = document.getElementById(id);
    return {
      filter,
      img: filter.getElementsByTagName('feImage')[0],
      blur: filter.getElementsByTagName('feGaussianBlur')[0],
      disp: filter.getElementsByTagName('feDisplacementMap'),
      sat: filter.querySelector('[type="saturate"]'),
    };
  }

  /**
   * Parses a number, falling back when the value is empty or invalid.
   *
   * @param {*} value - The value to parse.
   * @param {number} fallback - The value used when parsing fails.
   * @return {number} The parsed number or the fallback.
   */
  function num(value, fallback) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  }

  /**
   * Resolves an element's refraction options: data attributes win over CSS tokens, and
   * values passed to update() win over both.
   *
   * @param {HTMLElement} el - The glass element.
   * @param {Object} rec - The element's engine record.
   * @return {Object} The strength, bezel, blur, chroma and saturate values.
   */
  function readOptions(el, rec) {
    const cs = getComputedStyle(el);
    const d = el.dataset;
    return Object.assign({
      strength: num(d.refractStrength, num(cs.getPropertyValue('--glass-refraction'), 48)),
      bezel: num(d.refractBezel, num(cs.getPropertyValue('--glass-bezel'), 22)),
      blur: num(d.refractBlur, num(cs.getPropertyValue('--glass-blur'), 2)),
      chroma: num(d.refractChroma, num(cs.getPropertyValue('--glass-chroma'), 0.5)),
      saturate: num(cs.getPropertyValue('--glass-saturation'), 180) / 100,
    }, rec.overrides);
  }

  /**
   * Writes the current options into the filter primitives.
   *
   * @param {Object} rec - The element's engine record.
   */
  function writeParams(rec) {
    const o = rec.opts;
    rec.nodes.blur.setAttribute('stdDeviation', o.blur);
    [1, 1 - 0.07 * o.chroma, 1 - 0.14 * o.chroma].forEach((k, i) => {
      rec.nodes.disp[i].setAttribute('scale', (o.strength * k).toFixed(2));
    });
    rec.nodes.sat.setAttribute('values', o.saturate);
  }

  /**
   * Sizes the filter region and its map image to the element.
   *
   * @param {Object} rec - The element's engine record.
   * @param {number} w - The width in CSS pixels.
   * @param {number} h - The height in CSS pixels.
   */
  function sizeFilter(rec, w, h) {
    [rec.nodes.filter, rec.nodes.img].forEach((node) => {
      node.setAttribute('width', w);
      node.setAttribute('height', h);
    });
  }

  /**
   * Removes the inline filter so the snippet's CSS fallback takes over again.
   *
   * @param {HTMLElement} el - The glass element.
   */
  function clearStyle(el) {
    el.style.removeProperty('backdrop-filter');
    el.style.removeProperty('-webkit-backdrop-filter');
    el.classList.remove('is-refracting');
  }

  /**
   * Returns the element's top-left corner radius in pixels, resolving percentages.
   *
   * @param {HTMLElement} el - The glass element.
   * @param {number} w - The width in CSS pixels.
   * @param {number} h - The height in CSS pixels.
   * @return {number} The radius, clamped to half the shorter side.
   */
  function radiusOf(el, w, h) {
    const raw = getComputedStyle(el).borderTopLeftRadius || '0';
    const value = parseFloat(raw) || 0;
    const r = raw.trim().endsWith('%') ? (value / 100) * Math.min(w, h) : value;
    return Math.round(Math.min(r, w / 2, h / 2));
  }

  /**
   * Builds or rebuilds an element's refraction, or removes it when it is not allowed.
   *
   * @param {HTMLElement} el - The glass element.
   */
  function apply(el) {
    const rec = records.get(el);
    if (!rec) return;
    if (!active || !rec.enabled) {
      clearStyle(el);
      rec.applied = false;
      return;
    }
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    // Hidden elements report zero; the resize observer applies them once they show.
    if (!w || !h) return;
    rec.opts = readOptions(el, rec);
    if (rec.opts.strength <= 0) {
      clearStyle(el);
      rec.applied = false;
      return;
    }
    const bezel = Math.max(1, Math.round(Math.min(rec.opts.bezel, w / 2, h / 2)));
    sizeFilter(rec, w, h);
    rec.nodes.img.setAttribute('href', displacementMap(w, h, radiusOf(el, w, h), bezel));
    writeParams(rec);
    const value = 'url(#' + rec.id + ')';
    // Inline style is required to point at a per-element filter; it also beats the
    // snippet's blur fallback, which is why every blocker has to call clearStyle().
    el.style.setProperty('backdrop-filter', value);
    el.style.setProperty('-webkit-backdrop-filter', value);
    el.classList.add('is-refracting');
    rec.applied = true;
  }

  /**
   * Handles a size change. While the element is still resizing (a spring width animation,
   * for example) the current map is stretched; the exact map is rebuilt once it settles,
   * because building one on every frame would stall the animation.
   *
   * @param {HTMLElement} el - The glass element.
   */
  function onResize(el) {
    const rec = records.get(el);
    if (!rec) return;
    if (rec.applied) sizeFilter(rec, Math.round(el.offsetWidth), Math.round(el.offsetHeight));
    clearTimeout(rec.timer);
    rec.timer = setTimeout(() => apply(el), rec.applied ? 140 : 0);
  }

  const resizeObserver = 'ResizeObserver' in global
    ? new ResizeObserver((entries) => entries.forEach((e) => onResize(e.target)))
    : null;

  /**
   * Gives an element real refraction. Safe to call twice; the second call is ignored.
   *
   * @param {HTMLElement} el - The glass element.
   * @param {Object} [overrides] - Options that win over CSS tokens and data attributes:
   *     strength, bezel, blur, chroma.
   */
  function refract(el, overrides) {
    if (!el || records.has(el)) return;
    const id = 'glass-refract-' + (++uid);
    records.set(el, {
      id,
      nodes: createFilter(id),
      overrides: Object.assign({}, overrides),
      opts: null,
      enabled: true,
      applied: false,
      timer: 0,
    });
    if (resizeObserver) resizeObserver.observe(el);
    else apply(el);
  }

  // Avoid creating SVG filters and observers on touch-only or unsupported devices.
  function enableFilters() {
    document.querySelectorAll('[data-refract]').forEach(el => refract(el));
  }

  function reevaluate() {
    active = canRefract();
    html.classList.toggle('glass-refraction', active);
    if (active && !records.size) enableFilters();
    else records.forEach((_, element) => apply(element));
  }
  blockers.concat(coarse).forEach((m) => m.addEventListener('change', reevaluate));


  active = canRefract();
  if (active) enableFilters();
})(window);
