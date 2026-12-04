(() => {
  const carousel = document.querySelector('[data-warp]');
  if (!carousel) return;

  const stage = carousel.querySelector('[data-warp-stage]');
  let canvas = stage.querySelector('canvas');
  const cards = [...stage.querySelectorAll('[data-warp-card]')];
  const controls = carousel.querySelector('[data-warp-controls]');
  const dots = carousel.querySelector('[data-warp-dots]');
  const status = carousel.querySelector('[data-warp-status]');
  const pause = carousel.querySelector('[data-warp-pause]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const count = cards.length;
  const wrap = value => (value % count + count) % count;
  const colors = cards.map(card => card.style.getPropertyValue('--card-light'));
  let target = 0;
  let position = 0;
  let velocity = 0;
  let frame = 0;
  let lastTime;
  let timer;
  let drag;
  let visible = false;
  let pointerInside = false;
  let paused = false;

  function paintCard(card, index) {
    const texture = document.createElement('canvas');
    texture.width = 512;
    texture.height = 640;
    const ctx = texture.getContext('2d');
    ctx.scale(2, 2);
    ctx.beginPath();
    ctx.roundRect(0, 0, 256, 320, 10);
    ctx.clip();
    ctx.fillStyle = card.style.getPropertyValue('--card-color');
    ctx.fillRect(0, 0, 256, 320);
    for (const [x, y, radius, color] of [
      [192, 70, 205, colors[index]], [8, 148, 150, colors[index]],
      [75, 315, 220, '#120711'], [235, 245, 110, '#160c22']
    ]) {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, color + '00');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 320);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineWidth = .75;
    for (let line = 0; line < 21; line++) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255, 244, 248, .22)';
      for (let x = 0; x <= 256; x += 4) {
        const phase = x / (29 + index * 6) + line * .11;
        const y = 60 + line * 5 + Math.sin(phase) * (9 + line * 2.1)
          + Math.cos(x / 54 + index) * 24;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    const [category, headline, caption, footer] = [...card.children].map(el => el.textContent);
    ctx.fillStyle = '#fff9fa';
    ctx.font = '700 17px "Space Grotesk", sans-serif';
    ctx.fillText('ticketn.', 17, 30);
    ctx.font = '600 10px Inter, sans-serif';
    ctx.fillText(category, 17, 48, 222);
    ctx.font = '700 47px "Space Grotesk", sans-serif';
    ctx.fillText(headline, 15, 223, 227);
    ctx.font = '500 12px Inter, sans-serif';
    ctx.fillText(caption, 17, 249, 222);
    ctx.fillStyle = '#ffffff65';
    ctx.fillRect(17, 271, 222, 1);
    ctx.fillStyle = '#fff3f6';
    ctx.font = '700 9px Inter, sans-serif';
    ctx.fillText(footer.toUpperCase(), 17, 297, 222);
    ctx.strokeStyle = '#ffffff68';
    ctx.beginPath();
    ctx.roundRect(.75, .75, 254.5, 318.5, 10);
    ctx.stroke();
    return texture;
  }

  const vertexShader = `#version 300 es
    in vec2 a_position;
    in vec2 a_uv;
    out vec2 uv;
    void main() { uv = a_uv; gl_Position = vec4(a_position, 0., 1.); }
  `;
  const fragmentShader = `#version 300 es
    precision mediump float;
    uniform sampler2D card;
    uniform float flare;
    uniform float lighting;
    in vec2 uv;
    out vec4 color;
    void main() {
      vec4 texel = texture(card, uv);
      float shift = flare * .019;
      vec3 spectral = vec3(texture(card, uv + vec2(shift, 0.)).r,
        texel.g, texture(card, uv - vec2(shift, 0.)).b);
      float edge = pow(abs(uv.x - .5) * 2., 13.);
      color = vec4(spectral * lighting + vec3(.32, .62, .72) * edge * flare,
        texel.a);
    }
  `;

  function createRenderer(surface) {
    const gl = surface.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [name, offset] of [['a_position', 0], ['a_uv', 8]]) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 16, offset);
    }
    const flare = gl.getUniformLocation(program, 'flare');
    const lighting = gl.getUniformLocation(program, 'lighting');
    const textures = cards.map(() => gl.createTexture());
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return {
      upload() {
        textures.forEach((texture, index) => {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintCard(cards[index], index));
          gl.generateMipmap(gl.TEXTURE_2D);
        });
      },
      begin() {
        gl.viewport(0, 0, surface.width, surface.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
      },
      draw(pose, vertices) {
        gl.bindTexture(gl.TEXTURE_2D, textures[pose.index]);
        gl.uniform1f(flare, pose.flare);
        gl.uniform1f(lighting, pose.light);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, vertices.length / 4);
      }
    };
  }

  function createCanvasFallback(surface) {
    const ctx = surface.getContext('2d');
    if (!ctx) return null;
    let textures;
    return {
      upload() { textures = cards.map(paintCard); },
      begin() { ctx.clearRect(0, 0, surface.width, surface.height); },
      draw(pose, vertices) {
        const texture = textures[pose.index];
        const strips = vertices.length / 8 - 1;
        const point = offset => [
          (vertices[offset] + 1) * surface.width / 2,
          (1 - vertices[offset + 1]) * surface.height / 2
        ];
        ctx.globalAlpha = pose.light;
        for (let strip = 0; strip < strips; strip++) {
          const offset = strip * 8;
          const [x, y] = point(offset);
          const [bottomX, bottomY] = point(offset + 4);
          const [rightX, rightY] = point(offset + 8);
          ctx.save();
          ctx.transform(rightX - x, rightY - y, bottomX - x, bottomY - y, x, y);
          ctx.drawImage(texture, strip * texture.width / strips, 0,
            texture.width / strips, texture.height, 0, 0, 1.02, 1);
          ctx.restore();
        }
      }
    };
  }

  function useCanvasFallback() {
    // A canvas that requested WebGL cannot also acquire a 2D context.
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    return createCanvasFallback(canvas);
  }

  let renderer = null;
  if (!motion.matches) {
    try { renderer = createRenderer(canvas); } catch { /* Use the separate 2D surface. */ }
    if (!renderer) renderer = useCanvasFallback();
  }
  function setupSurface() {
    stage.classList.toggle('has-warp-canvas', Boolean(renderer));
    canvas.hidden = !renderer;
    renderer?.upload();
  }
  setupSurface();
  canvas.addEventListener('webglcontextlost', () => {
    renderer = useCanvasFallback();
    setupSurface();
    requestDraw();
  }, { once: true });
  document.fonts?.ready.then(() => {
    renderer?.upload();
    requestDraw();
  });

  function draw() {
    const active = wrap(Math.round(position));
    stage.style.setProperty('--warp-light', colors[active]);
    if (!renderer || motion.matches) return;
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const density = Math.min(devicePixelRatio || 1, 1.75);
    const pixelWidth = Math.round(width * density);
    const pixelHeight = Math.round(height * density);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const scale = Math.min(width / (width < 600 ? 425 : 805), height / 458);
    const warp = width < 600 ? .45 : .86;
    const poses = cards.map((_, index) => {
      const angle = (index - position) * Math.PI * 2 / count;
      const facing = Math.cos(angle);
      const side = Math.sin(angle);
      return { index, facing, side, flare: Math.abs(side) * warp, light: .46 + .54 * (facing + 1) / 2 };
    }).sort((a, b) => a.facing - b.facing);
    renderer.begin();
    for (const pose of poses) {
      const vertices = [];
      const turn = Math.atan2(pose.side, pose.facing * .85) * .66;
      for (let strip = 0; strip <= 32; strip++) {
        const u = strip / 32;
        const across = (u - .5) * 256;
        const depth = 190 * (1 - pose.facing) + across * Math.sin(turn);
        const perspective = 734.103 / (734.103 + depth);
        const x = (pose.side * 303 + across * Math.cos(turn)) * perspective;
        const lens = 1 + warp * .28 * (x / 320) ** 2;
        for (const v of [0, 1]) {
          const y = (0.5 - v) * 320 * perspective * lens + (1 - pose.facing) * 7;
          vertices.push(x * lens * scale * 2 / width, y * scale * 2 / height, u, v);
        }
      }
      renderer.draw(pose, new Float32Array(vertices));
    }
  }

  function requestDraw() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(animate);
  }
  function animate(time) {
    frame = 0;
    const dt = Math.min((time - (lastTime ?? time - 16)) / 1000, .025);
    lastTime = time;
    if (!drag) {
      velocity += ((target - position) * 65 - velocity * 13) * dt;
      position += velocity * dt;
      if (Math.abs(target - position) < .001 && Math.abs(velocity) < .01) {
        target = position = wrap(target);
        velocity = 0;
      }
    }
    draw();
    if (!drag && position !== target) requestDraw();
    else lastTime = undefined;
  }

  function schedule() {
    clearTimeout(timer);
    if (!paused && !motion.matches && visible && !document.hidden && !pointerInside
        && !drag && !carousel.contains(document.activeElement)) {
      timer = setTimeout(() => select(target + 1, false), 8000);
    }
  }
  function select(next, announce = true) {
    target = next;
    const active = wrap(target);
    cards.forEach((card, index) => { card.hidden = index !== active; });
    [...dots.children].forEach((dot, index) => {
      dot.setAttribute('aria-current', index === active ? 'true' : 'false');
    });
    if (announce) status.textContent = `${cards[active].firstElementChild.textContent}, ${active + 1} of ${count}`;
    if (motion.matches || !renderer) position = target;
    requestDraw();
    schedule();
  }

  cards.forEach((card, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', card.firstElementChild.textContent);
    dot.addEventListener('click', () => {
      const distance = wrap(index - target);
      select(target + (distance > count / 2 ? distance - count : distance));
    });
    dots.append(dot);
  });
  controls.hidden = false;
  function updateMotionControls() {
    pause.hidden = motion.matches;
    pause.textContent = paused ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label', paused ? 'Resume carousel' : 'Pause carousel');
    stage.classList.toggle('has-warp-canvas', Boolean(renderer) && !motion.matches);
    canvas.hidden = !renderer || motion.matches;
  }
  updateMotionControls();
  select(0, false);
  carousel.querySelector('[data-warp-prev]').addEventListener('click', () => select(target - 1));
  carousel.querySelector('[data-warp-next]').addEventListener('click', () => select(target + 1));
  pause.addEventListener('click', () => {
    paused = !paused;
    updateMotionControls();
    schedule();
  });
  carousel.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    select(target + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  carousel.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') pointerInside = true;
    schedule();
  });
  carousel.addEventListener('pointerleave', () => { pointerInside = false; schedule(); });
  carousel.addEventListener('focusin', schedule);
  carousel.addEventListener('focusout', () => queueMicrotask(schedule));
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, position, target, id: event.pointerId };
    velocity = 0;
    stage.setPointerCapture(event.pointerId);
    schedule();
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || motion.matches || !renderer) return;
    position = drag.position - (event.clientX - drag.x) / Math.min(stage.clientWidth * .43, 270);
    requestDraw();
  });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const distance = (drag.x - event.clientX) / Math.min(stage.clientWidth * .43, 270);
    const change = event.type === 'pointerup' && Math.abs(distance) > .2
      ? Math.sign(distance) * Math.max(1, Math.round(Math.abs(distance))) : 0;
    const next = drag.target + change;
    drag = undefined;
    select(next, change !== 0);
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);
  new ResizeObserver(requestDraw).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }, { threshold: .2 }).observe(stage);
  motion.addEventListener('change', () => {
    updateMotionControls();
    select(target, false);
  });
  document.addEventListener('visibilitychange', () => { schedule(); requestDraw(); });
})();
