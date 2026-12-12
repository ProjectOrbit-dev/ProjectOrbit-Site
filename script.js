(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = window.matchMedia("(hover: hover)").matches;

  /* ---------- Sternenhimmel ---------- */
  const canvas = document.getElementById("stars");
  const ctx = canvas.getContext("2d");
  let stars = [];

  function resizeStars() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((window.innerWidth * window.innerHeight) / 9000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight * 0.7,
      r: Math.random() * 1.3 + 0.3,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  // Sterne werden nur einmal gemalt (und neu bei Größenänderung), nicht in jedem Frame
  function drawStars() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.fillStyle = "#fff";
    for (const s of stars) {
      const fade = 1 - s.y / (window.innerHeight * 0.7);
      ctx.globalAlpha = Math.max(0, (0.5 + 0.5 * Math.sin(s.phase)) * fade);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let resizeTimer;
  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  resizeStars();
  drawStars();
  window.addEventListener("resize", () => {
    // Auf dem Handy löst das Ein-/Ausblenden der Adressleiste resize aus: kleine Höhenänderungen ignorieren
    if (window.innerWidth === lastW && Math.abs(window.innerHeight - lastH) < 120) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      lastW = window.innerWidth;
      lastH = window.innerHeight;
      resizeStars();
      drawStars();
    }, 150);
  });

  /* ---------- Mobile Navigation ---------- */
  const navToggle = document.querySelector(".nav-toggle");
  const navLinks = document.getElementById("nav-links");

  function setNav(open) {
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
    navLinks.classList.toggle("is-open", open);
  }
  navToggle.addEventListener("click", () => setNav(navToggle.getAttribute("aria-expanded") !== "true"));
  navLinks.addEventListener("click", (e) => {
    if (e.target.closest("a")) setNav(false);
  });

  /* ---------- Scroll-Reveal ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el, i) => {
      el.style.transitionDelay = `${(i % 4) * 70}ms`;
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- Dauer-Animationen anhalten, wenn sie nicht zu sehen sind ---------- */
  if ("IntersectionObserver" in window) {
    const pauseIo = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.classList.toggle("is-offscreen", !entry.isIntersecting);
    });
    document.querySelectorAll(".screen, .mute-visual").forEach((el) => pauseIo.observe(el));
  }

  /* ---------- Experimentell: Download erst nach Bestätigung ---------- */
  const expDialog = document.getElementById("exp-dialog");
  const expOpen = document.getElementById("exp-open");
  const expRead = document.getElementById("exp-read");
  const expRisk = document.getElementById("exp-risk");
  const expDownload = document.getElementById("exp-download");
  const EXP_FILE = "https://github.com/ProjectOrbit-dev/ProjectOrbit-Site/releases/latest/download/ProjectOrbit-Experimentell-Setup.exe";

  function updateExpDownload() {
    const ok = expRead.checked && expRisk.checked;
    expDownload.classList.toggle("is-locked", !ok);
    expDownload.setAttribute("aria-disabled", String(!ok));
    expDownload.tabIndex = ok ? 0 : -1;
    expDownload.textContent = ok ? "⬇ Auf eigene Gefahr herunterladen" : "Erst beide Punkte bestätigen";
    // Der Link zur Datei existiert nur, solange beide Häkchen gesetzt sind
    if (ok) {
      expDownload.href = EXP_FILE;
      expDownload.setAttribute("download", "");
    } else {
      expDownload.removeAttribute("href");
      expDownload.removeAttribute("download");
    }
  }

  if (expDialog && expOpen) {
    expOpen.addEventListener("click", () => {
      expRead.checked = false;
      expRisk.checked = false;
      updateExpDownload();
      if (typeof expDialog.showModal === "function") expDialog.showModal();
      else expDialog.setAttribute("open", "");
      expDialog.querySelector(".exp-terms").scrollTop = 0;
      expDialog.scrollTop = 0; // auf dem Handy mit der Überschrift beginnen
    });
    expRead.addEventListener("change", updateExpDownload);
    expRisk.addEventListener("change", updateExpDownload);
    expDownload.addEventListener("click", (e) => {
      if (expDownload.classList.contains("is-locked")) {
        e.preventDefault();
        return;
      }
      setTimeout(() => expDialog.close(), 300);
    });
    expDialog.addEventListener("click", (e) => {
      if (e.target === expDialog) expDialog.close(); // Klick auf den abgedunkelten Hintergrund
    });
  }

  /* ---------- Download-Zähler (echte Zahl aus GitHub Releases) ---------- */
  const DL_MIN = 50; // erst ab dieser Zahl einblenden
  const dlCount = document.getElementById("dl-count");
  const fmt = new Intl.NumberFormat("de-DE");

  function showDownloads(n) {
    if (!dlCount || !(n >= DL_MIN)) return;
    dlCount.textContent = "⬇ " + fmt.format(n) + " Downloads";
    dlCount.hidden = false;
  }

  if (dlCount) {
    let cached = null;
    try { cached = JSON.parse(sessionStorage.getItem("orbit-dl") || "null"); } catch (e) { /* kein Speicher */ }
    if (cached && Date.now() - cached.t < 10 * 60 * 1000) {
      showDownloads(cached.n);
    } else {
      fetch("https://api.github.com/repos/ProjectOrbit-dev/ProjectOrbit-Site/releases?per_page=100")
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((releases) => {
          const n = releases.reduce((sum, rel) => sum + rel.assets
            .filter((a) => /^ProjectOrbit-.*\.exe$/i.test(a.name))
            .reduce((s, a) => s + a.download_count, 0), 0);
          try { sessionStorage.setItem("orbit-dl", JSON.stringify({ n, t: Date.now() })); } catch (e) { /* egal */ }
          showDownloads(n);
        })
        .catch(() => { /* ohne Zahl weiter */ });
    }
  }

  /* ---------- Sterne-Bewertung (Cloudflare Worker) ---------- */
  const rating = document.getElementById("rating");
  const ratingApi = rating ? (rating.dataset.api || "").replace(/\/$/, "") : "";
  if (rating && ratingApi) {
    const stars = [...rating.querySelectorAll(".star")];
    const ratingText = document.getElementById("rating-text");
    const ratingNote = document.getElementById("rating-note");
    let state = { count: 0, average: 0, mine: 0, canRate: false };
    let busy = false;
    let notice = "";

    function paint(value) {
      stars.forEach((s, i) => {
        const fill = Math.max(0, Math.min(1, value - i)); // halbe Sterne beim Durchschnitt
        s.style.setProperty("--fill", (fill * 100) + "%");
      });
    }

    function render() {
      paint(state.mine || state.average);
      rating.classList.toggle("is-locked", !state.canRate);
      stars.forEach((s) => {
        s.setAttribute("aria-disabled", String(!state.canRate));
        const on = Number(s.dataset.v) === state.mine;
        s.setAttribute("aria-checked", String(on));
        s.tabIndex = on || (!state.mine && s.dataset.v === "1") ? 0 : -1;
      });
      const avg = state.average.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      let text = state.count
        ? avg + " von 5 · " + fmt.format(state.count) + (state.count === 1 ? " Bewertung" : " Bewertungen")
        : "Noch keine Bewertungen";
      if (state.mine) text += " · deine: " + state.mine + "★";
      ratingText.textContent = notice || text;
    }

    function say(msg) {
      notice = msg;
      render();
      clearTimeout(say.t);
      say.t = setTimeout(() => { notice = ""; render(); }, 6000);
    }

    function vote(v) {
      if (!state.canRate) { say("Erst herunterladen, dann bewerten."); return; }
      if (busy) return;
      busy = true;
      rating.classList.add("is-busy");
      fetch(ratingApi + "/rating", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stars: v }),
      })
        .then((r) => r.json().then((data) => (r.ok ? data : Promise.reject(data.error))))
        .then((data) => { state = data; notice = ""; render(); })
        .catch((err) => say(err === "download_required"
          ? "Gerade erst heruntergeladen? Versuch es in einer Minute noch einmal."
          : "Bewertung gerade nicht möglich. Bitte später noch einmal versuchen."))
        .finally(() => { busy = false; rating.classList.remove("is-busy"); });
    }

    stars.forEach((s, i) => {
      s.addEventListener("mouseenter", () => { if (state.canRate) paint(i + 1); });
      s.addEventListener("focus", () => { if (state.canRate) paint(i + 1); });
      s.addEventListener("click", () => vote(i + 1));
      s.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        stars[Math.max(0, Math.min(4, i + d))].focus();
      });
    });
    rating.addEventListener("mouseleave", render);
    rating.addEventListener("focusout", (e) => { if (!rating.contains(e.relatedTarget)) render(); });

    // Bewerten erst nach einem Download über diese Website
    function markDownload() {
      try { navigator.sendBeacon(ratingApi + "/downloaded"); } catch (e) { /* egal */ }
      state.canRate = true;
      render();
    }
    const dlStandard = document.getElementById("dl-standard");
    if (dlStandard) dlStandard.addEventListener("click", markDownload);
    if (expDownload) expDownload.addEventListener("click", () => {
      if (!expDownload.classList.contains("is-locked")) markDownload();
    });

    fetch(ratingApi + "/rating")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        state = data;
        render();
        rating.hidden = false;
        ratingNote.hidden = false;
      })
      .catch(() => { /* Dienst nicht erreichbar: Sterne bleiben ausgeblendet */ });
  }

  /* ---------- Insel-Demo ---------- */
  const island = document.getElementById("island");
  const hint = document.getElementById("screen-hint");
  const tabs = [...island.querySelectorAll('[role="tab"]')];
  const panels = [...island.querySelectorAll(".panel")];
  let closeTimer;

  if (!canHover) hint.textContent = "Tippe auf die Insel ↑";

  function setOpen(open) {
    island.classList.toggle("is-open", open);
    island.setAttribute("aria-expanded", String(open));
    island.setAttribute("aria-label", open ? "Insel" : "Insel öffnen");
    hint.style.opacity = open ? "0" : "1";
  }

  if (canHover) {
    island.addEventListener("mouseenter", () => {
      clearTimeout(closeTimer);
      setOpen(true);
    });
    // Zuklapp-Verzögerung wie in der App
    island.addEventListener("mouseleave", () => {
      closeTimer = setTimeout(() => setOpen(false), 400);
    });
  }

  island.addEventListener("click", () => {
    if (!island.classList.contains("is-open")) setOpen(true);
  });
  island.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === island) {
      e.preventDefault();
      setOpen(!island.classList.contains("is-open"));
    }
    if (e.key === "Escape") {
      setOpen(false);
      island.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!island.contains(e.target)) setOpen(false);
  });

  function selectTab(tab) {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    panels.forEach((p) => p.classList.toggle("is-active", p.dataset.panel === tab.dataset.tab));
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", (e) => {
      e.stopPropagation();
      selectTab(tab);
    });
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const next = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
        selectTab(next);
        next.focus();
      }
    });
  });

  // System: Mikro-Mute
  const muteBtn = document.getElementById("mute-btn");
  muteBtn.setAttribute("aria-pressed", "false");
  muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const muted = muteBtn.getAttribute("aria-pressed") !== "true";
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.textContent = muted ? "🎙 Mikro ist stumm" : "🎙 Mikro stumm (alle Apps)";
    island.classList.toggle("is-muted", muted);
  });

  // Rec: Aufnahme an/aus
  const recBtn = document.getElementById("rec-btn");
  recBtn.setAttribute("aria-pressed", "false");
  recBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const rec = recBtn.getAttribute("aria-pressed") !== "true";
    recBtn.setAttribute("aria-pressed", String(rec));
    recBtn.innerHTML = `<span class="rec-dot"></span> ${rec ? "Video stoppen" : "Video starten"}`;
  });

  /* ==========================================================
     Stile der App: Designs, Form, Deckkraft, Rand, Song-Leiste, Schnee
     Werte aus der App (ThemeService, IslandWindow, WaveBar, SnowLayer)
     ========================================================== */
  const THEMES = {
    Black: [0x0a0a0c, 0x000000],
    Graphite: [0x3a3d44, 0x202227],
    Lavender: [0x5b5377, 0x34304a],
    Sage: [0x4c6259, 0x2a3833],
  };
  const STORE_KEY = "orbit-style";
  const style = { theme: "Black", custom: "#5b5377", shape: "floating", wave: "bars", opacity: 75, snow: true, rim: true };
  try {
    Object.assign(style, JSON.parse(localStorage.getItem(STORE_KEY) || "{}"));
  } catch (_) { /* ohne gespeicherte Auswahl starten */ }

  const rgb = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const hexToInt = (hex) => parseInt(hex.replace("#", ""), 16) || 0x5b5377;

  function themeColors() {
    if (style.theme === "Eigene") {
      const c = rgb(hexToInt(style.custom));
      return [c, c.map((v) => Math.floor(v * 0.55))]; // unten etwas dunkler, wie in der App
    }
    const t = THEMES[style.theme] || THEMES.Black;
    return [rgb(t[0]), rgb(t[1])];
  }

  const root = document.documentElement;
  function applyStyle() {
    const [top, bottom] = themeColors();
    const a = style.opacity / 100;
    root.style.setProperty(
      "--isl-bg",
      `linear-gradient(180deg, rgba(${top.join(",")},${a}), rgba(${bottom.join(",")},${a}))`
    );
    root.dataset.shape = style.shape;
    root.dataset.rim = style.rim ? "on" : "off";

    document.querySelectorAll("[data-theme]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === style.theme)));
    document.querySelectorAll("[data-shape]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shape === style.shape)));
    document.querySelectorAll("[data-wave]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.wave === style.wave)));
    const sw = document.getElementById("custom-swatch");
    if (sw) sw.style.background = style.custom;
    const out = document.getElementById("opacity-out");
    if (out) out.textContent = `${style.opacity} %`;

    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(style));
    } catch (_) { /* Speichern ist nur Komfort */ }
    wakeLoop();
  }

  // Bedienelemente
  document.querySelectorAll("button[data-theme]").forEach((b) =>
    b.addEventListener("click", () => { style.theme = b.dataset.theme; applyStyle(); })
  );
  /* ---------- Eigener Farbwähler ---------- */
  const cp = document.getElementById("cp");
  const cpBtn = document.querySelector(".custom-btn");
  if (cp && cpBtn) {
    const sv = document.getElementById("cp-sv");
    const svKnob = document.getElementById("cp-sv-knob");
    const hue = document.getElementById("cp-hue");
    const hueKnob = document.getElementById("cp-hue-knob");
    const hexIn = document.getElementById("cp-hex");
    const preview = document.getElementById("cp-preview");
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    const hexToHsv = (hex) => {
      const [r, g, b] = rgb(hexToInt(hex)).map((v) => v / 255);
      const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      let h = 0;
      if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
    };
    const hsvToHex = ({ h, s, v }) => {
      const f = (n) => {
        const k = (n + h / 60) % 6;
        return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
      };
      return "#" + [f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
    };

    let hsv = hexToHsv(style.custom);

    function render(fromHexInput) {
      const hex = hsvToHex(hsv);
      sv.style.setProperty("--hue", `hsl(${hsv.h}, 100%, 50%)`);
      svKnob.style.left = `${hsv.s * 100}%`;
      svKnob.style.top = `${(1 - hsv.v) * 100}%`;
      svKnob.style.background = hex;
      hueKnob.style.left = `${(hsv.h / 360) * 100}%`;
      hueKnob.style.background = `hsl(${hsv.h}, 100%, 50%)`;
      preview.style.background = `linear-gradient(180deg, ${hex}, ${hsvToHex({ ...hsv, v: hsv.v * 0.55 })})`;
      sv.setAttribute("aria-valuenow", String(Math.round(hsv.s * 100)));
      sv.setAttribute("aria-valuetext", `Sättigung ${Math.round(hsv.s * 100)} %, Helligkeit ${Math.round(hsv.v * 100)} %`);
      hue.setAttribute("aria-valuenow", String(Math.round(hsv.h)));
      if (!fromHexInput) hexIn.value = hex.slice(1);
      cp.querySelectorAll(".cp-presets button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.hex === hex)));
    }
    function commit(fromHexInput) {
      style.custom = hsvToHex(hsv);
      style.theme = "Eigene";
      render(fromHexInput);
      applyStyle();
    }

    function setOpenCp(open) {
      cp.hidden = !open;
      cpBtn.setAttribute("aria-expanded", String(open));
      if (open) { hsv = hexToHsv(style.custom); render(); }
    }
    cpBtn.addEventListener("click", () => setOpenCp(cp.hidden));
    document.getElementById("cp-done").addEventListener("click", () => { setOpenCp(false); cpBtn.focus(); });
    cp.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { setOpenCp(false); cpBtn.focus(); }
    });
    document.querySelectorAll("button[data-theme]:not(.custom-btn)").forEach((b) =>
      b.addEventListener("click", () => setOpenCp(false))
    );

    // Ziehen mit Maus, Finger oder Stift
    function drag(el, onMove) {
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.focus({ preventScroll: true });
        const move = (ev) => {
          const r = el.getBoundingClientRect();
          onMove(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1));
          commit();
        };
        move(e);
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", () => el.removeEventListener("pointermove", move), { once: true });
        el.addEventListener("pointercancel", () => el.removeEventListener("pointermove", move), { once: true });
      });
    }
    drag(sv, (x, y) => { hsv.s = x; hsv.v = 1 - y; });
    drag(hue, (x) => { hsv.h = x * 359.9; });

    // Tastatur: Pfeiltasten, mit Umschalt in größeren Schritten
    sv.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 0.1 : 0.02;
      const map = { ArrowLeft: ["s", -step], ArrowRight: ["s", step], ArrowUp: ["v", step], ArrowDown: ["v", -step] };
      if (!map[e.key]) return;
      e.preventDefault();
      hsv[map[e.key][0]] = clamp(hsv[map[e.key][0]] + map[e.key][1], 0, 1);
      commit();
    });
    hue.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 20 : 4;
      const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      hsv.h = clamp(hsv.h + d, 0, 359.9);
      commit();
    });

    hexIn.addEventListener("input", () => {
      const v = hexIn.value.replace(/[^0-9a-f]/gi, "").slice(0, 6);
      if (v !== hexIn.value) hexIn.value = v;
      if (v.length === 6) { hsv = hexToHsv("#" + v); commit(true); }
    });
    hexIn.addEventListener("blur", () => render());

    cp.querySelectorAll(".cp-presets button").forEach((b) =>
      b.addEventListener("click", () => { hsv = hexToHsv(b.dataset.hex); commit(); })
    );
  }
  document.querySelectorAll("button[data-shape]").forEach((b) =>
    b.addEventListener("click", () => { style.shape = b.dataset.shape; applyStyle(); })
  );
  document.querySelectorAll("button[data-wave]").forEach((b) =>
    b.addEventListener("click", () => { style.wave = b.dataset.wave; applyStyle(); })
  );
  const opacityInput = document.getElementById("opacity");
  if (opacityInput) {
    opacityInput.value = style.opacity;
    opacityInput.addEventListener("input", () => { style.opacity = Number(opacityInput.value); applyStyle(); });
  }
  const snowInput = document.getElementById("snow-on");
  if (snowInput) {
    snowInput.checked = style.snow;
    snowInput.addEventListener("change", () => { style.snow = snowInput.checked; applyStyle(); });
  }
  const rimInput = document.getElementById("rim-on");
  if (rimInput) {
    rimInput.checked = style.rim;
    rimInput.addEventListener("change", () => { style.rim = rimInput.checked; applyStyle(); });
  }

  /* ---------- Song-Leiste (WaveBar der App) ---------- */
  // Zier-Wellenform aus dem Titelnamen, wie in der App (keine echte Audio-Analyse)
  function makeHeights(key) {
    let seed = 2166136261;
    for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    let s = seed;
    const rnd = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const raw = Array.from({ length: 120 }, rnd);
    const offset = seed % 7;
    return raw.map((v0, i) => {
      const v = 0.25 * raw[Math.max(0, i - 1)] + 0.5 * v0 + 0.25 * raw[Math.min(119, i + 1)];
      const env = 0.72 + 0.28 * Math.sin(i * 0.09 + offset);
      return Math.min(1, Math.max(0.12, 0.2 + 0.8 * Math.pow(v, 0.8) * env));
    });
  }
  const HEIGHTS = makeHeights("Midnight Drive");
  const REST = "rgba(255,255,255,0.29)";

  function drawWave(p) {
    const c = p.wave;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const xp = w * p.pos, mid = h / 2;

    if (style.wave === "line") {
      g.fillStyle = REST; roundRect(g, 0, mid - 2, w, 4, 2);
      g.fillStyle = "#fff"; if (xp > 0) roundRect(g, 0, mid - 2, xp, 4, 2);
      g.beginPath(); g.arc(Math.min(Math.max(xp, 5), w - 5), mid, 5, 0, Math.PI * 2); g.fill();
    } else if (style.wave === "sine") {
      const amp = h * 0.28, wl = 28, taper = 16;
      g.lineWidth = 2.6; g.lineCap = "round"; g.lineJoin = "round";
      if (xp > 1) {
        g.strokeStyle = "#fff"; g.beginPath();
        for (let x = 0; x <= xp; x += 2) {
          const a = amp * Math.min(1, (xp - x) / taper);
          const y = mid + a * Math.sin((x / wl) * 2 * Math.PI - p.phase);
          x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      }
      if (xp < w) { g.strokeStyle = REST; g.beginPath(); g.moveTo(Math.max(0, xp), mid); g.lineTo(w, mid); g.stroke(); }
    } else {
      const bw = 3, gap = 2, count = Math.max(1, Math.floor((w + gap) / (bw + gap)));
      for (let i = 0; i < count; i++) {
        const hi = HEIGHTS[Math.min(119, Math.floor(((i + 0.5) / count) * 120))];
        const bh = Math.max(3, hi * h), x = i * (bw + gap);
        g.fillStyle = REST; roundRect(g, x, mid - bh / 2, bw, bh, 1.5);
        if (x < xp) {
          g.save(); g.beginPath(); g.rect(0, 0, xp, h); g.clip();
          g.fillStyle = "#fff"; roundRect(g, x, mid - bh / 2, bw, bh, 1.5);
          g.restore();
        }
      }
    }
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
    g.fill();
  }

  /* ---------- Schnee (SnowLayer der App) ---------- */
  const FLAKE_ALPHA = [0x55 / 255, 0x88 / 255, 0xc0 / 255];
  function newFlake(w, h, anywhere) {
    const size = 0.9 + Math.random() * 1.9;
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -size * 2 - Math.random() * 20,
      r: size,
      speed: 14 + size * 12 + Math.random() * 10,
      sway: 4 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
      a: FLAKE_ALPHA[Math.min(2, Math.floor(size))],
    };
  }
  function drawSnow(p, dt) {
    const c = p.snow;
    const w = c.clientWidth, h = c.clientHeight;
    const g = c.getContext("2d");
    if (!style.snow || !p.isOpen() || !w || !h) {
      if (p.flakes.length) { p.flakes = []; g.clearRect(0, 0, c.width, c.height); }
      return;
    }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const target = Math.round((140 * 0.4 * w * h) / (520 * 320)); // Dichte 40 % wie in der App
    const fresh = p.flakes.length === 0;
    while (p.flakes.length < target) p.flakes.push(newFlake(w, h, fresh));
    p.flakes.length = Math.min(p.flakes.length, target);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < p.flakes.length; i++) {
      const f = p.flakes[i];
      f.y += f.speed * dt; f.phase += dt * 1.6;
      if (f.y - f.r > h) p.flakes[i] = newFlake(w, h, false);
      g.globalAlpha = f.a; g.fillStyle = "#fff";
      g.beginPath(); g.arc(f.x + Math.sin(f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  /* ---------- Player je Insel ---------- */
  function makePlayer(islandEl, waveId, snowId, playId, stageEl) {
    const p = {
      island: islandEl,
      wave: document.getElementById(waveId),
      snow: document.getElementById(snowId),
      playBtn: document.getElementById(playId),
      pos: 0.3, phase: 0, playing: true, visible: true, flakes: [],
      isOpen: () => islandEl.classList.contains("is-open"),
    };
    if (!p.wave || !p.snow) return null;
    if (p.playBtn) {
      p.playBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        p.playing = !p.playing;
        p.playBtn.textContent = p.playing ? "❚❚" : "▶";
        p.playBtn.setAttribute("aria-label", p.playing ? "Pause" : "Abspielen");
        islandEl.classList.toggle("is-paused", !p.playing);
        wakeLoop();
      });
    }
    p.wave.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = p.wave.getBoundingClientRect();
      p.pos = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); // Klick = Spulen
      drawWave(p);
    });
    if ("IntersectionObserver" in window && stageEl) {
      new IntersectionObserver((entries) => {
        p.visible = entries[0].isIntersecting;
        wakeLoop();
      }).observe(stageEl);
    }
    new MutationObserver(wakeLoop).observe(islandEl, { attributes: true, attributeFilter: ["class"] });
    return p;
  }

  const players = [
    makePlayer(document.getElementById("island"), "demo-wave", "demo-snow", "play", document.querySelector(".screen")),
    makePlayer(document.getElementById("style-island"), "style-wave", "style-snow", "style-play", document.querySelector(".styler-stage")),
  ].filter(Boolean);

  // Eine gemeinsame Schleife mit ~30 Bildern pro Sekunde, nur solange eine offene Insel zu sehen ist
  let looping = false, lastT = 0, acc = 0;
  const active = (p) => p.visible && p.isOpen();
  function wakeLoop() {
    players.forEach((p) => drawWave(p));
    if (looping || !players.some(active)) return;
    looping = true;
    lastT = performance.now();
    requestAnimationFrame(loop);
  }
  function loop(now) {
    const live = players.filter(active);
    if (!live.length) {
      looping = false;
      players.forEach((p) => drawSnow(p, 0)); // Schnee aufräumen
      return;
    }
    acc += now - lastT; lastT = now;
    if (acc >= 33) {
      const dt = Math.min(acc / 1000, 0.1); acc = 0;
      for (const p of live) {
        if (p.playing) { p.pos = (p.pos + dt / 200) % 1; p.phase += dt * 2.9; } // ~3:20 Songlänge
        drawWave(p);
        drawSnow(p, reduceMotion ? 0 : dt);
      }
    }
    requestAnimationFrame(loop);
  }

  // Vorschau-Insel auf- und zuklappen, um die Feder-Animation zu sehen
  const styleIsland = document.getElementById("style-island");
  const styleToggle = document.getElementById("style-toggle");
  if (styleIsland && styleToggle) {
    styleToggle.addEventListener("click", () => {
      const open = !styleIsland.classList.contains("is-open");
      styleIsland.classList.toggle("is-open", open);
      styleToggle.textContent = open ? "Zuklappen" : "Aufklappen";
    });
  }

  window.addEventListener("resize", () => players.forEach((p) => drawWave(p)));
  applyStyle();
})();
