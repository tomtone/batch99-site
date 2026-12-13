// Prints the emblem layer by layer. Without JS or with reduced motion the finished emblem stays visible.
const root = document.querySelector(".cs");
const stage = document.querySelector("[data-stage]");
const canvas = stage.querySelector("canvas");
const ctx = canvas.getContext("2d");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const LAYERS = 240;
const DURATION = 6500;

const text = document.querySelector("[data-print-text]");
let n = 0;
text.replaceChildren(...text.textContent.split(" ").flatMap((word, wi, all) => {
  const w = document.createElement("span");
  w.style.cssText = "display:inline-block;white-space:nowrap";
  for (const c of word) {
    const ch = document.createElement("span");
    ch.className = "ch";
    ch.style.setProperty("--i", n++);
    ch.textContent = c;
    w.append(ch);
  }
  return wi < all.length - 1 ? [w, document.createTextNode(" ")] : [w];
}));

let sparks = [];
let start = 0;
let raf = 0;

function fit() {
  // clientWidth ignores the 3D tilt; getBoundingClientRect would size the canvas to the tilted box.
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * d);
  canvas.height = Math.round(canvas.clientHeight * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

function frame(t) {
  if (!start) start = t;
  const raw = Math.min((t - start) / DURATION, 1);
  const layer = Math.floor(raw * LAYERS);
  const p = layer / LAYERS;
  // The nozzle sweeps faster than a real printer so a layer reads at a glance.
  const x = 0.5 + 0.4 * Math.sin(t / 120) * Math.sin(Math.PI * Math.min(p * 1.15 + 0.08, 1));
  stage.style.setProperty("--p", p);
  stage.style.setProperty("--x", x);

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (raw < 1) {
    for (let i = 0; i < 4; i++) {
      sparks.push({ x: x * w, y: (1 - p) * h, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 2.2, life: 1, c: Math.random() < 0.7 ? "0,229,255" : "255,158,27" });
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  sparks = sparks.filter(s => (s.life -= 0.035) > 0);
  for (const s of sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.09;
    ctx.fillStyle = `rgba(${s.c},${s.life.toFixed(2)})`;
    ctx.fillRect(s.x, s.y, 2, 2);
  }
  if (raw < 1 || sparks.length) raf = requestAnimationFrame(frame);
  else raf = 0;
  if (raw >= 1 && root.classList.contains("is-printing")) finish();
}

function finish() {
  root.classList.remove("is-printing");
  root.classList.add("is-done");
  stage.style.setProperty("--x", 0.5);
  setTimeout(stamp, 900);
}

// Punches "BATCH 99" letter by letter like a serial number, after the cure glow.
const letters = [...stage.querySelectorAll(".cs-stamp .ch")];
function stamp() {
  letters.forEach((ch, i) => setTimeout(() => {
    ch.classList.add("hit");
    ch.parentElement.classList.add("is-stamped");
    stage.classList.remove("is-hit");
    void stage.offsetWidth;
    stage.classList.add("is-hit");
    const c = canvas.getBoundingClientRect();
    const l = ch.getBoundingClientRect();
    const x = (l.left + l.width / 2 - c.left) / c.width * canvas.clientWidth;
    const y = (l.top + l.height / 2 - c.top) / c.height * canvas.clientHeight;
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = 0.8 + Math.random() * 2.2;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 1, c: Math.random() < 0.6 ? "255,255,255" : "255,158,27" });
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }, i * 140));
}

function print() {
  if (reduce.matches) { letters.forEach(ch => ch.classList.add("hit")); letters[0]?.parentElement.classList.add("is-stamped"); return; }
  cancelAnimationFrame(raf);
  fit();
  sparks = [];
  start = 0;
  root.classList.remove("is-done");
  root.classList.add("is-printing");
  stage.style.setProperty("--p", 0);
  raf = requestAnimationFrame(frame);
}

addEventListener("resize", fit);

if (matchMedia("(pointer: fine)").matches && !reduce.matches) {
  root.addEventListener("pointermove", e => {
    const r = root.getBoundingClientRect();
    root.style.setProperty("--mx", `${e.clientX - r.left}px`);
    root.style.setProperty("--my", `${e.clientY - r.top}px`);
    root.style.setProperty("--tx", ((e.clientX / innerWidth) - 0.5).toFixed(3));
    root.style.setProperty("--ty", ((e.clientY / innerHeight) - 0.5).toFixed(3));
  });
}

const img = stage.querySelector(".cs-print");
(img.complete ? Promise.resolve() : img.decode().catch(() => {})).then(() => setTimeout(print, 350));
