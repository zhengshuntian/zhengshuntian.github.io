// 1) Radar illustration  2) publication filters  3) live star counts. No dependencies.
(function () {
  "use strict";
  document.documentElement.classList.remove("js-off");

  /* ---------- Radar illustration (simulated, not measured data) ---------- */
  const cv = document.getElementById("radar");
  if (cv && cv.getContext) {
    const COLS = 44, ROWS = 40, ctx = cv.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const say = document.getElementById("say"), pause = document.getElementById("pause");
    const btns = [...document.querySelectorAll("[data-step]")];
    const TEXT = [
      "The radar returns energy on a coarse grid. The person is mixed with walls, furniture and a moving echo.",
      "Doppler tells motion apart. Checking it against how a body can move keeps the person and drops the rest.",
      "With the clutter gone, a small network has enough to recover the joints."
    ];
    let step = 0, playing = !still, visible = true, t = still ? 2.2 : 0, last = 0, hold = 0;
    const mix = [1, 0, 0]; // eased weight of each step

    // Deterministic noise, so that the picture is stable between frames.
    const noise = Float32Array.from({ length: COLS * ROWS }, (_, i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); });
    const clutter = [[5, 30, 3.2, 4.5, .75], [38, 33, 4.2, 3, .85], [40, 9, 2.4, 5, .5], [14, 6, 4.5, 1.8, .4], [22, 38.5, 13, 1.1, .5]];

    function joints(time) {
      const w = time * 3.1, x = 22 + Math.sin(time * 0.42) * 7, dir = Math.cos(time * 0.42) >= 0 ? 1 : -1;
      const bob = Math.abs(Math.sin(w)) * 0.5, hip = { x, y: 22.5 - bob }, neck = { x: x + 0.4 * dir, y: 12 - bob };
      const limb = (o, l1, l2, a, bend) => { const m = { x: o.x + Math.sin(a) * l1, y: o.y + Math.cos(a) * l1 }; return [m, { x: m.x + Math.sin(a + bend) * l2, y: m.y + Math.cos(a + bend) * l2 }]; };
      const sw = Math.sin(w), hipL = { x: hip.x - 1.4, y: hip.y + 0.3 }, hipR = { x: hip.x + 1.4, y: hip.y + 0.3 };
      const shL = { x: neck.x - 2.7, y: neck.y + 1.1 }, shR = { x: neck.x + 2.7, y: neck.y + 1.1 };
      const [kl, al] = limb(hipL, 6.6, 6.4, sw * 0.5, -dir * (0.1 + 0.5 * Math.max(0, Math.cos(w) * dir)));
      const [kr, ar] = limb(hipR, 6.6, 6.4, -sw * 0.5, -dir * (0.1 + 0.5 * Math.max(0, -Math.cos(w) * dir)));
      const [el, hl] = limb(shL, 4.9, 4.5, -sw * 0.5 - 0.12, dir * 0.4);
      const [er, hr] = limb(shR, 4.9, 4.5, sw * 0.5 + 0.12, dir * 0.4);
      return { head: { x: neck.x + 0.3 * dir, y: neck.y - 3.4 }, neck, spine: { x: (hip.x + neck.x) / 2, y: (hip.y + neck.y) / 2 }, hip, hipL, hipR, shL, shR, kl, al, kr, ar, el, hl, er, hr };
    }
    const BONES = [["head", "neck"], ["neck", "spine"], ["spine", "hip"], ["hip", "hipL"], ["hip", "hipR"], ["hipL", "kl"], ["kl", "al"], ["hipR", "kr"], ["kr", "ar"], ["neck", "shL"], ["neck", "shR"], ["shL", "el"], ["el", "hl"], ["shR", "er"], ["er", "hr"]];
    const SIZE = { head: 1.8, neck: 1.3, spine: 2, hip: 1.4 };

    function draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
      if (!W) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const cw = W / COLS, ch = H / ROWS, J = joints(t), list = Object.entries(J);
      const gate = Math.min(1, mix[1] + mix[2]), pose = mix[2], frame = Math.floor(t * 7);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        let body = 0, echo = 0, stat = 0;
        for (let k = 0; k < list.length; k++) {
          const p = list[k][1], s = SIZE[list[k][0]] || 1.35, dx = c + .5 - p.x, dy = r + .5 - p.y;
          body += Math.exp(-(dx * dx + dy * dy) / (2 * s * s)) * (0.72 + 0.28 * Math.sin(frame * 1.7 + k * 2.4));
          const ex = c + .5 - (47 - p.x * 0.55), ey = r + .5 - (p.y * 0.8 + 3);
          echo += Math.exp(-(ex * ex + ey * ey) / (2 * s * s)) * 0.3;
        }
        for (const [x, y, sx, sy, a] of clutter) stat += a * Math.exp(-((c - x) ** 2) / (2 * sx * sx) - ((r - y) ** 2) / (2 * sy * sy));
        const n = noise[(r * COLS + c + frame * 131) % noise.length];
        const raw = Math.min(1, body * 0.8 + echo + stat + n * 0.2);
        const human = Math.min(1, body * 0.95);
        const blue = raw * (1 - gate) + (echo * .22 + stat * .2 + n * 0.1) * gate;
        ctx.fillStyle = `rgba(31,80,140,${(blue * (1 - 0.4 * pose)).toFixed(3)})`;
        ctx.fillRect(c * cw, r * ch, cw - 1, ch - 1);
        if (gate > 0.01 && human > 0.1) {
          ctx.fillStyle = `rgba(205,92,20,${(human * gate * (1 - 0.6 * pose)).toFixed(3)})`;
          ctx.fillRect(c * cw, r * ch, cw - 1, ch - 1);
        }
      }
      if (pose > 0.01) {
        ctx.globalAlpha = pose; ctx.strokeStyle = "#1f3864"; ctx.fillStyle = "#1f3864"; ctx.lineWidth = Math.max(3, W / 110); ctx.lineCap = "round";
        for (const [a, b] of BONES) { ctx.beginPath(); ctx.moveTo(J[a].x * cw, J[a].y * ch); ctx.lineTo(J[b].x * cw, J[b].y * ch); ctx.stroke(); }
        for (const [k, p] of list) { ctx.beginPath(); ctx.arc(p.x * cw, p.y * ch, (k === "head" ? 1.8 : 0.62) * cw, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    }
    function setStep(n) {
      step = n; hold = 0; say.textContent = TEXT[n];
      btns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
      if (!playing) { mix.fill(0); mix[n] = 1; draw(); }
    }
    let auto = playing;
    function setPlaying(p) { playing = p; pause.textContent = p ? "Pause" : "Play"; if (p) { last = 0; requestAnimationFrame(tick); } }
    function tick(now) {
      if (!playing) return;
      if (!visible) { last = 0; return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt; hold += dt;
      for (let i = 0; i < 3; i++) mix[i] += ((i === step ? 1 : 0) - mix[i]) * Math.min(1, dt * 5);
      if (auto && hold > 4.5) setStep((step + 1) % 3);
      draw(); requestAnimationFrame(tick);
    }
    btns.forEach((b, i) => b.addEventListener("click", () => { auto = false; setStep(i); }));
    pause.addEventListener("click", () => setPlaying(!playing));
    new IntersectionObserver((e) => { const was = visible; visible = e[0].isIntersecting; if (visible && !was && playing) requestAnimationFrame(tick); }).observe(cv);
    window.addEventListener("resize", draw);
    setStep(still ? 2 : 0); draw();
    if (playing) requestAnimationFrame(tick); else pause.textContent = "Play";
  }

  /* ---------- Publication filters ---------- */
  const pubs = [...document.querySelectorAll(".pub")], chips = [...document.querySelectorAll("[data-topic-filter]")];
  const count = document.getElementById("count");
  let topic = "all";
  function apply() {
    let n = 0;
    pubs.forEach((p) => { const ok = (topic === "all" || p.dataset.topic.split(" ").includes(topic)); p.hidden = !ok; if (ok) n++; });
    document.querySelectorAll(".pubgroup").forEach((g) => { g.hidden = !g.querySelector(".pub:not([hidden])"); });
    count.textContent = n === pubs.length ? `Showing all ${n} papers` : `Showing ${n} of ${pubs.length} papers`;
  }
  chips.forEach((c) => c.addEventListener("click", () => { topic = c.dataset.topicFilter; chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c))); apply(); }));

  /* ---------- Live star counts. The numbers in the page stay if GitHub cannot be reached. ---------- */
  const slots = [...document.querySelectorAll("[data-repo]")];
  fetch("https://api.github.com/users/DandongExpress/repos?per_page=100")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((list) => {
      const live = new Map(list.map((x) => [x.name, x.stargazers_count]));
      if (!slots.every((s) => Number.isInteger(live.get(s.dataset.repo)))) return;
      let sum = 0;
      slots.forEach((s) => { const n = live.get(s.dataset.repo); s.textContent = n; sum += n;
        const box = s.closest(".n"); if (box && n) { box.hidden = false; box.nextElementSibling.hidden = true; } });
      document.getElementById("starsum").textContent = sum;
    })
    .catch(() => {});
})();
