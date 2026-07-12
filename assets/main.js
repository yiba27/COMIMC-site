/* COMI MC [Ruthenium Server] — JS compartido */

const SERVER_IP = "COMIMC.MINEHOST.PRO";

// API de estadísticas del servidor (mod PlanStats, puerto 8805).
//
// - En local (probando en la misma PC del server) usa localhost:8805.
// - Ya publicada en internet usa la URL pública de abajo.
//
// TODO: cuando contrates el host, reemplaza STATS_API_PUBLIC por la URL real
// donde expongas el puerto 8805 (por HTTPS, con reverse proxy/túnel).
const STATS_API_PUBLIC = "https://stats.comimc.minehost.pro"; // <-- DUMMY: cambiar por la URL real
const STATS_API_LOCAL = "http://localhost:8805";

const STATS_API_BASE =
  location.protocol === "file:" ||
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    ? STATS_API_LOCAL
    : STATS_API_PUBLIC;

/* ---------- nav móvil ---------- */

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

/* ---------- copiar IP ---------- */

document.querySelectorAll(".ip-copy").forEach((btn) => {
  const hint = btn.querySelector(".hint");
  const original = hint ? hint.textContent : "";
  const showCopied = () => {
    btn.classList.add("copied");
    if (hint) hint.textContent = "¡Copiada!";
    setTimeout(() => {
      btn.classList.remove("copied");
      if (hint) hint.textContent = original;
    }, 2000);
  };
  const legacyCopy = () => {
    const ta = document.createElement("textarea");
    ta.value = SERVER_IP;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    return ok;
  };
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(SERVER_IP);
      showCopied();
    } catch {
      if (legacyCopy()) {
        showCopied();
      } else if (hint) {
        hint.textContent = "Copia manual: " + SERVER_IP;
      }
    }
  });
});

/* ---------- reveal de secciones al hacer scroll ---------- */

(function () {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sections = document.querySelectorAll(".section");
  if (prefersReduced || !sections.length) return;
  document.documentElement.classList.add("reveal-ready");

  const reveal = () => {
    const trigger = window.innerHeight * 0.9;
    let remaining = 0;
    sections.forEach((s) => {
      if (s.classList.contains("in-view")) return;
      if (s.getBoundingClientRect().top < trigger) s.classList.add("in-view");
      else remaining++;
    });
    if (remaining === 0) window.removeEventListener("scroll", onScroll);
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      reveal();
      ticking = false;
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  reveal();

  // Failsafe: nunca dejar contenido oculto si algo falla.
  setTimeout(() => sections.forEach((s) => s.classList.add("in-view")), 2500);
})();

/* ---------- rankings y buscador de jugadores (PlanStats) ---------- */

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function formatPlaytime(ms) {
  const min = Math.floor((ms || 0) / 60000);
  const h = Math.floor(min / 60);
  return h > 0 ? `${h}h ${min % 60}m` : `${min}m`;
}
function formatDistance(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m || 0)} m`;
}
function numFmt(n) {
  return Number(n || 0).toLocaleString("es-AR");
}

const STATS_CATS = [
  { key: "kills", label: "PvP Kills", head: "PvP Kills" },
  { key: "kd", label: "K/D", head: "K/D", kd: true },
  { key: "mobkills", label: "Mobs", head: "Mobs eliminados" },
  { key: "deaths", label: "Muertes", head: "Muertes" },
  { key: "playtime", label: "Tiempo", head: "Tiempo jugado", fmt: formatPlaytime },
  { key: "blocks", label: "Bloques", head: "Bloques puestos", fmt: numFmt },
  { key: "distance", label: "Distancia", head: "Distancia recorrida", fmt: formatDistance },
];

function initRankings() {
  const tabs = document.querySelector("[data-ranking-tabs]");
  const body = document.querySelector("[data-ranking-body]");
  const valHead = document.querySelector("[data-ranking-valhead]");
  const note = document.querySelector("[data-ranking-note]");
  if (!tabs || !body || !valHead) return;

  const msg = (t) => `<tr><td colspan="3" class="rk-msg">${t}</td></tr>`;

  async function loadRanking(cat) {
    valHead.textContent = cat.head;
    body.innerHTML = msg("Cargando…");
    if (note) note.textContent = "";
    try {
      const res = await fetch(`${STATS_API_BASE}/api/top/${cat.key}?count=15`);
      if (!res.ok) throw new Error("http " + res.status);
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) {
        body.innerHTML = msg(`Todavía no hay jugadores con “${cat.head}” registrado.`);
        return;
      }
      body.innerHTML = data.map((row, i) => {
        const val = cat.kd
          ? `${row.kd} <span class="rk-sub">(${row.kills}/${row.deaths})</span>`
          : (cat.fmt ? cat.fmt(row.value) : numFmt(row.value));
        return `<tr><td class="rk-pos">${i + 1}</td><td>${escapeHtml(row.name)}</td><td>${val}</td></tr>`;
      }).join("");
    } catch {
      body.innerHTML = msg("No se pudieron cargar los rankings.");
      if (note) note.textContent = "El panel de estadísticas del servidor no está accesible en este momento (el servidor debe estar online y su API alcanzable).";
    }
  }

  STATS_CATS.forEach((cat, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "stat-tab" + (i === 0 ? " active" : "");
    btn.textContent = cat.label;
    btn.addEventListener("click", () => {
      tabs.querySelectorAll(".stat-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      loadRanking(cat);
    });
    tabs.appendChild(btn);
  });

  loadRanking(STATS_CATS[0]);
}

function initPlayerSearch() {
  const form = document.querySelector("[data-player-form]");
  const input = document.querySelector("[data-player-input]");
  const result = document.querySelector("[data-player-result]");
  if (!form || !input || !result) return;

  const card = (p) => {
    const stats = [
      { n: formatPlaytime(p.playtime_ms), l: "Tiempo jugado" },
      { n: numFmt(p.pvp_kills), l: "PvP Kills" },
      { n: numFmt(p.pvp_deaths), l: "PvP Muertes" },
      { n: (p.kd != null ? p.kd : "—"), l: "K/D" },
      { n: numFmt(p.deaths), l: "Muertes totales" },
      { n: numFmt(p.mob_kills), l: "Mobs eliminados" },
      { n: numFmt(p.blocks_placed), l: "Bloques puestos" },
      { n: formatDistance(p.distance_m), l: "Distancia" },
    ];
    return `<div class="player-card">
      <h3>${escapeHtml(p.name)}</h3>
      <div class="player-stats">
        ${stats.map((s) => `<div class="ps"><span class="n">${s.n}</span><span class="l">${s.l}</span></div>`).join("")}
      </div>
    </div>`;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    result.innerHTML = `<p class="rk-msg">Buscando a “${escapeHtml(name)}”…</p>`;
    try {
      const res = await fetch(`${STATS_API_BASE}/api/player/${encodeURIComponent(name)}`);
      if (res.status === 404) {
        result.innerHTML = `<p class="rk-msg">No hay estadísticas para “${escapeHtml(name)}”.</p>`;
        return;
      }
      if (!res.ok) throw new Error("http " + res.status);
      const p = await res.json();
      result.innerHTML = card(p);
    } catch {
      result.innerHTML = `<p class="rk-msg">No se pudo consultar. Comprueba que el servidor esté online.</p>`;
    }
  });
}

initRankings();
initPlayerSearch();
