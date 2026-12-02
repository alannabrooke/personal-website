// Particle Portrait engine: samples a picture into points and draws them with raw WebGL (gl.POINTS).
// Physics (spring to a target, damping, pointer push and drag) runs on the CPU in typed arrays and is
// uploaded once a frame. Idle drift, depth, tilt and the colour treatments live in the vertex shader.
// Positions are in picture units (the picture spans about -1..1), so a resize only changes uniforms.
export type Mode = "Portrait" | "Depth" | "Scatter";
export type Tone = "Photo" | "Ink" | "Duotone";
export type Settings = { mode: Mode; tone: Tone; density: number; size: number; force: number };
/** Part of the image to use, as fractions of its width and height. */
export type Crop = readonly [x: number, y: number, width: number, height: number];
export type Engine = NonNullable<ReturnType<typeof createEngine>>;

const VERTEX = `
attribute vec2 a_pos, a_home;
attribute vec4 a_color;
uniform vec2 u_scale, u_tilt;
uniform vec3 u_accent;
uniform float u_size, u_time, u_drift, u_depth, u_tone;
varying vec3 v_color;
varying float v_size;
void main() {
  float lum = dot(a_color.rgb, vec3(0.299, 0.587, 0.114));
  float level = smoothstep(0.03, 0.92, lum);
  float seed = a_color.a * 6.2832, t = u_time;
  // Idle drift is the curl of a small sine potential: points swirl together and never bunch up.
  vec2 q = a_pos * 2.6;
  vec2 flow = vec2(cos(q.y + t * 0.5) * sin(q.x * 1.3 - t * 0.3) + 0.6 * cos(q.y * 2.3 - t * 0.7) * sin(q.x * 1.9 + t * 0.4),
    -1.3 * sin(q.y + t * 0.5) * cos(q.x * 1.3 - t * 0.3) - 0.5 * sin(q.y * 2.3 - t * 0.7) * cos(q.x * 1.9 + t * 0.4));
  flow += 0.4 * vec2(cos(seed + t * 1.1), sin(seed * 1.7 + t * 0.9));
  float breath = 1.0 + min(u_drift, 0.006) * sin(t * 0.9);
  vec3 p = vec3((a_pos + flow * u_drift) * breath, (lum - 0.5) * 0.5 * u_depth);
  float cy = cos(u_tilt.x), sy = sin(u_tilt.x), cx = cos(u_tilt.y), sx = sin(u_tilt.y);
  p.xz = vec2(p.x * cy + p.z * sy, p.z * cy - p.x * sy);
  p.yz = vec2(p.y * cx - p.z * sx, p.z * cx + p.y * sx);
  float zoom = 1.0 / (1.0 - p.z * 0.4);
  vec3 cream = vec3(0.925, 0.914, 0.886), color = a_color.rgb;
  float size = u_size;
  if (u_tone > 1.5) {
    color = level < 0.5 ? mix(vec3(0.09, 0.08, 0.13), u_accent, level * 2.0) : mix(u_accent, cream, level * 2.0 - 1.0);
  } else if (u_tone > 0.5) {
    color = cream; // Ink is a halftone: one colour, the dot grows with the light.
    size *= mix(0.22, 1.2, sqrt(level));
  }
  // Points that are away from where they belong glow in the accent, then cool as they land.
  v_color = mix(color, u_accent, 0.7 * smoothstep(0.02, 0.5, distance(a_pos, a_home)));
  v_size = max(size * zoom, 1.0);
  gl_PointSize = v_size;
  gl_Position = vec4(p.xy * zoom * u_scale, 0.0, 1.0);
}`;
const FRAGMENT = `
precision mediump float;
varying vec3 v_color;
varying float v_size;
void main() {
  float alpha = clamp((0.5 - length(gl_PointCoord - 0.5)) * v_size + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(v_color * alpha, alpha);
}`;

const uniformNames = ["scale", "tilt", "accent", "size", "time", "drift", "depth", "tone"] as const;
const attributes = [["a_pos", 2], ["a_home", 2], ["a_color", 4]] as const;
const tones: Record<Tone, number> = { Photo: 0, Ink: 1, Duotone: 2 };
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function createEngine(host: HTMLElement, ring: HTMLElement, accent: string, initial: Settings, onBuild: (count: number) => void) {
  // The engine owns its canvas, so losing the context on unmount never poisons a remount.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl", { antialias: false });
  if (!context) {
    host.dataset.failed = "";
    return null;
  }
  const gl: WebGLRenderingContext = context;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Loading the portrait");
  host.append(canvas);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lowPower = (navigator.hardwareConcurrency || 8) <= 4;
  const source = document.createElement("canvas"), sampler = document.createElement("canvas");
  const pixels = sampler.getContext("2d", { willReadFrequently: true })!;
  const controller = new AbortController(), signal = controller.signal;
  const u = {} as Record<(typeof uniformNames)[number], WebGLUniformLocation | null>;
  let buffers: (WebGLBuffer | null)[] = [];
  let settings = initial, loaded = false, off = false, onscreen = true, paused = false;
  let position = new Float32Array(0), velocity = position, target = position, home = position, stiffness = position;
  let colours = new Uint8Array(0);
  let n = 0, built = 0, cell = 0, ax = 1, ay = 1, W = 0, H = 0, ppu = 1, dpr = 1;
  let mx = 0, my = 0, lastX = 0, lastY = 0, dragX = 0, dragY = 0, hover = false, fresh = true, keyUntil = -1, ringOn = false;
  let raf = 0, last = 0, time = 0, hold = -40, settled = false, depth = 0, drift = 0, tiltX = 0, tiltY = 0;

  function initGL() {
    const program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    for (const name of uniformNames) u[name] = gl.getUniformLocation(program, `u_${name}`);
    buffers = attributes.map(([name, size], index) => {
      const buffer = gl.createBuffer(), location = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, index === 2 ? gl.UNSIGNED_BYTE : gl.FLOAT, index === 2, 0, 0);
      return buffer;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const hex = parseInt(accent.slice(1), 16);
    gl.uniform3f(u.accent, (hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
    gl.viewport(0, 0, canvas.width, canvas.height);
    upload();
  }

  /** Sends everything to the GPU and leaves the position buffer bound for the per-frame update. */
  function upload() {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
    gl.bufferData(gl.ARRAY_BUFFER, colours, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ARRAY_BUFFER, target, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, position, gl.DYNAMIC_DRAW);
  }

  const wanted = () => clamp((W * H) / 22, 12000, 45000) * (settings.density / 100) * (lowPower ? 0.6 : 1);

  /** Random places across the whole stage: where Scatter sends the points, and where they assemble from. */
  function strew(into: Float32Array) {
    const reachX = W / 2 / ppu, reachY = H / 2 / ppu;
    for (let j = 0; j < into.length; j += 2) {
      into[j] = (Math.random() * 2 - 1) * reachX;
      into[j + 1] = (Math.random() * 2 - 1) * reachY;
    }
  }

  function retarget() {
    if (settings.mode === "Scatter") strew(target);
    else target.set(home);
  }

  /** Samples the picture on a staggered grid sized for the stage, one particle per cell. */
  function build(assemble: boolean) {
    if (!loaded || !W || !H) return;
    ppu = Math.min(W / ax, H / ay) * 0.44;
    built = wanted();
    const aspect = ax / ay;
    const rows = Math.max(8, Math.round(Math.sqrt(built / 0.83 / aspect))), columns = Math.max(8, Math.round(rows * aspect));
    sampler.width = columns;
    sampler.height = rows;
    pixels.imageSmoothingQuality = "high";
    pixels.drawImage(source, 0, 0, columns, rows);
    const data = pixels.getImageData(0, 0, columns, rows).data;
    const homes = new Float32Array(columns * rows * 2), tints = new Uint8Array(columns * rows * 4);
    cell = (2 * ay) / rows;
    n = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = ((column + (row & 1 ? 0.75 : 0.25)) / columns) * 2 - 1, b = ((row + 0.5) / rows) * 2 - 1;
        const at = (row * columns + column) * 4;
        // Thin the grid towards a rounded rim so the picture dissolves into dust instead of ending in a box.
        const rim = clamp((Math.sqrt(Math.sqrt(a ** 4 + b ** 4)) - 0.8) / 0.22, 0, 1);
        if (data[at + 3] < 40 || Math.random() < rim * rim) continue;
        const loose = cell * (0.16 + rim * 2.5);
        homes[n * 2] = a * ax + (Math.random() - 0.5) * loose;
        homes[n * 2 + 1] = -b * ay + (Math.random() - 0.5) * loose;
        tints[n * 4] = data[at];
        tints[n * 4 + 1] = data[at + 1];
        tints[n * 4 + 2] = data[at + 2];
        tints[n * 4 + 3] = Math.random() * 256;
        n++;
      }
    }
    home = homes.slice(0, n * 2);
    colours = tints.slice(0, n * 4);
    target = new Float32Array(n * 2);
    position = new Float32Array(n * 2);
    velocity = new Float32Array(n * 2);
    stiffness = new Float32Array(n);
    for (let i = 0; i < n; i++) stiffness[i] = 0.55 + Math.random() * 0.9;
    retarget();
    if (assemble && !motion.matches) {
      strew(position);
      hold = 0;
    } else position.set(target);
    upload();
    settled = false;
    onBuild(n);
    wake();
  }

  function resize() {
    W = host.clientWidth;
    H = host.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    ppu = Math.min(W / ax, H / ay) * 0.44;
    const want = wanted();
    if (!n || want > built * 1.3 || want < built / 1.3) build(!n);
    wake();
  }

  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.scale, (2 * ppu) / W, (2 * ppu) / H);
    gl.uniform2f(u.tilt, tiltX, tiltY);
    gl.uniform1f(u.size, cell * ppu * dpr * settings.size);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.drift, drift);
    gl.uniform1f(u.depth, depth);
    gl.uniform1f(u.tone, tones[settings.tone]);
    gl.drawArrays(gl.POINTS, 0, n);
  }

  function frame(now: number) {
    raf = 0;
    const calm = motion.matches, mode = settings.mode;
    const k = last ? Math.min((now - last) / 16.667, 2) : 1; // frames elapsed, so 120 Hz and 30 Hz feel alike
    last = now;
    time += k / 60;
    const active = hover || time < keyUntil;
    if (ringOn && time >= keyUntil) {
      ring.style.opacity = "0";
      ringOn = false;
    }
    const soft = 1 - Math.pow(0.9, k), ease = calm ? 1 : soft * 0.6, deep = mode === "Depth" ? 1 : 0;
    // In Depth the picture leans away under the pointer, and sways slowly when left alone.
    const tiltToX = deep * (active ? clamp(mx, -1, 1) * 0.42 : calm ? 0 : Math.sin(time * 0.5) * 0.24);
    const tiltToY = deep * (active ? clamp(-my, -1, 1) * 0.3 : calm ? 0 : Math.cos(time * 0.37) * 0.12);
    depth += (deep - depth) * ease;
    drift += ((calm ? 0 : mode === "Scatter" ? 0.045 : 0.005) - drift) * ease;
    tiltX += (tiltToX - tiltX) * soft;
    tiltY += (tiltToY - tiltY) * soft;

    if (!settled || active) {
      if (fresh) {
        lastX = mx;
        lastY = my;
        fresh = false;
      }
      dragX += (clamp((mx - lastX) / k, -0.12, 0.12) - dragX) * 0.5;
      dragY += (clamp((my - lastY) / k, -0.12, 0.12) - dragY) * 0.5;
      lastX = mx;
      lastY = my;
      hold = Math.max(-40, hold - k);
      const force = settings.force * (calm ? 0.35 : 1);
      const radius = 0.12 + 0.2 * settings.force, radius2 = radius * radius;
      const push = active ? 0.02 * force : 0, pull = 0.6 * force;
      // After a shatter the spring is held off for a moment, then eased back in.
      const spring = 0.013 * (mode === "Scatter" ? 0.5 : 1) * clamp(-hold / 40, 0, 1) * k;
      const damping = Math.pow(0.86, k);
      let energy = 0;
      for (let i = 0, j = 0; i < n; i++, j += 2) {
        const x = position[j], y = position[j + 1], offX = target[j] - x, offY = target[j + 1] - y;
        let fx = offX * spring * stiffness[i], fy = offY * spring * stiffness[i];
        if (push) {
          const dx = x - mx, dy = y - my, distance2 = dx * dx + dy * dy;
          if (distance2 < radius2) {
            const distance = Math.sqrt(distance2) + 1e-5;
            let fall = 1 - distance / radius;
            fall *= fall * k;
            fx += ((dx / distance) * push + dragX * pull) * fall;
            fy += ((dy / distance) * push + dragY * pull) * fall;
          }
        }
        const vx = (velocity[j] + fx) * damping, vy = (velocity[j + 1] + fy) * damping;
        velocity[j] = vx;
        velocity[j + 1] = vy;
        position[j] = x + vx * k;
        position[j + 1] = y + vy * k;
        energy += vx * vx + vy * vy + offX * offX + offY * offY;
      }
      settled = !active && hold <= -40 && energy < n * 1e-7;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, position);
    }
    draw();
    // With reduced motion nothing moves by itself, so the loop stops once everything has landed.
    const still = settled && Math.abs(deep - depth) + Math.abs(tiltToX - tiltX) + Math.abs(tiltToY - tiltY) < 0.002;
    if (calm && still) last = 0;
    else wake();
  }

  function wake() {
    if (!raf && !off && !paused && W && H && onscreen && document.visibilityState === "visible") raf = requestAnimationFrame(frame);
  }

  function sleep() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function point(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    mx = (((event.clientX - box.left) / box.width - 0.5) * W) / ppu;
    my = ((0.5 - (event.clientY - box.top) / box.height) * H) / ppu;
    if (!hover) fresh = true;
    hover = true;
    keyUntil = -1;
    wake();
  }
  const leave = () => {
    hover = false;
  };

  initGL();
  canvas.addEventListener("pointermove", point, { signal });
  canvas.addEventListener("pointerdown", point, { signal });
  canvas.addEventListener("pointerleave", leave, { signal });
  canvas.addEventListener("pointercancel", leave, { signal });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    off = true;
    sleep();
  }, { signal });
  canvas.addEventListener("webglcontextrestored", () => {
    off = false;
    initGL();
    wake();
  }, { signal });
  document.addEventListener("visibilitychange", () => (document.visibilityState === "visible" ? wake() : sleep()), { signal });
  motion.addEventListener("change", wake, { signal });
  const sizes = new ResizeObserver(resize);
  const views = new IntersectionObserver((entries) => {
    onscreen = entries.some((entry) => entry.isIntersecting);
    if (onscreen) wake();
    else sleep();
  });
  sizes.observe(host);
  views.observe(host);

  return {
    set(next: Settings) {
      const before = settings;
      settings = next;
      if (next.density !== before.density) build(false);
      else if (next.mode !== before.mode && (next.mode === "Scatter" || before.mode === "Scatter")) {
        retarget();
        if (motion.matches) position.set(target);
        upload();
        settled = false;
      }
      wake();
    },
    /** Stops the frame loop while the tool cannot be seen (a minimized window, a locked desktop). */
    setPaused(next: boolean) {
      paused = next;
      if (next) sleep();
      else wake();
    },
    /** Takes the cropped picture (at most 512px, aspect kept between 2:3 and 3:2) and assembles it. */
    setImage(image: HTMLImageElement, [cropX, cropY, cropW, cropH]: Crop, label: string) {
      const width = image.naturalWidth * cropW, height = image.naturalHeight * cropH;
      if (!width || !height) throw new Error("empty image");
      const aspect = clamp(width / height, 2 / 3, 3 / 2);
      const useW = Math.min(width, height * aspect), useH = useW / aspect, shrink = Math.min(1, 512 / Math.max(useW, useH));
      source.width = Math.max(1, Math.round(useW * shrink));
      source.height = Math.max(1, Math.round(useH * shrink));
      const paper = source.getContext("2d")!;
      paper.imageSmoothingQuality = "high";
      paper.drawImage(image, image.naturalWidth * cropX + (width - useW) / 2, image.naturalHeight * cropY + (height - useH) / 2,
        useW, useH, 0, 0, source.width, source.height);
      ax = Math.min(1, aspect);
      ay = Math.min(1, 1 / aspect);
      canvas.setAttribute("aria-label", label);
      loaded = true;
      build(true);
    },
    /** Throws every point outwards; the springs pull the picture back together. */
    shatter() {
      const power = motion.matches ? 0.25 : 1;
      for (let j = 0; j < position.length; j += 2) {
        const angle = Math.atan2(position[j + 1], position[j]) + (Math.random() - 0.5) * 1.6;
        const speed = (0.03 + Math.random() * 0.13) * power;
        velocity[j] += Math.cos(angle) * speed;
        velocity[j + 1] += Math.sin(angle) * speed;
      }
      hold = 24 * power;
      settled = false;
      wake();
    },
    /** Moves the keyboard's virtual pointer, which pushes points just like a real one for a moment. */
    key(dx: number, dy: number) {
      if (!W || !H) return;
      hover = false;
      mx = clamp(mx + dx, -W / 2 / ppu, W / 2 / ppu);
      my = clamp(my + dy, -H / 2 / ppu, H / 2 / ppu);
      keyUntil = time + 1.4;
      ring.style.transform = `translate(${W / 2 + mx * ppu}px, ${H / 2 - my * ppu}px)`;
      ring.style.opacity = "1";
      ringOn = true;
      wake();
    },
    /** The current frame on the stage colour, ready to save. */
    snapshot() {
      const shot = document.createElement("canvas"), paper = shot.getContext("2d")!;
      shot.width = canvas.width;
      shot.height = canvas.height;
      paper.fillStyle = "#0d0e10";
      paper.fillRect(0, 0, shot.width, shot.height);
      if (W && H && !off) {
        draw();
        paper.drawImage(canvas, 0, 0);
      }
      return shot;
    },
    destroy() {
      off = true;
      sleep();
      controller.abort();
      sizes.disconnect();
      views.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
