/** Terminal's `matrix`: green rain over the window for a few seconds, or until a key or click. */
export function rain(host: HTMLElement, seconds = 8) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity 500ms";
  host.append(canvas);
  canvas.width = host.clientWidth;
  canvas.height = host.clientHeight;

  const SIZE = 14;
  const drops = Array.from({ length: Math.ceil(canvas.width / SIZE) }, () => Math.random() * -40);
  context.font = `${SIZE}px ui-monospace, Menlo, monospace`;
  const timer = window.setInterval(() => {
    // A see-through wash each frame leaves the fading trails.
    context.fillStyle = "rgb(8 12 10 / 14%)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    drops.forEach((row, column) => {
      context.fillStyle = Math.random() > 0.94 ? "#d8ffe0" : "#35d665";
      context.fillText(String.fromCharCode(0x30a0 + Math.floor(Math.random() * 96)), column * SIZE, row * SIZE);
      drops[column] = row * SIZE > canvas.height && Math.random() > 0.96 ? 0 : row + 1;
    });
  }, 50);

  const stop = () => {
    window.clearInterval(timer);
    window.clearTimeout(limit);
    window.removeEventListener("keydown", stop, true);
    window.removeEventListener("pointerdown", stop, true);
    canvas.style.opacity = "0";
    window.setTimeout(() => canvas.remove(), 520);
  };
  const limit = window.setTimeout(stop, seconds * 1000);
  window.addEventListener("keydown", stop, true);
  window.addEventListener("pointerdown", stop, true);
}
