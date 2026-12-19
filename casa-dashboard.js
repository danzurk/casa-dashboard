/*
 * casa-dashboard: dashboard personalizado para Home Assistant.
 * Um único ficheiro, JavaScript simples (sem build). Fase 1: estrutura, 3 temas,
 * barra lateral por áreas, página Início com cartões e páginas de área simples.
 *
 * Uso (vista em modo painel):
 *   type: custom:casa-dashboard
 *   weather: weather.casa
 *   tiles: [...]
 */
(() => {
  const VERSION = "0.2.0";
  const THEMES = { moderno: "Moderno", pipboy: "Pip-Boy", vaulttec: "Vault-Tec" };
  const THEME_KEY = "casa-dashboard-theme";

  const FONTS_URL =
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Oswald:wght@400;500;600&family=Lobster&family=Alfa+Slab+One&family=Righteous&family=Patrick+Hand&family=Roboto+Condensed:wght@400;500;700&family=VT323&display=swap";

  const COND = {
    "clear-night": ["Céu limpo", "weather-night"],
    cloudy: ["Nublado", "weather-cloudy"],
    fog: ["Nevoeiro", "weather-fog"],
    hail: ["Granizo", "weather-hail"],
    lightning: ["Trovoada", "weather-lightning"],
    "lightning-rainy": ["Trovoada e chuva", "weather-lightning-rainy"],
    partlycloudy: ["Pouco nublado", "weather-partly-cloudy"],
    pouring: ["Chuva forte", "weather-pouring"],
    rainy: ["Chuva", "weather-rainy"],
    snowy: ["Neve", "weather-snowy"],
    "snowy-rainy": ["Neve e chuva", "weather-snowy-rainy"],
    sunny: ["Sol", "weather-sunny"],
    windy: ["Vento", "weather-windy"],
    "windy-variant": ["Vento e nuvens", "weather-windy-variant"],
    exceptional: ["Excecional", "alert-circle-outline"],
  };

  const PRINT = {
    idle: "Parada", running: "A imprimir", pause: "Em pausa", finish: "Concluída",
    failed: "Falhou", prepare: "A preparar", init: "A iniciar", slicing: "A fatiar",
    offline: "Desligada", unknown: "Sem dados",
  };

  const DOMAIN_ICON = {
    light: "lightbulb", switch: "power-socket-eu", fan: "fan", media_player: "television",
    scene: "palette", script: "script-text-play", climate: "thermostat", cover: "window-shutter",
    input_boolean: "toggle-switch", vacuum: "robot-vacuum", camera: "cctv", lock: "lock",
  };

  const TOGGLE_DOMAINS = ["light", "switch", "fan", "input_boolean", "media_player", "climate"];

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const num = (v, d = 0) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n.toLocaleString("pt-PT", { maximumFractionDigits: d, minimumFractionDigits: d }) : "–";
  };
  const icon = (name, cls = "") => `<ha-icon class="${cls}" icon="mdi:${esc(name)}"></ha-icon>`;
  const dead = (s) => !s || s.state === "unavailable" || s.state === "unknown";

  function ensureFonts() {
    if (document.querySelector("link[data-casa-fonts]")) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = FONTS_URL;
    l.dataset.casaFonts = "1";
    document.head.appendChild(l);
  }

  class CasaDashboard extends HTMLElement {
    constructor() {
      super();
      this._root = this.attachShadow({ mode: "open" });
      this._view = "home";
      this._parts = {};
      this._forecast = null;
      this._armed = false;
      this._root.addEventListener("click", (e) => this._onClick(e));
    }

    setConfig(config) {
      this._config = {
        title: "Casa",
        weather: null,
        sun: "sun.sun",
        areas: {},
        hide_areas: [],
        tiles: [],
        ...config,
      };
      this._theme = this._initialTheme();
      if (this._hass) this._render();
    }

    set hass(h) {
      const first = !this._hass;
      this._hass = h;
      if (first) {
        ensureFonts();
        this._build();
        this._subscribeForecast();
        this._subscribeSystem();
      }
      this._syncThemeEntity();
      if (this._embeds) for (const r of this._embeds.values()) if (r.el) r.el.hass = h;
      this._schedule();
    }

    getCardSize() {
      return 20;
    }

    connectedCallback() {
      this._clock = setInterval(() => this._schedule(), 20000);
      if (this._hass && !this._unsubForecast) this._subscribeForecast();
      if (this._hass) this._subscribeSystem();
      this._schedule();
    }

    disconnectedCallback() {
      clearInterval(this._clock);
      clearInterval(this._repairsTimer);
      this._kiosk(false);
      for (const k of ["_unsubForecast", "_unsubNotif"]) {
        if (this[k]) Promise.resolve(this[k]).then((u) => typeof u === "function" && u()).catch(() => {});
        this[k] = null;
      }
    }

    /* ---------- ecrã inteiro: esconde a barra lateral e o topo do HA neste dashboard ---------- */

    _kioskWanted() {
      if (this._config.hide_ha_ui === false) return false;
      if (!this._config.hide_ha_ui) return false;
      const q = new URLSearchParams(location.search);
      return !q.has("ha") && !q.has("edit");
    }

    _kiosk(on) {
      const STYLE_ID = "casa-dashboard-kiosk";
      const targets = [];
      try {
        const ms = document.querySelector("home-assistant").shadowRoot.querySelector("home-assistant-main").shadowRoot;
        const drawer = ms.querySelector("ha-drawer");
        if (drawer && drawer.shadowRoot) targets.push([drawer.shadowRoot,
          ".sidebar-shell, aside, .mdc-drawer { display:none !important; } .app-content, .mdc-drawer-app-content { padding-left:0 !important; margin-left:0 !important; }"]);
        const panel = drawer && drawer.querySelector("partial-panel-resolver > ha-panel-lovelace");
        const root = panel && panel.shadowRoot && panel.shadowRoot.querySelector("hui-root");
        if (root && root.shadowRoot) targets.push([root.shadowRoot,
          ".header, .toolbar { display:none !important; } hui-view-container, #view { padding-top:0 !important; min-height:100vh !important; }"]);
      } catch (_) {}
      for (const [r, css] of targets) {
        const old = r.getElementById ? r.getElementById(STYLE_ID) : r.querySelector("#" + STYLE_ID);
        if (on && !old) {
          const st = document.createElement("style");
          st.id = STYLE_ID;
          st.textContent = css;
          r.appendChild(st);
        } else if (!on && old) old.remove();
      }
      if (this._app) this._app.toggleAttribute("kiosk", on);
    }

    /* ---------- sistema: notificações, atualizações e reparações ---------- */

    _subscribeSystem() {
      const c = this._hass && this._hass.connection;
      if (!c || this._unsubNotif) return;
      this._notifs = this._notifs || {};
      try {
        this._unsubNotif = c.subscribeMessage(
          (m) => {
            if (m.type === "current") this._notifs = { ...m.notifications };
            else if (m.type === "removed") for (const id of Object.keys(m.notifications)) delete this._notifs[id];
            else Object.assign(this._notifs, m.notifications);
            this._schedule();
          },
          { type: "persistent_notification/subscribe" }
        );
        Promise.resolve(this._unsubNotif).catch(() => (this._unsubNotif = null));
      } catch (_) {
        this._unsubNotif = null;
      }
      const repairs = () =>
        this._hass.callWS({ type: "repairs/list_issues" })
          .then((r) => {
            this._repairs = (r.issues || []).filter((i) => !i.ignored).length;
            this._schedule();
          })
          .catch(() => {});
      if (this._hass.callWS) {
        repairs();
        clearInterval(this._repairsTimer);
        this._repairsTimer = setInterval(repairs, 300000);
      }
    }

    _navigate(path) {
      history.pushState(null, "", path);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    }

    /* ---------- tema ---------- */

    _initialTheme() {
      let t = null;
      try {
        t = localStorage.getItem(THEME_KEY);
      } catch (_) {}
      return THEMES[t] ? t : THEMES[this._config.theme] ? this._config.theme : "moderno";
    }

    _themeFromLabel(v) {
      const k = String(v || "").toLowerCase().replace(/[^a-z]/g, "");
      return Object.keys(THEMES).find((t) => t === k || THEMES[t].toLowerCase().replace(/[^a-z]/g, "") === k);
    }

    _syncThemeEntity() {
      const id = this._config.theme_entity;
      const s = id && this._hass.states[id];
      const t = s && this._themeFromLabel(s.state);
      if (t && t !== this._theme) this._setTheme(t, false);
    }

    _setTheme(t, push = true) {
      if (!THEMES[t]) return;
      this._theme = t;
      try {
        localStorage.setItem(THEME_KEY, t);
      } catch (_) {}
      if (this._app) this._app.setAttribute("theme", t);
      const id = this._config.theme_entity;
      if (push && id && this._hass.states[id]) {
        const opts = this._hass.states[id].attributes.options || [];
        const opt = opts.find((o) => this._themeFromLabel(o) === t);
        if (opt) this._hass.callService("input_select", "select_option", { entity_id: id, option: opt });
      }
      this._render();
    }

    /* ---------- dados ---------- */

    _st(id) {
      return this._hass.states[id];
    }

    _name(id) {
      const s = this._st(id);
      const over = this._config.names && this._config.names[id];
      return over || (s && s.attributes.friendly_name) || id;
    }

    _areaOf(id) {
      const e = this._hass.entities && this._hass.entities[id];
      if (!e) return null;
      if (e.area_id) return e.area_id;
      const d = e.device_id && this._hass.devices && this._hass.devices[e.device_id];
      return (d && d.area_id) || null;
    }

    _visible(id) {
      const e = this._hass.entities && this._hass.entities[id];
      if (!e) return true;
      return !e.hidden && !e.entity_category && !e.disabled_by;
    }

    _isGroup(s) {
      return s && Array.isArray(s.attributes.entity_id);
    }

    _lights(area) {
      return Object.values(this._hass.states).filter(
        (s) =>
          s.entity_id.startsWith("light.") &&
          !this._isGroup(s) &&
          this._visible(s.entity_id) &&
          (!area || this._areaOf(s.entity_id) === area)
      );
    }

    _areas() {
      const all = this._hass.areas || {};
      const hide = new Set(this._config.hide_areas || []);
      const order = this._config.area_order || Object.keys(all).sort((a, b) => all[a].name.localeCompare(all[b].name, "pt"));
      const counts = {};
      for (const id of Object.keys(this._hass.states)) {
        const a = this._areaOf(id);
        if (a && this._visible(id)) counts[a] = (counts[a] || 0) + 1;
      }
      return order.filter((a) => all[a] && !hide.has(a) && counts[a]).map((a) => all[a]);
    }

    _areaSensor(area, kind) {
      const conf = this._config.areas[area] || {};
      if (conf[kind]) return conf[kind];
      if (conf[kind] === false) return null;
      const found = Object.values(this._hass.states)
        .filter(
          (s) =>
            s.entity_id.startsWith("sensor.") &&
            s.attributes.device_class === kind &&
            !dead(s) &&
            this._visible(s.entity_id) &&
            this._areaOf(s.entity_id) === area
        )
        .map((s) => s.entity_id)
        .sort();
      return found[0] || null;
    }

    _areaIcon(a) {
      const conf = this._config.areas[a.area_id] || {};
      if (conf.icon) return conf.icon.replace(/^mdi:/, "");
      if (a.icon) return a.icon.replace(/^mdi:/, "");
      const n = a.name.toLowerCase();
      if (n.includes("sala")) return "sofa-outline";
      if (n.includes("cozinha")) return "countertop-outline";
      if (n.includes("escrit")) return "desk";
      if (n.includes("suite") || n.includes("quarto")) return "bed-outline";
      if (n.includes("corredor")) return "door";
      if (n.includes("oficina")) return "tools";
      return "home-outline";
    }

    /* ---------- estrutura e render ---------- */

    _build() {
      this._root.innerHTML = `<style>${CSS}</style>
        <div class="app" theme="${this._theme}">
          <aside class="side"></aside>
          <main class="main">
            <header class="top"></header>
            <section class="content"></section>
          </main>
          <div class="fx" aria-hidden="true"></div>
        </div>`;
      this._app = this._root.querySelector(".app");
      this._el = {
        side: this._root.querySelector(".side"),
        top: this._root.querySelector(".top"),
        content: this._root.querySelector(".content"),
      };
    }

    _schedule() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = null;
        this._render();
      });
    }

    _render() {
      if (!this._hass || !this._app) return;
      this._app.setAttribute("theme", this._theme);
      this._kiosk(this._kioskWanted() && this.isConnected);
      this._put("side", this._renderSide());
      this._put("top", this._renderTop());
      if (this._view === "home") this._renderHome();
      else {
        this._homeKey = null;
        this._put("content", this._renderArea(this._view));
      }
    }

    _put(part, html) {
      if (this._parts[part] === html) return;
      this._parts[part] = html;
      this._el[part].innerHTML = html;
    }

    /* ---------- barra lateral ---------- */

    _renderSide() {
      const w = this._config.weather && this._st(this._config.weather);
      const wLine = w
        ? `<div class="side-weather">${icon((COND[w.state] || [, "weather-cloudy"])[1])}<span>${num(w.attributes.temperature)}°</span><small>${esc((COND[w.state] || [w.state])[0])}</small></div>`
        : "";
      const item = (view, ico, label, extra = "") =>
        `<button class="nav ${this._view === view ? "active" : ""}" data-action="nav" data-view="${esc(view)}">
          ${icon(ico, "nav-ico")}<span class="nav-label">${esc(label)}</span>${extra}
        </button>`;

      const areas = this._areas()
        .map((a) => {
          const lights = this._lights(a.area_id);
          const on = lights.filter((s) => s.state === "on").length;
          const t = this._areaSensor(a.area_id, "temperature");
          const ts = t && this._st(t);
          const bits = [];
          if (ts && !dead(ts)) bits.push(`${num(ts.state, 1)}°`);
          if (lights.length) bits.push(`${on ? icon("lightbulb-on", "mini on") : icon("lightbulb-outline", "mini")}${on}`);
          return item(`area:${a.area_id}`, this._areaIcon(a), a.name, `<span class="nav-meta">${bits.join(" ")}</span>`);
        })
        .join("");

      const themes = Object.entries(THEMES)
        .map(
          ([k, v]) =>
            `<button class="theme-btn ${k === this._theme ? "active" : ""}" data-action="theme" data-theme="${k}" title="Tema ${esc(v)}">${esc(v)}</button>`
        )
        .join("");

      return `
        <div class="brand">
          <div class="brand-mark">${icon("home-variant")}</div>
          <div class="brand-text"><b>${esc(this._config.title)}</b>${wLine}</div>
        </div>
        <nav>
          ${item("home", "view-dashboard-outline", "Início")}
          <button class="nav soon" disabled title="Fase 2">${icon("timeline-clock-outline", "nav-ico")}<span class="nav-label">Timeline</span><span class="nav-meta">em breve</span></button>
          <div class="nav-title">Divisões</div>
          ${areas}
        </nav>
        <div class="side-foot">
          ${this._renderSystem()}
          <div class="nav-title">Tema</div>
          <div class="themes">${themes}</div>
          <div class="ver">casa-dashboard ${VERSION}</div>
        </div>`;
    }

    _renderSystem() {
      if (this._config.system === false) return "";
      const updates = Object.values(this._hass.states).filter((s) => s.entity_id.startsWith("update.") && s.state === "on").length;
      const cfg = updates + (this._repairs || 0);
      const notif = Object.keys(this._notifs || {}).length;
      const badge = (n) => (n ? `<span class="badge">${n}</span>` : "");
      const u = this._hass.user || {};
      const me = Object.keys(this._hass.states).find((id) => id.startsWith("person.") && this._st(id).attributes.user_id === u.id);
      const userIco = me ? this._avatar(me, "xs") : icon("account-circle-outline", "nav-ico");
      return `
        <div class="nav-title">Sistema</div>
        <button class="nav" data-action="notifications">${icon("bell-outline", "nav-ico")}<span class="nav-label">Notificações</span>${badge(notif)}</button>
        ${u.is_admin ? `<button class="nav" data-action="goto" data-path="/config">${icon("cog-outline", "nav-ico")}<span class="nav-label">Configurações</span>${badge(cfg)}</button>` : ""}
        <button class="nav" data-action="goto" data-path="/profile">${userIco}<span class="nav-label">${esc(u.name || "Perfil")}</span></button>`;
    }

    /* ---------- cabeçalho ---------- */

    _persons() {
      return (this._config.persons ||
        Object.keys(this._hass.states).filter((id) => id.startsWith("person.")).sort()).filter((id) => this._st(id));
    }

    _avatar(id, size = "") {
      const s = this._st(id);
      const n = this._name(id);
      const ini = n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
      const pic = s.attributes.entity_picture;
      const home = s.state === "home";
      return `<span class="avatar ${size} ${home ? "home" : "away"}" title="${esc(n)}">
        <span class="ini">${esc(ini)}</span>
        ${pic ? `<img src="${esc(pic)}" alt="" onerror="this.remove()">` : ""}
      </span>`;
    }

    _renderTop() {
      const now = new Date();
      const h = now.getHours();
      const hi = h < 6 ? "Boa noite" : h < 12 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";
      const user = ((this._hass.user && this._hass.user.name) || "").split(/\s+/)[0];
      const date = now.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" });
      const time = now.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
      let title;
      if (this._view === "home") title = `${hi}${user ? ", " + esc(user) : ""}`;
      else {
        const a = (this._hass.areas || {})[this._view.slice(5)];
        title = esc(a ? a.name : "Divisão");
      }
      return `
        <div class="top-left">
          <h1>${title}</h1>
          <div class="sub">${esc(date)}</div>
        </div>
        <div class="top-right">
          <div class="people">${this._persons().map((p) => this._avatar(p, "sm")).join("")}</div>
          <div class="clock">${esc(time)}</div>
        </div>`;
    }

    /* ---------- Início ---------- */

    _defaultTiles() {
      const t = [];
      if (this._config.weather) t.push({ type: "tempo", span: 2 });
      t.push({ type: "clima" }, { type: "luzes" }, { type: "familia" });
      return t;
    }

    /*
     * A página Início é feita de cartões persistentes: cada um só é redesenhado quando o seu
     * HTML muda, e os cartões do HA embutidos (câmeras, Cielo) nunca são recriados, para o
     * vídeo em direto não reiniciar a cada atualização de estado.
     */
    _tilesConf() {
      return this._config.tiles && this._config.tiles.length ? this._config.tiles : this._defaultTiles();
    }

    _embedConf(t) {
      const tc = t.theme_card && t.theme_card[this._theme];
      if (tc) return [tc];
      if (t.type === "card") return t.card ? [t.card] : null;
      if (t.type === "cameras") {
        const ents = (t.entities || []).map((e) => (typeof e === "string" ? { entity: e } : e));
        return ents.map((e) => ({
          type: "picture-entity",
          entity: e.entity,
          name: e.name,
          camera_view: e.live === false ? "auto" : "live",
          fit_mode: "cover",
          show_state: false,
          show_name: e.name !== false,
        }));
      }
      return null;
    }

    _renderHome() {
      const tiles = this._tilesConf();
      // Cartões embutidos identificados pela configuração: o mesmo cartão em dois temas é reaproveitado.
      const ekeys = tiles.map((t, i) => {
        const ec = this._embedConf(t);
        return ec ? `${i}:${JSON.stringify(ec)}` : null;
      });
      const key = ekeys.map((k, i) => k || `${i}`).join("|");
      const content = this._el.content;
      if (this._homeKey !== key || !content.querySelector(":scope > .grid")) {
        this._homeKey = key;
        this._pruneEmbeds(ekeys);
        this._parts.content = null;
        this._tileHtml = [];
        content.innerHTML = "";
        const grid = document.createElement("div");
        grid.className = "grid";
        this._tileEls = tiles.map((t) => {
          const w = document.createElement("div");
          const span = Math.min(Math.max(parseInt(t.span || 1, 10), 1), 3);
          w.className = `tile t-${t.type} s${span}`;
          w.style.setProperty("--span", span);
          grid.appendChild(w);
          return w;
        });
        content.appendChild(grid);
      }
      tiles.forEach((t, i) => {
        const w = this._tileEls[i];
        const ec = this._embedConf(t);
        if (ec) return this._mountEmbed(w, t, ec, ekeys[i]);
        const body = this._tileBody(t);
        w.hidden = !body;
        if (body && this._tileHtml[i] !== body) {
          this._tileHtml[i] = body;
          w.innerHTML = body;
        }
      });
    }

    _pruneEmbeds(ekeys) {
      // Remove cartões embutidos que já não são usados (fecha as ligações de vídeo deles).
      if (!this._embeds) return;
      const live = new Set(ekeys.filter(Boolean));
      for (const k of [...this._embeds.keys()]) {
        if (live.has(k.slice(0, k.lastIndexOf(":")))) continue;
        const r = this._embeds.get(k);
        if (r.el) r.el.remove();
        this._embeds.delete(k);
      }
    }

    _mountEmbed(w, t, cfgs, key) {
      this._embeds = this._embeds || new Map();
      const cams = t.type === "cameras" && !(t.theme_card && t.theme_card[this._theme]);
      const keys = cfgs.map((_, j) => `${key}:${j}`);
      const host = w.querySelector(":scope > .embed");
      if (host && keys.every((k) => {
        const r = this._embeds.get(k);
        return r && (!r.el || host.contains(r.el));
      })) return;
      const ico = t.icon ? t.icon.replace(/^mdi:/, "") : cams ? "cctv" : "card-outline";
      const cols = Math.max(1, Math.min(t.columns || cfgs.length, 3));
      w.classList.toggle("bare", !t.title && !cams);
      w.innerHTML = `${t.title || cams ? this._head(t.title || "Câmeras", ico) : ""}
        <div class="embed ${cams ? "cams" : ""}" style="--cols:${cols}">${cfgs.map(() => `<div class="slot"></div>`).join("")}</div>`;
      const slots = w.querySelectorAll(".slot");
      cfgs.forEach((cfg, j) => {
        const box = slots[j];
        let rec = this._embeds.get(keys[j]);
        if (rec) {
          rec.box = box;
          if (rec.el) box.appendChild(rec.el);
          return;
        }
        rec = { el: null, box };
        this._embeds.set(keys[j], rec);
        if (!window.loadCardHelpers) {
          box.innerHTML = `<p class="muted">${esc(cfg.name || cfg.type)}: só aparece dentro do Home Assistant.</p>`;
          return;
        }
        window.loadCardHelpers().then((helpers) => {
          const make = () => {
            const el = helpers.createCardElement(cfg);
            el.hass = this._hass;
            el.addEventListener("ll-rebuild", (ev) => {
              ev.stopPropagation();
              el.replaceWith(make());
            });
            rec.el = el;
            return el;
          };
          rec.box.appendChild(make());
        });
      });
    }

    _tileBody(t) {
      const fn = {
        tempo: this._tileTempo,
        clima: this._tileClima,
        luzes: this._tileLuzes,
        familia: this._tileFamilia,
        impressora: this._tileImpressora,
        tomadas: this._tileTomadas,
        favoritos: this._tileFavoritos,
      }[t.type];
      if (!fn) return `<h3>${esc(t.type)}</h3><p class="muted">Tipo de cartão desconhecido.</p>`;
      return fn.call(this, t) || "";
    }

    _head(title, ico, right = "") {
      return `<div class="tile-head"><h3>${ico ? icon(ico, "h-ico") : ""}<span>${esc(title)}</span></h3>${right}</div>`;
    }

    _subscribeForecast() {
      const id = this._config && this._config.weather;
      if (!id || !this._hass || !this._hass.connection || this._unsubForecast) return;
      try {
        this._unsubForecast = this._hass.connection.subscribeMessage(
          (m) => {
            this._forecast = m.forecast || [];
            this._schedule();
          },
          { type: "weather/subscribe_forecast", forecast_type: "daily", entity_id: id }
        );
        Promise.resolve(this._unsubForecast).catch(() => (this._unsubForecast = null));
      } catch (_) {
        this._unsubForecast = null;
      }
    }

    _tileTempo(t) {
      const s = this._st(t.entity || this._config.weather);
      if (!s) return null;
      const a = s.attributes;
      const [label, ico] = COND[s.state] || [s.state, "weather-cloudy"];
      const fc = (this._forecast || []).slice(0, t.days || 5);
      const today = fc[0];
      const sun = this._st(this._config.sun);
      const hm = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : "–");
      const days = fc
        .map((d, i) => {
          const dd = new Date(d.datetime);
          const wd = i === 0 ? "Hoje" : dd.toLocaleDateString("pt-PT", { weekday: "short" }).replace(".", "");
          return `<div class="day"><span class="wd">${esc(wd)}</span>${icon((COND[d.condition] || [, "weather-cloudy"])[1])}
            <span class="hi">${num(d.temperature)}°</span><span class="lo">${num(d.templow)}°</span>
            ${d.precipitation ? `<span class="rain">${num(d.precipitation, 1)} mm</span>` : `<span class="rain"></span>`}</div>`;
        })
        .join("");
      return `
        ${this._head(t.title || "Tempo lá fora", "weather-partly-cloudy", `<span class="chip">${esc(a.friendly_name || "")}</span>`)}
        <div class="weather-now">
          <div class="big-ico">${icon(ico)}</div>
          <div>
            <div class="big">${num(a.temperature)}<small>°C</small></div>
            <div class="muted">${esc(label)}${today ? ` · máx ${num(today.temperature)}° mín ${num(today.templow)}°` : ""}</div>
          </div>
          <div class="facts">
            <span>${icon("water-percent")} ${num(a.humidity)}%</span>
            <span>${icon("weather-windy")} ${num(a.wind_speed)} ${esc(a.wind_speed_unit || "")}</span>
            ${sun ? `<span>${icon("weather-sunset-up")} ${hm(sun.attributes.next_rising)}</span><span>${icon("weather-sunset-down")} ${hm(sun.attributes.next_setting)}</span>` : ""}
          </div>
        </div>
        ${days ? `<div class="days">${days}</div>` : ""}`;
    }

    _tileClima(t) {
      const rows = (t.areas || this._areas().map((a) => a.area_id))
        .map((area) => {
          const tid = this._areaSensor(area, "temperature");
          const hid = this._areaSensor(area, "humidity");
          if (!tid && !hid) return "";
          const a = (this._hass.areas || {})[area];
          const ts = tid && this._st(tid);
          const hs = hid && this._st(hid);
          return `<button class="row" data-action="more-info" data-entity="${esc(tid || hid)}">
            <span class="row-name">${esc(a ? a.name : area)}</span>
            <span class="row-val">${ts ? `${num(ts.state, 1)}°` : ""}</span>
            <span class="row-sub">${hs ? `${icon("water-percent", "mini")}${num(hs.state)}%` : ""}</span>
          </button>`;
        })
        .join("");
      if (!rows) return null;
      return `${this._head(t.title || "Clima interior", "home-thermometer-outline")}<div class="rows">${rows}</div>`;
    }

    _tileLuzes(t) {
      const lights = this._lights();
      const on = lights.filter((s) => s.state === "on");
      const areas = this._areas()
        .map((a) => {
          const l = this._lights(a.area_id);
          if (!l.length) return "";
          const n = l.filter((s) => s.state === "on").length;
          return `<button class="pill ${n ? "on" : ""}" data-action="nav" data-view="area:${esc(a.area_id)}">
            ${icon(n ? "lightbulb-on" : "lightbulb-outline", "mini")}${esc(a.name)} <b>${n}</b></button>`;
        })
        .join("");
      const btn = on.length
        ? `<button class="act ${this._armed ? "armed" : ""}" data-action="lights-off">${icon("lightbulb-off-outline", "mini")}${this._armed ? "Tocar de novo para confirmar" : "Apagar tudo"}</button>`
        : "";
      return `
        ${this._head(t.title || "Luzes", "lightbulb-group-outline")}
        <div class="stat"><span class="big">${on.length}</span><span class="muted">acesas de ${lights.length}</span></div>
        <div class="pills">${areas}</div>
        ${btn}`;
    }

    _tileFamilia(t) {
      const ppl = (t.entities || this._persons())
        .filter((id) => this._st(id))
        .map((id) => {
          const s = this._st(id);
          const where =
            s.state === "home" ? "Em casa" : s.state === "not_home" ? "Fora" : s.state === "unknown" ? "Sem dados" : s.state;
          return `<button class="person" data-action="more-info" data-entity="${esc(id)}">${this._avatar(id)}
            <span class="p-name">${esc(this._name(id).split(/\s+/)[0])}</span><span class="muted">${esc(where)}</span></button>`;
        })
        .join("");
      return `${this._head(t.title || "Família", "account-group-outline")}<div class="people-row">${ppl}</div>`;
    }

    _tileImpressora(t) {
      const p = t.prefix;
      if (!p) return null;
      const g = (k) => this._st(`${p}${k}`);
      const status = g("print_status");
      if (!status) return null;
      const st = status.state;
      const active = ["running", "pause", "prepare", "init", "slicing"].includes(st);
      const prog = parseFloat((g("print_progress") || {}).state) || 0;
      const rem = parseFloat((g("remaining_time") || {}).state) || 0;
      const task = g("task_name");
      const end = g("end_time");
      const remTxt = rem >= 60 ? `${Math.floor(rem / 60)} h ${Math.round(rem % 60)} min` : `${Math.round(rem)} min`;
      const endTxt =
        end && !dead(end) ? new Date(end.state).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : null;
      const temps = [
        ["printer-3d-nozzle-outline", "Bico", g("nozzle_temperature"), g("nozzle_target_temperature")],
        ["radiator", "Base", g("bed_temperature"), g("bed_target_temperature")],
      ]
        .filter(([, , s]) => s)
        .map(
          ([ic, l, s, tg]) =>
            `<span>${icon(ic, "mini")}${l} ${num(s.state)}°${tg && parseFloat(tg.state) > 0 ? ` / ${num(tg.state)}°` : ""}</span>`
        )
        .join("");
      return `
        ${this._head(t.title || "Impressora 3D", "printer-3d", `<span class="chip ${active ? "on" : ""}">${esc(PRINT[st] || st)}</span>`)}
        ${
          active
            ? `<div class="muted ellipsis">${esc(task && !dead(task) ? task.state : "")}</div>
               <div class="bar"><i style="width:${Math.min(prog, 100)}%"></i></div>
               <div class="stat"><span class="big">${num(prog)}<small>%</small></span><span class="muted">faltam ${remTxt}${endTxt ? ` · fim ${endTxt}` : ""}</span></div>`
            : `<div class="stat"><span class="big sm">${esc(PRINT[st] || st)}</span></div>`
        }
        <div class="facts">${temps}</div>`;
    }

    _tileTomadas(t) {
      const rows = (t.entities || [])
        .map((e) => (typeof e === "string" ? { entity: e } : e))
        .filter((e) => this._st(e.entity))
        .map((e) => {
          const s = this._st(e.entity);
          const p = e.power && this._st(e.power);
          const on = s.state === "on";
          return `<div class="row">
            <button class="row-main" data-action="more-info" data-entity="${esc(e.entity)}">
              ${icon(e.icon ? e.icon.replace(/^mdi:/, "") : "power-socket-eu", "mini" + (on ? " on" : ""))}
              <span class="row-name">${esc(e.name || this._name(e.entity))}</span>
            </button>
            <span class="row-sub">${p && !dead(p) ? `${num(p.state)} W` : ""}</span>
            ${this._switch(e.entity)}
          </div>`;
        })
        .join("");
      if (!rows) return null;
      return `${this._head(t.title || "Tomadas", "power-plug-outline")}<div class="rows">${rows}</div>`;
    }

    _tileFavoritos(t) {
      const items = (t.entities || [])
        .map((e) => (typeof e === "string" ? { entity: e } : e))
        .filter((e) => this._st(e.entity))
        .map((e) => {
          const s = this._st(e.entity);
          const dom = e.entity.split(".")[0];
          const run = dom === "scene" || dom === "script";
          const on = !run && s.state === "on";
          const ico = e.icon ? e.icon.replace(/^mdi:/, "") : (s.attributes.icon || "").replace(/^mdi:/, "") || DOMAIN_ICON[dom] || "star";
          const dis = s.state === "unavailable";
          return `<button class="fav ${on ? "on" : ""} ${dis ? "dis" : ""}" ${dis ? "disabled" : ""}
              data-action="${run ? "run" : TOGGLE_DOMAINS.includes(dom) ? "toggle" : "more-info"}" data-entity="${esc(e.entity)}">
            ${icon(ico)}<span>${esc(e.name || this._name(e.entity))}</span></button>`;
        })
        .join("");
      if (!items) return null;
      return `${this._head(t.title || "Favoritos", "star-outline")}<div class="favs">${items}</div>`;
    }

    _switch(id) {
      const s = this._st(id);
      const dis = !s || s.state === "unavailable";
      return `<button class="sw ${s && s.state === "on" ? "on" : ""}" ${dis ? "disabled" : ""} data-action="toggle" data-entity="${esc(id)}" aria-label="Ligar ou desligar"><i></i></button>`;
    }

    /* ---------- página de área (simples, fase 4 vai enriquecer) ---------- */

    _renderArea(view) {
      const area = view.slice(5);
      const ids = Object.keys(this._hass.states).filter((id) => this._areaOf(id) === area && this._visible(id));
      const by = (pred) => ids.filter(pred).sort((a, b) => this._name(a).localeCompare(this._name(b), "pt"));
      const lights = by((id) => id.startsWith("light.") && !this._isGroup(this._st(id)));
      const groups = by((id) => id.startsWith("light.") && this._isGroup(this._st(id)));
      const devices = by((id) => /^(switch|fan|media_player|climate|input_boolean|cover|vacuum)\./.test(id));
      const sensors = by(
        (id) => id.startsWith("sensor.") && !dead(this._st(id)) && ["temperature", "humidity", "power", "energy"].includes(this._st(id).attributes.device_class)
      );

      const lightTile = (id) => {
        const s = this._st(id);
        const on = s.state === "on";
        const dis = s.state === "unavailable";
        const br = on && s.attributes.brightness ? Math.round((s.attributes.brightness / 255) * 100) : null;
        return `<button class="ltile ${on ? "on" : ""} ${dis ? "dis" : ""}" ${dis ? "disabled" : ""} data-action="toggle" data-entity="${esc(id)}">
          ${icon(on ? "lightbulb-on" : dis ? "lightbulb-off-outline" : "lightbulb-outline")}
          <span class="l-name">${esc(this._name(id))}</span>
          <span class="muted">${dis ? "Indisponível" : on ? (br !== null ? `${br}%` : "Acesa") : "Apagada"}</span>
        </button>`;
      };
      const devRow = (id) => {
        const s = this._st(id);
        const dom = id.split(".")[0];
        const stTxt = s.state === "unavailable" ? "Indisponível" : s.state === "on" ? "Ligado" : s.state === "off" ? "Desligado" : s.state;
        return `<div class="row">
          <button class="row-main" data-action="more-info" data-entity="${esc(id)}">${icon(DOMAIN_ICON[dom] || "devices", "mini" + (s.state === "on" ? " on" : ""))}
          <span class="row-name">${esc(this._name(id))}</span></button>
          <span class="row-sub">${esc(stTxt)}</span>
          ${["switch", "fan", "input_boolean"].includes(dom) ? this._switch(id) : ""}
        </div>`;
      };
      const senRow = (id) => {
        const s = this._st(id);
        return `<button class="row" data-action="more-info" data-entity="${esc(id)}">
          <span class="row-name">${esc(this._name(id))}</span>
          <span class="row-val">${dead(s) ? "–" : `${num(s.state, s.attributes.device_class === "temperature" ? 1 : 0)} ${esc(s.attributes.unit_of_measurement || "")}`}</span>
        </button>`;
      };

      const parts = [];
      if (lights.length || groups.length)
        parts.push(`<div class="tile s3" style="--span:3">${this._head("Luzes", "lightbulb-group-outline",
          groups.map((g) => `<span class="gsw">${esc(this._name(g))} ${this._switch(g)}</span>`).join(""))}
          <div class="lgrid">${lights.map(lightTile).join("")}</div></div>`);
      if (devices.length)
        parts.push(`<div class="tile s2" style="--span:2">${this._head("Dispositivos", "devices")}<div class="rows">${devices.map(devRow).join("")}</div></div>`);
      if (sensors.length)
        parts.push(`<div class="tile">${this._head("Sensores", "gauge")}<div class="rows">${sensors.map(senRow).join("")}</div></div>`);
      if (!parts.length) parts.push(`<div class="tile"><p class="muted">Nada para mostrar nesta divisão.</p></div>`);
      return `<div class="grid">${parts.join("")}</div>`;
    }

    /* ---------- ações ---------- */

    _onClick(e) {
      const el = e.target.closest("[data-action]");
      if (!el || el.disabled) return;
      const id = el.dataset.entity;
      switch (el.dataset.action) {
        case "nav":
          this._view = el.dataset.view;
          this._armed = false;
          this._render();
          this._el.content.scrollTop = 0;
          break;
        case "theme":
          this._setTheme(el.dataset.theme);
          break;
        case "toggle":
          this._hass.callService("homeassistant", "toggle", { entity_id: id });
          break;
        case "run":
          this._hass.callService(id.split(".")[0], "turn_on", { entity_id: id });
          el.classList.add("flash");
          setTimeout(() => el.classList.remove("flash"), 600);
          break;
        case "goto":
          this._navigate(el.dataset.path);
          break;
        case "notifications":
          this.dispatchEvent(new CustomEvent("hass-show-notifications", { bubbles: true, composed: true }));
          break;
        case "more-info":
          this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
          break;
        case "lights-off": {
          if (!this._armed) {
            this._armed = true;
            clearTimeout(this._armTimer);
            this._armTimer = setTimeout(() => {
              this._armed = false;
              this._render();
            }, 4000);
            this._render();
            return;
          }
          this._armed = false;
          clearTimeout(this._armTimer);
          const ids = this._lights().filter((s) => s.state === "on").map((s) => s.entity_id);
          if (ids.length) this._hass.callService("light", "turn_off", { entity_id: ids });
          this._render();
          break;
        }
      }
    }
  }

  /* ================= estilos ================= */

  const CSS = `
:host { display:block; height:100%; }
* { box-sizing:border-box; }
button { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; text-align:left; }
button:disabled { cursor:default; }
ha-icon { --mdc-icon-size: 22px; display:inline-flex; }
ha-icon.mini { --mdc-icon-size: 16px; vertical-align:-3px; margin-right:4px; }

.app {
  --gap: 18px;
  position:relative; display:grid; grid-template-columns: 250px 1fr;
  min-height: calc(100vh - var(--casa-hh, var(--header-height, 56px)));
  background: var(--bg); color: var(--text); font-family: var(--font); font-size: var(--fs);
  overflow:clip; isolation:isolate;
}

/* ---- tema Moderno ---- */
.app[theme="moderno"] {
  --bg: radial-gradient(1200px 600px at 10% -10%, #2c2660 0%, transparent 55%),
        radial-gradient(900px 500px at 100% 110%, #173f63 0%, transparent 55%), #0d1020;
  --side: rgba(255,255,255,.035); --side-border: rgba(255,255,255,.07);
  --card: rgba(255,255,255,.055); --card-border: rgba(255,255,255,.08); --card-shadow: 0 10px 30px rgba(0,0,0,.25);
  --text:#eef0f7; --muted:#8d94ab; --accent:#f5a524; --accent-text:#1d1404; --on:#f5a524;
  --soft: rgba(255,255,255,.07); --radius:22px; --radius-sm:14px;
  --font: "Inter", system-ui, "Segoe UI", sans-serif; --font-head: var(--font); --fs:15px;
  --glow:none; --blur: blur(18px);
}
/* ---- tema Pip-Boy ---- */
.app[theme="pipboy"] {
  --bg: radial-gradient(ellipse at center, #062a0d 0%, #020d04 75%);
  --side: rgba(59,255,107,.03); --side-border: rgba(59,255,107,.35);
  --card: rgba(59,255,107,.035); --card-border: rgba(59,255,107,.45); --card-shadow: 0 0 14px rgba(59,255,107,.08) inset;
  --text:#3bff6b; --muted:#1f9a43; --accent:#3bff6b; --accent-text:#021a07; --on:#3bff6b;
  --soft: rgba(59,255,107,.08); --radius:3px; --radius-sm:2px;
  --font: "VT323", "Consolas", monospace; --font-head: var(--font); --fs:19px;
  --glow: 0 0 6px rgba(59,255,107,.6); --blur:none;
}
/* ---- tema Vault-Tec ---- */
.app[theme="vaulttec"] {
  --bg:#1f4f96;
  --side:#143a72; --side-border:#0e2347;
  --card:#f4ecd2; --card-border:#0e2347; --card-shadow: 4px 4px 0 #0e2347;
  --text:#0e2347; --muted:#4f5f78; --accent:#f5c518; --accent-text:#0e2347; --on:#f5c518;
  --soft: rgba(14,35,71,.07); --radius:10px; --radius-sm:8px;
  --font: "Roboto Condensed", "Arial Narrow", sans-serif; --font-head: "Righteous", sans-serif; --fs:16px;
  --glow:none; --blur:none;
  --y:#f5c518; --b:#1f4f96; --lb:#7fa9dc; --n:#0e2347; --cr:#f4ecd2;
  --c1:#f5c518; --c2:#f5c518; --c3:#f5c518; --c4:#7fa9dc; --c5:#1f4f96; --c6:#1f4f96; --c7:#7fa9dc;
}

.app[theme="pipboy"] * { text-shadow: var(--glow); }
.app[theme="pipboy"] .fx {
  pointer-events:none; position:absolute; inset:0; z-index:5;
  background:
    repeating-linear-gradient(to bottom, rgba(0,0,0,.28) 0 1px, transparent 1px 3px),
    radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,.55) 100%);
  animation: flicker 6s infinite steps(1);
}
@keyframes flicker { 0%,100%{opacity:1} 47%{opacity:.92} 48%{opacity:1} 82%{opacity:.95} }
@media (prefers-reduced-motion: reduce) { .fx { animation:none !important; } }

/* ---- barra lateral ---- */
.side {
  display:flex; flex-direction:column; gap:14px; padding:22px 14px;
  background: var(--side); border-right:1px solid var(--side-border);
  backdrop-filter: var(--blur); -webkit-backdrop-filter: var(--blur);
  max-height: calc(100vh - var(--casa-hh, var(--header-height, 56px))); overflow-y:auto; position:sticky; top:var(--casa-hh, var(--header-height, 56px));
}
.brand { display:flex; gap:12px; align-items:center; padding:0 8px 6px; }
.brand-mark { width:40px; height:40px; border-radius:var(--radius-sm); display:grid; place-items:center; background:var(--accent); color:var(--accent-text); }
.app[theme="pipboy"] .brand-mark { background:transparent; color:var(--accent); border:1px solid var(--accent); }
.brand-text b { font-family:var(--font-head); font-size:1.15em; display:block; }
.app[theme="pipboy"] h3, .app[theme="pipboy"] .nav-title { text-transform:uppercase; letter-spacing:.06em; }
.side-weather { display:flex; align-items:center; gap:6px; color:var(--muted); font-size:.85em; }
.side-weather ha-icon { --mdc-icon-size:16px; }
nav { display:flex; flex-direction:column; gap:2px; flex:1; }
.nav-title { font-size:.72em; text-transform:uppercase; letter-spacing:.1em; color:var(--muted); padding:14px 10px 6px; }
.nav { display:flex; align-items:center; gap:10px; padding:9px 10px; border-radius:var(--radius-sm); width:100%; color:var(--text); }
.nav:hover:not(:disabled) { background:var(--soft); }
.nav.active { background:var(--accent); color:var(--accent-text); }
.app[theme="pipboy"] .nav.active { background:var(--accent); color:var(--accent-text); text-shadow:none; }
.app[theme="pipboy"] .nav.active * { text-shadow:none; }
.nav.soon { opacity:.45; }
.nav-ico { --mdc-icon-size:20px; }
.nav-label { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.nav-meta { font-size:.8em; opacity:.75; white-space:nowrap; display:flex; gap:6px; align-items:center; }
.nav-meta ha-icon.mini { margin-right:1px; }
.mini.on { color:var(--on); }
.nav.active .mini.on { color:inherit; }
.side-foot { display:flex; flex-direction:column; gap:6px; }
.app[kiosk] { --casa-hh: 0px; }
.side-foot .nav-title { padding-top:6px; }
.side-foot .nav { padding:7px 10px; }
.badge { min-width:20px; height:20px; padding:0 6px; border-radius:99px; background:var(--accent); color:var(--accent-text); font-size:.75em; font-weight:700; display:inline-grid; place-items:center; }
.app[theme="pipboy"] .badge { border-radius:0; text-shadow:none; }
.app[theme="vaulttec"] .badge { background:var(--y); color:var(--n); border:2px solid var(--n); }
.avatar.xs { width:22px; height:22px; font-size:.6em; box-shadow:none; opacity:1; filter:none; }
.themes { display:flex; gap:4px; padding:4px; border-radius:var(--radius-sm); background:var(--soft); }
.theme-btn { flex:1; text-align:center; padding:7px 4px; border-radius:calc(var(--radius-sm) - 4px); font-size:.8em; white-space:nowrap; }
.theme-btn.active { background:var(--accent); color:var(--accent-text); }
.app[theme="pipboy"] .theme-btn.active { text-shadow:none; }
.ver { font-size:.68em; color:var(--muted); padding:4px 10px 0; opacity:.7; }

/* ---- área principal ---- */
.main { display:flex; flex-direction:column; min-width:0; }
.top { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; padding:26px 30px 8px; }
h1 { margin:0; font-family:var(--font-head); font-weight:600; font-size:1.9em; line-height:1.1; }
.app[theme="pipboy"] h1::before { content:"> "; }
.sub { color:var(--muted); margin-top:4px; }
.sub::first-letter { text-transform:uppercase; }
.top-right { display:flex; align-items:center; gap:18px; }
.clock { font-family:var(--font-head); font-size:1.9em; font-variant-numeric:tabular-nums; }
.people { display:flex; }
.people .avatar { margin-left:-8px; border:2px solid transparent; }
.content { padding:14px 30px 40px; overflow-y:auto; container-type:inline-size; }

.grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap:var(--gap); grid-auto-flow:dense; }
.tile {
  grid-column: span var(--span, 1); display:flex; flex-direction:column; gap:12px; padding:18px;
  background:var(--card); border:1px solid var(--card-border); border-radius:var(--radius); box-shadow:var(--card-shadow);
  backdrop-filter: var(--blur); -webkit-backdrop-filter: var(--blur); min-width:0;
}
.tile-head { display:flex; justify-content:space-between; align-items:center; gap:8px; }
h3 { margin:0; font-family:var(--font-head); font-size:.95em; font-weight:600; display:flex; align-items:center; gap:8px; color:inherit; }
.app[theme="moderno"] h3 { color:var(--muted); font-weight:500; }
.h-ico { --mdc-icon-size:18px; }
.app[theme="pipboy"] h3::before { content:">"; }
.app[theme="pipboy"] .h-ico { display:none; }
.muted { color:var(--muted); }
.ellipsis { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.chip { font-size:.78em; padding:3px 10px; border-radius:99px; background:var(--soft); color:var(--muted); white-space:nowrap; }
.chip.on { background:var(--accent); color:var(--accent-text); }
.app[theme="pipboy"] .chip { border-radius:0; border:1px solid var(--muted); }
.big { font-family:var(--font-head); font-size:2.6em; font-weight:600; line-height:1; }
.big small { font-size:.45em; font-weight:500; margin-left:2px; color:var(--muted); }
.big.sm { font-size:1.7em; }
.stat { display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; }
.facts { display:flex; flex-wrap:wrap; gap:8px 16px; color:var(--muted); font-size:.9em; }
.facts span { display:inline-flex; align-items:center; gap:4px; }
.facts ha-icon { --mdc-icon-size:16px; }

.tile[hidden] { display:none; }
.tile.bare { padding:0; overflow:hidden; }
/* cartões do HA embutidos */
.embed {
  --ha-card-background: transparent; --card-background-color: transparent; --ha-card-border-width: 0;
  --ha-card-box-shadow: none; --ha-card-border-radius: var(--radius-sm);
  --primary-text-color: var(--text); --secondary-text-color: var(--muted); --grid-card-gap: 10px;
  min-width:0;
}
.embed.cams { display:grid; grid-template-columns: repeat(var(--cols, 1), minmax(0, 1fr)); gap:10px; }
.slot { position:relative; min-width:0; }
.cams .slot { border-radius:var(--radius-sm); overflow:hidden; }
.app[theme="vaulttec"] .cams .slot { border:2px solid var(--n); }
/* Pip-Boy: câmeras com aspeto de monitor CRT verde */
.app[theme="pipboy"] .cams .slot { border:1px solid #00ee00; border-radius:8px; background:rgba(0,47,0,.95); box-shadow:0 0 15px rgba(0,238,0,.3); }
.app[theme="pipboy"] .cams .slot > * {
  filter: grayscale(100%) brightness(.8) contrast(1.2) sepia(70%) hue-rotate(58deg) saturate(170%) blur(.2px);
}
.app[theme="pipboy"] .cams .slot::before { content:""; position:absolute; inset:0; pointer-events:none; z-index:10;
  background: repeating-linear-gradient(0deg, rgba(0,0,0,.1) 0 1px, transparent 1px 2px); }
.app[theme="pipboy"] .cams .slot::after { content:""; position:absolute; inset:0; pointer-events:none; z-index:9;
  box-shadow: inset 0 0 50px rgba(0,238,0,.1); }
/* Pip-Boy: outros cartões do HA (ex.: Cielo) em fósforo verde */
.app[theme="pipboy"] .embed:not(.cams) .slot > * {
  filter: grayscale(100%) brightness(.9) contrast(1.15) sepia(70%) hue-rotate(58deg) saturate(170%);
}
.app[theme="pipboy"] .embed:not(.cams) .slot::before { content:""; position:absolute; inset:0; pointer-events:none; z-index:10;
  background: repeating-linear-gradient(0deg, rgba(0,0,0,.12) 0 1px, transparent 1px 3px); }
/* tempo */
.weather-now { display:grid; grid-template-columns:auto auto 1fr; align-items:center; gap:16px; }
.weather-now .facts { justify-content:flex-end; }
.big-ico ha-icon { --mdc-icon-size:56px; color:var(--accent); }
.days { display:grid; grid-template-columns: repeat(auto-fit, minmax(64px,1fr)); gap:8px; }
.day { display:flex; flex-direction:column; align-items:center; gap:4px; padding:10px 4px; border-radius:var(--radius-sm); background:var(--soft); }
.day .wd { font-size:.8em; color:var(--muted); text-transform:capitalize; }
.day .hi { font-weight:600; }
.day .lo, .day .rain { font-size:.8em; color:var(--muted); min-height:1em; }

/* linhas */
.rows { display:flex; flex-direction:column; gap:4px; }
.row { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:var(--radius-sm); width:100%; }
.row:hover, .row-main:hover { background:var(--soft); }
.row-main { display:flex; align-items:center; gap:6px; flex:1; min-width:0; padding:2px 4px; margin:-2px -4px; border-radius:6px; }
.row-name { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.row-val { font-family:var(--font-head); font-weight:600; font-size:1.15em; }
.row-sub { color:var(--muted); font-size:.88em; white-space:nowrap; }

/* luzes */
.pills { display:flex; flex-wrap:wrap; gap:6px; }
.pill { padding:6px 11px; border-radius:99px; background:var(--soft); font-size:.85em; display:inline-flex; align-items:center; gap:3px; }
.pill b { margin-left:4px; }
.pill.on { box-shadow: inset 0 0 0 1px var(--on); }
.app[theme="pipboy"] .pill { border-radius:0; }
.act { align-self:flex-start; padding:9px 14px; border-radius:var(--radius-sm); background:var(--soft); display:inline-flex; align-items:center; gap:4px; transition: background .2s; }
.act:hover { background:var(--accent); color:var(--accent-text); }
.act.armed { background:#e5484d; color:#fff; }
.app[theme="pipboy"] .act { border:1px solid var(--accent); }

/* pessoas */
.avatar { position:relative; width:44px; height:44px; border-radius:50%; overflow:hidden; display:inline-grid; place-items:center; background:var(--soft); flex:none; }
.avatar.sm { width:34px; height:34px; font-size:.8em; }
.avatar img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.avatar.away { opacity:.45; filter:grayscale(1); }
.avatar.home { box-shadow: 0 0 0 2px var(--on); }
.app[theme="pipboy"] .avatar img { filter: grayscale(1) sepia(1) hue-rotate(70deg) saturate(4) brightness(.9); }
.people-row { display:flex; gap:10px; flex-wrap:wrap; }
.person { display:flex; flex-direction:column; align-items:center; gap:4px; padding:8px; border-radius:var(--radius-sm); min-width:80px; }
.person:hover { background:var(--soft); }
.person .muted { font-size:.8em; }

/* barra de progresso */
.bar { height:8px; border-radius:99px; background:var(--soft); overflow:hidden; }
.bar i { display:block; height:100%; background:var(--accent); border-radius:inherit; }
.app[theme="pipboy"] .bar { border-radius:0; border:1px solid var(--muted); height:12px; }

/* favoritos */
.favs { display:grid; grid-template-columns: repeat(auto-fill, minmax(110px,1fr)); gap:8px; }
.fav { display:flex; flex-direction:column; gap:8px; padding:12px; border-radius:var(--radius-sm); background:var(--soft); min-height:84px; justify-content:space-between; transition: transform .15s, background .2s; }
.fav:hover { transform:translateY(-1px); }
.fav.on, .fav.flash { background:var(--accent); color:var(--accent-text); }
.app[theme="pipboy"] .fav.on *, .app[theme="pipboy"] .fav.flash * { text-shadow:none; }
.fav.dis { opacity:.4; }
.fav span { font-size:.88em; line-height:1.2; }

/* interruptor */
.sw { width:42px; height:24px; border-radius:99px; background:var(--soft); position:relative; flex:none; box-shadow: inset 0 0 0 1px var(--card-border); transition: background .2s; }
.sw i { position:absolute; top:3px; left:3px; width:18px; height:18px; border-radius:50%; background:var(--muted); transition: transform .2s, background .2s; }
.sw.on { background:var(--accent); }
.sw.on i { transform:translateX(18px); background:var(--accent-text); }
.sw:disabled { opacity:.35; }
.app[theme="pipboy"] .sw, .app[theme="pipboy"] .sw i { border-radius:0; }
.gsw { display:inline-flex; align-items:center; gap:8px; font-size:.85em; color:var(--muted); }

/* página de área: luzes */
.lgrid { display:grid; grid-template-columns: repeat(auto-fill, minmax(150px,1fr)); gap:10px; }
.ltile { display:flex; flex-direction:column; gap:6px; padding:14px; border-radius:var(--radius-sm); background:var(--soft); min-height:104px; transition: background .2s; }
.ltile ha-icon { --mdc-icon-size:26px; }
.ltile.on { background:var(--accent); color:var(--accent-text); }
.ltile.on .muted { color:inherit; opacity:.75; }
.app[theme="pipboy"] .ltile.on * { text-shadow:none; }
.ltile.dis { opacity:.4; }
.l-name { font-weight:600; line-height:1.2; }

/* ---- Vault-Tec: plano, papel creme, estilo cartaz retro ---- */
.app[theme="vaulttec"] .side { border-right:3px solid var(--side-border); color:#f4ecd2; }
.app[theme="vaulttec"] .side .nav { color:#f4ecd2; }
.app[theme="vaulttec"] .nav-title, .app[theme="vaulttec"] .ver, .app[theme="vaulttec"] .side-weather { color:#f4ecd2; opacity:.75; }
.app[theme="vaulttec"] .nav:hover:not(:disabled) { background:rgba(245,239,221,.18); }
.app[theme="vaulttec"] .nav.active { background:#f4ecd2; color:#0e2347; box-shadow:3px 3px 0 #0e2347; border:2px solid #0e2347; }
.app[theme="vaulttec"] .nav { border:2px solid transparent; }
.app[theme="vaulttec"] nav .nav .nav-ico { color:var(--c, #f4ecd2); }
.app[theme="vaulttec"] nav .nav.active .nav-ico { color:var(--c, #0e2347); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+1) { --c:var(--c1); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+2) { --c:var(--c2); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+3) { --c:var(--c3); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+4) { --c:var(--c4); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+5) { --c:var(--c5); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+6) { --c:var(--c6); }
.app[theme="vaulttec"] nav .nav:nth-of-type(7n+7) { --c:var(--c7); }
.app[theme="vaulttec"] .nav .mini.on { color:var(--c2); }
.app[theme="vaulttec"] .nav.active .mini.on { color:var(--c1); }
.app[theme="vaulttec"] .brand-mark { background:var(--c5); color:#f4ecd2; border:2px solid #0e2347; box-shadow:3px 3px 0 #0e2347; }
.app[theme="vaulttec"] .brand-text b { font-family:"Lobster", cursive; font-size:1.6em; font-weight:400; color:#f4ecd2; text-shadow:2px 2px 0 #0e2347; }
.app[theme="vaulttec"] .themes { background:rgba(36,50,61,.18); border:2px solid #0e2347; }
.app[theme="vaulttec"] .theme-btn { color:#f4ecd2; }
.app[theme="vaulttec"] .theme-btn.active { background:#f4ecd2; color:#0e2347; }
.app[theme="vaulttec"] h1 { font-family:"Lobster", cursive; font-weight:400; font-size:2.4em; color:#0e2347; text-shadow:2px 2px 0 #f4ecd2, 4px 4px 0 rgba(36,50,61,.18); }
.app[theme="vaulttec"] .sub { font-family:"Patrick Hand", cursive; font-size:1.15em; color:var(--c6); }
.app[theme="vaulttec"] .clock { font-family:"Righteous", serif; color:#0e2347; }
.app[theme="vaulttec"] .tile { border:2px solid var(--card-border); }
.app[theme="vaulttec"] .tile-head { margin:-18px -18px 0; padding:8px 16px; border-bottom:2px solid #0e2347; border-radius:8px 8px 0 0; background:var(--hc, var(--c1)); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+1) { --hc:var(--c1); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+2) { --hc:var(--c3); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+3) { --hc:var(--c2); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+4) { --hc:var(--c4); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+5) { --hc:var(--c6); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+6) { --hc:var(--c5); }
.app[theme="vaulttec"] .grid > .tile:nth-child(7n+7) { --hc:var(--c7); }
.app[theme="vaulttec"] h3 { font-family:"Righteous", sans-serif; font-weight:400; letter-spacing:.08em; text-transform:uppercase; color:#0e2347; }
.app[theme="vaulttec"] .tile-head .chip { background:#f4ecd2; color:#0e2347; border:2px solid #0e2347; }
.app[theme="vaulttec"] .big { font-family:"Righteous", serif; font-weight:400; }
.app[theme="vaulttec"] .row-val { font-family:"Righteous", serif; font-weight:400; }
.app[theme="vaulttec"] .muted, .app[theme="vaulttec"] .row-sub { font-family:"Patrick Hand", cursive; font-size:1.05em; }
.app[theme="vaulttec"] .big-ico ha-icon { color:var(--c5); }
.app[theme="vaulttec"] .day, .app[theme="vaulttec"] .pill, .app[theme="vaulttec"] .fav, .app[theme="vaulttec"] .ltile, .app[theme="vaulttec"] .act { background:#ece4cc; border:2px solid #0e2347; }
.app[theme="vaulttec"] .pill.on { background:var(--c2); box-shadow:none; }
.app[theme="vaulttec"] .fav.on, .app[theme="vaulttec"] .fav.flash, .app[theme="vaulttec"] .ltile.on { background:var(--c2); color:#0e2347; box-shadow:3px 3px 0 #0e2347; }
.app[theme="vaulttec"] .act:hover { background:var(--c1); }
.app[theme="vaulttec"] .act.armed { background:var(--c6); color:#f4ecd2; }
.app[theme="vaulttec"] .sw { background:#ddd3b8; box-shadow:inset 0 0 0 2px #0e2347; }
.app[theme="vaulttec"] .sw i { background:#0e2347; }
.app[theme="vaulttec"] .sw.on { background:var(--c3); }
.app[theme="vaulttec"] .bar { background:#ddd3b8; border:2px solid #0e2347; height:14px; }
.app[theme="vaulttec"] .bar i { background:var(--c3); border-radius:0; }
.app[theme="vaulttec"] .avatar { border:2px solid #0e2347; background:var(--c4); color:#f4ecd2; }
.app[theme="vaulttec"] .avatar.home { box-shadow:0 0 0 2px var(--c3); }
.app[theme="vaulttec"] .gsw { color:#0e2347; }

/* ---- Googie: estrelas atómicas, bumerangues, cantos em ângulo ---- */
.app[theme="vaulttec"] { background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='280' height='280'><path d='M40 34 L42.9 47.1 L56 50 L42.9 52.9 L40 66 L37.1 52.9 L24 50 L37.1 47.1Z' fill='%23f5c518' fill-opacity='0.22'/><path d='M170 61 L171.6 68.4 L179 70 L171.6 71.6 L170 79 L168.4 71.6 L161 70 L168.4 68.4Z' fill='%237fa9dc' fill-opacity='0.2'/><path d='M90 163 L91.3 168.7 L97 170 L91.3 171.3 L90 177 L88.7 171.3 L83 170 L88.7 168.7Z' fill='%23f4ecd2' fill-opacity='0.18'/><path d='M250 138 L252.2 147.8 L262 150 L252.2 152.2 L250 162 L247.8 152.2 L238 150 L247.8 147.8Z' fill='%23f5c518' fill-opacity='0.35'/><path d='M50 240 L51.8 248.2 L60 250 L51.8 251.8 L50 260 L48.2 251.8 L40 250 L48.2 248.2Z' fill='%237fa9dc' fill-opacity='0.25'/><g fill='none' stroke='%23f4ecd2' stroke-opacity='.14' stroke-width='2'><ellipse cx='200' cy='210' rx='34' ry='11'/><ellipse cx='200' cy='210' rx='34' ry='11' transform='rotate(60 200 210)'/><ellipse cx='200' cy='210' rx='34' ry='11' transform='rotate(-60 200 210)'/></g><circle cx='200' cy='210' r='4' fill='%23f5c518' fill-opacity='.35'/></svg>") , var(--bg); }
.app[theme="vaulttec"] .side { background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='240'><path d='M30 30 L31.8 38.2 L40 40 L31.8 41.8 L30 50 L28.2 41.8 L20 40 L28.2 38.2Z' fill='%23f4ecd2' fill-opacity='0.18'/><path d='M150 106 L152.5 117.5 L164 120 L152.5 122.5 L150 134 L147.5 122.5 L136 120 L147.5 117.5Z' fill='%23f5c518' fill-opacity='0.22'/><path d='M70 194 L71.1 198.9 L76 200 L71.1 201.1 L70 206 L68.9 201.1 L64 200 L68.9 198.9Z' fill='%23f4ecd2' fill-opacity='0.2'/></svg>"), var(--side); }
.app[theme="vaulttec"] .top { position:relative; }
.app[theme="vaulttec"] .top-left { position:relative; padding-bottom:14px; }
.app[theme="vaulttec"] .top-left::after { content:""; position:absolute; left:-6px; bottom:-4px; width:260px; height:30px; background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 70'><path d='M4 58 C70 6 170 2 296 22 C190 18 110 30 40 66 Z' fill='%23f5c518'/><path d='M40 66 C110 30 190 18 296 22 C200 30 130 44 70 68 Z' fill='%237fa9dc'/></svg>") no-repeat left bottom / contain; pointer-events:none; }
.app[theme="vaulttec"] .tile { border-radius: 26px 6px 26px 6px; }
.app[theme="vaulttec"] .tile-head { margin:-18px -18px 0; padding:12px 16px 4px; border:0; background:none; border-radius:0; }
.app[theme="vaulttec"] .tile-head h3 { background:var(--hc, var(--c1)); padding:5px 22px 5px 14px; border:2px solid #0e2347;
  clip-path: polygon(0 0, 100% 0, calc(100% - 12px) 100%, 0 100%); box-shadow:none; }
.app[theme="vaulttec"] .tile-head h3 .h-ico { display:none; }
.app[theme="vaulttec"] .day, .app[theme="vaulttec"] .fav, .app[theme="vaulttec"] .ltile { border-radius:16px 4px 16px 4px; }
.app[theme="vaulttec"] .pill, .app[theme="vaulttec"] .chip { border-radius:99px 6px 99px 6px; }
.app[theme="vaulttec"] .act { border-radius:4px 16px 4px 16px; }
.app[theme="vaulttec"] .nav.active { border-radius:18px 4px 18px 4px; }
.app[theme="vaulttec"] .brand-mark { border-radius:50% 50% 50% 8px; }
.app[theme="vaulttec"] .t-luzes .big, .app[theme="vaulttec"] .weather-now .big { color:var(--c6); text-shadow:3px 3px 0 #0e234722; }
.app[theme="vaulttec"] .grid > .tile { position:relative; }
.app[theme="vaulttec"] .grid > .tile::after { content:""; position:absolute; right:12px; top:12px; width:18px; height:18px; opacity:.55; pointer-events:none;
  background:var(--hc, var(--c1)); clip-path: polygon(50% 0,59% 41%,100% 50%,59% 59%,50% 100%,41% 59%,0 50%,41% 41%); }
.app[theme="vaulttec"] .grid > .tile:has(.tile-head .chip)::after { display:none; }

/* ---- cores Vault-Tec: azul e amarelo ---- */
.app[theme="vaulttec"] .side { box-shadow: inset -6px 0 0 var(--y); }
.app[theme="vaulttec"] nav .nav .nav-ico, .app[theme="vaulttec"] .nav .mini.on { color:var(--y); }
.app[theme="vaulttec"] .nav.active { background:var(--y); color:var(--n); }
.app[theme="vaulttec"] nav .nav.active .nav-ico, .app[theme="vaulttec"] .nav.active .mini.on { color:var(--n); }
.app[theme="vaulttec"] .brand-mark { background:var(--y); color:var(--n); }
.app[theme="vaulttec"] .brand-text b { color:var(--y); }
.app[theme="vaulttec"] .theme-btn.active { background:var(--y); color:var(--n); }
.app[theme="vaulttec"] h1 { color:var(--cr); text-shadow:3px 3px 0 var(--n); }
.app[theme="vaulttec"] .sub { color:var(--y); }
.app[theme="vaulttec"] .clock { color:var(--y); text-shadow:2px 2px 0 var(--n); }
.app[theme="vaulttec"] .people .avatar { border-color:var(--n); }
.app[theme="vaulttec"] .grid > .tile { --hc:var(--y); }
.app[theme="vaulttec"] .grid > .tile:nth-child(even) { --hc:var(--lb); }
.app[theme="vaulttec"] .t-luzes .big, .app[theme="vaulttec"] .weather-now .big, .app[theme="vaulttec"] .big { color:var(--b); }
.app[theme="vaulttec"] .big-ico ha-icon { color:var(--b); }
.app[theme="vaulttec"] .act.armed { background:#c8412f; color:var(--cr); }
.app[theme="vaulttec"] .act:hover { background:var(--y); }
.app[theme="vaulttec"] .sw.on { background:var(--y); }
.app[theme="vaulttec"] .bar i { background:var(--b); }
.app[theme="vaulttec"] .avatar { background:var(--lb); color:var(--n); }
.app[theme="vaulttec"] .avatar.home { box-shadow:0 0 0 2px var(--y); }
.app[theme="vaulttec"] .mini.on { color:#c79a00; }

/* cartões largos encolhem quando não há colunas que cheguem */
@container (max-width: 845px) { .tile.s3 { grid-column: span 2; } }
@container (max-width: 557px) { .tile.s2, .tile.s3 { grid-column: span 1; } }

/* ---- telemóvel ---- */
@media (max-width: 820px) {
  .app { grid-template-columns: 1fr; }
  .side { position:static; max-height:none; flex-direction:row; flex-wrap:wrap; align-items:center; padding:12px; border-right:0; border-bottom:1px solid var(--side-border); }
  .brand { padding:0; }
  .brand-text .side-weather { display:none; }
  nav { flex-direction:row; overflow-x:auto; flex-basis:100%; order:3; gap:6px; }
  .nav { width:auto; flex:none; }
  .nav-title, .nav.soon, .ver, .side-foot .nav-title, .nav-meta { display:none; }
  .side-foot { margin-left:auto; flex-direction:row; align-items:center; }
  .side-foot .nav .nav-label { display:none; }
  .top { padding:18px 16px 4px; }
  .content { padding:10px 16px 30px; }
  .tile { grid-column: span 1; }
  .embed.cams { grid-template-columns: 1fr; }
  .weather-now { grid-template-columns:auto 1fr; }
  .weather-now .facts { grid-column: 1 / -1; justify-content:flex-start; }
  .clock { font-size:1.4em; }
  .days { grid-template-columns: repeat(5, minmax(0,1fr)); gap:4px; }
  .day { padding:8px 2px; }
  .day:nth-child(n+6) { display:none; }
}
`;

  if (!customElements.get("casa-dashboard")) customElements.define("casa-dashboard", CasaDashboard);
  window.customCards = window.customCards || [];
  if (!window.customCards.find((c) => c.type === "casa-dashboard"))
    window.customCards.push({ type: "casa-dashboard", name: "Casa dashboard", description: "Dashboard da casa com 3 temas" });
  console.info(`%c casa-dashboard %c ${VERSION} `, "background:#f5a524;color:#1d1404;font-weight:700", "background:#222;color:#fff");
})();
