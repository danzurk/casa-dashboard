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
  const VERSION = "0.30.0";
  const THEMES = { moderno: "Moderno", pipboy: "Pip-Boy", vaulttec: "Vault-Tec" };
  const THEME_KEY = "casa-dashboard-theme";
  const VIEW_KEY = "casa-dashboard-view";
  const VIEW_TTL = 2 * 3600 * 1000;
  // Pasta de onde este arquivo foi carregado: as peças do Vault-Tec ficam ao lado.
  const BASE = ((new Error().stack || "").match(/(https?:\/\/[^\s()]*\/)casa-dashboard\.js/) || [, "/hacsfiles/casa-dashboard/"])[1];
  const pieceLoads = {}; // arquivo de imagens -> promessa com o CSS das variáveis
  const loadPieces = (file, global, prefix) => pieceLoads[file] || (pieceLoads[file] = new Promise((ok, no) => {
    const el = document.createElement("script");
    el.src = `${BASE}${file}?v=${VERSION}`;
    el.onload = () => {
      const vars = Object.entries(window[global] || {}).map(([k, b64]) => {
        const bin = atob(b64), u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        return `--${prefix}-${k}:url("${URL.createObjectURL(new Blob([u], { type: "image/webp" }))}");`;
      }).join("");
      delete window[global];
      ok(`.app{${vars}}`);
    };
    el.onerror = () => { delete pieceLoads[file]; el.remove(); no(new Error(`${file} não carregou`)); };
    document.head.appendChild(el);
  }));

  const FONTS_URL =
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Oswald:wght@400;500;600&family=Libre+Franklin:wght@400;500;600;700&family=VT323&display=swap";

  const DEV_TXT = { on: "Ligado", off: "Desligado", unavailable: "Indisponível", unknown: "Sem dados", playing: "Tocando", paused: "Em pausa", idle: "Parado", standby: "Em espera", buffering: "Carregando",
    docked: "Na base", cleaning: "Limpando", returning: "Voltando à base", error: "Erro", open: "Aberto", closed: "Fechado", opening: "Abrindo", closing: "Fechando",
    heat: "Aquecendo", cool: "Resfriando", auto: "Automático", heat_cool: "Automático", dry: "Desumidificando", fan_only: "Ventilando" };
  const DEV_OFF = ["off", "unavailable", "unknown", "paused", "idle", "standby", "docked", "error", "closed"];
  const DEV_ICON = (s) => ({ tv: "television", speaker: "speaker", receiver: "audio-video" }[s.attributes.device_class] || (s.entity_id.startsWith("media_player.") ? "speaker" : ""));

  const COND = {
    "clear-night": ["Céu limpo", "weather-night"],
    cloudy: ["Nublado", "weather-cloudy"],
    fog: ["Neblina", "weather-fog"],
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
    exceptional: ["Excepcional", "alert-circle-outline"],
  };

  const PRINT = {
    idle: "Parada", running: "Imprimindo", pause: "Em pausa", finish: "Concluída",
    failed: "Falhou", prepare: "Preparando", init: "Iniciando", slicing: "Fatiando",
    offline: "Desligada", unknown: "Sem dados",
  };

  const STAGE = {
    idle: "Parada", printing: "Imprimindo", offline: "Desligada", unknown: "Sem dados",
    heating_hotend: "Aquecendo o bico", heatbed_preheating: "Pré-aquecendo a base", waiting_for_heatbed_temperature: "Aguardando a base",
    auto_bed_leveling: "Nivelando a base", bed_level_phase_1: "Nivelando a base", bed_level_phase_2: "Nivelando a base",
    scanning_bed_surface: "Lendo a superfície", measuring_surface: "Medindo a superfície", inspecting_first_layer: "Verificando a 1ª camada",
    cleaning_nozzle_tip: "Limpando o bico", homing_toolhead: "Posicionando a cabeça", changing_filament: "Trocando filamento",
    filament_loading: "Carregando filamento", filament_unloading: "Descarregando filamento", calibrating_extrusion: "Calibrando a extrusão",
    calibrating_extrusion_flow: "Calibrando o fluxo", calibrating_micro_lidar: "Calibrando o lidar", calibrating_motor_noise: "Calibrando motores",
    identifying_build_plate_type: "Identificando a placa", cooling_chamber: "Resfriando a câmara", heating_chamber: "Aquecendo a câmara",
    paused_user: "Pausa pelo usuário", paused_filament_runout: "Pausa: acabou o filamento", paused_front_cover_falling: "Pausa: tampa frontal",
    paused_nozzle_temperature_malfunction: "Pausa: temperatura do bico", paused_heat_bed_temperature_malfunction: "Pausa: temperatura da base",
    paused_skipped_step: "Pausa: passo perdido", paused_ams_lost: "Pausa: AMS perdido", paused_nozzle_clog: "Pausa: bico entupido",
    preparing_ams: "Preparando o AMS", check_material: "Verificando o material", m400_pause: "Pausa",
  };
  const stageText = (v) => STAGE[v] || String(v || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

  const TL_CATS = {
    luzes: ["Luzes", "lightbulb-outline"],
    pessoas: ["Pessoas", "account-outline"],
    seguranca: ["Segurança", "shield-home-outline"],
    impressora: ["Impressora", "printer-3d"],
    tomadas: ["Tomadas", "power-socket-eu"],
    clima: ["Clima", "fan"],
    media: ["Mídia", "television"],
    automacoes: ["Automações", "robot-outline"],
    outros: ["Outros", "dots-horizontal-circle-outline"],
  };
  const TL_RANGES = [[6, "6 h"], [24, "24 h"], [72, "3 dias"], [168, "7 dias"]];
  const SECURITY_DC = ["door", "window", "garage_door", "opening", "motion", "occupancy", "presence", "smoke", "moisture", "tamper", "vibration", "sound", "safety", "gas", "lock"];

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
    return Number.isFinite(n) ? n.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d }) : "–";
  };
  const icon = (name, cls = "") => `<ha-icon class="${cls}" icon="mdi:${esc(name)}"></ha-icon>`;
  // Atualiza o conteúdo no lugar: só mexe no que mudou. Recriar tudo com innerHTML fazia os ícones e imagens
  // nascerem vazios, o bloco encolher por um instante e a página se mover sozinha no iPhone.
  const morph = (el, html) => {
    const t = document.createElement("template");
    t.innerHTML = html;
    morphKids(el, t.content);
  };
  const morphKids = (o, n) => {
    const olds = [...o.childNodes], news = [...n.childNodes];
    news.forEach((b, i) => {
      const a = olds[i];
      if (!a) return o.appendChild(b);
      if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
      if (a.nodeType !== 1) {
        if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
        return;
      }
      if (a.isEqualNode(b)) {
        if (a.nodeName === "INPUT" && a.value !== b.value) a.value = b.value;
        return;
      }
      for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
      for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
      if (a.nodeName === "INPUT" && a.value !== b.value) a.value = b.value;
      morphKids(a, b);
    });
    olds.slice(news.length).forEach((x) => x.remove());
  };
  const t2k = (t) => t.type + (t.area ? ":" + t.area : "");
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
      this._view = this._savedView();
      this._parts = {};
      this._forecast = null;
      this._armed = false;
      this._root.addEventListener("click", (e) => this._onClick(e));
      this._root.addEventListener("pointerover", (e) => this._tip(e));
      this._root.addEventListener("pointerleave", () => this._tip(null), true);
      // Menu lateral do celular: Esc fecha; arrastar para a esquerda fecha.
      this._root.addEventListener("keydown", (e) => { if (e.key === "Escape" && this._drawerOpen) this._drawer(false); });
      this._root.addEventListener("touchstart", (e) => {
        this._swipe = this._drawerOpen && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      }, { passive: true });
      this._root.addEventListener("touchend", (e) => {
        const sw = this._swipe; this._swipe = null;
        if (!sw || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - sw.x, dy = e.changedTouches[0].clientY - sw.y;
        if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.5) this._drawer(false);
      }, { passive: true });
      // Slider de brilho: não redesenhar enquanto se arrasta; aplicar ao soltar.
      const isBr = (e) => e.target && e.target.classList && e.target.classList.contains("lbr");
      this._root.addEventListener("pointerdown", (e) => { if (isBr(e)) this._sliding = true; else this._knobDown(e); });
      this._root.addEventListener("input", (e) => {
        if (e.target && e.target.classList && e.target.classList.contains("sp-q")) {
          this._spQ = e.target.value;
          this._render();
          return;
        }
        if (!isBr(e)) return;
        this._sliding = true;
        const box = e.target.closest(".ltile, .md-vol") || e.target.parentElement;
        const lab = box.querySelector(".l-val");
        if (lab && lab.classList.contains("kv")) lab.innerHTML = this._pctRead(+e.target.value);
        else if (lab) lab.textContent = `${e.target.value}%`;
        const kn = box.querySelector(".lk .pc");
        if (kn) kn.style.backgroundImage = `var(--i-${this._knobName(+e.target.value)})`;
      });
      this._root.addEventListener("change", (e) => {
        if (e.target && e.target.dataset && e.target.dataset.src) {
          if (e.target.value) this._hass.callService("media_player", "select_source", { entity_id: e.target.dataset.src, source: e.target.value });
          e.target.value = "";
          return;
        }
        if (!isBr(e)) return;
        if (e.target.dataset.vol) {
          this._hass.callService("media_player", "volume_set", { entity_id: e.target.dataset.entity.includes(",") ? e.target.dataset.entity.split(",") : e.target.dataset.entity, volume_level: (parseInt(e.target.value, 10) || 0) / 100 });
          this._endSlide();
          return;
        }
        const v = Math.max(1, parseInt(e.target.value, 10) || 1);
        this._hass.callService("light", "turn_on", { entity_id: e.target.dataset.entity, brightness_pct: v });
        this._endSlide();
      });
      const end = () => { if (this._sliding) setTimeout(() => this._endSlide(), 400); };
      this._root.addEventListener("pointerup", end);
      this._root.addEventListener("pointercancel", end);
    }

    _endSlide() {
      if (!this._sliding) return;
      this._sliding = false;
      this._schedule();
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
        // A divisão guardada pode já não existir.
        if (this._view.startsWith("area:") && !(h.areas || {})[this._view.slice(5)]) this._view = "home";
        this._build();
        this._subscribeForecast();
        this._subscribeSystem();
      }
      this._syncThemeEntity();
      if (this._embeds) for (const r of this._embeds.values()) if (r.el) r.el.hass = h;
      this._schedule();
    }

    /* A página aberta fica guardada no aparelho: o HA e o celular recriam o painel depois de um tempo
       em segundo plano, e sem isto ele voltava ao Início. Passadas 2 h sem o painel à vista, abre no Início. */
    _savedView() {
      try {
        const s = JSON.parse(localStorage.getItem(VIEW_KEY));
        const ok = s && /^(home|timeline|dados:(energia|internet|temperaturas|midia|servidor)|area:.+)$/.test(s.v);
        const age = ok ? Date.now() - s.t : -1;
        return age >= 0 && age < VIEW_TTL ? s.v : "home";
      } catch (e) {
        return "home";
      }
    }

    _saveView() {
      if (document.hidden || !this.isConnected) return;
      try {
        localStorage.setItem(VIEW_KEY, JSON.stringify({ v: this._view, t: Date.now() }));
      } catch (e) { /* sem armazenamento */ }
    }

    getCardSize() {
      return 20;
    }

    connectedCallback() {
      this._dbg("connect");
      this._clock = setInterval(() => {
        this._saveView();
        this._schedule();
      }, 20000);
      if (this._hass && !this._unsubForecast) this._subscribeForecast();
      if (this._hass) this._subscribeSystem();
      this._schedule();
    }

    disconnectedCallback() {
      this._dbg("disconnect");
      clearInterval(this._clock);
      clearInterval(this._repairsTimer);
      this._kiosk(false);
      this._timelineSub(false);
      for (const k of ["_unsubForecast", "_unsubNotif"]) {
        if (this[k]) Promise.resolve(this[k]).then((u) => typeof u === "function" && u()).catch(() => {});
        this[k] = null;
      }
    }

    /* ---------- diagnóstico (config debug: true): envia ao HA o evento casa_dashboard_debug ---------- */

    _dbg(kind, data = {}) {
      if (!this._config || !this._config.debug) return;
      const log = (this._dbgLog = this._dbgLog || []);
      log.push({ t: Math.round(performance.now()), kind, y: Math.round(this._dbgY()), ...data });
      if (log.length > 60) log.shift();
      if (!this._dbgScroll) {
        this._dbgScroll = true;
        this._dbgLastY = this._dbgY();
        this._dbgTouch = false;
        addEventListener("touchstart", () => (this._dbgTouch = true), { passive: true, capture: true });
        addEventListener("touchend", () => setTimeout(() => (this._dbgTouch = false), 1200), { passive: true, capture: true });
        document.addEventListener("scroll", (ev) => {
          const y = this._dbgY();
          const d = y - this._dbgLastY;
          const tgt = ev.target && ev.target !== document ? (ev.target.tagName || "?") + "." + (ev.target.className || "") : "document";
          this._dbgLastY = y;
          if (Math.abs(d) > 150) {
            this._dbgPush("jump", { d: Math.round(d), touch: this._dbgTouch, tgt, H: document.documentElement.scrollHeight, chain: this._dbgChain(), active: this._dbgActive(), atTop: this._dbgAt() });
          }
        }, { capture: true, passive: true });
        this._dbgHook();
        this._dbgPush("hello", { v: VERSION, ua: navigator.userAgent.slice(0, 120), H: document.documentElement.scrollHeight, se: (document.scrollingElement || {}).tagName });
      }
    }

    _dbgHook() {
      // Regista quem manda a página rolar (scrollTo, scrollIntoView, focus, scrollTop...), com a origem.
      const self = this;
      const where = () => ((new Error().stack || "").split("\n").slice(2, 6).map((l) => l.trim().replace(/https?:\/\/[^/]+/, "").slice(0, 110)).join(" | "));
      const wrap = (obj, name, label) => {
        const orig = obj[name];
        if (typeof orig !== "function" || orig.__casa) return;
        const f = function (...a) {
          self._dbg("call", { fn: label, el: this && this.tagName ? this.tagName.toLowerCase() + "." + (this.className || "").toString().slice(0, 30) : "", arg: JSON.stringify(a[0] === undefined ? null : a[0]).slice(0, 60), at: where() });
          return orig.apply(this, a);
        };
        f.__casa = true;
        obj[name] = f;
      };
      wrap(window, "scrollTo", "window.scrollTo");
      wrap(window, "scroll", "window.scroll");
      wrap(window, "scrollBy", "window.scrollBy");
      wrap(Element.prototype, "scrollIntoView", "scrollIntoView");
      wrap(Element.prototype, "scrollTo", "el.scrollTo");
      wrap(Element.prototype, "scrollBy", "el.scrollBy");
      wrap(HTMLElement.prototype, "focus", "focus");
      for (const proto of [Element.prototype]) {
        const d = Object.getOwnPropertyDescriptor(proto, "scrollTop");
        if (d && d.set && !d.set.__casa) {
          const set = function (v) {
            if (this === document.documentElement || this === document.body || this === document.scrollingElement || v > 200)
              self._dbg("call", { fn: "scrollTop=", el: (this.tagName || "").toLowerCase() + "." + (this.className || "").toString().slice(0, 30), arg: String(v), at: where() });
            return d.set.call(this, v);
          };
          set.__casa = true;
          Object.defineProperty(proto, "scrollTop", { ...d, set });
        }
      }
    }

    _dbgActive() {
      let a = document.activeElement;
      const path = [];
      while (a) {
        path.push((a.tagName || "").toLowerCase() + (a.className ? "." + a.className.toString().slice(0, 25) : ""));
        a = a.shadowRoot && a.shadowRoot.activeElement;
      }
      return path.join(" > ");
    }

    _dbgAt() {
      const sr = this.shadowRoot;
      if (!sr) return "";
      const out = [];
      sr.querySelectorAll(".grid > .tile").forEach((t) => {
        const r = t.getBoundingClientRect();
        out.push(`${t.dataset.dbg || t.className}:${Math.round(r.top)}`);
      });
      return out.join(" ");
    }

    _dbgChain() {
      // Alturas de cada camada, do cartão até ao documento (atravessa os shadow roots do HA).
      const out = [];
      const sr = this.shadowRoot;
      for (const sel of [".app", ".side", ".main", ".top", ".content", ".grid"]) {
        const e = sr && sr.querySelector(sel);
        if (e) out.push(`${sel}:${e.offsetHeight}/${e.scrollHeight}`);
      }
      let n = this;
      for (let i = 0; n && i < 20; i++) {
        if (n.nodeType === 1) {
          const cs = getComputedStyle(n);
          out.push(`${n.tagName.toLowerCase()}${n.id ? "#" + n.id : ""}:${n.offsetHeight}/${n.scrollHeight}${cs.overflowY !== "visible" ? " ov=" + cs.overflowY : ""}${cs.height !== "auto" ? "" : ""}`);
        }
        n = n.parentNode || n.host;
        if (n && n.nodeType === 11) n = n.host;
      }
      out.push(`vh:${innerHeight} vv:${window.visualViewport ? Math.round(visualViewport.height) : "-"}`);
      return out;
    }

    _dbgY() {
      return (document.scrollingElement || document.documentElement).scrollTop || window.scrollY || 0;
    }

    _dbgPush(kind, data) {
      this._dbg(kind, data);
      const h = this._hass;
      if (!h || !h.callWS) return;
      clearTimeout(this._dbgT);
      this._dbgT = setTimeout(() => {
        const events = (this._dbgLog || []).slice(-40);
        h.callWS({ type: "fire_event", event_type: "casa_dashboard_debug", event_data: { trigger: kind, view: this._view, theme: this._theme, events } }).catch(() => {});
      }, 400);
    }

    _dbgObserve(els, tiles) {
      if (!this._config.debug || !window.ResizeObserver) return;
      if (this._dbgRO) this._dbgRO.disconnect();
      const last = new Map();
      this._dbgRO = new ResizeObserver((entries) => {
        for (const e of entries) {
          const h = Math.round(e.target.getBoundingClientRect().height);
          const prev = last.get(e.target);
          last.set(e.target, h);
          if (prev !== undefined && Math.abs(h - prev) >= 30) this._dbg("h", { who: e.target.dataset.dbg, from: prev, to: h });
        }
      });
      els.forEach((w, i) => {
        w.dataset.dbg = t2k(tiles[i]) + "#" + i;
        this._dbgRO.observe(w);
      });
      this._el.side.dataset.dbg = "side";
      this._dbgRO.observe(this._el.side);
      this._el.top.dataset.dbg = "top";
      this._dbgRO.observe(this._el.top);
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
      // A ancoragem de rolagem decide-se no elemento que rola (o documento), fora do shadow DOM do cartão.
      for (const e of [document.documentElement, document.body]) if (e) e.style.overflowAnchor = on ? "none" : "";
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
      const p = this._themePending;
      if (p) {
        if (t === p.t || Date.now() > p.until) this._themePending = null;
        else return;
      }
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
        if (opt) {
          this._themePending = { t, until: Date.now() + 10000 };
          this._hass.callService("input_select", "select_option", { entity_id: id, option: opt });
        }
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
      // Mesmas luzes que a página de cada cômodo mostra (sem grupos, ocultas nem as do painel da impressora).
      const hides = {};
      return Object.values(this._hass.states).filter((s) => {
        const id = s.entity_id;
        if (!id.startsWith("light.") || this._isGroup(s) || !this._visible(id)) return false;
        const a = this._areaOf(id);
        if (area && a !== area) return false;
        return !(hides[a] = hides[a] || this._hideSet(a)).has(id);
      });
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

    /* ---------- Vault-Tec: peças do painel ---------- */

    get _vt() {
      return this._theme === "vaulttec" && !this._vtFail; // sem as peças, vale o formato comum
    }

    _vtLoad() {
      if (this._theme !== "vaulttec" || this._vtAsked) return;
      this._vtAsked = true;
      loadPieces("vault-tec-pecas.js", "casaVaultPecas", "i")
        .then((css) => {
          const st = document.createElement("style");
          st.textContent = css;
          this._root.appendChild(st);
          if (this._vtFail) {
            this._vtFail = false;
            this._app.removeAttribute("sem-pecas");
            this._schedule();
          }
        })
        .catch(() => {
          this._vtFail = true;
          this._app.setAttribute("sem-pecas", "");
          this._schedule();
          setTimeout(() => { this._vtAsked = false; this._schedule(); }, 30000);
        });
    }

    _roomsLoad() {
      // Imagens dos ambientes da casa em corte. Sem elas, os cômodos ficam só com a cor da temperatura.
      if (this._roomsAsked) return;
      this._roomsAsked = true;
      loadPieces("casa-comodos.js", "casaComodos", "r")
        .then((css) => { const st = document.createElement("style"); st.textContent = css; this._root.appendChild(st); })
        .catch(() => setTimeout(() => { this._roomsAsked = false; this._schedule(); }, 30000));
    }

    _roomKind(a) {
      const k = `${this._areaIcon(a)} ${a.name}`.toLowerCase();
      const m = [["sala", /sofa|sala|living/], ["quarto", /bed|quarto|suite|suíte/], ["escritorio", /desk|escrit|office/], ["oficina", /tool|wrench|oficina|garage/], ["cozinha", /counter|cozinha|kitchen|fridge/], ["corredor", /door|corredor|hall/]].find((x) => x[1].test(k));
      return m ? m[0] : "vazio";
    }

    _pc(name, cls, extra = "") {
      return `<i class="${cls}" style="background-image:var(--i-${name});${extra}"></i>`;
    }

    _led(txt, c = "led") {
      // Número em LED de sete segmentos.
      const g = { ":": "dp", ",": "v", ".": "v", "-": "m", "−": "m", "–": "m" };
      return `<span class="d7s" role="img" aria-label="${esc(txt)}">${[...txt].map((x) => this._pc(`${c}-${g[x] || x}`, /[:,.]/.test(x) ? "p" : "")).join("")}</span>`;
    }

    _ledify(html) {
      // Os números em destaque de qualquer cartão passam a LED; textos ficam como estão.
      const c = this._view === "dados:energia" ? "amb" : "led";
      return html.replace(/(<(?:span|div) class="(?:big|big sm|kpi-v|speed-val)">)([\d.,−–-]+)(?=<)/g, (_, a, v) => a + this._led(v, c));
    }

    _dial(kind, v) {
      // Mostrador de ponteiro: temp (-10 a 50 °C), umid e porc (0 a 100%), graus (0 a 100 °C), watt (0 a 600 W), mbita e mbitb (0 a 100 e 0 a 500 Mbit/s).
      const [lo, hi, a0, sweep] = { temp: [-10, 50, -44, 88], umid: [0, 100, -44, 88], porc: [0, 100, -44, 88], graus: [0, 100, -44, 88], watt: [0, 600, -44, 88], mbita: [0, 100, -44, 88], mbitb: [0, 500, -44, 88] }[kind];
      const f = Math.min(Math.max((v - lo) / (hi - lo), -0.03), 1.03);
      return `<span class="dial" aria-hidden="true">${this._pc(`${kind}-base`, "")}${this._pc("vu-ponteiro", "nd", `transform:rotate(${(a0 + f * sweep).toFixed(1)}deg)`)}${this._pc("vu-tampa", "")}${this._pc("vidro", "gl0")}</span>`;
    }

    _knobName(v) {
      return `knob-${String(Math.round(v / 10)).padStart(2, "0")}`;
    }

    _pctRead(v) {
      return `${this._led(String(Math.round(v)))}<span class="pct" aria-hidden="true">%</span>`;
    }

    _knob(val, id, label, vol = false) {
      return `<div class="lk"><input type="range" class="lbr" min="${vol ? 0 : 1}" max="100" step="1" value="${val}" data-entity="${esc(id)}" ${vol ? 'data-vol="1"' : ""} aria-label="${esc(label)}">
            ${[0, 20, 40, 60, 80, 100].map((x) => { const a = ((-135 + x * 2.7) * Math.PI) / 180; return `<span style="left:${(50 + Math.sin(a) * 40.6).toFixed(1)}%;top:${(50 - Math.cos(a) * 44.6).toFixed(1)}%">${x}</span>`; }).join("")}${this._pc(this._knobName(val), "pc")}</div>`;
    }

    _knobDown(e) {
      // Botão giratório de brilho: arrastar para os lados gira; um toque em volta dele vai direto ao ponto.
      const k = e.target.closest && e.target.closest(".lk");
      if (!k || e.button > 0) return;
      const inp = k.querySelector("input");
      const x0 = e.clientX, y0 = e.clientY, v0 = +inp.value, id = e.pointerId;
      let moved = false;
      this._sliding = true;
      const set = (v) => {
        inp.value = Math.round(Math.min(Math.max(v, +inp.min), 100));
        inp.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const move = (ev) => {
        if (ev.pointerId !== id) return;
        const d = ev.clientX - x0;
        if (!moved && Math.abs(d) < 6) return;
        moved = true;
        set(v0 + d * 0.7);
      };
      const done = (ev) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", done);
        window.removeEventListener("pointercancel", done);
        if (ev.type === "pointercancel") {
          inp.value = v0;
          return this._endSlide();
        }
        if (!moved) {
          const r = k.getBoundingClientRect();
          const a = (Math.atan2(ev.clientX - r.left - r.width / 2, r.top + r.height / 2 - ev.clientY) * 180) / Math.PI;
          set((Math.min(Math.max(a, -135), 135) + 135) / 2.7);
        }
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", done);
      window.addEventListener("pointercancel", done);
    }

    /* ---------- estrutura e render ---------- */

    _build() {
      this._root.innerHTML = `<style>${CSS}</style>
        <div class="app" lang="pt-BR" theme="${this._theme}">
          <header class="mbar"></header>
          <div class="scrim" data-action="drawer"></div>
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
        mbar: this._root.querySelector(".mbar"),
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
      if (this._sliding) return; // retomado em _endSlide
      this._app.setAttribute("theme", this._theme);
      this._vtLoad();
      this._kiosk(this._kioskWanted() && this.isConnected);
      this._fetchSeen();
      this._put("side", this._renderSide());
      this._put("mbar", this._renderMbar());
      if (this._view === "timeline" && !this._isAdmin()) this._view = "home";
      if (this._app.getAttribute("view") !== this._view) this._app.setAttribute("view", this._view);
      this._put("top", this._renderTop());
      if (this._view === "timeline") {
        this._tilesKey = null;
        this._timelineSub(true);
        const tl = this._tl();
        // Só redesenha quando chegam eventos ou mudam filtros, divisões ou o dia (não a cada mudança de estado).
        const tlKey = [tl.events.length, tl.trimAt, tl.hours, tl.cat, tl.area, tl.limit, tl.loading, tl.error, new Date().toDateString()].join("|");
        const same = this._tlKey === tlKey && this._tlAreas === this._hass.areas && this._tlEnts === this._hass.entities;
        if (!same || this._parts.content == null) {
          this._tlKey = tlKey;
          this._tlAreas = this._hass.areas;
          this._tlEnts = this._hass.entities;
          this._put("content", this._renderTimeline());
        }
      } else {
        this._timelineSub(false);
        this._parts.content = null;
        const v = this._view;
        this._renderTiles(v === "home" ? this._tilesConf() : v === "dados:energia" ? this._enTiles() : v === "dados:internet" ? this._netTiles() : v === "dados:temperaturas" ? this._teTiles() : v === "dados:servidor" ? this._srvTiles() : v === "dados:midia" ? this._mdTiles() : this._areaTiles(v.slice(5)), v);
      }
    }

    _put(part, html) {
      if (this._parts[part] === html) return;
      this._parts[part] = html;
      const el = this._el[part];
      // Barra lateral: atualiza os botões no lugar, sem recriar o <nav>, para não perder a rolagem
      // horizontal no celular (nem o embalo do dedo) a cada mudança de temperatura, luzes, energia...
      if (part === "side" && this._patchSide(el, html)) return;
      if (part === "side" && !el.querySelector("nav")) this._navView = this._view;
      const oldNav = part === "side" && el.querySelector("nav");
      const keep = oldNav ? { x: oldNav.scrollLeft, y: oldNav.scrollTop, sy: el.scrollTop } : null;
      const hBefore = el.offsetHeight;
      if (part === "top" || part === "mbar") morph(el, html);
      else el.innerHTML = html;
      if (this._config.debug && el.offsetHeight !== hBefore) this._dbg("put", { part, from: hBefore, to: el.offsetHeight });
      if (keep) {
        const nav = el.querySelector("nav");
        el.scrollTop = keep.sy;
        if (nav) {
          nav.scrollLeft = keep.x;
          nav.scrollTop = keep.y;
          const act = nav.querySelector(".nav.active");
          const changed = this._navView !== this._view;
          this._navView = this._view;
          if (changed && act && nav.scrollWidth > nav.clientWidth) {
            const nr = nav.getBoundingClientRect(), ar = act.getBoundingClientRect();
            const l = ar.left - nr.left + nav.scrollLeft, r = l + ar.width;
            if (l < nav.scrollLeft) nav.scrollLeft = l - 8;
            else if (r > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = r - nav.clientWidth + 8;
          }
        }
      }
    }

    _patchSide(el, html) {
      const oldNav = [...el.children].find((c) => c.tagName === "NAV");
      if (!oldNav) return false;
      const t = document.createElement("template");
      t.innerHTML = html;
      const nn = [...t.content.children].find((c) => c.tagName === "NAV");
      const sig = (n) => [...n.children].map((c) => c.tagName + (c.dataset.view || c.textContent.trim())).join("|");
      if (!nn || sig(nn) !== sig(oldNav)) return false;
      [...nn.children].forEach((c, i) => {
        const o = oldNav.children[i];
        if (o.className !== c.className) o.className = c.className;
        if (o.innerHTML !== c.innerHTML) o.innerHTML = c.innerHTML;
      });
      for (const ch of [...el.children]) if (ch !== oldNav) ch.remove();
      let before = true;
      for (const n of [...t.content.childNodes]) {
        if (n === nn) { before = false; continue; }
        if (before) el.insertBefore(n, oldNav);
        else el.appendChild(n);
      }
      // Só traz o botão ativo para a vista quando o usuário troca de cômodo.
      if (this._navView !== this._view) {
        this._navView = this._view;
        const act = oldNav.querySelector(".nav.active");
        if (act && oldNav.scrollWidth > oldNav.clientWidth) {
          const nr = oldNav.getBoundingClientRect(), ar = act.getBoundingClientRect();
          const l = ar.left - nr.left + oldNav.scrollLeft, r = l + ar.width;
          if (l < oldNav.scrollLeft) oldNav.scrollLeft = l - 8;
          else if (r > oldNav.scrollLeft + oldNav.clientWidth) oldNav.scrollLeft = r - oldNav.clientWidth + 8;
        }
      }
      return true;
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
          ${this._isAdmin() ? item("timeline", "timeline-clock-outline", "Timeline") : ""}
          <div class="nav-title">Cômodos</div>
          ${areas}
          ${this._enConf().devices.length || this._netConf() || this._teRooms().length || this._mdDevs().length || this._srv() ? `<div class="nav-title">Dados</div>` : ""}
          ${this._enConf().devices.length ? item("dados:energia", "lightning-bolt-outline", "Energia", this._enNowMeta()) : ""}
          ${this._netConf() ? item("dados:internet", "web", "Internet", this._netNowMeta()) : ""}
          ${this._teRooms().length ? item("dados:temperaturas", "thermometer", "Temperaturas", this._teNowMeta()) : ""}
          ${this._mdDevs().length ? item("dados:midia", "play-box-multiple-outline", "Mídia", this._mdNowMeta()) : ""}
          ${this._srv() ? item("dados:servidor", "server", "Servidor", this._srvNowMeta()) : ""}
        </nav>
        <div class="side-foot">
          ${this._renderSideFamily()}
          ${this._renderSystem()}
          <div class="nav-title">Tema</div>
          <div class="themes">${themes}</div>
          <div class="ver">casa-dashboard ${VERSION}</div>
        </div>`;
    }

    // Celular: barra de cima só com a marca (abre o menu lateral) e o usuário.
    _renderMbar() {
      const u = this._hass.user || {};
      const me = this._mePerson();
      const notif = this._config.notifications === false ? 0 : Object.keys(this._notifs || {}).length;
      return `
        <button class="brand mbrand" data-action="drawer" aria-label="Abrir menu">
          <div class="brand-mark">${icon("home-variant")}</div>
          <div class="brand-text"><b>${esc(this._config.title)}</b></div>
          ${icon("menu-down", "mini")}${notif ? `<span class="badge">${notif}</span>` : ""}
        </button>
        <button class="muser" data-action="goto" data-path="/profile" title="${esc(u.name || "Perfil")}">${me ? this._avatar(me, "xs") : icon("account-circle-outline", "nav-ico")}</button>`;
    }

    _drawer(open) {
      this._drawerOpen = open;
      if (this._app) this._app.toggleAttribute("drawer", open);
    }

    _netNowMeta() {
      const n = this._netConf();
      const up = n.status && this._st(n.status);
      const lat = n.latency && this._st(n.latency);
      if (up && up.state === "off") return `<span class="nav-meta bad">offline</span>`;
      return lat && !dead(lat) ? `<span class="nav-meta">${num(lat.state, 0)} ms</span>` : "";
    }

    _enNowMeta() {
      const ws = this._enConf().devices.map((d) => d.power && this._st(d.power)).filter((s) => s && !dead(s));
      return ws.length ? `<span class="nav-meta">${num(ws.reduce((a, s) => a + (parseFloat(s.state) || 0), 0), 0)} W</span>` : "";
    }

    _personWhere(id, short = false) {
      const s = this._st(id);
      if (s.state === "home") return "Em casa";
      if (s.state === "not_home") return "Fora";
      if (s.state !== "unknown" && s.state !== "unavailable") return s.state;
      const seen = this._seen && this._seen[id];
      if (!seen) return "Sem dados";
      const ago = seen.old ? `+${seen.days} d` : this._ago(new Date(seen.at * 1000).toISOString()).replace(/^há /, "");
      if (!seen.state) return short ? `Sem dados ${ago}` : `Sem dados há ${seen.old ? "mais de " + seen.days + " dias" : ago}`;
      const where = seen.state === "home" ? "em casa" : seen.state === "not_home" ? "fora" : seen.state;
      return short ? `Visto ${ago}` : `Visto ${where} há ${seen.old ? "mais de " + seen.days + " dias" : ago}`;
    }

    _fetchSeen() {
      // Pessoas sem dados: procura no histórico a última localização real (dela ou dos seus rastreadores).
      if (!this._hass || !this._hass.callWS) return;
      const lost = this._persons().filter((id) => ["unknown", "unavailable"].includes(this._st(id).state));
      const key = lost.join(",");
      if (!lost.length || (this._seenKey === key && Date.now() - (this._seenAt || 0) < 15 * 60000)) return;
      this._seenKey = key;
      this._seenAt = Date.now();
      const days = this._config.history_days || 10;
      const start = new Date(Date.now() - days * 864e5);
      const map = {};
      lost.forEach((id) => (map[id] = [id, ...(this._st(id).attributes.device_trackers || [])]));
      const ids = [...new Set(Object.values(map).flat())];
      this._hass.callWS({ type: "history/history_during_period", start_time: start.toISOString(), entity_ids: ids,
        minimal_response: true, no_attributes: true, significant_changes_only: false })
        .then((r) => {
          const seen = {};
          for (const [pid, list] of Object.entries(map)) {
            let best = null;
            for (const eid of list)
              for (const row of r[eid] || [])
                if (!["unknown", "unavailable"].includes(row.s) && (!best || row.lu > best.lu)) best = row;
            const firstTs = start.getTime() / 1000 + 60;
            seen[pid] = best ? { state: best.s, at: best.lu, old: best.lu <= firstTs, days } : { state: null, old: true, days };
          }
          this._seen = seen;
          this._schedule();
        })
        .catch(() => {});
    }

    _renderSideFamily() {
      if (this._config.side_family === false) return "";
      // O usuário logado aparece só em Sistema (com o status), não em Família.
      const me = this._config.system === false ? null : this._mePerson();
      const ppl = this._persons().filter((id) => id !== me);
      if (!ppl.length) return "";
      const rows = ppl.map((id) => {
        const s = this._st(id);
        const where = this._personWhere(id, true);
        return `<button class="nav fam" data-action="more-info" data-entity="${esc(id)}">${this._avatar(id, "xs")}
          <span class="nav-label">${esc(this._name(id).split(/\s+/)[0])}</span>
          <span class="nav-meta fam-st ${s.state === "home" ? "home" : ""}">${esc(where)}</span></button>`;
      }).join("");
      return `<div class="nav-title">Família</div>${rows}`;
    }

    _mePerson() {
      const u = this._hass.user || {};
      return Object.keys(this._hass.states).find((id) => id.startsWith("person.") && this._st(id).attributes.user_id === u.id) || null;
    }

    _renderSystem() {
      if (this._config.system === false) return "";
      const updates = Object.values(this._hass.states).filter((s) => s.entity_id.startsWith("update.") && s.state === "on").length;
      const cfg = updates + (this._repairs || 0);
      const notif = Object.keys(this._notifs || {}).length;
      const badge = (n) => (n ? `<span class="badge">${n}</span>` : "");
      const u = this._hass.user || {};
      const me = this._mePerson();
      const userIco = me ? this._avatar(me, "xs") : icon("account-circle-outline", "nav-ico");
      const meSt = me && this._st(me);
      const meWhere = me ? `<span class="nav-meta fam-st ${meSt.state === "home" ? "home" : ""}">${esc(this._personWhere(me, true))}</span>` : "";
      return `
        <div class="nav-title">Sistema</div>
        ${this._config.notifications === false ? "" : `<button class="nav" data-action="notifications">${icon("bell-outline", "nav-ico")}<span class="nav-label">Notificações</span>${badge(notif)}</button>`}
        ${u.is_admin ? `<button class="nav" data-action="goto" data-path="/config">${icon("cog-outline", "nav-ico")}<span class="nav-label">Configurações</span>${badge(cfg)}</button>` : ""}
        <button class="nav side-profile" data-action="goto" data-path="/profile">${userIco}<span class="nav-label">${esc(u.name || "Perfil")}</span>${meWhere}</button>`;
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
      const date = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
      const time = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      let title;
      if (this._view === "home") title = `${hi}${user ? ", " + esc(user) : ""}`;
      else if (this._view === "timeline") title = "Timeline";
      else if (this._view === "dados:energia") title = "Energia";
      else if (this._view === "dados:internet") title = "Internet";
      else if (this._view === "dados:temperaturas") title = "Temperaturas";
      else if (this._view === "dados:midia") title = "Mídia";
      else if (this._view === "dados:servidor") title = "Servidor";
      else {
        const a = (this._hass.areas || {})[this._view.slice(5)];
        title = esc(a ? a.name : "Cômodo");
      }
      return `
        <div class="top-left">
          <h1>${title}</h1>
          <div class="sub">${esc(date)}</div>
        </div>
        <div class="top-right">
          <div class="people">${this._persons().map((p) => this._avatar(p, "sm")).join("")}</div>
          <div class="clock">${this._vt ? this._led(time) : esc(time)}</div>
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
    _areaTiles(area) {
      const conf = this._config.areas[area] || {};
      // order: ordem dos blocos da página (tiles = cartões próprios da divisão); at: "start" ou "end" fixa um cartão no topo ou no fim.
      const parts = {
        tiles: (conf.tiles || []).filter((t) => t.at !== "end" && t.at !== "start"),
        sensores: [{ type: "area_sensores", area, span: conf.sensors_span || 3 }],
        luzes: [{ type: "area_luzes", area, span: 3 }],
        dispositivos: [{ type: "area_dispositivos", area, span: 3 }],
      };
      const order = conf.order || ["tiles", "sensores", "luzes", "dispositivos"];
      const keys = [...order.filter((k) => parts[k]), ...Object.keys(parts).filter((k) => !order.includes(k))];
      const at = (pos) => (conf.tiles || []).filter((t) => t.at === pos);
      return [...at("start"), ...keys.flatMap((k) => parts[k]), ...at("end")];
    }

    _tilesConf() {
      return this._config.tiles && this._config.tiles.length ? this._config.tiles : this._defaultTiles();
    }

    _embedConf(t) {
      const tc = t.theme_card && t.theme_card[this._theme];
      if (tc) return [tc];
      if (t.type === "card") return t.card ? [t.card] : null;
      if (t.type === "robo" && t.card) {
        // Cartão próprio do aspirador (ex.: vacuum-card) só quando há ligação; sem ligação fica o cartão simples.
        const v = t.vacuum && this._st(t.vacuum);
        return v && !dead(v) ? [t.card] : null;
      }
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

    _renderTiles(tiles, view) {
      // Cartões embutidos identificados pela configuração: o mesmo cartão em dois temas é reaproveitado.
      const ekeys = tiles.map((t, i) => {
        const ec = this._embedConf(t);
        return ec ? `${view}:${i}:${JSON.stringify(ec)}` : null;
      });
      const key = view + "|" + ekeys.map((k, i) => k || `${i}:${t2k(tiles[i])}`).join("|");
      const content = this._el.content;
      if (this._tilesKey !== key || !content.querySelector(":scope > .grid")) {
        const viewChanged = !this._tilesKey || this._tilesKey.split("|")[0] !== view;
        this._tilesKey = key;
        this._pruneEmbeds(ekeys);
        this._tileHtml = [];
        content.innerHTML = "";
        const grid = document.createElement("div");
        grid.className = `grid${{ "dados:temperaturas": " g-w g-te", "dados:energia": " g-w g-en", "dados:internet": " g-w g-ne", "dados:midia": " g-w g-md", "dados:servidor": " g-w g-sv" }[view] || ""}`;
        const nr = Math.max(tiles.filter((t) => ["te_comodo", "en_aparelho", "en_partilha"].includes(t.type)).length, 1);
        grid.style.setProperty("--rn", Math.min(nr, 4));
        grid.style.setProperty("--rl", Math.ceil(nr / 4) + 1);
        this._tileEls = tiles.map((t) => {
          const w = document.createElement("div");
          const span = Math.min(Math.max(parseInt(t.span || 1, 10), 1), 3);
          w.className = `tile t-${t.type} s${span}${t.cls ? ` ${t.cls}` : ""}`;
          w.style.setProperty("--span", span);
          grid.appendChild(w);
          return w;
        });
        content.appendChild(grid);
        if (viewChanged) content.scrollTop = 0;
        this._dbg("rebuild", { view, viewChanged });
        this._dbgObserve(this._tileEls, tiles);
      }
      tiles.forEach((t, i) => {
        const w = this._tileEls[i];
        const ec = this._embedConf(t);
        if (ec) {
          this._mountEmbed(w, t, ec, ekeys[i]);
          if (t.type === "robo") this._roboInfo(w, t);
          return;
        }
        let body = this._tileBody(t);
        if (body && this._vt) body = this._ledify(body);
        w.hidden = !body;
        if (body && this._tileHtml[i] !== body) {
          this._tileHtml[i] = body;
          morph(w, body);
        }
      });
      this._fit(tiles, view);
    }

    /* ---------- encaixe automático: linhas sempre cheias e com o mínimo de sobra ---------- */

    _fitLimits(t, w) {
      // Larguras [mínima, máxima útil] de cada bloco, em px, conforme o que ele tem dentro.
      const n = (sel) => w.querySelectorAll(sel).length || 1;
      const range = (min, max) => [min, Math.max(min, max)];
      switch (t.type) {
        case "tempo": return [420, 900];
        case "clima": return range(290, n(".vd > *") * 190);
        case "cameras": return range(300, n(".slot") * 620);
        case "internet": return [330, 520];
        case "luzes": return [250, 520];
        case "impressora": return [300, 520];
        case "tomadas": return [300, 440];
        case "favoritos": return range(250, n(".fav") * 170 + 40);
        case "controle": return [300, 600];
        case "purificador": return [270, 560];
        case "robo": return [320, 760];
        case "impressora_painel": return [640, 1200];
        case "area_luzes": return range(w.querySelector(".tile-head .gsw") ? 480 : 250, n(".ltile") * 230 + 40);
        case "area_sensores": return range(250, n(".gauge") * 230 + 40);
        case "area_dispositivos": return range(n(".fav") > 1 ? 310 : 250, n(".fav") * 180 + 40);
        case "en_fluxo": case "net_velocidade": case "net_dias": case "net_caminho": case "te_ano": case "te_casa": case "srv_painel": return [700, 1400];
        default: return [320, 1000];
      }
    }

    _fitInner(x, px) {
      // Colunas de dentro do bloco para a largura px: evita um item sozinho na última fila. Devolve quanto os botões podem crescer.
      const box = x.w.querySelector(x.t.type === "area_sensores" ? ".gauges" : x.t.type === "clima" ? ".vd" : x.t.type === "luzes" ? ".pills" : ".favs, .lgrid, .cams");
      if (!box) return 0;
      const n = box.children.length;
      const inner = px - (this._vt ? 70 : 56);
      if (box.classList.contains("cams")) {
        const c = Math.max(1, Math.min(x.t.columns || n, 3));
        const cols = inner / c < 300 ? 1 : c;
        box.style.setProperty("--cols", cols);
        return cols;
      }
      const fav = box.classList.contains("favs");
      const min = fav ? 100 : x.t.type === "luzes" ? 124 : box.classList.contains("lgrid") || x.t.type === "clima" ? 140 : 130;
      const most = Math.max(1, Math.min(n, Math.floor((inner + 10) / (min + 10))));
      let cols = most;
      const gapOf = (c) => Math.ceil(n / c) * c - n;
      for (let c = most; c >= Math.ceil(most / 2); c--) if (gapOf(c) < gapOf(cols)) cols = c;
      box.style.setProperty("--fc", cols);
      box.style.setProperty("--fl", gapOf(cols) + 1);
      box.style.setProperty("--fr", Math.ceil(n / cols));
      return fav ? Math.ceil(n / cols) * 80 : 0;
    }

    _fit(tiles, view) {
      const content = this._el.content;
      const grid = content.querySelector(":scope > .grid");
      if (!grid || !this._tileEls) return;
      if (!this._fitRO && window.ResizeObserver) {
        this._fitRO = new ResizeObserver(() => {
          const w = content.offsetWidth;
          if (Math.abs(w - (this._fitW || 0)) < 3) return;
          this._fitW = w;
          cancelAnimationFrame(this._fitRaf);
          this._fitRaf = requestAnimationFrame(() => this._fitArgs && this._fit(...this._fitArgs));
        });
        this._fitRO.observe(content);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this._fitKey = null; this._schedule(); });
      }
      this._fitArgs = [tiles, view];
      this._fitW = content.offsetWidth;
      const vis = tiles.map((t, i) => ({ t, w: this._tileEls[i] })).filter((x) => !x.w.hidden);
      const lim = vis.map((x) => this._fitLimits(x.t, x.w));
      // Só recalcula quando muda a página, o tema, a largura ou a quantidade de itens: nunca por causa de um valor novo.
      const key = [view, this._theme, this._fitW, ...vis.map((x, i) => `${x.t.type}:${lim[i]}`)].join("|");
      if (this._fitKey === key && this._fitGrid === grid) return;
      const cs = getComputedStyle(content);
      const W = this._fitW - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (!(W > 0) || !vis.length) return;
      this._fitKey = key;
      this._fitGrid = grid;
      if (W < 558 || view === "dados:midia" || (grid.classList.contains("g-w") && W >= 1000)) {
        grid.classList.remove("fit");
        return;
      }
      const U = 12;
      const top = content.scrollTop;
      grid.style.minHeight = `${grid.offsetHeight}px`;
      grid.classList.add("fit", "fit-m");
      const slots = [...grid.querySelectorAll(".slot")].map((s) => [s, s.style.minHeight]);
      slots.forEach(([s]) => (s.style.minHeight = ""));
      const least = lim.map(([min]) => Math.min(U, Math.ceil((min / W) * U - 0.05)));
      const h = vis.map(() => []);
      const g = vis.map(() => []); // altura que o bloco consegue ocupar crescendo
      for (let u = 1; u <= U; u++) {
        const more = vis.map((x) => {
          x.w.style.setProperty("--fs", u * 5);
          return this._fitInner(x, (u * W) / U);
        });
        vis.forEach((x, i) => {
          if (u < least[i]) return;
          h[i][u] = x.w.offsetHeight;
          if (x.t.type === "cameras") {
            // As câmeras demoram a abrir: conta-se logo com o formato 16:9.
            const lines = Math.ceil(x.w.querySelectorAll(".slot").length / (more[i] || 1));
            h[i][u] = 80 + lines * ((((u * W) / U - 50) / (more[i] || 1)) * 9) / 16;
          } else if (x.t.type === "robo") h[i][u] = Math.max(h[i][u], 360);
          g[i][u] = h[i][u] + (x.t.type === "cameras" ? 0 : more[i]);
        });
      }
      // Melhor divisão de um trecho de blocos seguidos numa linha cheia.
      const row = (a, b) => {
        let best = null;
        const spans = [];
        const go = (i, left) => {
          if (i === b) {
            spans[i - a] = left;
            if (left < least[i]) return;
            const H = Math.max(...spans.map((u, k) => h[a + k][u]));
            let cost = H * W * 0.12;
            spans.forEach((u, k) => {
              const px = (u * W) / U;
              const over = Math.max(0, px - lim[a + k][1]);
              cost += Math.max(0, H - g[a + k][u]) * px + over * h[a + k][u] * (0.5 + over / lim[a + k][1]);
            });
            if (!best || cost < best.cost) best = { cost, spans: spans.slice() };
            return;
          }
          for (let u = least[i]; u < left; u++) {
            spans[i - a] = u;
            go(i + 1, left - u);
          }
        };
        go(a, U);
        return best;
      };
      const N = vis.length;
      const dp = [{ cost: 0, rows: [] }];
      for (let e = 1; e <= N; e++) {
        for (let s = Math.max(0, e - 5); s < e; s++) {
          const r = dp[s] && row(s, e - 1);
          if (r && (!dp[e] || dp[s].cost + r.cost < dp[e].cost)) dp[e] = { cost: dp[s].cost + r.cost, rows: [...dp[s].rows, ...r.spans] };
        }
      }
      const res = dp[N] ? dp[N].rows : vis.map(() => U);
      vis.forEach((x, i) => {
        x.w.style.setProperty("--fs", res[i] * 5);
        this._fitInner(x, (res[i] * W) / U);
      });
      slots.forEach(([s, m]) => (s.style.minHeight = m));
      grid.classList.remove("fit-m");
      grid.style.minHeight = "";
      if (content.scrollTop !== top) content.scrollTop = top;
    }

    _styleEmbed(el, css, tries = 0) {
      // Injeta CSS dentro do cartão embutido (shadow DOM), para acertar tamanhos que o cartão não deixa configurar.
      const root = el.shadowRoot;
      if (!root) {
        if (tries < 40) setTimeout(() => this._styleEmbed(el, css, tries + 1), 250);
        return;
      }
      let st = root.querySelector("style[data-casa]");
      if (!st) {
        st = document.createElement("style");
        st.dataset.casa = "1";
        root.appendChild(st);
      }
      st.textContent = css;
    }

    _holdHeight(el) {
      // Câmeras e cartões embutidos encolhem por instantes quando se religam. No iPhone o Safari não segura a
      // posição do ecrã nessas quedas e a página salta para cima. O espaço do cartão só encolhe se continuar
      // mais pequeno durante alguns segundos.
      if (!window.ResizeObserver) return null;
      // Elementos "inline" não são medidos pelo ResizeObserver; verifica-se depois de o cartão entrar na página.
      requestAnimationFrame(() => {
        if (el.isConnected && getComputedStyle(el).display === "inline") el.style.display = "block";
      });
      let timer = null;
      let held = 0;
      const apply = (h) => {
        held = h;
        const box = el.parentElement;
        if (box) box.style.minHeight = h ? `${Math.round(h)}px` : "";
      };
      const ro = new ResizeObserver(() => {
        if (!el.isConnected) return;
        const h = el.getBoundingClientRect().height;
        if (h >= held) {
          clearTimeout(timer);
          timer = null;
          apply(h);
        } else if (!timer) {
          timer = setTimeout(() => {
            timer = null;
            if (el.isConnected) apply(el.getBoundingClientRect().height);
          }, 8000);
        }
      });
      ro.observe(el);
      return () => {
        ro.disconnect();
        clearTimeout(timer);
      };
    }

    _pruneEmbeds(ekeys) {
      // Remove cartões embutidos que já não são usados (fecha as ligações de vídeo deles).
      if (!this._embeds) return;
      const live = new Set(ekeys.filter(Boolean));
      for (const k of [...this._embeds.keys()]) {
        if (live.has(k.slice(0, k.lastIndexOf(":")))) continue;
        const r = this._embeds.get(k);
        if (r.stop) r.stop();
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
      const ico = t.icon ? t.icon.replace(/^mdi:/, "") : cams ? "cctv" : t.type === "robo" ? "robot-vacuum" : "card-outline";
      if (t.type === "robo" && !t.title) t = { ...t, title: t.name || "Aspirador" };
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
            if (t.card_style) this._styleEmbed(el, t.card_style);
            if (rec.stop) rec.stop();
            rec.stop = this._holdHeight(el);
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
        impressora_painel: this._tilePrinterPanel,
        internet: this._tileInternet,
        robo: this._tileRobo,
        purificador: this._tilePurificador,
        controle: this._tileControle,
        en_vazio: this._tileEnVazio,
        en_fluxo: this._tileEnFluxo,
        en_destaques: this._tileEnDestaques,
        en_conta: this._tileEnConta,
        en_semana: this._tileEnSemana,
        en_impressoes: this._tileEnImpressoes,
        en_diario: this._tileEnDiario,
        en_partilha: this._tileEnPartilha,
        en_aparelho: this._tileEnAparelho,
        en_mensal: this._tileEnMensal,
        net_caminho: this._tileNetCaminho,
        net_destaques: this._tileNetDestaques,
        net_dias: this._tileNetDias,
        net_latencia: this._tileNetLatencia,
        net_semana: this._tileNetSemana,
        net_quedas: this._tileNetQuedas,
        net_velocidade: this._tileNetVelocidade,
        net_rede: this._tileNetRede,
        te_casa: this._tileTeCasa,
        te_destaques: this._tileTeDestaques,
        te_conforto: this._tileTeConforto,
        te_umidos: this._tileTeUmidos,
        te_ano: this._tileTeAno,
        te_comodo: this._tileTeComodo,
        te_temp: this._tileTeTemp,
        te_umid: this._tileTeUmid,
        srv_painel: this._tileSrvPainel,
        srv_destaques: this._tileSrvDestaques,
        srv_uso: this._tileSrvUso,
        srv_temp: this._tileSrvTemp,
        srv_rede: this._tileSrvRede,
        md_capa: this._tileMdCapa,
        md_agora: this._tileMdAgora,
        md_listas: this._tileMdListas,
        md_grupo: this._tileMdGrupo,
        md_caixas: this._tileMdCaixas,
        md_off: this._tileMdOff,
        area_luzes: this._tileAreaLuzes,
        area_dispositivos: this._tileAreaDispositivos,
        area_sensores: this._tileAreaSensores,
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
      const hm = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "–");
      const days = fc
        .map((d, i) => {
          const dd = new Date(d.datetime);
          const wd = i === 0 ? "Hoje" : dd.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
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
        ${this._vt ? `<div class="vd out-d"><div>${this._dial("temp", +a.temperature || 0)}<span class="tag">Lá fora <b>${num(a.temperature, 1)}°</b></span></div><div>${this._dial("umid", +a.humidity || 0)}<span class="tag">Umidade <b>${num(a.humidity)}%</b></span></div></div>` : ""}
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
          if (this._vt && ts && !dead(ts)) return `<button data-action="more-info" data-entity="${esc(tid)}">${this._dial("temp", parseFloat(ts.state))}
            <span class="tag">${esc(a ? a.name : area)} <b>${num(ts.state, 1)}°</b></span>${hs && !dead(hs) ? `<span class="muted small">${num(hs.state)}% de umidade</span>` : ""}</button>`;
          return `<button class="row" data-action="more-info" data-entity="${esc(tid || hid)}">
            <span class="row-name">${esc(a ? a.name : area)}</span>
            <span class="row-val">${ts ? `${num(ts.state, 1)}°` : ""}</span>
            <span class="row-sub">${hs ? `${icon("water-percent", "mini")}${num(hs.state)}%` : ""}</span>
          </button>`;
        })
        .join("");
      if (!rows) return null;
      return `${this._head(t.title || "Clima interior", "home-thermometer-outline")}<div class="${this._vt ? "vd" : "rows"}">${rows}</div>`;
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
          const where = this._personWhere(id);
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
        end && !dead(end) ? new Date(end.state).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : null;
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
          const media = dom === "media_player"; // aparelho: mostra o estado e abre os detalhes
          const on = media ? !DEV_OFF.includes(s.state) : !run && s.state === "on";
          const ico = e.icon ? e.icon.replace(/^mdi:/, "") : (s.attributes.icon || "").replace(/^mdi:/, "") || (media && DEV_ICON(s)) || DOMAIN_ICON[dom] || "star";
          const dis = s.state === "unavailable";
          return `<button class="fav ${on ? "on" : ""} ${dis ? "dis" : ""}" ${dis && !media ? "disabled" : ""}
              data-action="${media ? "more-info" : run ? "run" : TOGGLE_DOMAINS.includes(dom) ? "toggle" : "more-info"}" data-entity="${esc(e.entity)}">
            ${icon(ico)}<span>${esc(e.name || this._name(e.entity))}</span>${media ? `<small>${esc(DEV_TXT[s.state] || s.state)}</small>` : ""}</button>`;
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

    /* ---------- páginas de divisão ---------- */

    _hideSet(area) {
      // O que não aparece na página do cômodo (e por isso também não entra nas contagens do menu e do Início).
      const conf = (area && this._config.areas[area]) || {};
      const hide = new Set([...(this._config.hide_entities || []), ...(conf.hide_entities || [])]);
      // num cômodo com o painel da impressora, as entidades da impressora ficam só no painel
      if ((conf.tiles || []).some((t) => t.type === "impressora_painel")) this._printerIds().forEach((id) => hide.add(id));
      return hide;
    }

    _areaIds(area) {
      const hide = this._hideSet(area);
      const sp = (this._srv() || {}).prefix; // o servidor tem página própria: não enche a página do cômodo
      return Object.keys(this._hass.states)
        .filter((id) => !(sp && id.startsWith(sp)) && this._areaOf(id) === area && this._visible(id) && !hide.has(id))
        .sort((a, b) => this._name(a).localeCompare(this._name(b), "pt"));
    }

    _tileAreaLuzes(t) {
      const ids = this._areaIds(t.area).filter((id) => id.startsWith("light."));
      const lights = ids.filter((id) => !this._isGroup(this._st(id)));
      const groups = ids.filter((id) => this._isGroup(this._st(id)));
      if (!lights.length && !groups.length) return null;
      const lightTile = (id) => {
        const s = this._st(id);
        const on = s.state === "on";
        const dis = s.state === "unavailable";
        const br = on && s.attributes.brightness ? Math.round((s.attributes.brightness / 255) * 100) : null;
        const modes = s.attributes.supported_color_modes || [];
        const dim = !dis && modes.some((m) => m !== "onoff");
        if (this._vt) {
          const val = on && br ? br : 0;
          return `<div class="ltile ${on ? "on" : ""} ${dis ? "dis" : ""}">
          <button class="lt-btn" ${dis ? "disabled" : ""} data-action="toggle" data-entity="${esc(id)}" aria-pressed="${on}">
            ${this._pc(`lamp-ambar-${on ? "on" : "off"}`, "pc lamp")}${this._pc(`chave-${on ? "on" : "off"}`, "pc chave")}
            <span class="l-name">${esc(this._name(id))}</span>
          </button>
          ${dim ? `${this._knob(val, id, `Brilho de ${this._name(id)}`)}` : ""}
          ${dim ? `<span class="l-val kv">${this._pctRead(val)}</span>` : `<span class="muted l-val">${dis ? "Indisponível" : on ? "Acesa" : "Apagada"}</span>`}
        </div>`;
        }
        return `<div class="ltile ${on ? "on" : ""} ${dis ? "dis" : ""}">
          <button class="lt-btn" ${dis ? "disabled" : ""} data-action="toggle" data-entity="${esc(id)}">
            ${icon(on ? "lightbulb-on" : dis ? "lightbulb-off-outline" : "lightbulb-outline")}
            <span class="l-name">${esc(this._name(id))}</span>
            <span class="muted l-val">${dis ? "Indisponível" : on ? (br !== null ? `${br}%` : "Acesa") : "Apagada"}</span>
          </button>
          ${dim ? `<input type="range" class="lbr" min="1" max="100" step="1" value="${on && br ? br : 0}" data-entity="${esc(id)}" aria-label="Brilho de ${esc(this._name(id))}">` : ""}
        </div>`;
      };
      return `${this._head("Luzes", "lightbulb-group-outline",
        groups.map((g) => `<span class="gsw">${esc(this._name(g))} ${this._switch(g)}</span>`).join(""))}
        <div class="lgrid">${lights.map(lightTile).join("")}</div>`;
    }

    _tileAreaDispositivos(t) {
      const ids = this._areaIds(t.area).filter((id) => /^(switch|fan|media_player|climate|input_boolean|cover|vacuum)\./.test(id));
      if (!ids.length) return null;
      // Mesmos botões dos favoritos: o que liga e desliga alterna com um toque; o resto abre os detalhes.
      const items = ids.map((id) => {
        const s = this._st(id), dom = id.split(".")[0], dc = s.attributes.device_class;
        const dis = s.state === "unavailable", tog = ["switch", "fan", "input_boolean"].includes(dom), on = !DEV_OFF.includes(s.state);
        const ico = (s.attributes.icon || "").replace(/^mdi:/, "") || (dom === "media_player" && { tv: "television", speaker: "speaker", receiver: "audio-video" }[dc]) || DOMAIN_ICON[dom] || "devices";
        return `<button class="fav ${on ? "on" : ""} ${dis ? "dis" : ""}" ${dis && tog ? "disabled" : ""} ${tog ? `aria-pressed="${on}"` : ""} data-action="${tog ? "toggle" : "more-info"}" data-entity="${esc(id)}">
          ${icon(ico)}<span>${esc(this._name(id))}</span><small>${esc(DEV_TXT[s.state] || s.state)}</small></button>`;
      }).join("");
      return `${this._head("Dispositivos", "devices")}<div class="favs">${items}</div>`;
    }

    _sensorInfo(id) {
      // Descrição legível de um sensor: o que mede (título) e de onde vem (aparelho), com ícone.
      const s = this._st(id);
      const dc = s.attributes.device_class;
      const custom = (this._config.sensor_labels || {})[id];
      const ent = (this._hass.entities || {})[id] || {};
      const dev = (this._hass.devices || {})[ent.device_id] || {};
      const devName = dev.name_by_user || dev.name || "";
      const model = `${dev.manufacturer || ""} ${dev.model || ""}`;
      const ams = /bambu/i.test(model) && /\bAMS\b/i.test(dev.model || "");
      const amsN = ((devName.match(/AMS[_ ]?(\d+)/i) || [])[1]) || "";
      const ico = { temperature: "thermometer", humidity: "water-percent", power: "flash", energy: "lightning-bolt" }[dc] || "gauge";
      let title, desc;
      if (ams) {
        title = dc === "humidity" ? "Umidade do filamento" : dc === "temperature" ? "Temperatura do filamento" : this._name(id);
        desc = `AMS${amsN && amsN !== "1" ? " " + amsN : ""}`;
      } else if (dc === "temperature" || dc === "humidity") {
        title = dc === "temperature" ? "Temperatura ambiente" : "Umidade do ar";
        desc = `${devName || "Sensor"}${dev.manufacturer ? ` (${dev.manufacturer === "miaomiaoce" ? "termômetro Xiaomi" : dev.manufacturer})` : ""}`;
      } else if (dc === "power") {
        title = "Consumo neste momento";
        desc = devName || "Tomada";
      } else if (dc === "energy") {
        title = /month|mês/i.test(id + this._name(id)) ? "Consumo deste mês" : /today|hoje/i.test(id + this._name(id)) ? "Consumo de hoje" : "Energia consumida";
        desc = devName || "Tomada";
      } else {
        title = this._name(id);
        desc = devName;
      }
      if (custom) [title, desc] = Array.isArray(custom) ? [custom[0], custom[1] || desc] : [custom, desc];
      return { title, desc, ico, ams, dc };
    }

    _tileAreaSensores(t) {
      const ids = this._areaIds(t.area).filter(
        (id) => id.startsWith("sensor.") && !dead(this._st(id)) && ["temperature", "humidity", "power", "energy"].includes(this._st(id).attributes.device_class)
      );
      if (!ids.length) return null;
      const order = (id) => {
        const i = this._sensorInfo(id);
        return (i.ams || /filamento/i.test(i.title) ? 10 : 0) + (i.ams ? 0 : 0.5) + ({ temperature: 0, humidity: 1, power: 2, energy: 3 }[i.dc] ?? 5);
      };
      const kindOf = { temperature: "temp", humidity: "umid", power: "watt" };
      const gauge = (id) => {
        const s = this._st(id);
        const i = this._sensorInfo(id);
        const v = parseFloat(s.state);
        const unit = s.attributes.unit_of_measurement || "";
        const filament = /filamento/i.test(i.title);
        // Leitura do valor, conforme o que mede.
        let note = "", lvl = "";
        if (i.dc === "temperature") {
          if (!filament) [note, lvl] = v < 18 ? ["frio", "cold"] : v > 24 ? ["quente", "warn"] : ["confortável", "ok"];
        } else if (i.dc === "humidity") {
          if (filament) [note, lvl] = v <= 20 ? ["seco", "ok"] : v <= 40 ? ["aceitável", "mid"] : ["úmido", "warn"];
          else [note, lvl] = v < 35 ? ["seco", "mid"] : v > 65 ? ["úmido", "warn"] : ["confortável", "ok"];
        } else if (i.dc === "power") {
          [note, lvl] = v < 2 ? ["em repouso", ""] : ["consumindo", "ok"];
        }
        const shortTitle = i.title.replace(/ neste momento/, "");
        return `<button class="spool gauge ${lvl}" data-action="more-info" data-entity="${esc(id)}" title="${esc(i.title + " · " + i.desc)}">
          ${this._vt && kindOf[i.dc]
            ? `${this._dial(kindOf[i.dc], v)}<span class="tag"><b>${num(v, i.dc === "temperature" ? 1 : 0)} ${esc(unit)}</b></span>`
            : `<span class="g-ico">${icon(i.ico)}</span>
          <span class="g-val">${num(v, i.dc === "temperature" ? 1 : 0)}<small>${esc(unit)}</small></span>`}
          <span class="spool-mat">${esc(shortTitle)}</span>
          <span class="muted g-src">${esc(i.desc)}</span>
          ${note ? `<span class="chip g-note">${esc(note)}</span>` : ""}
        </button>`;
      };
      const sorted = ids.sort((a, b) => order(a) - order(b));
      return `${this._head("Sensores", "gauge")}<div class="spools gauges">${sorted.map(gauge).join("")}</div>`;
    }

    /* ---------- aspirador robô ---------- */

    _tileControle(t) {
      // Controle remoto virtual: dispara as mesmas automações dos botões físicos.
      const name = t.name || "Controle";
      const l = t.light && this._st(t.light);
      const on = !!l && l.state === "on";
      const dis = !l || dead(l);
      const last = t.last && this._st(t.last);
      const lastV = last && !dead(last) && last.state ? last.state.trim() : "";
      const eff = on ? (l.attributes.effect || lastV) : lastV;
      const br = on && l.attributes.brightness ? Math.round((l.attributes.brightness / 255) * 100) : null;
      let ctx = "";
      if (t.context) {
        const h = new Date().getHours();
        const ks = Object.keys(t.context).map(Number).sort((a, b) => a - b);
        const k = ks.filter((x) => x <= h).pop();
        ctx = t.context[String(k == null ? ks[ks.length - 1] : k)] || "";
      }
      const btn = (key, label, ico, cls = "") => {
        const eid = t[key];
        if (!eid || !this._st(eid)) return "";
        return `<button class="act dp-${key} ${cls}" title="${esc(label)}" data-action="call" data-service="automation.trigger" data-entity="${esc(eid)}" data-data='{"skip_condition":true}'>${icon(ico)}<small>${label}</small></button>`;
      };
      const hint = on ? (ctx ? `Ligar aplica o efeito do horário: <b>${esc(ctx)}</b>` : "") : eff ? `Ligar volta para <b>${esc(eff)}</b>` : "";
      return `
        ${this._head(name, (t.icon || "mdi:remote").replace(/^mdi:/, ""), `<span class="chip ${on ? "on" : dis ? "bad" : ""}">${on ? "Ligado" : dis ? "Sem conexão" : "Desligado"}</span>`)}
        <div class="ctl-row">
          <div class="stat"><span class="big sm">${esc(eff || "–")}</span><span class="muted">${on ? `Efeito atual${br != null ? ` · ${br}%` : ""}` : "Último efeito"}</span></div>
          <div class="dpad">
            ${btn("on", "Ligar", "chevron-up", on ? "" : "sel")}
            ${btn("prev", "Anterior", "chevron-left")}
            <span class="dp-mid">${icon(on ? "lightbulb-on" : "lightbulb-outline")}</span>
            ${btn("next", "Próximo", "chevron-right")}
            ${btn("off", "Desligar", "chevron-down")}
          </div>
        </div>
        ${hint ? `<div class="muted small">${hint}</div>` : ""}`;
    }

    _tilePurificador(t) {
      // Purificador de ar: ligar, modo, nível favorito, PM2.5 e filtro.
      const name = t.name || "Purificador";
      const fan = t.fan && this._st(t.fan);
      const pw = t.power ? this._st(t.power) : fan;
      if (!pw || dead(pw)) {
        return `${this._head(name, "air-purifier", `<span class="chip bad">Sem conexão</span>`)}
          <div class="muted">O Home Assistant não está recebendo dados do purificador.</div>`;
      }
      const on = pw.state === "on";
      const pm = t.pm25 && this._st(t.pm25);
      const pmv = pm && !dead(pm) ? parseFloat(pm.state) : null;
      const q = pmv == null ? null : pmv <= 12 ? ["Ar bom", "ok"] : pmv <= 35 ? ["Ar razoável", "mid"] : pmv <= 55 ? ["Ar ruim", "bad"] : ["Ar muito ruim", "bad"];
      const mode = fan && fan.attributes.preset_mode;
      const MODES = [["Auto", "Auto", "fan-auto"], ["Sleep", "Noite", "weather-night"], ["Favorite", "Favorito", "heart-outline"]];
      const modeBtn = ([v, label, ico]) => `<button class="act sm ${on && mode === v ? "sel" : ""}" data-action="call" data-service="fan.set_preset_mode" data-entity="${esc(t.fan)}" data-data='${JSON.stringify({ preset_mode: v })}'>${icon(ico, "mini")}${label}</button>`;
      const lv = t.level && this._st(t.level);
      const lvv = lv && !dead(lv) ? parseFloat(lv.state) : null;
      const lmin = lv ? +lv.attributes.min || 0 : 0, lmax = lv ? +lv.attributes.max || 14 : 14;
      const step = (d) => `<button class="act sm" data-action="call" data-service="number.set_value" data-entity="${esc(t.level)}" data-data='${JSON.stringify({ value: Math.max(lmin, Math.min(lmax, (lvv || 0) + d)) })}'>${icon(d < 0 ? "minus" : "plus", "mini")}</button>`;
      const fl = t.filter && this._st(t.filter);
      const flv = fl && !dead(fl) ? parseFloat(fl.state) : null;
      const tog = (eid, label, ico) => {
        const e = eid && this._st(eid);
        if (!e || dead(e)) return "";
        return `<button class="act sm ${e.state === "on" ? "sel" : ""}" data-action="call" data-service="${eid.split(".")[0]}.toggle" data-entity="${esc(eid)}">${icon(ico, "mini")}${label}</button>`;
      };
      const powerSvc = t.power ? "switch.toggle" : "fan.toggle";
      return `
        ${this._head(name, "air-purifier", `<span class="chip ${on ? "on" : ""}">${on ? "Ligado" : "Desligado"}</span>`)}
        <div class="pur-top">
          <div class="stat"><span class="big sm">${pmv == null ? "–" : num(pmv, 0)}<small>µg/m³</small></span><span class="muted">PM2.5${q ? ` · <b class="q-${q[1]}">${q[0]}</b>` : ""}</span></div>
          <button class="act pur-pw ${on ? "sel" : ""}" data-action="call" data-service="${powerSvc}" data-entity="${esc(t.power || t.fan)}">${icon("power", "mini")}${on ? "Desligar" : "Ligar"}</button>
        </div>
        ${fan ? `<div class="robo-btns">${MODES.map(modeBtn).join("")}</div>` : ""}
        ${lvv != null && mode === "Favorite" ? `<div class="pur-lv"><span class="muted small">Nível favorito</span>${step(-1)}<b>${num(lvv, 0)}</b><span class="muted small">/ ${lmax}</span>${step(1)}</div>` : ""}
        ${flv != null ? `<div class="muted small">${icon(flv <= 5 ? "air-filter" : "air-filter", "mini")}Filtro: ${num(flv, 0)}%${flv <= 5 ? ` · <b class="q-bad">trocar o filtro</b>` : ""}</div><span class="bar"><i style="width:${Math.min(flv, 100)}%"></i></span>` : ""}
        <div class="robo-btns">${tog(t.lock, "Bloqueio", "lock-outline")}${tog(t.light, "Luz da tela", "lightbulb-outline")}${tog(t.alarm, "Som", "volume-high")}</div>`;
    }

    _roboInfo(w, t) {
      // O vacuum-card não mostra o tempo da limpeza atual nem o compartimento cheio: vão numa linha acima dele.
      const host = w.querySelector(":scope > .embed"), v = t.vacuum && this._st(t.vacuum);
      if (!host || !v) return;
      let box = w.querySelector(":scope > .robo-info");
      if (!box) {
        box = document.createElement("div");
        box.className = "robo-info";
        w.insertBefore(box, host);
      }
      const a = v.attributes, bin = t.bin_full && this._st(t.bin_full);
      const min = Number.isFinite(a.cleaning_time) ? a.cleaning_time : (Date.now() - Date.parse(v.last_changed)) / 60000;
      const txt = { cleaning: `Limpando há ${this._dur(min * 60000)}`, returning: "Voltando à base", docked: `Na base ${this._ago(v.last_changed)}`, paused: "Em pausa", error: "Precisa de ajuda" }[v.state] || "Parado";
      const full = (bin && bin.state === "on") || a.bin_full === true;
      const html = `<span>${icon("timer-outline", "mini")}${esc(txt)}</span>${a.bin_present === false ? `<span class="chip bad">Sem o compartimento de pó</span>` : full ? `<span class="chip bad">Compartimento cheio: esvazie</span>` : ""}`;
      if (box._html !== html) {
        box._html = html;
        box.innerHTML = html;
      }
    }

    _tileRobo(t) {
      const name = t.name || "Aspirador";
      const v = t.vacuum && this._st(t.vacuum);
      const tr = t.tracker && this._st(t.tracker);
      const live = v && !dead(v);
      if (live) {
        const a = v.attributes;
        const STATES = { cleaning: "Limpando", docked: "Na base", returning: "Voltando à base", paused: "Em pausa", idle: "Parado", error: "Erro" };
        const bs = t.battery && this._st(t.battery);
        const bat = bs && !dead(bs) ? parseFloat(bs.state) : a.battery_level;
        const bin = t.bin_full && this._st(t.bin_full);
        const STATUS = { Charging: "carregando", Charged: "carregado", Running: "limpando", Stuck: "preso", Stopped: "parado", "End Mission": "fim da limpeza", "User Docking": "voltando à base", "Base Unplugged": "base desligada" };
        const cleaning = v.state === "cleaning";
        const btn = (svc, ico, label) => `<button class="act sm" data-action="call" data-service="vacuum.${svc}" data-entity="${esc(t.vacuum)}">${icon(ico, "mini")}${label}</button>`;
        return `
          ${this._head(name, "robot-vacuum", `<span class="chip ${cleaning ? "on" : v.state === "error" ? "bad" : ""}">${esc(STATES[v.state] || v.state)}</span>`)}
          <div class="stat"><span class="big sm">${bat == null ? "–" : num(bat, 0)}<small>%</small></span><span class="muted">bateria${a.status ? ` · ${esc(STATUS[a.status] || a.status)}` : ""}</span></div>
          ${bat == null ? "" : `<span class="bar"><i style="width:${Math.min(+bat || 0, 100)}%"></i></span>`}
          ${bin ? `<div class="muted small">${icon(bin.state === "on" ? "delete-alert-outline" : "delete-outline", "mini")}${bin.state === "on" ? "Compartimento cheio: esvaziar" : "Compartimento com espaço"}</div>` : ""}
          <div class="robo-btns">${cleaning ? btn("pause", "pause", "Pausa") : btn("start", "play", "Limpar")}${btn("return_to_base", "home-import-outline", "Para a base")}</div>`;
      }
      // Sem integração ou indisponível: diz claramente se está na rede e desde quando não está.
      let line, sub, cls;
      if (tr && tr.state === "home") {
        line = "Ligado ao Wi-Fi";
        sub = t.vacuum ? "O Home Assistant ainda não consegue falar com ele." : "Está na rede, mas ainda não foi adicionado ao Home Assistant.";
        cls = "mid";
      } else if (tr) {
        line = "Sem Wi-Fi";
        sub = `Desligado da rede ${this._ago(tr.last_changed)}. Coloque-o na base e confira o Wi-Fi no app da iRobot.`;
        cls = "warn";
      } else {
        line = "Sem conexão";
        sub = "Não há dados deste aparelho no Home Assistant.";
        cls = "warn";
      }
      return `
        ${this._head(name, "robot-vacuum", `<span class="chip ${cls === "warn" ? "bad" : ""}">${esc(line)}</span>`)}
        <div class="robo-off ${cls}">${icon(cls === "warn" ? "wifi-off" : "wifi")}<span><b>${esc(line)}</b><br><span class="muted small">${esc(sub)}</span></span></div>`;
    }

    /* ---------- internet e Wi-Fi ---------- */

    _ago(iso) {
      const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
      if (m < 1) return "agora";
      if (m < 60) return `há ${m} min`;
      const h = Math.round(m / 60);
      return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
    }

    _fetchLatency(t) {
      // Histórico da latência (últimas horas) para o gráfico do cartão; atualiza a cada 5 minutos.
      if (!t.latency || !this._hass.callWS) return;
      if (this._latAt && Date.now() - this._latAt < 5 * 60000) return;
      this._latAt = Date.now();
      const hours = t.latency_hours || 6;
      this._hass.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - hours * 3600e3).toISOString(),
        entity_ids: [t.latency], minimal_response: true, no_attributes: true, significant_changes_only: false })
        .then((r) => {
          this._latHist = (r[t.latency] || []).map((x) => [x.lu * 1000, parseFloat(x.s)]).filter((x) => Number.isFinite(x[1]));
          this._latHours = hours;
          this._schedule();
        })
        .catch(() => {});
    }

    _spark(points, w = 300, h = 56) {
      if (!points || points.length < 2) return "";
      const now = Date.now();
      const t0 = Math.max(now - this._latHours * 3600e3, points[0][0]);
      const vals = points.map((p) => p[1]);
      const max = Math.max(...vals, 20) * 1.15, min = 0;
      const X = (ts) => ((Math.max(ts, t0) - t0) / (now - t0)) * w;
      const Y = (v) => h - 4 - ((v - min) / (max - min)) * (h - 8);
      const pts = points.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`);
      pts.push(`${w},${Y(vals[vals.length - 1]).toFixed(1)}`);
      const line = pts.join(" ");
      return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="0,${h} ${line} ${w},${h}" class="spark-fill"/>
        <polyline points="${line}" class="spark-line"/>
      </svg>`;
    }

    _tileInternet(t) {
      const st = (k) => t[k] && this._st(t[k]);
      const up = st("status");
      const wan = st("wan");
      const online = up ? up.state === "on" : wan ? wan.state === "on" : null;
      const lat = st("latency");
      const loss = st("loss");
      const dl = st("download");
      const ul = st("upload");
      const sp = st("speed_ping");
      const upt = st("uptime");
      this._fetchLatency(t);
      const testing = this._speedTesting && dl && dl.last_updated === this._speedTesting;
      if (this._speedTesting && !testing) this._speedTesting = null;

      let uptTxt = "";
      if (upt && !dead(upt)) {
        const sec = parseFloat(upt.state);
        const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600);
        uptTxt = d ? `${d} d ${h} h` : `${h} h ${Math.floor((sec % 3600) / 60)} min`;
      }
      const latV = lat && !dead(lat) ? parseFloat(lat.state) : null;
      const lossV = loss && !dead(loss) ? parseFloat(loss.state) : 0;
      const q = online === false ? ["bad", "Sem conexão"] : latV === null ? ["", "Sem medição"]
        : latV < 30 && lossV === 0 ? ["good", "Conexão ótima"] : latV < 80 && lossV < 2 ? ["good", "Conexão boa"]
        : latV < 150 ? ["warn", "Conexão lenta"] : ["bad", "Conexão muito lenta"];
      const hist = this._latHist || [];
      const hv = hist.map((x) => x[1]);
      const span = hist.length ? Math.min(this._latHours, Math.max(1, Math.round((Date.now() - hist[0][0]) / 3600e3))) : 0;
      const range = hv.length ? `${num(Math.min(...hv))}–${num(Math.max(...hv))} ms ${span < this._latHours ? `desde há ${span} h` : `nas últimas ${span} h`}` : "";

      const maxD = t.plan_download || 0, maxU = t.plan_upload || 0;
      const speed = (s, ic, label, max) => {
        const v = s && !dead(s) ? parseFloat(s.state) : null;
        return `<button class="speed-box" data-action="more-info" data-entity="${esc(s ? s.entity_id : "")}">
          <span class="speed-lbl">${icon(ic, "mini")}${label}</span>
          <span class="speed-val">${v === null ? "–" : num(v)}<small>Mbit/s</small></span>
          ${max ? `<span class="bar thin"><i style="width:${v === null ? 0 : Math.min((v / max) * 100, 100)}%"></i></span>` : ""}
        </button>`;
      };

      const wifi = (t.wifi || []).map((e) => (typeof e === "string" ? { entity: e } : e)).filter((e) => this._st(e.entity));
      const wifiRows = wifi.map((e) => {
        const s = this._st(e.entity);
        const on = s.state === "home";
        return `<span class="wifi-dev ${on ? "on" : ""}">${icon(on ? "wifi" : "wifi-off", "mini")}${esc(e.name || this._name(e.entity))}</span>`;
      }).join("");

      return `
        ${this._head(t.title || "Internet", "web", `<span class="head-r">${online === null ? "" : `<span class="chip ${online ? "on" : "bad"}">${online ? "Online" : "Offline"}</span>`}<button class="more-btn" data-action="nav" data-view="dados:internet" title="Ver dados da conexão">${icon("chevron-right")}</button></span>`)}
        <div class="net-hero" data-action="nav" data-view="dados:internet" role="button" title="Ver dados da conexão">
          <span class="net-dot ${q[0]}"><i></i></span>
          <div class="net-q"><b>${q[1]}</b><span class="muted small">${latV === null ? "" : lossV > 0 ? `${num(lossV)}% dos pacotes perdidos` : "sem pacotes perdidos"}</span></div>
          <div class="net-lat"><span class="big">${latV === null ? "–" : num(latV)}</span><small>ms<br>latência</small></div>
        </div>
        ${hist.length > 1 ? `<button class="spark-box" data-action="nav" data-view="dados:internet">${this._spark(hist)}<span class="muted small">${esc(range)}</span></button>` : ""}
        ${dl || ul ? `
        <div class="speed-row">
          ${speed(dl, "download", "Download", maxD)}
          ${speed(ul, "upload", "Upload", maxU)}
        </div>
        <div class="net-foot">
          <span class="muted small">${dl && !dead(dl) ? `Medido ${this._ago(dl.last_updated)}` : "Ainda não medido"}${sp && !dead(sp) ? ` · ping ${num(sp.state)} ms` : ""}${uptTxt ? ` · roteador ligado há ${uptTxt}` : ""}</span>
          <button class="act sm ${testing ? "busy" : ""}" data-action="speedtest" data-entity="${esc(t.download || "")}" ${testing ? "disabled" : ""}>${icon(testing ? "loading" : "speedometer", "mini")}${testing ? "Testando…" : "Testar agora"}</button>
        </div>` : ""}
        ${wifiRows ? `<div class="wifi"><span class="muted small">No Wi-Fi de casa</span><div class="wifi-list">${wifiRows}</div></div>` : ""}`;
    }

    /* ---------- dados: internet ---------- */

    _netConf() {
      return (this._config.tiles || []).find((t) => t.type === "internet") || null;
    }

    _netTiles() {
      return [
        { type: "net_caminho", span: 3 },
        { type: "net_destaques", span: 3 },
        { type: "net_velocidade", span: 3 },
        { type: "net_dias", span: 3 },
        { type: "net_latencia", span: 3 },
        { type: "net_semana", span: 2 },
        { type: "net_quedas", span: 1 },
        ...(((this._netConf() || {}).wifi || []).length ? [{ type: "net_rede", span: 1 }] : []),
      ];
    }

    _netLoad() {
      // Histórico bruto (latência 24 h, estado e velocidade 10 dias) e estatísticas horárias de latência (7 dias).
      const n = this._netConf();
      if (!n || !this._hass.callWS) return;
      if (this._netAt && Date.now() - this._netAt < 5 * 60000) return;
      this._netAt = Date.now();
      const now = Date.now();
      const ids = [n.status, n.loss, n.download, n.upload, n.speed_ping].filter(Boolean);
      const hist = (ents, ms) => this._hass.callWS({ type: "history/history_during_period", start_time: new Date(now - ms).toISOString(),
        entity_ids: ents, minimal_response: true, no_attributes: true, significant_changes_only: false });
      Promise.all([
        n.latency ? hist([n.latency], 864e5) : Promise.resolve({}),
        ids.length ? hist(ids, 10 * 864e5) : Promise.resolve({}),
        n.latency ? this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(now - 7 * 864e5).toISOString(),
          statistic_ids: [n.latency], period: "hour", types: ["mean", "min", "max"] }) : Promise.resolve({}),
      ]).then(([h24, h10, st]) => {
        this._netData = { h24: h24 || {}, h10: h10 || {}, stats: (st || {})[n.latency] || [] };
        this._schedule();
      }).catch(() => { this._netAt = 0; });
    }

    _netModel() {
      const n = this._netConf();
      const d = this._netData || { h24: {}, h10: {}, stats: [] };
      const pts = (rows) => (rows || []).map((x) => [x.lu * 1000, parseFloat(x.s)]).filter((x) => Number.isFinite(x[1]));
      const lat24 = pts(d.h24[n.latency]);
      // O sensor de perda só muda de vez em quando: a média pesa quanto tempo cada valor durou.
      const lossAll = pts(d.h10[n.loss]), day = Date.now() - 864e5;
      const wl = lossAll.map((x, i) => [x[1], (i + 1 < lossAll.length ? lossAll[i + 1][0] : Date.now()) - Math.max(x[0], day)]).filter((x) => x[1] > 0);
      const lossSum = wl.reduce((a, x) => a + x[1], 0);
      const avg = (a) => (a.length ? a.reduce((x, y) => x + y[1], 0) / a.length : null);
      // Quedas: períodos em que o ping falhou (estado "off"). "unavailable" é o HA a reiniciar, não conta.
      const st = d.h10[n.status] || [];
      const outages = [];
      for (let i = 0; i < st.length; i++) {
        if (st[i].s !== "off") continue;
        const end = i + 1 < st.length ? st[i + 1].lu * 1000 : Date.now();
        outages.push({ start: st[i].lu * 1000, end, ongoing: i + 1 >= st.length });
      }
      const since = st.length ? st[0].lu * 1000 : Date.now();
      const down = outages.reduce((a, o) => a + (o.end - o.start), 0);
      const span = Date.now() - since;
      const avail = span > 0 ? 100 - (down / span) * 100 : null;
      // Testes de velocidade: um por cada mudança do sensor de download.
      const tests = pts(d.h10[n.download]).map(([t, v]) => {
        const near = (id) => {
          const r = pts(d.h10[id]).find((x) => Math.abs(x[0] - t) < 120000);
          return r ? r[1] : null;
        };
        return { t, down: v, up: near(n.upload), ping: near(n.speed_ping) };
      });
      return { n, lat24, lossAll, latAvg: avg(lat24), latMax: lat24.length ? Math.max(...lat24.map((x) => x[1])) : null,
        lossAvg: lossSum ? wl.reduce((a, x) => a + x[0] * x[1], 0) / lossSum : null, outages, since, down, avail, tests, stats: d.stats, loaded: !!this._netData };
    }

    _dur(ms) {
      const s = Math.round(ms / 1000);
      if (s < 60) return `${s} s`;
      const m = Math.round(s / 60);
      if (m < 60) return `${m} min`;
      const h = Math.floor(m / 60);
      return h < 24 ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${Math.floor(h / 24)} d${h % 24 ? ` ${h % 24} h` : ""}`;
    }

    _lineChart(series, t0, t1, opts = {}) {
      // Gráfico de linha em SVG (escala livre) + colunas invisíveis para as dicas ao passar o rato.
      const all = series.flatMap((s) => s.pts.map((p) => p[1])).concat(opts.band ? opts.band.flatMap((b) => [b[1], b[2]]) : []);
      if (!all.length) return `<p class="muted">${opts.empty || "Ainda sem dados."}</p>`;
      // opts.fit: a escala acompanha os valores (temperaturas) em vez de começar em zero.
      const ticks = opts.fit ? this._ticksFit(Math.min(...all), Math.max(...all)) : this._ticks(Math.max(...all, opts.min || 1));
      const top = ticks[ticks.length - 1];
      const base = opts.fit ? ticks[0] : 0;
      const pos = (v) => ((v - base) / (top - base)) * 100;
      const W = 1000, H = 200;
      const X = (t) => (((t - t0) / (t1 - t0)) * W).toFixed(1);
      const Y = (v) => (H - (pos(Math.min(v, top)) / 100) * H).toFixed(1);
      const band = opts.band && opts.band.length
        ? `<polygon class="ln-band" points="${opts.band.map((b) => `${X(b[0])},${Y(b[2])}`).join(" ")} ${opts.band.slice().reverse().map((b) => `${X(b[0])},${Y(b[1])}`).join(" ")}"/>`
        : "";
      // s.gap: sem leituras por mais do que isto (ms), a linha é interrompida em vez de inventar valores.
      const parts = (s) => s.pts.reduce((acc, p, i) => {
        if (!i || (s.gap && p[0] - s.pts[i - 1][0] > s.gap)) acc.push([]);
        acc[acc.length - 1].push(p);
        return acc;
      }, []);
      const lines = series.map((s) => parts(s).map((pts) => `<polyline class="ln ${s.cls || ""}" points="${pts.map((p) => `${X(p[0])},${Y(p[1])}`).join(" ")}"/>`).join("")).join("");
      const grid = ticks.map((t) => `<div class="gl" style="bottom:${pos(t)}%"><span>${num(t, 0)}</span></div>`).join("");
      const guide = opts.guide > base && opts.guide < top ? `<div class="avg guide" style="bottom:${pos(opts.guide)}%"></div>` : "";
      const avgLine = opts.avg ? `<div class="avg" style="bottom:${(Math.min(opts.avg, top) / top) * 100}%"><span>média ${num(opts.avg, 0)} ${opts.unit || ""}</span></div>` : "";
      const buckets = opts.buckets || 48;
      const step = (t1 - t0) / buckets;
      const cols = Array.from({ length: buckets }, (_, i) => {
        const a = t0 + i * step, b = a + step;
        const tip = opts.tip ? opts.tip(a, b) : "";
        const lbl = opts.label ? opts.label(a, i) : "";
        return `<div class="col hit" ${tip ? `data-tip="${esc(tip)}"` : ""}>${lbl ? `<span class="xl">${esc(lbl)}</span>` : ""}</div>`;
      }).join("");
      return `<div class="chart"><div class="plot ln-plot">${grid}${avgLine}${guide}
        <svg class="ln-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${band}${lines}</svg>
        <div class="cols">${cols}</div></div></div>`;
    }

    _netLosses(m) {
      // Momentos com perda de pacotes: do primeiro valor acima de zero até voltar a zero.
      const out = [];
      let cur = null;
      m.lossAll.forEach(([t, v]) => {
        if (v > 0) {
          cur = cur || { a: t, max: 0 };
          cur.max = Math.max(cur.max, v);
        } else if (cur) {
          out.push({ ...cur, b: t });
          cur = null;
        }
      });
      if (cur) out.push({ ...cur, b: Date.now() });
      return out;
    }

    _when(t) {
      const d = new Date(t);
      return `${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]} ${d.getDate()}, ${d.getHours()}h${String(d.getMinutes()).padStart(2, "0")}`;
    }

    _tileNetCaminho() {
      // Casa, roteador e internet: os pacotes andam mais devagar quando a latência sobe; o fio parte quando cai.
      this._netLoad();
      const m = this._netModel();
      const n = m.n;
      const up = n.status && this._st(n.status);
      const online = up && !dead(up) ? up.state === "on" : null;
      const ls = n.latency && this._st(n.latency);
      const lat = ls && !dead(ls) ? parseFloat(ls.state) : null;
      const us = n.uptime && this._st(n.uptime);
      const upt = us && !dead(us) ? parseFloat(us.state) * 1000 : null;
      const node = (ico, name, sub, cls = "on") => `<div class="cm-n ${cls}"><span class="fx-node">${icon(ico)}</span><b>${name}</b><span class="muted small">${sub}</span></div>`;
      const wire = (cls, v) => `<span class="cm-w ${cls}" style="--v:${v}s"><span class="fx-wire"><i></i></span>${cls === "bad" ? icon("close-thick") : ""}</span>`;
      const since = new Date(m.since).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
      const kpi = (label, val, unit, sub) =>
        `<div class="kpi"><span class="kpi-l">${label}</span><span class="kpi-v">${val}<small>${unit}</small></span><span class="kpi-s muted">${sub}</span></div>`;
      return `
        ${this._head("Caminho até a internet", "web", online === null ? "" : `<span class="chip ${online ? "on" : "bad"}">${online ? "Online" : "Offline"}</span>`)}
        <div class="cm">
          ${node("home-outline", "Casa", "rede local")}${wire("on", 1)}
          ${node("router-wireless", "Roteador", upt === null ? "sem dados" : `ligado há ${this._dur(upt)}`)}
          ${wire(online === null ? "" : online ? "on" : "bad", lat === null || lat < 25 ? 0.7 : lat < 80 ? 1.4 : 2.8)}
          ${node("earth", "Internet", online === null ? "sem dados" : online ? (lat === null ? "respondendo" : `responde em ${num(lat, 0)} ms`) : `fora do ar ${this._ago(up.last_changed)}`, online ? "on" : online === null ? "" : "bad")}
        </div>
        <div class="kpis">
          ${kpi("Disponibilidade", m.loaded && m.avail !== null ? num(m.avail, !m.outages.length ? 0 : m.avail >= 99 ? 2 : 1) : "–", "%", `desde ${since}`)}
          ${kpi("Latência média", m.latAvg === null ? "–" : num(m.latAvg, 0), "ms", "últimas 24 h")}
          ${kpi("Perda de pacotes", m.lossAvg === null ? "–" : num(m.lossAvg, m.lossAvg ? 2 : 0), "%", "últimas 24 h")}
        </div>
        ${m.loaded ? "" : `<p class="muted small">Carregando o histórico…</p>`}`;
    }

    _tileNetDestaques() {
      this._netLoad();
      const m = this._netModel();
      const head = this._head("Destaques", "creation-outline");
      if (!m.loaded) return `${head}<p class="muted small">Carregando o histórico…</p>`;
      const out = [];
      const since = new Date(m.since).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
      if (m.avail !== null) {
        const k = m.outages.length;
        out.push({ ico: k ? "lan-disconnect" : "shield-check-outline", lvl: !k ? "ok" : m.avail < 99 ? "bad" : "warn", big: `${num(m.avail, !k ? 0 : m.avail >= 99 ? 2 : 1)}%`, t: "do tempo com internet",
          s: k ? `${k} ${k === 1 ? "queda" : "quedas"} desde ${since}, ${this._dur(m.down)} no total.` : `Nenhuma queda desde ${since}.` });
      }
      const v = m.lat24.map((x) => x[1]).sort((a, b) => a - b);
      const med = v.length ? v[Math.floor(v.length / 2)] : null;
      if (v.length >= 30) {
        const p = v[Math.floor(v.length * 0.95)];
        out.push({ ico: "speedometer", lvl: p < 40 ? "ok" : p > 100 ? "warn" : "", big: `${num(med, 0)} ms`, t: "é o tempo de resposta típico",
          s: `Em 24 h, 95% das respostas em até ${num(p, 0)} ms: ${p < 40 ? "ótimo para jogos e chamadas" : p <= 100 ? "bom para chamadas de vídeo" : "chamadas podem travar"}.` });
      }
      const st = m.stats.filter((r) => Number.isFinite(r.max));
      if (st.length >= 6) {
        const w = st.reduce((a, b) => (b.max > a.max ? b : a)), base = st.map((r) => r.mean).sort((a, b) => a - b)[Math.floor(st.length / 2)];
        const d = new Date(w.start);
        out.push({ ico: "timer-alert-outline", lvl: "", big: `${num(w.max, 0)} ms`, t: `foi a pior resposta: ${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]} ${d.getDate()}, entre ${d.getHours()}h e ${(d.getHours() + 1) % 24}h`, s: `${num(w.max / base, 0)} vezes o normal, na última semana.` });
      }
      if (m.n.loss) {
        const L = this._netLosses(m), top = L.length ? L.reduce((a, b) => (b.max > a.max ? b : a)) : null;
        out.push(top
          ? { ico: "package-variant-remove", lvl: L.length > 5 || top.b - top.a > 6e5 ? "warn" : "", big: String(L.length), t: `${L.length === 1 ? "momento" : "momentos"} com perda de pacotes`, s: `O maior: ${num(top.max, 0)}%, ${this._when(top.a)}. No total, ${this._dur(L.reduce((a, x) => a + x.b - x.a, 0))}.` }
          : { ico: "package-variant-closed-check", lvl: "ok", big: "0", t: "momentos com perda de pacotes", s: `Desde ${since}.` });
      }
      return out.length ? `${head}
        <div class="ins">${out.map((x) => `<div class="in ${x.lvl}"><span class="in-i">${icon(x.ico)}</span><b>${esc(x.big)}</b><span class="in-t">${esc(x.t)}</span><span class="muted small">${esc(x.s)}</span></div>`).join("")}</div>` : null;
    }

    _speedDial(v, best, label) {
      // Velocímetro de meia volta; no Vault-Tec, mostrador de ponteiro até 100 ou 500 Mbit/s.
      const top = [100, 250, 500, 1000, 2500, 5000, 10000].find((x) => x >= Math.max(v, best) * 1.05) || Math.max(v, best);
      const tag = `<span class="${this._vt ? "tag" : "sv-l"}">${label} <b>${num(v, 0)}${this._vt ? " Mbit/s" : ""}</b></span>`;
      if (this._vt && top <= 500) return `<div class="sv-d">${this._dial(top <= 100 ? "mbita" : "mbitb", v)}${tag}</div>`;
      return `<div class="sv-d">${this._halfDial(v, top, "Mbit/s", label)}${tag}</div>`;
    }

    _halfDial(v, top, unit, label) {
      const f = Math.min(Math.max(v, 0) / top, 1), a = Math.PI * (1 - f);
      const P = (r, k) => `${(Math.cos(k) * r).toFixed(1)} ${(-Math.sin(k) * r).toFixed(1)}`;
      const marks = [0, 0.25, 0.5, 0.75, 1].map((k) => { const [x, y] = P(66, Math.PI * (1 - k)).split(" "); return `<text class="sv-m" x="${x}" y="${+y + 3}">${num(top * k, 0)}</text>`; }).join("");
      return `<svg viewBox="-106 -104 212 128" role="img" aria-label="${esc(`${label}: ${num(v, 0)} ${unit}`)}">
        <path class="sv-bg" pathLength="100" d="M-92 0A92 92 0 0 1 92 0"/><path class="sv-on" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 200" d="M-92 0A92 92 0 0 1 92 0"/>${marks}
        <path class="sv-n" d="M${P(7, a + Math.PI / 2)}L${P(54, a)}L${P(7, a - Math.PI / 2)}Z"/><circle class="sv-c" r="7"/><text class="sv-v" y="23">${this._vt ? "" : unit}</text></svg>`;
    }

    _tileNetVelocidade() {
      this._netLoad();
      const m = this._netModel();
      const n = m.n;
      const dl = n.download && this._st(n.download);
      const testing = this._speedTesting && dl && dl.last_updated === this._speedTesting;
      const head = this._head("Velocidade", "speedometer", `<button class="act sm ${testing ? "busy" : ""}" data-action="speedtest" data-entity="${esc(n.download || "")}" ${testing ? "disabled" : ""}>${icon(testing ? "loading" : "speedometer", "mini")}${testing ? "Testando…" : "Testar agora"}</button>`);
      const note = `<div class="muted small">Os testes só rodam quando você pede, para não ocupar a rede.</div>`;
      // Teste mais antigo que o histórico guardado: vale o valor atual dos sensores.
      const now = (id) => { const s = id && this._st(id); return s && !dead(s) && Number.isFinite(parseFloat(s.state)) ? parseFloat(s.state) : null; };
      const last = m.tests[m.tests.length - 1] || (now(n.download) === null ? null : { t: Date.parse(dl.last_changed), down: now(n.download), up: now(n.upload), ping: now(n.speed_ping) });
      if (!last) return `${head}<p class="muted">Ainda sem testes. Toque em Testar agora.</p>${note}`;
      const best = Math.max(last.down, ...m.tests.map((x) => x.down)), bestUp = Math.max(last.up || 0, ...m.tests.map((x) => x.up || 0));
      const fact = (ico, big, txt) => `<div class="yr-f"><span class="yr-i ct-cur">${icon(ico)}</span><div><b>${esc(big)}</b><span class="muted small">${esc(txt)}</span></div></div>`;
      const vids = Math.floor(last.down / 25);
      const rows = m.tests.length > 1 ? m.tests.slice().reverse().slice(0, 5).map((x) => `<div class="sp-row">
          <span class="muted small">${esc(this._when(x.t))}</span><span class="bar"><i class="s0" style="width:${(x.down / best) * 100}%"></i></span>
          <b>${num(x.down, 0)}</b><span class="muted small">${x.up === null ? "" : `↑ ${num(x.up, 0)}`}</span></div>`).join("") : "";
      return `${head}
        <div class="sv">
          ${this._speedDial(last.down, best, "Download")}
          ${last.up === null ? "" : this._speedDial(last.up, bestUp, "Upload")}
          <div class="yr-r">
            ${fact("movie-open-outline", this._dur(4e7 / last.down), "para baixar um filme de 5 GB")}
            ${fact("television-play", `${vids} ${vids === 1 ? "vídeo" : "vídeos"} em 4K`, "ao mesmo tempo, com 25 Mbit/s cada")}
            ${last.up ? fact("image-multiple-outline", this._dur(3.2e6 / last.up), "para enviar 100 fotos de 4 MB") : ""}
          </div>
        </div>
        ${rows ? `<div class="sp-head muted small"><span>Testes</span><span>Download (Mbit/s)</span><span></span><span>Upload</span></div><div class="sp-list">${rows}</div>` : ""}
        <div class="muted small">Medido ${this._ago(new Date(last.t).toISOString())}. Os testes só rodam quando você pede, para não ocupar a rede.</div>`;
    }

    _tileNetDias() {
      // Sete dias, hora a hora: normal, resposta lenta, perda de pacotes, queda ou sem medição.
      this._netLoad();
      const m = this._netModel();
      const by = Object.fromEntries(m.stats.map((r) => [r.start, r]));
      const means = m.stats.map((r) => r.mean).filter(Number.isFinite).sort((a, b) => a - b);
      const lim = Math.max(40, 3 * (means[Math.floor(means.length / 2)] || 0));
      const L = this._netLosses(m);
      const D = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
      const now = Date.now(), cnt = { ok: 0, slow: 0, loss: 0, bad: 0 };
      const over = (list, a, b, s, e) => list.reduce((t, x) => t + Math.max(Math.min(x[e], b) - Math.max(x[s], a), 0), 0);
      const rows = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - 6 + i);
        return `<span class="hm-d">${i === 6 ? "hoje" : `${D[d.getDay()]} ${d.getDate()}`}</span>${Array.from({ length: 24 }, (_, h) => {
          const a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(), b = a + 36e5;
          if (a > now) return `<i class="fut"></i>`;
          const r = by[a], when = `${D[d.getDay()]} ${d.getDate()}, ${h}h às ${(h + 1) % 24}h`;
          const down = over(m.outages, a, b, "start", "end"), loss = L.filter((x) => x.a < b && x.b > a);
          const known = r || (m.loaded && a >= m.since && b > now - 2 * 36e5);
          const k = down ? "bad" : loss.length ? "loss" : !known ? "none" : r && r.mean > lim ? "slow" : "ok";
          if (k !== "none") cnt[k]++;
          const tip = [when, down ? `sem internet por ${this._dur(down)}` : "", loss.length ? `perda de até ${num(Math.max(...loss.map((x) => x.max)), 0)}% dos pacotes` : "", r ? `resposta média ${num(r.mean, 0)} ms, pior ${num(r.max, 0)} ms` : k === "none" ? "sem medição" : ""].filter(Boolean).join("\n");
          return `<i class="${k} ${b > now ? "now" : ""}" data-tip="${esc(tip)}"></i>`;
        }).join("")}`;
      }).join("");
      const leg = (k, t) => `<span><i class="${k}"></i>${t}</span>`;
      const h = (k) => `${cnt[k]} h`;
      return `${this._head("Sete dias, hora a hora", "calendar-clock", m.loaded ? "" : `<span class="muted small">carregando…</span>`)}
        <div class="hm nd" role="img" aria-label="${esc(`${h("ok")} normais, ${h("slow")} com resposta lenta, ${h("loss")} com perda de pacotes e ${h("bad")} com queda`)}">${rows}<span></span>${Array.from({ length: 24 }, (_, x) => `<span class="hm-h">${x % 3 ? "" : x}</span>`).join("")}</div>
        <div class="nd nd-l">${leg("ok", `normal (${h("ok")})`)}${leg("slow", `resposta lenta (${h("slow")})`)}${leg("loss", `perda de pacotes (${h("loss")})`)}${leg("bad", `queda (${h("bad")})`)}${leg("none", "sem medição")}</div>`;
    }

    _tileNetLatencia() {
      this._netLoad();
      const m = this._netModel();
      const t1 = Date.now();
      const first = m.lat24.length ? m.lat24[0][0] : t1 - 864e5;
      const t0 = Math.max(t1 - 864e5, first);
      const hours = (t1 - t0) / 3600e3;
      const hh = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const chart = this._lineChart([{ pts: m.lat24.filter((p) => p[0] >= t0) }], t0, t1, {
        avg: m.latAvg, unit: "ms", buckets: hours < 6 ? Math.max(12, Math.ceil(hours * 12)) : 48, min: 20,
        empty: m.loaded ? "Ainda sem medições." : "Carregando…",
        label: (a, i) => (i % 8 === 0 ? hh(a) : ""),
        tip: (a, b) => {
          const v = m.lat24.filter((p) => p[0] >= a && p[0] < b).map((p) => p[1]);
          return v.length ? `${hh(a)} a ${hh(b)}\nmédia ${num(v.reduce((x, y) => x + y, 0) / v.length, 0)} ms · pior ${num(Math.max(...v), 0)} ms` : `${hh(a)} a ${hh(b)}\nsem medições`;
        },
      });
      const span = hours >= 23.5 ? "últimas 24 h" : `desde as ${hh(t0)}`;
      return `${this._head("Latência", "pulse", `<span class="muted small">${span} · ms · ping a cada minuto</span>`)}${chart}`;
    }

    _tileNetSemana() {
      this._netLoad();
      const m = this._netModel();
      const rows = m.stats.filter((r) => Number.isFinite(r.mean));
      if (rows.length < 6) return `${this._head("Latência na semana", "chart-bell-curve")}<p class="muted">O histórico semanal começou hoje (${rows.length} ${rows.length === 1 ? "hora" : "horas"} registradas). O gráfico aparece a partir de 6 horas e fica completo ao fim de 7 dias.</p>`;
      const t1 = Date.now(), t0 = t1 - 7 * 864e5;
      const dd = (t) => { const x = new Date(t); return `${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][x.getDay()]} ${x.getDate()}`; };
      const chart = this._lineChart([{ pts: rows.map((r) => [r.start + 1800e3, r.mean]) }], t0, t1, {
        band: rows.map((r) => [r.start + 1800e3, r.min, r.max]), unit: "ms", buckets: 28, min: 20,
        empty: "O histórico semanal começa hoje e vai se completando ao longo da semana.",
        label: (a, i) => (i % 4 === 0 ? dd(a) : ""),
        tip: (a, b) => {
          const v = rows.filter((r) => r.start >= a && r.start < b);
          if (!v.length) return `${dd(a)} ${new Date(a).getHours()}h\nsem dados`;
          return `${dd(a)} ${new Date(a).getHours()}h–${new Date(b).getHours()}h\nmédia ${num(v.reduce((x, r) => x + r.mean, 0) / v.length, 0)} ms\nmelhor ${num(Math.min(...v.map((r) => r.min)), 0)} · pior ${num(Math.max(...v.map((r) => r.max)), 0)} ms`;
        },
      });
      return `${this._head("Latência na semana", "chart-bell-curve", `<span class="muted small">7 dias · média por hora, faixa = melhor e pior</span>`)}${chart}`;
    }

    _tileNetQuedas() {
      this._netLoad();
      const m = this._netModel();
      const fmt = (t) => new Date(t).toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      const list = m.outages.slice().reverse().slice(0, 8).map((o) =>
        `<div class="out"><span>${icon("wifi-off", "mini")}${esc(fmt(o.start))}</span><b>${o.ongoing ? "em andamento" : this._dur(o.end - o.start)}</b></div>`).join("");
      return `${this._head("Quedas da conexão", "lan-disconnect", `<span class="muted small">desde ${esc(new Date(m.since).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }))}</span>`)}
        ${m.outages.length
          ? `<div class="stat"><span class="big sm">${m.outages.length}</span><span class="muted">${m.outages.length === 1 ? "queda" : "quedas"} · ${this._dur(m.down)} sem internet</span></div><div class="outs">${list}</div>`
          : `<div class="ok-state">${icon("check-circle-outline")}<span><b>Sem quedas</b><br><span class="muted small">O ping para 1.1.1.1 respondeu sempre.</span></span></div>`}`;
    }

    _tileNetRede() {
      const n = this._netConf();
      const upt = n.uptime && this._st(n.uptime);
      const wan = n.wan && this._st(n.wan);
      const wifi = (n.wifi || []).map((e) => (typeof e === "string" ? { entity: e } : e)).filter((e) => this._st(e.entity));
      const rows = wifi.map((e) => {
        const s = this._st(e.entity);
        const on = s.state === "home";
        return `<button class="row" data-action="more-info" data-entity="${esc(e.entity)}">${icon(on ? "wifi" : "wifi-off", "mini")}<span class="row-name">${esc(e.name || this._name(e.entity))}</span><span class="row-val ${on ? "" : "muted"}">${on ? "ligado" : "fora"}</span></button>`;
      }).join("");
      return `${this._head("Rede de casa", "router-wireless")}
        <div class="rows">
          ${upt && !dead(upt) ? `<div class="row"><span class="row-name">Roteador ligado há</span><span class="row-val">${this._dur(parseFloat(upt.state) * 1000)}</span></div>` : ""}
          ${wan ? `<div class="row"><span class="row-name">Conexão do roteador</span><span class="row-val">${wan.state === "on" ? "ativa" : "sem sinal"}</span></div>` : ""}
        </div>
        ${rows ? `<div class="muted small">No Wi-Fi de casa</div><div class="rows">${rows}</div>` : `<p class="muted small">Ainda não há celulares associados ao Wi-Fi.</p>`}`;
    }

    /* ---------- dados: temperaturas ---------- */

    _teRooms() {
      // Cômodos com sensor de temperatura. areas.<id>.since: ignora leituras anteriores (sensor que mudou de cômodo).
      return this._areas()
        .map((a) => ({ id: a.area_id, name: a.name, icon: this._areaIcon(a), t: this._areaSensor(a.area_id, "temperature"), h: this._areaSensor(a.area_id, "humidity"),
          since: Date.parse((this._config.areas[a.area_id] || {}).since) || 0 }))
        .filter((r) => r.t && this._st(r.t))
        .map((r, i) => ({ ...r, i }));
    }

    _teVal(id) {
      const s = id && this._st(id);
      return s && !dead(s) && Number.isFinite(parseFloat(s.state)) ? parseFloat(s.state) : null;
    }

    _teAvg(kind) {
      const v = this._teRooms().map((r) => this._teVal(r[kind])).filter((x) => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    }

    _teNowMeta() {
      const v = this._teAvg("t");
      return v === null ? "" : `<span class="nav-meta">${num(v, 1)}°</span>`;
    }

    _teTiles() {
      return [
        { type: "te_casa", span: 3 },
        ...this._teRooms().map((r) => ({ type: "te_comodo", room: r.id })),
        { type: "te_destaques", span: 3 },
        { type: "te_conforto", span: 2 },
        { type: "te_umidos", span: 1 },
        { type: "te_ano", span: 3 },
        { type: "te_temp", span: 3 },
        { type: "te_umid", span: 3 },
      ];
    }

    _teRanges() {
      const D = 864e5;
      return {
        "24h": { label: "24 h", ms: D, period: "5minute", step: 3e5, buckets: 48 },
        "7d": { label: "7 dias", ms: 7 * D, period: "hour", step: 36e5, buckets: 28 },
        "30d": { label: "30 dias", ms: 30 * D, period: "hour", step: 36e5, buckets: 30 },
        "1a": { label: "12 meses", ms: 365 * D, period: "day", step: D, buckets: 52 },
      };
    }

    _teLoad(key) {
      // Estatísticas do HA por período; a temperatura lá fora vem do histórico da entidade weather (só alguns dias).
      if (!this._hass.callWS) return;
      const all = (this._teData = this._teData || {});
      const c = (all[key] = all[key] || { at: 0, st: null });
      const R = this._teRanges()[key];
      if (Date.now() - c.at < (key === "24h" ? 5 : 15) * 60000) return;
      c.at = Date.now();
      const start = new Date(Date.now() - R.ms).toISOString();
      const ids = this._teRooms().flatMap((r) => [r.t, r.h]).filter(Boolean);
      const w = this._config.weather;
      const out = w && R.ms <= 7 * 864e5
        ? this._hass.callWS({ type: "history/history_during_period", start_time: start, entity_ids: [w],
            minimal_response: false, no_attributes: false, significant_changes_only: false }).catch(() => ({}))
        : Promise.resolve({});
      Promise.all([
        this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start, statistic_ids: ids, period: R.period, types: ["mean", "min", "max"] }),
        out,
      ]).then(([st, h]) => {
        c.st = st || {};
        c.out = ((h || {})[w] || []).filter((x) => x.a && x.s !== "unavailable").map((x) => ({ t: x.lu * 1000, temp: parseFloat(x.a.temperature), hum: parseFloat(x.a.humidity) }));
        this._schedule();
      }).catch(() => { c.at = 0; });
    }

    _teRows(key, room, kind) {
      const c = (this._teData || {})[key];
      return ((c && c.st && c.st[room[kind]]) || []).filter((x) => Number.isFinite(x.mean) && x.start >= room.since);
    }

    _teColor(v) {
      // Escala de temperatura: frio, neutro (21°) e quente. No Pip-Boy é uma escala só de verdes.
      const T = [10, 15, 21, 26, 31];
      const C = {
        moderno: ["#2563c9", "#4f93e6", "#e9dcc3", "#f0934a", "#d9402f"],
        pipboy: ["#0f5f28", "#1f9a43", "#3bff6b", "#9dffb4", "#e2ffe9"],
        vaulttec: ["#2a4f80", "#5f8fa8", "#8fae7c", "#d08a3a", "#b0351c"],
      }[this._theme];
      const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const x = Math.min(Math.max(v, T[0]), T[4]);
      const i = Math.min(T.findIndex((t, k) => k < 4 && x <= T[k + 1]), 3);
      const f = (x - T[i]) / (T[i + 1] - T[i]);
      const c = rgb(C[i]).map((q, k) => Math.round(q + (rgb(C[i + 1])[k] - q) * f));
      const lum = c.map((q) => { const y = q / 255; return y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; });
      const L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
      return { bg: `rgb(${c.join(",")})`, ink: L > 0.2 ? "#10182b" : "#ffffff", stops: C };
    }

    _drop(frac, id, w = 40) {
      // Gota que enche conforme a fração (0 a 1).
      const y = 50 - 46 * Math.min(Math.max(frac, 0), 1);
      return `<svg class="drop" viewBox="0 0 40 52" width="${w}" height="${w * 1.3}" aria-hidden="true">
        <defs><clipPath id="dc-${id}"><path d="M20 2C20 2 4 21 4 34a16 16 0 0 0 32 0C36 21 20 2 20 2Z"/></clipPath></defs>
        <path class="drop-bg" d="M20 2C20 2 4 21 4 34a16 16 0 0 0 32 0C36 21 20 2 20 2Z"/>
        <g clip-path="url(#dc-${id})"><path class="drop-fill" d="M0 ${y.toFixed(1)}q10 -4 20 0t20 0V52H0Z"/></g>
        <path class="drop-line" d="M20 2C20 2 4 21 4 34a16 16 0 0 0 32 0C36 21 20 2 20 2Z"/></svg>`;
    }

    _tileTeCasa() {
      // Casa em corte: cada cômodo é um ambiente 3D tingido pela sua temperatura, com a luz acesa ou apagada como na casa.
      this._roomsLoad();
      const used = {};
      const rooms = this._teRooms();
      const areas = this._areas();
      const conf = (this._config.climate || {}).floors;
      const by = Object.fromEntries(areas.map((a) => [a.area_id, a]));
      let floors = conf ? conf.map((f) => f.map((id) => by[id]).filter(Boolean)).filter((f) => f.length) : null;
      if (!floors) {
        const list = areas.slice(0, 8), n = Math.ceil(list.length / 2);
        floors = list.length > 3 ? [list.slice(n), list.slice(0, n)] : [list];
      }
      const w = this._config.weather && this._st(this._config.weather);
      const ok = w && !dead(w);
      const sun = this._st(this._config.sun || "sun.sun");
      const hr = new Date().getHours();
      const day = sun ? sun.state === "above_horizon" : hr >= 7 && hr < 19;
      const cond = ok ? w.state : "";
      const rain = /rain|pour/.test(cond);
      const out = ok ? parseFloat(w.attributes.temperature) : NaN;
      const outH = ok ? parseFloat(w.attributes.humidity) : NaN;
      const avg = this._teAvg("t");
      const cell = (a) => {
        const r = rooms.find((x) => x.id === a.area_id);
        const v = r ? this._teVal(r.t) : null, h = r ? this._teVal(r.h) : null;
        const c = v === null ? null : this._teColor(v);
        const lit = this._lights(a.area_id).some((l) => l.state === "on");
        const kind = this._roomKind(a);
        used[kind] = (used[kind] || 0) + 1;
        const img = `${kind}-${lit ? (day ? "on" : "noite") : "off"}`;
        return `<button class="hs-room ${c ? "" : "off"} ${lit ? "lit" : ""} ${used[kind] % 2 ? "" : "flip"}" ${c ? `style="--tc:${c.bg}"` : ""} data-action="nav" data-view="area:${esc(a.area_id)}" title="Abrir ${esc(a.name)}${lit ? " (luz acesa)" : ""}">
          <i class="hs-img" style="background-image:var(--r-${img}, none)"></i>
          <i class="hs-sh"></i>
          <span class="hs-name">${esc(a.name)}</span>
          ${v === null ? `<span class="hs-no">sem sensor</span>` : `<span class="hs-t">${num(v, 1)}°</span>`}
          ${h === null ? "" : `<span class="hs-h">${icon("water-percent", "mini")}${num(h, 0)}%</span>`}
        </button>`;
      };
      const stops = this._teColor(20).stops;
      return `
        <div class="hs ${day ? "dia" : "noite"}">
          ${day ? "" : `<div class="hs-stars">${[[4, 30], [11, 62], [23, 18], [31, 48], [40, 22], [47, 66], [56, 30], [64, 14], [73, 52], [88, 24], [95, 58]].map(([x, y]) => `<i style="left:${x}%;top:${y}px"></i>`).join("")}</div>`}
          ${rain ? `<div class="hs-rain"></div>` : ""}
          <div class="hs-sky">
            <div class="hs-out">${icon((COND[cond] || [, "weather-cloudy"])[1])}<div><span>Lá fora</span><b>${Number.isFinite(out) ? `${num(out, 1)}°` : "–"}</b>
              <span>${esc((COND[cond] || ["Sem dados"])[0])}${Number.isFinite(outH) ? ` · ${num(outH, 0)}% de umidade` : ""}</span></div></div>
            <div class="hs-avg"><span>Média da casa</span><b>${avg === null ? "–" : `${num(avg, 1)}°`}</b></div>
          </div>
          <div class="hs-house">${floors.map((f) => `<div class="hs-floor" style="--n:${f.length}">${f.map(cell).join("")}</div>`).join("")}</div>
          <div class="hs-ground"></div>
        </div>
        <div class="te-scale"><span>frio 10°</span><i style="background:linear-gradient(90deg, ${stops[0]} 0%, ${stops[1]} 24%, ${stops[2]} 52%, ${stops[3]} 76%, ${stops[4]} 100%)"></i><span>31° quente</span></div>`;
    }

    _teInsights() {
      const rooms = this._teRooms().map((r) => ({ ...r, tv: this._teVal(r.t), hv: this._teVal(r.h) }));
      const now = Date.now(), wk = now - 7 * 864e5;
      const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
      const out = [];
      // 1. Umidade: fração da semana acima de 65%, contra as semanas anteriores.
      const hum = rooms.map((r) => {
        const x = this._teRows("30d", r, "h");
        const cur = x.filter((q) => q.start >= wk), old = x.filter((q) => q.start < wk);
        const f = (a) => (a.length ? a.filter((q) => q.mean > 65).length / a.length : null);
        return { r, n: cur.length, cur: f(cur), old: old.length > 168 ? f(old) : null };
      }).filter((x) => x.n >= 48).sort((a, b) => b.cur - a.cur)[0];
      if (hum) {
        const p = Math.round(hum.cur * 100);
        out.push(p >= 25
          ? { ico: "water-alert-outline", lvl: p >= 50 ? "bad" : "warn", big: `${p}%`, t: `da semana com ar úmido: ${hum.r.name}`, s: `${hum.old === null ? "" : `Nas semanas anteriores: ${num(hum.old * 100, 0)}%. `}Vale arejar para evitar mofo.` }
          : { ico: "water-check-outline", lvl: "ok", big: `${100 - p}%`, t: "da semana com umidade em ordem", s: `Mesmo no cômodo mais úmido: ${hum.r.name}.` });
      }
      // 2. Conforto agora.
      const inz = rooms.filter((r) => r.tv !== null && r.hv !== null);
      if (inz.length) {
        const good = inz.filter((r) => r.tv >= 18 && r.tv <= 24 && r.hv >= 35 && r.hv <= 65);
        const cold = inz.filter((r) => r.tv < 18).length, wet = inz.filter((r) => r.hv > 65).length, hot = inz.filter((r) => r.tv > 24).length;
        const why = [cold && `${cold} abaixo de 18°`, hot && `${hot} acima de 24°`, wet && `${wet} com mais de 65% de umidade`].filter(Boolean).join(" · ");
        out.push({ ico: good.length === inz.length ? "emoticon-happy-outline" : good.length ? "emoticon-neutral-outline" : "emoticon-sad-outline", lvl: good.length === inz.length ? "ok" : good.length ? "warn" : "bad",
          big: `${good.length} de ${inz.length}`, t: "cômodos na zona de conforto agora", s: why || "Temperatura e umidade ideais." });
      }
      // 3. Semana atual contra a anterior.
      const dif = rooms.map((r) => {
        const x = this._teRows("30d", r, "t");
        const a = x.filter((q) => q.start >= wk).map((q) => q.mean), b = x.filter((q) => q.start < wk && q.start >= wk - 7 * 864e5).map((q) => q.mean);
        return a.length > 100 && b.length > 100 ? mean(a) - mean(b) : null;
      }).filter((x) => x !== null);
      if (dif.length) {
        const d = mean(dif), flat = Math.abs(d) < 0.3;
        out.push({ ico: flat ? "equal" : d > 0 ? "trending-up" : "trending-down", lvl: "", big: flat ? "estável" : `${d > 0 ? "+" : "−"}${num(Math.abs(d), 1)}°`, t: flat ? "a casa manteve a temperatura" : `a casa ${d > 0 ? "aqueceu" : "esfriou"} nesta semana`, s: "Últimos 7 dias contra os 7 anteriores." });
      }
      // 4. Quanto cada cômodo perde de noite (22h às 7h).
      const loss = rooms.map((r) => {
        const m = {};
        this._teRows("30d", r, "t").forEach((q) => { const d = new Date(q.start); m[`${this._dayKey(d)}|${d.getHours()}`] = q.mean; });
        const v = [];
        for (let i = 1; i <= 14; i++) {
          const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
          const e = new Date(d); e.setDate(e.getDate() + 1);
          const x = m[`${this._dayKey(d)}|22`], y = m[`${this._dayKey(e)}|7`];
          if (x !== undefined && y !== undefined) v.push(x - y);
        }
        return { r, n: v.length, d: mean(v) };
      }).filter((x) => x.n >= 5).sort((a, b) => b.d - a.d);
      if (loss.length && loss[0].d >= 0.3) out.push({ ico: "weather-night", lvl: "", big: `−${num(loss[0].d, 1)}°`, t: `queda por noite: ${loss[0].r.name}`, s: `Média das 22h às 7h${loss.length > 1 ? `. A menor é ${loss[loss.length - 1].r.name}: ${num(Math.max(loss[loss.length - 1].d, 0), 1)}°` : ""}.` });
      return out;
    }

    _tileTeDestaques() {
      this._teLoad("30d");
      const loaded = ((this._teData || {})["30d"] || {}).st;
      const list = this._teInsights();
      return `${this._head("Destaques", "creation-outline")}
        <div class="ins">${list.map((x) => `<div class="in ${x.lvl}"><span class="in-i">${icon(x.ico)}</span><b>${esc(x.big)}</b><span class="in-t">${esc(x.t)}</span><span class="muted small">${esc(x.s)}</span></div>`).join("")}</div>
        ${loaded ? "" : `<p class="muted small">Carregando o histórico…</p>`}`;
    }

    _tileTeComodo(t) {
      this._teLoad("24h");
      const r = this._teRooms().find((x) => x.id === t.room);
      if (!r) return null;
      const v = this._teVal(r.t), h = this._teVal(r.h);
      const rows = this._teRows("24h", r, "t").filter((x) => x.start >= Date.now() - 864e5);
      const min = rows.length ? Math.min(...rows.map((x) => x.min)) : null;
      const max = rows.length ? Math.max(...rows.map((x) => x.max)) : null;
      // Tendência: agora contra a média de há uma hora.
      const ago = rows.filter((x) => Math.abs(x.start - (Date.now() - 36e5)) <= 6e5);
      const d = v !== null && ago.length ? v - ago.reduce((a, x) => a + x.mean, 0) / ago.length : null;
      const trend = d === null ? null : Math.abs(d) < 0.3 ? ["arrow-right", "estável"] : d > 0 ? ["arrow-up", `+${num(d, 1)}° em 1 h`] : ["arrow-down", `−${num(-d, 1)}° em 1 h`];
      const note = v === null ? "sem dados" : v < 18 ? "frio" : v > 24 ? "quente" : "temperatura boa";
      const Y = (x) => 112 - ((Math.min(Math.max(x, 8), 34) - 8) / 26) * 98;
      const col = v === null ? "var(--muted)" : this._teColor(v).bg;
      const thermo = `<svg class="thermo" viewBox="0 0 74 150" width="74" height="150" aria-hidden="true">
          <rect class="th-ok" x="42" y="${Y(24).toFixed(1)}" width="4" height="${(Y(18) - Y(24)).toFixed(1)}" rx="2"/>
          <rect class="th-tube" x="20" y="6" width="18" height="122" rx="9"/><circle class="th-tube" cx="29" cy="130" r="17"/>
          ${v === null ? "" : `<rect x="24.5" y="${Y(v).toFixed(1)}" width="9" height="${(130 - Y(v)).toFixed(1)}" rx="4.5" fill="${col}"/><circle cx="29" cy="130" r="12.5" fill="${col}"/>`}
          ${[10, 20, 30].map((q) => `<path class="th-tick" d="M40 ${Y(q).toFixed(1)}h9"/><text x="52" y="${(Y(q) + 3.5).toFixed(1)}">${q}</text>`).join("")}
          ${min === null ? "" : `<path class="th-mm" d="M16 ${Y(min).toFixed(1)}h-6V${Y(max).toFixed(1)}h6"/>`}
        </svg>`;
      const span = r.since > Date.now() - 864e5 ? `desde ${new Date(r.since).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}` : "em 24 h";
      if (this._vt) return `
        ${this._head(r.name, r.icon, `<span class="chip">${note}</span>`)}
        <div class="rmv">
          <div>${this._dial("temp", v === null ? -10 : v)}<span class="tag"><b>${v === null ? "–" : num(v, 1)} °C</b></span></div>
          ${h === null ? "" : `<div>${this._dial("umid", h)}<span class="tag"><b>${num(h, 0)}%</b> ${h > 65 ? "úmido" : h < 35 ? "seco" : "ideal"}</span></div>`}
        </div>
        <div class="rmv-t">${trend ? `<span class="delta">${icon(trend[0], "mini")}${trend[1]}</span>` : ""}${min === null ? "" : `<span>de ${num(min, 1)}° a ${num(max, 1)}° ${esc(span)}</span>`}</div>`;
      return `
        ${this._head(r.name, r.icon, `<span class="chip">${note}</span>`)}
        <div class="rm">
          ${thermo}
          <div class="rm-c"><span class="big">${v === null ? "–" : num(v, 1)}<small>°C</small></span>
            ${trend ? `<span class="delta">${icon(trend[0], "mini")}${trend[1]}</span>` : ""}
            ${min === null ? "" : `<span class="muted small">de ${num(min, 1)}° a ${num(max, 1)}°<br>${esc(span)}</span>`}</div>
          ${h === null ? "" : `<div class="rm-h">${this._drop(h / 100, `r${r.i}`, 50)}<b>${num(h, 0)}%</b><span class="muted small">${h > 65 ? "úmido" : h < 35 ? "seco" : "ideal"}</span></div>`}
        </div>`;
    }

    _tileTeConforto() {
      // Temperatura x umidade: onde cada cômodo está e por onde andou nas últimas 24 h.
      this._teLoad("24h");
      const rooms = this._teRooms().map((r) => ({ ...r, tv: this._teVal(r.t), hv: this._teVal(r.h) })).filter((r) => r.tv !== null && r.hv !== null);
      if (!rooms.length) return null;
      const from = Date.now() - 864e5;
      const paths = rooms.map((r) => {
        const hs = Object.fromEntries(this._teRows("24h", r, "h").map((x) => [x.start, x.mean]));
        const p = this._teRows("24h", r, "t").filter((x) => x.start >= from && hs[x.start] !== undefined);
        const g = []; // médias de meia hora, para o traço não tremer
        for (let i = 0; i < p.length; i += 6) { const q = p.slice(i, i + 6); g.push([q.reduce((a, x) => a + x.mean, 0) / q.length, q.reduce((a, x) => a + hs[x.start], 0) / q.length]); }
        g.push([r.tv, r.hv]);
        return g;
      });
      const ts = paths.flat().map((x) => x[0]), hsAll = paths.flat().map((x) => x[1]);
      const x0 = Math.min(14, Math.floor(Math.min(...ts)) - 1), x1 = Math.max(28, Math.ceil(Math.max(...ts)) + 1);
      const y0 = Math.min(30, Math.floor(Math.min(...hsAll) / 10) * 10), y1 = Math.max(90, Math.ceil(Math.max(...hsAll) / 10) * 10);
      const X = (v) => ((v - x0) / (x1 - x0)) * 100, Y = (v) => ((v - y0) / (y1 - y0)) * 100;
      const lines = paths.map((p, i) => `<polyline class="s${rooms[i].i % 4}" points="${p.map((q) => `${(X(q[0]) * 10).toFixed(1)},${(1000 - Y(q[1]) * 10).toFixed(1)}`).join(" ")}"/>`).join("");
      const left = rooms.reduce((a, b) => (b.tv < a.tv ? b : a));
      const dots = rooms.map((r) => `<div class="cz-dot s${r.i % 4} ${rooms.length > 1 && r === left ? "l" : rooms.some((o) => o.tv > r.tv && X(o.tv) - X(r.tv) < 24 && Math.abs(Y(o.hv) - Y(r.hv)) < 9) ? "u" : ""}" style="left:${X(r.tv).toFixed(2)}%;bottom:${Y(r.hv).toFixed(2)}%" data-tip="${esc(`${r.name}\n${num(r.tv, 1)}° e ${num(r.hv, 0)}% de umidade`)}"><i>${icon(r.icon)}</i><span>${esc(r.name)}</span></div>`).join("");
      const xt = [], yt = [];
      for (let v = Math.ceil(x0 / 2) * 2; v <= x1; v += 4) xt.push(v);
      for (let v = y0 + 10; v < y1; v += 20) yt.push(v);
      return `${this._head("Zona de conforto", "target", `<span class="muted small">agora e o caminho em 24 h</span>`)}
        <div class="te-s"><div class="cz">
          <span class="cz-q" style="left:10px;top:8px">frio e úmido</span><span class="cz-q" style="right:10px;top:8px">quente e úmido</span>
          <span class="cz-q" style="left:10px;bottom:8px">frio e seco</span><span class="cz-q" style="right:10px;bottom:8px">quente e seco</span>
          <div class="cz-ok" style="left:${X(18)}%;right:${100 - X(24)}%;bottom:${Y(35)}%;top:${100 - Y(65)}%">${icon("emoticon-happy-outline")}<b>confortável</b><span>18 a 24° · 35 a 65%</span></div>
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${dots}
          ${xt.map((v) => `<span class="cz-x" style="left:${X(v)}%">${v}°</span>`).join("")}${yt.map((v) => `<span class="cz-y" style="bottom:${Y(v)}%">${v}%</span>`).join("")}
        </div></div>`;
    }

    _tileTeUmidos() {
      // Horas por dia acima de 65% em cada cômodo: uma gota por dia.
      this._teLoad("30d");
      const rooms = this._teRooms().filter((r) => r.h);
      if (!rooms.length) return null;
      const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6 + i); return d; });
      const rowsH = rooms.map((r) => {
        const by = {};
        this._teRows("30d", r, "h").forEach((x) => { const k = this._dayKey(x.start); (by[k] = by[k] || []).push(x.mean > 65); });
        return `<div class="um-n">${esc(r.name)}</div><div class="um-r">${days.map((d, i) => {
          const v = by[this._dayKey(d)];
          const n = v ? v.filter(Boolean).length : 0;
          const tip = `${r.name}, ${d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" })}\n${v ? `${n} h com ar úmido${v.length < 23 ? ` (de ${v.length} h medidas)` : ""}` : "sem medições"}`;
          return `<span class="um-d ${v ? "" : "none"}" data-tip="${esc(tip)}">${this._drop(n / 24, `u${r.i}-${i}`, 26)}<small>${v ? n : "–"}</small></span>`;
        }).join("")}</div>`;
      }).join("");
      return `${this._head("Horas de ar úmido", "water-outline")}
        <div class="um"><div class="um-r hd">${days.map((d, i) => `<span>${i === 6 ? "hoje" : ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]}</span>`).join("")}</div>${rowsH}</div>
        <div class="muted small">Horas por dia acima de 65%. Gota cheia: o dia inteiro.</div>`;
    }

    _tileTeAno() {
      this._teLoad("1a");
      const loaded = ((this._teData || {})["1a"] || {}).st;
      const all = this._teRooms().map((r) => ({ r, d: this._teRows("1a", r, "t") }));
      const rooms = all.filter((x) => x.d.length >= 30);
      const head = (right = "") => this._head("O ano em temperatura", "chart-donut", right);
      if (!rooms.length) return `${head()}<p class="muted">${loaded ? "O anel aparece quando houver 30 dias de medições." : "Carregando…"}</p>`;
      const cur = rooms.find((x) => x.r.id === this._teRoom) || rooms.slice().sort((a, b) => b.d.length - a.d.length)[0];
      const d = cur.d;
      const lo = Math.floor(Math.min(...d.map((x) => x.min)) / 5) * 5, hi = Math.ceil(Math.max(...d.map((x) => x.max)) / 5) * 5;
      const R = (v) => 62 + ((v - lo) / (hi - lo)) * 98;
      const ang = (t) => { const x = new Date(t), y0 = new Date(x.getFullYear(), 0, 1), y1 = new Date(x.getFullYear() + 1, 0, 1); return ((x - y0) / (y1 - y0)) * 2 * Math.PI - Math.PI / 2; };
      const P = (a, r) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
      const fd = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
      const bars = d.map((x) => {
        const a = ang(x.start + 432e5), m = (R(x.max) + R(x.min)) / 2, l = Math.max(R(x.max) - R(x.min), 5) / 2;
        return `<path d="M${P(a, m - l)}L${P(a, m + l)}" stroke="${this._teColor(x.mean).bg}" data-tip="${esc(`${fd(x.start)}\nmédia ${num(x.mean, 1)}°\nde ${num(x.min, 1)}° a ${num(x.max, 1)}°`)}"/>`;
      }).join("");
      const rings = [];
      for (let v = lo; v <= hi; v += 5) rings.push(`<circle class="yr-g" r="${R(v).toFixed(1)}"/><text class="yr-gt" x="2" y="${(-R(v) + 3.5).toFixed(1)}">${v}°</text>`);
      const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"].map((m, i) => { const [x, y] = P(((i + 0.5) / 12) * 2 * Math.PI - Math.PI / 2, 178).split(" "); return `<text class="yr-m" x="${x}" y="${+y + 4.5}">${m}</text>`; }).join("");
      const ta = ang(Date.now());
      const avg = d.reduce((a, x) => a + x.mean, 0) / d.length;
      const hot = d.reduce((a, x) => (x.max > a.max ? x : a)), cold = d.reduce((a, x) => (x.min < a.min ? x : a));
      const nC = d.filter((x) => x.mean < 18).length, nH = d.filter((x) => x.mean > 24).length, nO = d.length - nC - nH;
      const seg = (n, v, label) => (n ? `<i style="flex:${n};background:${this._teColor(v).bg}" data-tip="${esc(`${label}: ${n} dias`)}"></i>` : "");
      const fact = (ico, big, txt, v) => `<div class="yr-f"><span class="yr-i" style="background:${this._teColor(v).bg};color:${this._teColor(v).ink}">${icon(ico)}</span><div><b>${big}</b><span class="muted small">${txt}</span></div></div>`;
      const pills = rooms.length > 1 ? `<div class="pills">${rooms.map((x) => `<button class="pill ${x === cur ? "on" : ""}" data-action="te-room" data-v="${esc(x.r.id)}">${esc(x.r.name)}</button>`).join("")}</div>` : "";
      const few = all.filter((x) => x.d.length < 30).map((x) => x.r.name);
      return `${head(pills)}
        <div class="yr">
          <svg viewBox="-192 -192 384 384" role="img" aria-label="${esc(`${cur.r.name}: média de ${num(avg, 1)}° em 12 meses, de ${num(cold.min, 1)}° a ${num(hot.max, 1)}°`)}">
            ${rings.join("")}<g class="yr-b">${bars}</g><path class="yr-now" d="M${P(ta, 58)}L${P(ta, 166)}"/>${months}
            <text class="yr-c" y="4">${num(avg, 1)}°</text><text class="yr-s" y="22">média de 12 meses</text></svg>
          <div class="yr-r">
            ${fact("fire", `${num(hot.max, 1)}°`, `o mais quente, em ${fd(hot.start)}`, hot.max)}
            ${fact("snowflake", `${num(cold.min, 1)}°`, `o mais frio, em ${fd(cold.start)}`, cold.min)}
            <div class="yr-d"><span class="muted small">${d.length} dias medidos, pela média do dia</span>
              <div class="yr-bar">${seg(nC, 14, "Frios, abaixo de 18°")}${seg(nO, 21, "Confortáveis, de 18 a 24°")}${seg(nH, 28, "Quentes, acima de 24°")}</div>
              <div class="yr-l"><span><b>${nC}</b> frios</span><span><b>${nO}</b> confortáveis</span><span><b>${nH}</b> quentes</span></div></div>
            <span class="muted small">Cada traço é um dia, da mínima à máxima. O traço longo marca hoje.${few.length ? ` ${esc(few.join(" e "))}: ainda sem 30 dias de medições.` : ""}</span>
          </div>
        </div>`;
    }

    _rangeFmt(key, R) {
      // Rótulos do eixo e das dicas, conforme o período.
      const hh = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const dd = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
      const wd = (t) => { const x = new Date(t); return `${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][x.getDay()]} ${x.getDate()}`; };
      const mon = (t) => new Date(t).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
      const bs = R.ms / R.buckets;
      const label = {
        "24h": (a, i) => (i % 8 === 0 ? hh(a) : ""),
        "7d": (a, i) => (i % 4 === 0 ? wd(a) : ""),
        "30d": (a, i) => (i % 7 === 1 ? dd(a) : ""),
        "1a": (a, i) => (i && new Date(a).getMonth() !== new Date(a - bs).getMonth() && new Date(a).getMonth() % 2 === 0 ? mon(a) : ""),
      }[key];
      const when = (a, b) => (key === "24h" ? `${hh(a)} a ${hh(b)}` : key === "7d" ? `${wd(a)}, ${hh(a)} a ${hh(b)}` : `${dd(a)} a ${dd(b)}`);
      return { label, when, dd };
    }

    _teChart(kind) {
      const ranges = this._teRanges();
      const key = ranges[this._teRange] ? this._teRange : "24h";
      const R = ranges[key];
      this._teLoad(key);
      const c = (this._teData || {})[key] || {};
      const temp = kind === "t";
      const unit = temp ? "°" : "%";
      const dec = temp ? 1 : 0;
      const t1 = Math.ceil(Date.now() / 3e5) * 3e5, t0 = t1 - R.ms; // de 5 em 5 min: não redesenha a cada leitura
      const rooms = this._teRooms().filter((r) => r[kind]);
      const rows = rooms.map((r) => this._teRows(key, r, kind).filter((x) => x.start >= t0));
      const out = (c.out || []).map((x) => [Math.max(x.t, t0), temp ? x.temp : x.hum]).filter((x) => Number.isFinite(x[1]));
      if (out.length) out.push([t1, out[out.length - 1][1]]);
      const series = rooms.map((r, i) => ({ cls: `s${r.i % 4}`, gap: R.step * 3, pts: rows[i].map((x) => [x.start + R.step / 2, x.mean]) }));
      if (out.length) series.push({ cls: "out", pts: out });
      const { label, when, dd } = this._rangeFmt(key, R);
      const chart = this._lineChart(series, t0, t1, {
        fit: true, buckets: R.buckets, label,
        guide: temp ? null : 65,
        empty: c.st ? "Ainda sem medições neste período." : "Carregando…",
        tip: (a, b) => {
          const lines = rooms.map((r, i) => {
            const v = rows[i].filter((x) => x.start >= a && x.start < b);
            if (!v.length) return "";
            const lo = Math.min(...v.map((x) => x.min)), hi = Math.max(...v.map((x) => x.max));
            return `${r.name}: ${num(v.reduce((s, x) => s + x.mean, 0) / v.length, dec)}${unit}${key === "24h" ? "" : ` (${num(lo, dec)} a ${num(hi, dec)})`}`;
          }).filter(Boolean);
          const o = out.filter((x) => x[0] < b).pop();
          if (o && out[0][0] < b) lines.push(`Lá fora: ${num(o[1], dec)}${unit}`);
          return `${when(a, b)}\n${lines.length ? lines.join("\n") : "sem medições"}`;
        },
      });
      const pills = Object.entries(ranges).map(([k, x]) => `<button class="pill ${k === key ? "on" : ""}" data-action="te-range" data-v="${k}">${x.label}</button>`).join("");
      const legend = rooms.map((r) => `<span><i class="swatch s${r.i % 4}"></i>${esc(r.name)}</span>`).join("") + (out.length ? `<span><i class="swatch out"></i>Lá fora</span>` : "");
      const late = rooms.filter((r) => r.since > t0).map((r) => `${esc(r.name)}: medições desde ${dd(r.since)}.`);
      if (!temp) late.unshift("Linha contínua em 65%: acima dela o ar é úmido.");
      if (!out.length && c.st && this._config.weather && R.ms > 7 * 864e5) late.push("Lá fora só aparece em 24 h e 7 dias.");
      return `${this._head(temp ? "Temperatura" : "Umidade do ar", temp ? "thermometer-lines" : "water-percent", `<div class="pills">${pills}</div>`)}
        <div class="te-s"><div class="en-legend">${legend}</div>${chart}</div>
        ${late.length ? `<div class="muted small">${late.join(" ")}</div>` : ""}`;
    }

    _tileTeTemp() {
      return this._teChart("t");
    }

    _tileTeUmid() {
      return this._teRooms().some((r) => r.h) ? this._teChart("h") : null;
    }

    /* ---------- dados: servidor (integração Glances) ---------- */

    _srv() {
      const c = this._config.server;
      return c && c.cpu ? c : null;
    }

    _srvVal(k) {
      const id = (this._srv() || {})[k], s = id && this._st(id);
      const v = s && !dead(s) ? parseFloat(s.state) : NaN;
      return Number.isFinite(v) ? v : null;
    }

    _srvBytes(k) {
      // Valor em bytes (ou bytes por segundo), seja qual for a unidade escolhida no HA.
      const v = this._srvVal(k);
      if (v === null) return null;
      const u = String(this._st(this._srv()[k]).attributes.unit_of_measurement || "").replace("/s", "");
      return v * ({ B: 1, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 }[u] || 1);
    }

    _srvSize(b) {
      if (b === null) return ["–", ""];
      const [d, u] = b >= 1e12 ? [1e12, "TB"] : b >= 1e9 ? [1e9, "GB"] : b >= 1e6 ? [1e6, "MB"] : [1e3, "kB"];
      const x = b / d;
      return [num(x, x >= 10 || !x ? 0 : 1), u];
    }

    _srvNet(v) {
      return v === null ? ["–", ""] : v >= 1 ? [num(v, v >= 10 ? 0 : 1), "Mbit/s"] : [num(v * 1000, 0), "kbit/s"];
    }

    _srvNowMeta() {
      const v = this._srvVal("cpu");
      return v === null ? `<span class="nav-meta bad">offline</span>` : `<span class="nav-meta">${num(v, 0)}%</span>`;
    }

    _srvTiles() {
      const c = this._srv();
      if (!c) return [];
      const ch = (type, ok) => (ok ? [{ type, span: 3, cls: "srv-c" }] : []);
      return [
        { type: "srv_painel", span: 3 },
        { type: "srv_destaques", span: 3 },
        ...ch("srv_uso", true),
        ...ch("srv_temp", c.temperature || c.disk_temperature),
        ...ch("srv_rede", c.down || c.up),
      ];
    }

    _srvLoad(key) {
      if (!this._hass.callWS) return;
      const c = this._srv(), all = (this._srvData = this._srvData || {});
      const d = (all[key] = all[key] || { at: 0, st: null });
      if (Date.now() - d.at < (key === "24h" ? 5 : 15) * 60000) return;
      d.at = Date.now();
      const R = this._teRanges()[key];
      const ids = ["cpu", "memory", "temperature", "disk_temperature", "down", "up", "power"].map((k) => c[k]).filter(Boolean);
      this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(Date.now() - R.ms).toISOString(), statistic_ids: ids, period: R.period, types: ["mean", "min", "max"] })
        .then((st) => { d.st = st || {}; this._schedule(); })
        .catch(() => { d.at = Date.now() - (key === "24h" ? 4 : 14) * 60000; });
    }

    _srvRows(key, k) {
      const d = (this._srvData || {})[key];
      return ((d && d.st && d.st[this._srv()[k]]) || []).filter((x) => Number.isFinite(x.mean));
    }

    // Servidor desligado: botão de Wake on LAN. O estado do botão é a hora do último toque,
    // por isso "Ligando" aparece igual em todos os aparelhos da casa.
    _srvWake() {
      const id = this._srv().wake, s = id && this._st(id);
      if (!s || s.state === "unavailable") return null;
      const t = Date.parse(s.state), ago = Date.now() - t;
      const step = !(ago < 36e5) ? "idle" : ago < 4 * 60000 ? "wait" : "fail";
      if (step === "wait") {
        clearTimeout(this._srvWakeT);
        this._srvWakeT = setTimeout(() => this._schedule(), 4 * 60000 - ago + 500);
      }
      return { id, step, at: s.state };
    }

    _tileSrvPainel() {
      const c = this._srv();
      const on = this._srvVal("cpu") !== null;
      const used = this._srvBytes("memory_used"), pct = this._srvVal("memory");
      const space = (k) => {
        const t = this._srvBytes(`${k}_size`);
        return t === null ? "sem dados" : `${this._srvSize(this._srvBytes(`${k}_used`)).join(" ")} de ${this._srvSize(t).join(" ")}`;
      };
      const [mu, muU] = this._srvSize(used), [mt, mtU] = this._srvSize(used !== null && pct ? used / (pct / 100) : null);
      const dial = (k, kind, unit, label, sub, warn) => {
        const v = this._srvVal(k);
        if (!c[k]) return "";
        const val = v === null ? "–" : num(v, 0);
        return `<button class="sv-d ${v !== null && v >= warn ? "warn" : ""}" data-action="more-info" data-entity="${esc(c[k])}">
          ${this._vt ? this._dial(kind, v === null ? 0 : v) : this._halfDial(v === null ? 0 : v, 100, unit, label)}
          <span class="${this._vt ? "tag" : "sv-l"}">${label} <b>${val}${v === null ? "" : unit === "%" ? "%" : "°"}</b></span>
          <span class="muted small">${sub}</span></button>`;
      };
      const kpi = (label, [v, u], sub, id) => (id ? `<div class="kpi" data-action="more-info" data-entity="${esc(id)}" role="button"><span class="kpi-l">${label}</span><span class="kpi-v">${v}<small>${u}</small></span><span class="kpi-s muted">${sub}</span></div>` : "");
      const apps = this._srvVal("containers"), load = this._srvVal("load");
      const nk = ["down", "up", "disk_read", "disk_write", "disk_temperature", "media_read", "media_write", "power", "power", "containers"].filter((k) => c[k]).length || 1;
      const disk = esc(c.disk_name || "Disco"), media = esc(c.media_name || "Mídia"), dt = this._srvVal("disk_temperature");
      const rate = (k) => { const [v, u] = this._srvSize(this._srvBytes(k)); return [v, u && `${u}/s`]; };
      // Consumo: média das últimas 24 h (ou o valor de agora, sem histórico) levada para um mês.
      this._srvLoad("24h");
      const w = this._srvVal("power"), pr = this._srvRows("24h", "power");
      const mw = pr.length > 12 ? pr.reduce((a, x) => a + x.mean, 0) / pr.length : w, mk = mw === null ? null : (mw * 730.5) / 1000;
      const en = this._enConf(), est = c.power_estimated ? "estimado" : "na tomada";
      const wk = on ? null : this._srvWake(), waking = wk && wk.step === "wait";
      const cs = this._st(c.cpu), hot = this._srvVal("temperature");
      return `${this._head(c.name || "Servidor", c.icon ? c.icon.replace("mdi:", "") : "server", `<span class="chip ${on ? "on" : waking ? "" : "bad"}">${on ? "Online" : waking ? "Ligando…" : "Sem resposta"}</span>`)}
        ${wk ? `<div class="srv-wake"><button class="pill on" data-action="call" data-service="button.press" data-entity="${esc(wk.id)}">${icon("power")} ${wk.step === "idle" ? "Ligar" : "Tentar de novo"}</button>
          <p class="muted">${waking ? "Sinal enviado. O servidor leva uns dois minutos para ligar e responder." : wk.step === "fail" ? `Sinal enviado ${this._ago(wk.at)}, mas o servidor ainda não respondeu. Veja se ele está na tomada e com o cabo de rede ligado.` : `O servidor ou o Glances não responde${cs ? ` ${this._ago(cs.last_changed)}` : ""}. Se ele estiver desligado, toque em Ligar.`}</p></div>` : on ? "" : `<p class="muted">O servidor ou o Glances não responde${cs ? ` ${this._ago(cs.last_changed)}` : ""}. Os valores voltam sozinhos quando ele responder.</p>`}
        <div class="sv srv-d" style="--d:${c.media ? 5 : 4}">
          ${dial("cpu", "porc", "%", "Processador", !on ? "sem dados" : load === null ? "em uso agora" : `carga ${num(load, 1)}${c.cores ? ` de ${c.cores} núcleos` : ""}`, 95)}
          ${dial("memory", "porc", "%", "Memória", used === null ? "sem dados" : `${mu} ${muU} de ${mt} ${mtU}`, 90)}
          ${dial("temperature", "graus", "°C", "Temperatura", hot === null ? "sem dados" : hot >= 80 ? "quente demais" : hot >= 65 ? "trabalhando forte" : "normal", 80)}
          ${dial("disk", "porc", "%", disk, space("disk"), 90)}
          ${dial("media", "porc", "%", media, space("media"), 90)}
        </div>
        <div class="kpis" style="--k:${nk > 6 ? Math.ceil(nk / 2) : nk};--km:${nk % 3 ? 2 : 3}">
          ${kpi("Recebendo", this._srvNet(this._srvVal("down")), "pela rede", c.down)}
          ${kpi("Enviando", this._srvNet(this._srvVal("up")), "pela rede", c.up)}
          ${kpi(`${disk} lendo`, rate("disk_read"), "sistema", c.disk_read)}
          ${kpi(`${disk} gravando`, rate("disk_write"), "sistema", c.disk_write)}
          ${kpi(disk, dt === null ? ["–", ""] : [num(dt, 0), "°C"], "temperatura", c.disk_temperature)}
          ${kpi(`${media} lendo`, rate("media_read"), "mídia", c.media_read)}
          ${kpi(`${media} gravando`, rate("media_write"), "mídia", c.media_write)}
          ${kpi("Consumo", [w === null ? "–" : num(w, 0), "W"], est, c.power)}
          ${kpi("Por mês", mk === null ? ["–", ""] : en.price ? [num(mk * en.price, 2), esc(en.currency)] : [num(mk, 0), "kWh"], mk !== null && en.price ? `${num(mk, 0)} kWh, ${est}` : est, c.power)}
          ${kpi("Aplicativos", [apps === null ? "–" : num(apps, 0), ""], "rodando", c.containers)}
        </div>`;
    }

    _tileSrvDestaques() {
      this._srvLoad("24h");
      const c = this._srv(), out = [];
      const loaded = ((this._srvData || {})["24h"] || {}).st;
      const us = c.uptime && this._st(c.uptime), t0 = us && !dead(us) ? Date.parse(us.state) : NaN;
      if (Number.isFinite(t0)) out.push({ ico: "clock-check-outline", lvl: "ok", big: this._dur(Math.max(Date.now() - t0, 0)), t: "ligado sem reiniciar", s: `Desde ${this._when(t0)}.` });
      const mf = this._srvBytes("media_free"), mp = this._srvVal("media");
      if (mf !== null) {
        const n = Math.floor(mf / 5e9);
        out.push({ ico: "movie-open-outline", lvl: mp >= 95 ? "bad" : mp >= 85 ? "warn" : "ok", big: this._srvSize(mf).join(" "), t: `livres no ${c.media_name || "disco de mídia"}`, s: n < 1 ? "Não cabe nem mais um filme de 5 GB." : `Espaço para uns ${num(n, 0)} filmes de 5 GB.` });
      }
      // O disco do sistema só vira destaque se for o único ou se estiver enchendo.
      const free = this._srvBytes("disk_free"), dp = this._srvVal("disk");
      if (free !== null && (mf === null || dp >= 85)) {
        out.push({ ico: "harddisk", lvl: dp >= 95 ? "bad" : dp >= 85 ? "warn" : "ok", big: this._srvSize(free).join(" "), t: `livres no ${c.disk_name || "disco"}`, s: `Disco do sistema, ${num(dp, 0)}% ocupado.` });
      }
      const peak = (k) => {
        const rows = this._srvRows("24h", k);
        if (!rows.length) return null;
        const w = rows.reduce((a, b) => (b.max > a.max ? b : a));
        const full = rows[0].start < Date.now() - 23 * 36e5;
        return { v: w.max, at: w.start, avg: rows.reduce((a, x) => a + x.mean, 0) / rows.length, span: full ? "em 24 h" : `desde ${this._when(rows[0].start)}` };
      };
      const p = peak("cpu"), h = peak("temperature");
      if (p) out.push({ ico: "chip", lvl: p.avg > 80 ? "warn" : "", big: `${num(p.v, 0)}%`, t: "foi o pico do processador", s: `${this._when(p.at)}. Média de ${num(p.avg, 0)}% ${p.span}.` });
      if (h) out.push({ ico: "thermometer-high", lvl: h.v >= 80 ? "bad" : h.v >= 65 ? "warn" : "ok", big: `${num(h.v, 0)}°`, t: "foi o máximo do processador", s: `${this._when(h.at)}. ${h.v >= 80 ? "Passou" : "O aviso é a partir"} de 80°.` });
      return `${this._head("Destaques", "creation-outline")}${out.length ? `<div class="ins">${out.map((x) => `<div class="in ${x.lvl}"><span class="in-i">${icon(x.ico)}</span><b>${esc(x.big)}</b><span class="in-t">${esc(x.t)}</span><span class="muted small">${esc(x.s)}</span></div>`).join("")}</div>` : `<p class="muted small">${loaded ? "Ainda sem medições." : "Carregando o histórico…"}</p>`}`;
    }

    _srvChart(title, ico, defs, opts = {}) {
      const c = this._srv(), all = this._teRanges();
      const ranges = { "24h": all["24h"], "7d": all["7d"], "30d": all["30d"] };
      const key = ranges[this._srvRange] ? this._srvRange : "24h", R = ranges[key];
      this._srvLoad(key);
      const d = (this._srvData || {})[key] || {};
      const t1 = Math.ceil(Date.now() / 3e5) * 3e5, t0 = t1 - R.ms;
      const list = defs.filter((x) => c[x.k]).map((x) => ({ ...x, rows: this._srvRows(key, x.k).filter((q) => q.start >= t0) }));
      // Rede: em kbit/s enquanto o tráfego for pequeno.
      const small = opts.net && !list.some((x) => x.rows.some((q) => q.mean >= 1));
      const mul = small ? 1000 : 1, unit = opts.net ? (small ? " kbit/s" : " Mbit/s") : opts.unit, dec = opts.net && !small ? 1 : 0;
      const { label, when, dd } = this._rangeFmt(key, R);
      const chart = this._lineChart(list.map((x, i) => ({ cls: `s${i}`, gap: R.step * 3, pts: x.rows.map((q) => [q.start + R.step / 2, q.mean * mul]) })), t0, t1, {
        fit: opts.fit, min: opts.min, buckets: R.buckets, label,
        empty: d.st ? "Ainda sem medições neste período." : "Carregando…",
        tip: (a, b) => {
          const lines = list.map((x) => {
            const v = x.rows.filter((q) => q.start >= a && q.start < b);
            return v.length ? `${x.name}: ${num((v.reduce((s, q) => s + q.mean, 0) / v.length) * mul, dec)}${unit} (máx. ${num(Math.max(...v.map((q) => q.max)) * mul, dec)})` : "";
          }).filter(Boolean);
          return `${when(a, b)}\n${lines.length ? lines.join("\n") : "sem medições"}`;
        },
      });
      const pills = Object.entries(ranges).map(([k, x]) => `<button class="pill ${k === key ? "on" : ""}" data-action="srv-range" data-v="${k}">${x.label}</button>`).join("");
      const first = Math.min(...list.map((x) => (x.rows.length ? x.rows[0].start : Infinity)));
      const late = Number.isFinite(first) && first > t0 + R.step * 3 ? `Medições desde ${key === "24h" ? this._when(first) : dd(first)}.` : "";
      return `${this._head(title, ico, `<div class="pills">${pills}</div>`)}
        <div class="te-s"><div class="en-legend">${list.map((x, i) => `<span><i class="swatch s${i}"></i>${x.name}</span>`).join("")}${opts.net ? `<span>${unit.trim()}</span>` : ""}</div>${chart}</div>
        ${late ? `<div class="muted small">${esc(late)}</div>` : ""}`;
    }

    _tileSrvUso() {
      return this._srvChart("Processador e memória", "chart-line", [{ k: "cpu", name: "Processador" }, { k: "memory", name: "Memória" }], { unit: "%", min: 10 });
    }

    _tileSrvTemp() {
      return this._srvChart("Temperatura", "thermometer-lines", [{ k: "temperature", name: "Processador" }, { k: "disk_temperature", name: this._srv().disk_name || "Disco" }], { unit: "°", fit: true });
    }

    _tileSrvRede() {
      return this._srvChart("Tráfego de rede", "swap-vertical", [{ k: "down", name: "Recebendo" }, { k: "up", name: "Enviando" }], { net: true, min: 1 });
    }

    /* ---------- dados: mídia ---------- */

    _mdConf() {
      // media: { spotify, groups: [{ name, icon, tv, devices: [{ name, area, icon, entities: [...], remote, apps }] }] }
      // Um aparelho pode ter vários cadastros (Cast, Alexa, Music Assistant): cada controle usa o primeiro que o aceita.
      const m = this._config.media;
      if (m === false) return { groups: [] };
      if (m && m.groups) return m;
      const ids = Object.keys(this._hass.states).filter((id) => id.startsWith("media_player.") && this._visible(id));
      const tv = (id) => this._st(id).attributes.device_class === "tv";
      const g = (name, ico, isTv) => ({ name, icon: ico, tv: isTv, devices: ids.filter((id) => tv(id) === isTv).map((id) => ({ entities: [id] })) });
      return { groups: [g("TVs", "television", true), g("Caixas de som", "speaker", false)].filter((x) => x.devices.length) };
    }

    _mdTiles() {
      const c = this._mdConf();
      return [
        { type: "md_capa", span: 1 },
        { type: "md_agora", span: 3 },
        ...(c.spotify ? [{ type: "md_listas", span: 3 }] : []),
        ...c.groups.map((g, i) => ({ type: g.tv ? "md_grupo" : "md_caixas", area: String(i), span: 3 })),
        { type: "md_off", span: 3 },
      ];
    }

    _mdDev(d, g) {
      const RANK = { playing: 7, buffering: 6, paused: 5, on: 4, idle: 3, standby: 2, off: 1 };
      const all = (d.entities || []).map((id) => this._st(id)).filter(Boolean);
      const live = all.filter((s) => !dead(s)).sort((a, b) => (RANK[b.state] || 0) - (RANK[a.state] || 0));
      const s = live[0];
      const first = this._st((d.entities || [])[0]) || all[0];
      const has = (x, bit) => ((x.attributes.supported_features || 0) & bit) > 0;
      const byConf = all.filter((x) => !dead(x));
      const a = s ? s.attributes : {};
      const playing = !!s && (s.state === "playing" || s.state === "buffering");
      const media = !!s && (playing || s.state === "paused");
      const area = d.area || (first && ((this._hass.areas || {})[this._areaOf(first.entity_id)] || {}).name) || "";
      return {
        d, g, s, a, playing, media, has, area,
        id: (first || {}).entity_id,
        key: (d.entities || [])[0],
        name: d.name || (first ? this._name(first.entity_id) : ""),
        icon: (d.icon || (g.tv ? "television" : "speaker")).replace(/^mdi:/, ""),
        on: !!s && !["off", "standby"].includes(s.state),
        title: media ? a.media_title || "" : "",
        artist: media ? a.media_artist || a.media_album_name || a.media_series_title || "" : "",
        vol: byConf.find((x) => has(x, 4) && x.attributes.volume_level != null),
        step: byConf.find((x) => has(x, 1024)),
        mute: byConf.find((x) => has(x, 8) && x.attributes.is_volume_muted != null),
        pon: byConf.find((x) => has(x, 128)),
        poff: byConf.find((x) => has(x, 256)),
        src: byConf.find((x) => has(x, 2048) && (x.attributes.source_list || []).length > 1),
      };
    }

    _mdDevs() {
      return this._mdConf().groups.flatMap((g) => (g.devices || []).map((d) => this._mdDev(d, g))).filter((x) => x.id);
    }

    _mdNowMeta() {
      const n = new Set(this._mdDevs().filter((x) => x.playing).map((x) => x.title || x.key)).size;
      return n ? `<span class="nav-meta">tocando</span>` : "";
    }

    _mdApp(x) {
      // O que está na tela da TV: fonte ou aplicativo, com nome legível.
      const APPS = { "com.google.android.tvlauncher": "Tela inicial", "com.google.android.apps.tv.launcherx": "Tela inicial", "com.google.android.backdrop": "Protetor de tela", "com.netflix.ninja": "Netflix", "com.google.android.youtube.tv": "YouTube",
        "com.amazon.amazonvideo.livingroom": "Prime Video", "com.disney.disneyplus": "Disney+", "com.spotify.tv.android": "Spotify", "com.plexapp.android": "Plex" };
      const v = x.a.source || x.a.app_name || x.a.app_id || "";
      if (APPS[v]) return APPS[v];
      return /^[a-z0-9_]+(\.[a-zA-Z0-9_]+){2,}$/.test(v) ? "" : v;
    }

    _mdArt(x, cls = "") {
      const u = x.media && x.a.entity_picture;
      const css = u ? ` style="background-image:url(&quot;${esc(String(u).replace(/["\\\s]/g, ""))}&quot;)"` : "";
      return `<span class="md-art ${cls}">${icon(x.icon)}${u ? `<i${css}></i>` : ""}</span>`;
    }

    _mdBtn(ico, label, service, id, dis = false, data = null, cls = "") {
      return `<button class="act md-b ${cls}" ${dis || !id ? "disabled" : ""} data-action="call" data-service="${service}" data-entity="${esc(id || "")}" ${data ? `data-data="${esc(JSON.stringify(data))}"` : ""} title="${esc(label)}" aria-label="${esc(label)}">${icon(ico)}</button>`;
    }

    _mdTransport(x) {
      const s = x.s;
      if (!s) return "";
      const alexa = ((this._hass.entities || {})[s.entity_id] || {}).platform === "alexa_media";
      const act = x.media || (x.g.tv && s.state === "on");
      const can = act || (alexa && s.state === "idle");
      const id = s.entity_id;
      const btn = (ico, label, svc, bit, ok, cls) => this._mdBtn(ico, label, `media_player.${svc}`, id, !ok || !x.has(s, bit), null, cls);
      const mid = s.state === "on" ? btn("play-pause", "Tocar ou pausar", "media_play_pause", 16384, can, "md-play")
        : x.playing ? btn("pause", "Pausar", "media_pause", 1, can, "md-play") : btn("play", "Tocar", "media_play", 16384, can, "md-play");
      return `<div class="md-tr">${btn("skip-previous", "Anterior", "media_previous_track", 16, act)}${mid}${btn("skip-next", "Próxima", "media_next_track", 32, act)}</div>`;
    }

    _mdVolume(x, slim = false, led = false) {
      const muted = !!x.mute && x.mute.attributes.is_volume_muted;
      const m = x.mute ? this._mdBtn(muted ? "volume-off" : "volume-high", muted ? "Ligar o som" : "Silenciar", "media_player.volume_mute", x.mute.entity_id, false, { is_volume_muted: !muted }, muted ? "sel" : "") : "";
      if (x.vol) {
        const v = Math.round(x.vol.attributes.volume_level * 100), id = x.vol.entity_id, lab = `Volume de ${x.name}`;
        const val = (led || !slim) && this._vt ? `<span class="l-val kv">${this._pctRead(v)}</span>` : `<span class="l-val">${v}%</span>`;
        return `<div class="md-vol">${m}<input type="range" class="lbr" min="0" max="100" step="1" value="${v}" data-entity="${esc(id)}" data-vol="1" aria-label="${esc(lab)}">${val}</div>`;
      }
      if (x.step && x.on) return `<div class="md-vol">${m}${this._mdBtn("volume-minus", "Diminuir", "media_player.volume_down", x.step.entity_id)}${this._mdBtn("volume-plus", "Aumentar", "media_player.volume_up", x.step.entity_id)}</div>`;
      return "";
    }

    _mdPadHtml(x, open) {
      // Controle direcional: comandos do Android TV (remote) ou da LG webOS (webostv).
      const lg = x.d.remote === "webostv", id = lg ? x.key : x.d.remote;
      const K = lg ? { up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", ok: "ENTER", home: "HOME", back: "BACK" }
        : { up: "DPAD_UP", down: "DPAD_DOWN", left: "DPAD_LEFT", right: "DPAD_RIGHT", ok: "DPAD_CENTER", home: "HOME", back: "BACK" };
      const b = (k, ico, label) => this._mdBtn(ico, label, lg ? "webostv.button" : "remote.send_command", id, false, lg ? { button: K[k] } : { command: K[k] }, `mp-${k}`);
      return `<div class="md-pad ${open ? "open" : ""}">${b("back", "arrow-u-left-top", "Voltar")}${b("up", "chevron-up", "Para cima")}${b("home", "home-outline", "Tela inicial")}${b("left", "chevron-left", "Esquerda")}${b("ok", "circle-medium", "OK")}${b("right", "chevron-right", "Direita")}${b("down", "chevron-down", "Para baixo")}</div>`;
    }

    _mdPanel(x) {
      const tv = x.g.tv, app = tv ? this._mdApp(x) : "";
      const rs = x.d.remote && x.d.remote !== "webostv" ? this._st(x.d.remote) : null;
      const pad = x.on && (x.d.remote === "webostv" || (rs && !dead(rs)));
      const open = pad && this._mdPad === x.key;
      const cur = (x.d.apps || []).find((p) => p.source && p.source === x.a.source);
      const state = !x.on ? "Desligada" : (cur && cur.name) || app || "Ligada";
      const pw = tv ? (x.on ? x.poff : x.pon) : null;
      const power = !tv ? "" : this._mdBtn("power", pw ? (x.on ? "Desligar" : "Ligar") : "Esta TV só liga pelo controle dela", `media_player.turn_${x.on ? "off" : "on"}`, pw && pw.entity_id, !pw, null, `md-pw ${x.on ? "sel" : ""}`);
      const apps = x.on ? (x.d.apps || []).map((p) => {
        if (p.script) return this._st(p.script) ? `<button class="pill" data-action="run" data-entity="${esc(p.script)}">${esc(p.name || this._name(p.script))}</button>` : "";
        const id = p.source ? x.src && x.src.entity_id : x.key;
        if (!id) return "";
        const data = p.source ? { source: p.source } : { media_content_type: "app", media_content_id: p.app };
        const cur = p.source ? x.a.source === p.source : (x.a.app_id || x.a.app_name) === p.app;
        return `<button class="pill ${cur ? "on" : ""}" data-action="call" data-service="media_player.${p.source ? "select_source" : "play_media"}" data-entity="${esc(id)}" data-data="${esc(JSON.stringify(data))}">${esc(p.name || p.source || p.app)}</button>`;
      }).join("") : "";
      const sel = x.on && tv && x.src ? `<select class="md-sel" data-src="${esc(x.src.entity_id)}" aria-label="Todas as fontes de ${esc(x.name)}"><option value="">Todas as fontes</option>${x.src.attributes.source_list.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}</select>` : "";
      return `<div class="md-p ${x.playing ? "play" : ""} ${tv && !x.on ? "off" : ""}"><div class="md-in">
        <div class="md-top">
          <button class="md-id" data-action="more-info" data-entity="${esc(x.s.entity_id)}">${this._mdArt(x)}<span class="md-nm"><b>${esc(x.name)}</b><span class="muted">${esc([x.area, state].filter(Boolean).join(" · "))}</span></span></button>${power}
        </div>
        ${x.title ? `<div class="md-now"><b>${esc(x.title)}</b>${x.artist ? `<span class="muted">${esc(x.artist)}</span>` : ""}</div>` : ""}
        ${tv && !x.on ? "" : this._mdTransport(x)}
        ${this._mdVolume(x)}
        ${apps || sel || pad ? `<div class="pills md-apps">${apps}${sel}${pad ? `<button class="pill md-ctl ${open ? "on" : ""}" data-action="md-pad" data-v="${esc(x.key)}" aria-expanded="${!!open}">${icon("gamepad-circle-outline", "mini")}Controle</button>` : ""}</div>` : ""}
        ${pad ? this._mdPadHtml(x, open) : ""}
      </div></div>`;
    }

    _tileMdGrupo(t) {
      const g = this._mdConf().groups[+t.area];
      if (!g) return null;
      const xs = (g.devices || []).map((d) => this._mdDev(d, g)).filter((x) => x.s);
      if (!xs.length) return null;
      return `${this._head(g.name, (g.icon || "speaker").replace(/^mdi:/, ""))}<div class="md-g">${xs.map((x) => this._mdPanel(x)).join("")}</div>`;
    }

    _tileMdCaixas(t) {
      const g = this._mdConf().groups[+t.area];
      if (!g) return null;
      const m = this._mdMain();
      const shown = (x) => (m.pick && x.key === m.pick.key) || m.same.some((y) => y.key === x.key) || (m.isSp && m.viaSp(x));
      const rows = (g.devices || []).map((d) => this._mdDev(d, g)).filter((x) => x.s).map((x) => {
        const own = x.media && !shown(x);
        const vol = this._mdVolume(x, true);
        if (!vol && !own) return "";
        return `<div class="md-r ${x.playing ? "play" : ""}">
          <button class="md-id" data-action="more-info" data-entity="${esc(x.s.entity_id)}">${this._mdArt(own ? x : { ...x, media: false })}<span class="md-nm"><b>${esc(x.name)}</b><span class="muted">${esc(own ? [x.title, x.artist].filter(Boolean).join(" · ") || DEV_TXT[x.s.state] : x.area)}</span></span></button>
          ${own ? this._mdTransport(x) : ""}${vol}</div>`;
      }).join("");
      return rows ? `${this._head(g.name, (g.icon || "speaker").replace(/^mdi:/, ""))}<div class="md-rows">${rows}</div>` : null;
    }

    _mdProgress(x) {
      const a = x.a, d = +a.media_duration, p0 = +a.media_position;
      if (!d || !(p0 >= 0)) return "";
      const el = x.s.state === "playing" && a.media_position_updated_at ? (Date.now() - Date.parse(a.media_position_updated_at)) / 1000 : 0;
      const p = Math.min(Math.max(p0 + el, 0), d), f = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, "0")}`;
      return `<div class="md-pg"><span>${f(p)}</span><div class="bar"><i style="width:${((p / d) * 100).toFixed(1)}%"></i></div><span>${f(d)}</span></div>`;
    }

    _mdSpot() {
      const id = this._mdConf().spotify;
      const x = id && this._st(id) ? this._mdDev({ entities: [id], name: "Spotify", icon: "spotify" }, {}) : null;
      return x && x.s ? x : null;
    }

    _mdMain() {
      const sp = this._mdSpot(), devs = this._mdDevs();
      // O Spotify atualiza mais devagar que o Echo: a capa diz se a caixa está tocando dele, mesmo com o título já trocado.
      // A TV não informa capa nem título: vale o app Spotify aberto nela e o nome igual ao do destino ("LG TV" = "TV LG").
      const words = (v) => String(v || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const dest = sp ? words(sp.a.source) : [];
      const isDest = (x) => dest.length > 0 && dest.every((w) => words(`${x.name} ${x.a.friendly_name || ""}`).includes(w));
      const viaSp = (x) => /scdn\.co|spotifycdn/.test(x.a.entity_picture || "") || (/^spotify/i.test(x.a.source || x.a.app_name || "") && isDest(x));
      // Este bloco é só de música: TV com vídeo fica de fora (aparece no bloco TVs).
      const music = devs.filter((x) => !x.g.tv || viaSp(x));
      const act = music.filter((x) => x.playing);
      const hold = [...(sp ? [sp] : []), ...music].filter((x) => x.media && !x.playing);
      const pick = (sp && sp.playing && sp) || act.find((x) => x.title) || act[0] || (sp && sp.media && sp) || hold.sort((p, q) => Date.parse(q.s.last_changed) - Date.parse(p.s.last_changed))[0] || null;
      const isSp = !!pick && pick === sp;
      const same = !pick ? [] : isSp ? devs.filter((x) => x.playing === pick.playing && x.media && viaSp(x)) : pick.title ? devs.filter((x) => x.title === pick.title && x.playing === pick.playing) : [pick];
      const names = same.length ? same.map((x) => x.name).join(", ") : isSp ? pick.a.source || "" : pick ? pick.name : "";
      return { sp, act, pick, isSp, viaSp, isDest, same, names };
    }

    _tileMdCapa() {
      // Só a imagem, sem título; some quando não há capa e o bloco vizinho ocupa a linha toda.
      // No começo da música o Spotify pode ainda não ter mandado a capa: usa a da caixa que está tocando.
      const { pick, same } = this._mdMain();
      const x = pick && [pick, ...same].find((d) => d.media && d.a.entity_picture);
      return x ? this._mdArt(x, "md-xl") : null;
    }

    _mdVolOf(x) {
      // Aparelho com volume próprio; grupo sem volume (Alexa): média das caixas dele, e a faixa muda todas.
      if (!x || x.vol || x.step) return x;
      const ids = (x.a.group_members || []).filter((id) => { const s = this._st(id); return s && !dead(s) && x.has(s, 4) && s.attributes.volume_level != null; });
      if (!ids.length) return null;
      const level = ids.reduce((n, id) => n + this._st(id).attributes.volume_level, 0) / ids.length;
      return { ...x, mute: null, vol: { entity_id: ids.join(","), attributes: { volume_level: level } } };
    }

    _tileMdAgora() {
      // Um bloco só: o Spotify tem prioridade; sem música nele, mostra a caixa que estiver tocando.
      const { sp, act, pick, isSp, viaSp, isDest, same, names } = this._mdMain();
      const ids = [...new Set([...(isSp && pick.playing ? [pick.s.entity_id] : []), ...act.filter((x) => x.has(x.s, 1) && !(isSp && viaSp(x))).map((x) => x.s.entity_id)])];
      const stop = ids.length > 1 ? `<button class="act sm" data-action="call" data-service="media_player.media_pause" data-data="${esc(JSON.stringify({ entity_id: ids }))}">${icon("pause", "mini")}Pausar tudo</button>` : "";
      const others = act.filter((x) => x !== pick && !same.includes(x) && !(isSp && viaSp(x))).map((x) => `${x.name}${x.title ? `: ${x.title}` : ""}`);
      const list = sp ? sp.a.source_list || [] : [], to = sp && this._spTarget(sp);
      const where = !this._mdConf().spotify ? "" : !sp ? `<p class="muted small">Sem ligação com o Spotify agora.</p>`
        : list.length ? `<div class="md-to"><span class="muted small">Tocar em</span><div class="pills">${list.map((o) => `<button class="pill ${to === o ? "on" : ""}" ${sp.has(sp.s, 2048) ? "" : "disabled"} data-action="sp-to" data-v="${esc(o)}" aria-pressed="${to === o}">${esc(o)}</button>`).join("")}</div></div>` : `<p class="muted small">Nenhum aparelho disponível no Spotify.</p>`;
      // Sem volume no Spotify (TV, ou começo da música): usa o do próprio aparelho.
      const volDev = pick && isSp && !pick.vol ? this._mdVolOf(same.find(isDest)) || pick : pick;
      const vol = volDev ? this._mdVolume(volDev, true, true) : "";
      const info = pick ? `<b class="md-t">${esc(pick.title || this._mdApp(pick) || pick.name)}</b>
          <span>${esc([pick.artist, pick.a.media_album_name !== pick.artist ? pick.a.media_album_name : ""].filter(Boolean).join(" · "))}</span>
          ${!isSp && names && names !== pick.name || (!isSp && pick.title) ? `<span class="muted">Em ${esc(names)}</span>` : ""}
          ${this._mdProgress(pick)}
          ${vol}
          <div class="md-ctl">${this._mdTransport(pick)}${where}</div>
          ${others.length ? `<span class="muted small">Também tocando: ${esc(others.join("; "))}</span>` : ""}`
        : `<b class="md-t">Nada tocando</b><span class="muted">${sp ? "Escolha uma playlist abaixo" : "Todas as caixas estão paradas"}</span>${where}`;
      return `${this._head(!pick || pick.playing ? "Tocando agora" : "Em pausa", "music", stop)}
        <div class="md-hero"><div class="md-info">${info}</div></div>`;
    }

    _spTarget(x) {
      // Caixa escolhida; sem escolha, a que está tocando, a padrão (media.spotify_source) ou a primeira.
      const list = x.a.source_list || [];
      return [this._spTo, x.media && x.a.source, this._mdConf().spotify_source, list[0]].find((o) => o && list.includes(o)) || null;
    }

    _spLoad(id) {
      const L = this._spL;
      if (!this._hass.callWS || this._spLoading || (L && Date.now() - L.ts < (L.err ? (L.err > 3 ? 6e4 : 4e3) : 6e5))) return;
      this._spLoading = true;
      this._hass.callWS({ type: "media_player/browse_media", entity_id: id, media_content_type: "spotify://current_user_playlists", media_content_id: "current_user_playlists" })
        .then((r) => { this._spL = { ts: Date.now(), items: (r.children || []).filter((c) => c.can_play) }; })
        .catch(() => { this._spL = { ts: Date.now(), items: (L && L.items) || [], err: ((L && L.err) || 0) + 1 };
          // Falha passageira (celular reconectando): tenta de novo em segundos; depois de 3, a cada minuto.
          clearTimeout(this._spRetry);
          this._spRetry = setTimeout(() => { if (this.isConnected) this._schedule(); }, this._spL.err > 3 ? 61e3 : 4500);
        })
        .then(() => { this._spLoading = false; if (this._sliding) this._schedule(); else this._render(); });
    }

    _spSeen(x) {
      // Quando cada playlist tocou pela última vez ({ nome: ms }). O Spotify não informa isso, mas o histórico do HA
      // guarda o nome da playlist de cada música. A resposta é grande: lê uma vez por abertura, só desde a última
      // leitura, e guarda no aparelho (assim a ordem também sobrevive à limpeza do histórico).
      const id = x.s.entity_id, KEY = "casa-dashboard-playlists", now = Date.now();
      const save = () => { try { localStorage.setItem(KEY, JSON.stringify(this._spS)); } catch (e) { /* sem armazenamento */ } };
      if (!this._spS || this._spS.id !== id) {
        let v = null;
        try { v = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* sem armazenamento */ }
        this._spS = v && v.id === id && v.t ? v : { id, at: 0, t: {} };
        this._spSAt = 0;
      }
      const S = this._spS, name = x.s.state === "playing" && x.a.media_playlist;
      if (name && now - (S.t[name] || 0) > 6e4) { S.t[name] = now; save(); }
      if (!this._spSAt && this._hass.callWS) {
        this._spSAt = now;
        const start = Math.max(now - (this._config.history_days || 10) * 864e5, (S.at || 0) - 36e5);
        this._hass.callWS({ type: "history/history_during_period", start_time: new Date(start).toISOString(), entity_ids: [id],
          minimal_response: false, no_attributes: false, significant_changes_only: false })
          .then((h) => {
            for (const e of (h && h[id]) || []) {
              const n = e.s === "playing" && e.a && e.a.media_playlist;
              if (n && e.lu * 1000 > (S.t[n] || 0)) S.t[n] = e.lu * 1000;
            }
            S.at = now;
            save();
            this._schedule();
          })
          .catch(() => {});
      }
      return S.t;
    }

    async _spPlay(cid) {
      // O Spotify só aceita playlist com uma caixa ativa, e o Echo às vezes a recebe em pausa:
      // escolhe a caixa, manda a playlist, relê o estado e, se preciso, manda tocar.
      const x = this._mdSpot(), it = this._spL && this._spL.items.find((i) => i.media_content_id === cid);
      if (!x || !it || this._spBusy) return;
      const id = x.s.entity_id, to = this._spTarget(x);
      const st = () => this._st(id) || { state: "", attributes: {} };
      const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const call = (svc, data = {}) => this._hass.callService("media_player", svc, { entity_id: id, ...data }, undefined, false);
      const read = async (ms) => {
        await sleep(ms);
        await this._hass.callService("homeassistant", "update_entity", { entity_id: id }, undefined, false);
        await sleep(400);
      };
      const ready = () => (st().attributes.supported_features & 512) > 0 && (!to || st().attributes.source === to);
      this._spBusy = cid;
      this._spErr = "";
      this._render();
      try {
        if (!ready() && to) {
          await call("select_source", { source: to });
          for (let i = 0; i < 5 && !ready(); i++) await read(1500);
        }
        if (!ready()) throw new Error("caixa");
        await call("play_media", { media_content_type: it.media_content_type, media_content_id: cid });
        let ok = 0;
        for (let i = 0; i < 6 && ok < 2; i++) {
          await read(1500);
          if (st().state === "playing") ok++;
          else {
            ok = 0;
            if (i % 2) await call("media_play").catch(() => {});
          }
        }
        if (!ok) throw new Error("pausa");
      } catch (e) {
        this._spErr = e && e.message === "caixa" ? `O Spotify não conseguiu acordar ${to || "nenhuma caixa"}. Peça uma música a ela por voz e tente de novo.` : `Não consegui tocar "${it.title}". Tente de novo.`;
      }
      this._spBusy = null;
      this._render();
    }

    _tileMdListas() {
      const x = this._mdSpot();
      if (!x) return null;
      this._spLoad(x.s.entity_id);
      const L = this._spL;
      const norm = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const q = norm(this._spQ).trim();
      const seen = this._spSeen(x);
      const all = L ? [...L.items].sort((a, b) => (seen[b.title] || 0) - (seen[a.title] || 0)) : []; // tocadas há menos tempo primeiro; as demais na ordem do Spotify
      const found = q ? all.filter((i) => norm(i.title).includes(q)) : all;
      const show = q || this._spAll ? found : found.slice(0, 12);
      const sh = x.has(x.s, 32768) && x.a.shuffle != null ? `<button class="pill ${x.a.shuffle ? "on" : ""}" data-action="call" data-service="media_player.shuffle_set" data-entity="${esc(x.s.entity_id)}" data-data="${esc(JSON.stringify({ shuffle: !x.a.shuffle }))}" aria-pressed="${!!x.a.shuffle}">${icon("shuffle-variant", "mini")}Aleatório</button>` : "";
      const card = (i) => {
        const busy = this._spBusy === i.media_content_id, on = x.media && x.a.media_playlist === i.title;
        return `<button class="sp-c ${on ? "on" : ""} ${busy ? "busy" : ""}" ${this._spBusy ? "disabled" : ""} data-action="sp-play" data-v="${esc(i.media_content_id)}" title="${esc(i.title)}">
          ${this._mdArt({ media: true, a: { entity_picture: i.thumbnail }, icon: "playlist-music" })}<span>${busy ? "Abrindo..." : esc(i.title)}</span></button>`;
      };
      const body = !L ? `<p class="muted">Buscando suas playlists...</p>`
        : !all.length ? `<p class="muted">${L.err ? (L.err > 3 ? "O Spotify não respondeu. Tento de novo em um minuto." : "O Spotify não respondeu. Tentando de novo...") : "Nenhuma playlist nesta conta."}</p>`
        : !show.length ? `<p class="muted">Nenhuma playlist com esse nome.</p>` : `<div class="sp-g ${q || this._spAll ? "" : "min"}">${show.map(card).join("")}</div>`;
      return `${this._head("Playlists", "playlist-music")}
        <div class="sp-bar"><input class="sp-q" type="search" placeholder="Buscar playlist" value="${esc(this._spQ || "")}" aria-label="Buscar playlist">${sh}</div>
        ${this._spErr ? `<p class="sp-err" role="alert">${icon("alert-circle-outline", "mini")}${esc(this._spErr)}</p>` : ""}
        ${body}
        ${!q && all.length > 12 ? `<button class="act sm" data-action="sp-all">${this._spAll ? "Mostrar menos" : `Ver todas (${all.length})`}</button>` : ""}`;
    }

    _tileMdOff() {
      const xs = this._mdDevs().filter((x) => !x.s);
      if (!xs.length) return null;
      return `${this._head("Sem sinal", "lan-disconnect")}<div class="md-offs">${xs.map((x) => `<button class="md-id" data-action="more-info" data-entity="${esc(x.id)}">${this._mdArt(x)}<span class="md-nm"><b>${esc(x.name)}</b><span class="muted">${esc(x.area || "Sem cômodo")}</span></span></button>`).join("")}</div>`;
    }

    /* ---------- dados: energia ---------- */

    _enConf() {
      const e = this._config.energy || {};
      const devs = (e.devices || []).map((d, i) => ({ ...d, i, name: d.name || (d.energy && this._name(d.energy)) || `Aparelho ${i + 1}` }));
      return { price: e.price ? parseFloat(e.price) : null, currency: e.currency || "€", devices: devs };
    }

    _enTiles() {
      const c = this._enConf();
      if (!c.devices.length) return [{ type: "en_vazio", span: 3 }];
      return [
        { type: "en_fluxo", span: 3 },
        { type: "en_destaques", span: 3 },
        { type: "en_conta", span: 3 },
        { type: "en_semana", span: 3 },
        ...c.devices.map((d) => ({ type: "en_aparelho", dev: d.i })),
        { type: "en_partilha", span: 1 },
        { type: "en_impressoes", span: 3 },
        { type: "en_diario", span: 3 },
        { type: "en_mensal", span: 3 },
      ];
    }

    _enLoad() {
      // Estatísticas de longo prazo do HA: kWh por dia (sensores de energia) e média de W por hora (sensores de potência).
      if (!this._hass.callWS) return;
      if (this._enAt && Date.now() - this._enAt < 10 * 60000) return;
      this._enAt = Date.now();
      const c = this._enConf();
      const now = new Date();
      const d0 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const d30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
      const start = d0 < d30 ? d0 : d30;
      const eIds = c.devices.map((d) => d.energy).filter(Boolean);
      const pIds = c.devices.map((d) => d.power).filter(Boolean);
      const days = this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(),
        statistic_ids: eIds, period: "day", types: ["change"], units: { energy: "kWh" } });
      const hrs = pIds.length ? this._hass.callWS({ type: "recorder/statistics_during_period",
        start_time: new Date(Date.now() - 28 * 864e5).toISOString(), statistic_ids: pIds, period: "hour", types: ["mean"] }) : Promise.resolve({});
      const months = this._hass.callWS({ type: "recorder/statistics_during_period",
        start_time: new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString(),
        statistic_ids: eIds, period: "month", types: ["change"], units: { energy: "kWh" } });
      Promise.all([days, hrs, months]).then(([d, h, mo]) => {
        this._enData = { ...this._enData, partial: false, days: d || {}, hours: h || {}, months: mo || {} };
        this._schedule();
      }).catch(() => { this._enAt = 0; });
      const p = this._enPrinter(c);
      if (!p) return;
      const since = new Date(Date.now() - 10 * 864e5).toISOString(); // o HA guarda os dados de 5 minutos por cerca de 10 dias
      Promise.all([
        this._hass.callWS({ type: "history/history_during_period", start_time: since, entity_ids: ["print_status", "task_name", "print_weight"].map((k) => p.prefix + k),
          minimal_response: true, no_attributes: true, significant_changes_only: false }),
        this._hass.callWS({ type: "recorder/statistics_during_period", start_time: since, statistic_ids: [p.d.energy], period: "5minute", types: ["change"], units: { energy: "kWh" } }),
      ]).then(([hist, kwh]) => {
        this._enData = { days: {}, hours: {}, months: {}, partial: !this._enData, ...this._enData, prints: { hist: hist || {}, kwh: kwh || {} } };
        this._schedule();
      }).catch(() => {});
    }

    _dayKey(ts) {
      const d = new Date(ts);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    _enModel() {
      // Junta tudo num modelo: kWh por dia e por aparelho (hoje vem do estado em tempo real), perfil horário, totais.
      const c = this._enConf();
      const data = this._enData;
      const now = new Date();
      const todayK = this._dayKey(now);
      const byDay = {}, first = c.devices.map(() => null);
      const add = (k, i, v) => { (byDay[k] = byDay[k] || c.devices.map(() => 0))[i] += v; };
      c.devices.forEach((d) => {
        let seen = 0; // hoje, pelo histórico: vale quando a tomada está sem sinal
        for (const r of (data && data.days[d.energy]) || []) {
          const k = this._dayKey(r.start);
          if (!Number.isFinite(r.change)) continue;
          if (first[d.i] === null || k < first[d.i]) first[d.i] = k;
          if (k !== todayK) add(k, d.i, Math.max(r.change, 0));
          else seen = Math.max(r.change, 0);
        }
        const s = d.energy && this._st(d.energy);
        add(todayK, d.i, s && !dead(s) ? parseFloat(s.state) || 0 : seen);
      });
      const series = [];
      for (let n = 29; n >= 0; n--) {
        const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
        const k = this._dayKey(dt);
        series.push({ date: dt, key: k, vals: byDay[k] || null });
      }
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      const full = series.slice(0, -1).filter((s) => s.vals);
      const nowW = c.devices.map((d) => {
        const s = d.power && this._st(d.power);
        return s && !dead(s) ? parseFloat(s.state) || 0 : null;
      });
      // Média de cada aparelho desde que começou a ser medido: um aparelho novo não puxa a média para baixo.
      const avgDev = c.devices.map((d) => {
        const mine = full.filter((s) => first[d.i] !== null && s.key >= first[d.i]);
        const q = mine.length > 1 && first[d.i] > series[0].key ? mine.slice(1) : mine; // o primeiro dia é incompleto
        return q.length ? sum(q.map((s) => s.vals[d.i])) / q.length : null;
      });
      // Ainda sem um dia inteiro: o estimado entra pela potência de agora.
      const daily = avgDev.map((v, i) => (v !== null ? v : c.devices[i].estimated && nowW[i] !== null ? nowW[i] * 0.024 : 0));
      const avg = full.length ? sum(daily) : null;
      const monthKey = todayK.slice(0, 7);
      const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevKey = this._dayKey(pm).slice(0, 7);
      const dom = now.getDate();
      let month = c.devices.map(() => 0), prevFull = 0;
      for (const [k, v] of Object.entries(byDay)) {
        if (k.startsWith(monthKey)) v.forEach((x, i) => (month[i] += x));
        if (k.startsWith(prevKey)) prevFull += sum(v);
      }
      const monthTotal = sum(month);
      const monthBeforeToday = monthTotal - sum(byDay[todayK] || [0]);
      const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const projection = avg === null ? null : monthBeforeToday + avg * (dim - dom + 1);
      const today = byDay[todayK] || c.devices.map(() => 0);
      // Contra o mês passado, só vale comparar aparelhos que já eram medidos naquele mês.
      const fresh = c.devices.filter((d) => first[d.i] === null || first[d.i].slice(0, 7) > prevKey);
      const projCmp = projection === null ? null : projection - sum(fresh.map((d) => month[d.i] - today[d.i] + daily[d.i] * (dim - dom + 1)));
      const yK = this._dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
      const yesterday = byDay[yK] || null;
      // Semana típica: média de W por dia da semana e hora (últimas 4 semanas).
      const cells = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => c.devices.map(() => [0, 0])));
      c.devices.forEach((d) => {
        for (const r of (data && data.hours[d.power]) || []) {
          if (!Number.isFinite(r.mean)) continue;
          const t = new Date(r.start), q = cells[t.getDay()][t.getHours()][d.i];
          q[0] += r.mean; q[1]++;
        }
      });
      const week = cells.map((x) => x.map((y) => y.map((q) => (q[1] ? q[0] / q[1] : 0))));
      const prevDim = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      const prevDays = Object.keys(byDay).filter((k) => k.startsWith(prevKey)).length;
      return { c, fresh, projCmp, series, byDay, avg, avgDev, month, monthTotal, monthKey, prevKey, prevDim, prevOk: prevDays >= prevDim - 2 && prevFull > 0, prevFull, projection, today, yesterday, week, nowW, dom, dim, loaded: !!data && !data.partial };
    }

    _kwh(v, d = 2) {
      return v === null || v === undefined ? "–" : num(v, v >= 100 ? 0 : v >= 10 ? 1 : d);
    }

    _money(kwh, c) {
      return c.price && kwh !== null ? `${num(kwh * c.price, 2)} ${esc(c.currency)}` : "";
    }

    _enLegend(c) {
      return `<div class="en-legend">${c.devices.map((d) => `<span><i class="swatch s${d.i % 4}"></i>${esc(d.name)}</span>`).join("")}</div>`;
    }

    _tileEnVazio() {
      return `${this._head("Energia", "lightning-bolt")}<p class="muted">Adicione a opção <code>energy.devices</code> à configuração para ver os consumos.</p>`;
    }

    _enPrinter(c) {
      // Impressora 3D ligada a um dos aparelhos: pela opção `printer` ou pela mesma tomada do cartão impressora_painel.
      const tiles = [...(this._config.tiles || []), ...Object.values(this._config.areas || {}).flatMap((a) => a.tiles || [])];
      for (const d of c.devices) {
        const t = tiles.find((x) => x.type === "impressora_painel" && x.prefix && ((x.power && x.power === d.switch) || (x.power_sensor && x.power_sensor === d.power)));
        const prefix = d.printer || (t && t.prefix);
        if (prefix && d.energy) return { d, prefix };
      }
      return null;
    }

    _enPrints() {
      // Impressões dos últimos dias, com o consumo da tomada entre o início e o fim de cada uma.
      const p = this._enPrinter(this._enConf());
      const h = this._enData && this._enData.prints;
      if (!p || !h) return [];
      const at = (x) => (x.lu || x.lc) * 1000;
      const ON = ["prepare", "running", "pause", "slicing", "init"], OFF = ["finish", "failed", "idle"];
      const runs = [];
      let cur = null;
      (h.hist[`${p.prefix}print_status`] || []).forEach((x, i) => {
        if (ON.includes(x.s) && !cur) cur = { a: at(x), cut: i === 0 };
        else if (OFF.includes(x.s) && cur) {
          runs.push({ ...cur, b: at(x), bad: x.s === "failed" });
          cur = null;
        }
      });
      if (cur) runs.push({ ...cur, b: Date.now(), live: true });
      const rows = (h.kwh[p.d.energy] || []).slice(1); // a primeira linha traz o acumulado desde sempre
      const first = rows.length ? rows[0].start : Infinity;
      const last = (k, a, b) => (h.hist[`${p.prefix}${k}`] || []).filter((x) => at(x) >= a && at(x) <= b && !["unknown", "unavailable", "", "0"].includes(x.s)).pop();
      return runs.filter((r) => !r.cut && r.a >= first && r.b - r.a >= 10 * 60000).map((r) => {
        const before = last("task_name", 0, r.b), w = last("print_weight", r.a, r.b);
        const name = (before ? before.s : "Impressão").replace(/\.(3mf|stl|gcode)$/i, "").replace(/_plate_(\d+)$/, ", placa $1").replace(/_+/g, " ").trim();
        // Se a tomada ficou sem sinal no início, no fim ou na virada do dia, a soma não é confiável.
        const i0 = rows.findIndex((x) => x.start >= r.a - 150000), q = rows.filter((x) => x.start >= r.a - 150000 && x.start < r.b), G = 20 * 60000;
        const ok = i0 > 0 && q.length > 0 && q[0].start <= r.a + G && rows[i0 - 1].start >= r.a - G && q[q.length - 1].start >= r.b - G
          && q.every((x, i) => !i || x.start - q[i - 1].start <= G || this._dayKey(x.start) === this._dayKey(q[i - 1].start));
        return { ...r, name, g: w ? parseFloat(w.s) : null, kwh: ok ? q.reduce((s, x) => s + Math.max(x.change || 0, 0), 0) : null };
      }).filter((x) => !/^auto cali/i.test(x.name)).reverse();
    }

    _tileEnFluxo() {
      // Da rede para cada aparelho: a grossura e a velocidade do fio seguem a potência de agora.
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
      const known = m.nowW.some((x) => x !== null);
      const total = sum(m.nowW), todayT = sum(m.today);
      const kpi = (label, val, sub = "") =>
        `<div class="kpi"><span class="kpi-l">${label}</span><span class="kpi-v">${val}<small>kWh</small></span>${sub ? `<span class="kpi-s muted">${sub}</span>` : ""}</div>`;
      const rows = c.devices.map((d) => {
        const w = m.nowW[d.i], on = w !== null && w >= 2;
        const speed = w > 400 ? 0.5 : w > 150 ? 0.9 : w > 40 ? 1.5 : 2.6;
        return `<div class="fx-row s${d.i % 4} ${on ? "on" : ""}">
          <span class="fx-wire" style="--h:${on ? (4 + Math.min(w / 600, 1) * 12).toFixed(0) : 3}px;--v:${speed}s"><i></i></span>
          <span class="fx-node">${icon((d.icon || "power-plug-outline").replace(/^mdi:/, ""))}</span>
          <span class="fx-t"><b>${w === null ? "sem sinal" : `${d.estimated ? "≈ " : ""}${num(w, 0)} W`}</b><span>${esc(d.name)}</span><span class="muted small">${d.estimated ? "estimado, " : ""}hoje ${this._kwh(m.today[d.i])} kWh</span></span>
        </div>`;
      }).join("");
      const pct = m.avg ? (todayT / m.avg) * 100 : null;
      return `
        ${this._head("Energia agora", "lightning-bolt", `<span class="chip">aparelhos monitorados</span>`)}
        <div class="flx">
          <div class="fx-src"><span class="fx-bolt">${icon("transmission-tower")}</span><b>${known ? `${num(total, 0)} W` : "–"}</b>
            <span class="muted small">${known && c.price ? `${num((total / 1000) * c.price, 2)} ${esc(c.currency)} por hora` : "potência total"}</span></div>
          <div class="fx-rows" style="--n:${c.devices.length}">${rows}</div>
        </div>
        <div class="kpis">
          ${kpi("Hoje", this._kwh(todayT), [this._money(todayT, c), pct === null ? "" : `${num(pct, 0)}% de um dia médio`].filter(Boolean).join(" · "))}
          ${kpi("Ontem", m.yesterday ? this._kwh(sum(m.yesterday)) : "–", m.yesterday ? this._money(sum(m.yesterday), c) : "")}
          ${kpi("Média diária", this._kwh(m.avg), ["últimos 30 dias", m.avg === null ? "" : this._money(m.avg, c)].filter(Boolean).join(" · "))}
        </div>
        ${m.loaded ? "" : `<p class="muted small">Carregando o histórico…</p>`}`;
    }

    _enInsights(m) {
      const c = m.c, out = [];
      const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
      const cost = (k) => this._money(k, c).replace(/&[^;]+;/g, "") || `${this._kwh(k)} kWh`;
      const D = (d) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
      if (m.prevOk && m.projection !== null) {
        const p = (m.projCmp / m.prevFull - 1) * 100, flat = Math.abs(p) < 3;
        out.push({ ico: flat ? "equal" : p > 0 ? "trending-up" : "trending-down", lvl: p > 10 ? "warn" : p <= 3 ? "ok" : "", big: flat ? "igual" : `${p > 0 ? "+" : "−"}${num(Math.abs(p), 0)}%`,
          t: "previsão do mês contra o mês passado", s: `${cost(m.projCmp)} contra ${cost(m.prevFull)}${m.fresh.length ? `, sem contar ${m.fresh.map((d) => d.name).join(" e ")}` : ""}.` });
      }
      const night = sum(m.week.map((r) => sum(r.slice(0, 6).map((x) => sum(x))))), all = sum(m.week.map((r) => sum(r.map((x) => sum(x)))));
      if (all > 0) {
        const p = (night / all) * 100;
        out.push({ ico: "weather-night", lvl: "", big: `${num(p, 0)}%`, t: "do consumo é de madrugada, da 0h às 6h", s: `${this._kwh(night / 1000)} kWh por semana${c.price ? `, ${cost(night / 1000)}` : ""}.` });
      }
      const past = m.series.slice(0, -1).filter((s) => s.vals);
      if (past.length >= 7) {
        const top = past.reduce((a, b) => (sum(b.vals) > sum(a.vals) ? b : a)), t = sum(top.vals);
        const who = top.vals.indexOf(Math.max(...top.vals));
        out.push({ ico: "podium-gold", lvl: "", big: `${this._kwh(t)} kWh`, t: `no dia de maior consumo: ${D(top.date)}`, s: `${m.avg ? `${num(t / m.avg, 1)} vezes a média. ` : ""}${c.devices[who].name}: ${num((top.vals[who] / t) * 100, 0)}%.` });
      }
      const pr = this._enPrints().filter((x) => !x.live && x.kwh !== null);
      if (pr.length) {
        const k = sum(pr.map((x) => x.kwh));
        out.push({ ico: "printer-3d-nozzle-outline", lvl: "", big: cost(k / pr.length), t: "de energia por impressão 3D, em média", s: `${pr.length} ${pr.length === 1 ? "impressão medida" : "impressões medidas"} desde ${D(new Date(pr[pr.length - 1].a))}.` });
      }
      return out;
    }

    _tileEnDestaques() {
      this._enLoad();
      const m = this._enModel();
      if (!m.loaded) return `${this._head("Destaques", "creation-outline")}<p class="muted small">Carregando o histórico…</p>`;
      const list = this._enInsights(m);
      return list.length ? `${this._head("Destaques", "creation-outline")}
        <div class="ins">${list.map((x) => `<div class="in ${x.lvl}"><span class="in-i">${icon(x.ico)}</span><b>${esc(x.big)}</b><span class="in-t">${esc(x.t)}</span><span class="muted small">${esc(x.s)}</span></div>`).join("")}</div>` : null;
    }

    _tileEnConta() {
      // Gasto acumulado dia a dia: este mês, a previsão até o fim e o mês passado.
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const f = c.price || 1, unit = c.price ? c.currency : "kWh";
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      const val = (k) => (k === null ? "–" : `${num(k * f, c.price ? 2 : 1)} ${unit}`);
      const acc = (key, n) => { let t = 0; return Array.from({ length: n }, (_, i) => (t += sum(m.byDay[`${key}-${String(i + 1).padStart(2, "0")}`] || [0])) * f); };
      const cur = acc(m.monthKey, m.dom), prev = m.prevOk ? acc(m.prevKey, m.prevDim) : [];
      const end = m.projection === null ? null : m.projection * f;
      const n = Math.max(m.dim, m.prevDim);
      const ticks = this._ticks(Math.max(...cur, ...prev, end || 0, 0.1)), top = ticks[ticks.length - 1];
      const X = (d) => (d / n) * 1000, Y = (v) => 1000 - (v / top) * 1000;
      const pts = (a) => ["0,1000", ...a.map((v, i) => `${X(i + 1).toFixed(1)},${Y(v).toFixed(1)}`)].join(" ");
      const mon = (k) => new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
      const hit = Array.from({ length: n }, (_, i) => {
        const l = [`Dia ${i + 1}`];
        if (i < cur.length) l.push(`${mon(m.monthKey)}: ${num(cur[i], 2)} ${unit}`);
        else if (end !== null && i < m.dim) l.push(`previsão: ${num(cur[cur.length - 1] + ((end - cur[cur.length - 1]) * (i + 1 - m.dom)) / Math.max(m.dim - m.dom, 1), 2)} ${unit}`);
        if (i < prev.length) l.push(`${mon(m.prevKey)}: ${num(prev[i], 2)} ${unit}`);
        return `<div class="col hit" data-tip="${esc(l.join("\n"))}">${(i + 1) % 5 === 0 ? `<span class="xl">${i + 1}</span>` : ""}</div>`;
      }).join("");
      const fact = (ico, k, big, txt) => `<div class="yr-f"><span class="yr-i ct-${k}">${icon(ico)}</span><div><b>${esc(big)}</b><span class="muted small">${esc(txt)}</span></div></div>`;
      return `
        ${this._head("A conta do mês", "cash-multiple", `<span class="muted small">${esc(unit)} acumulados por dia</span>`)}
        <div class="ct">
          <div class="chart"><div class="plot ln-plot">
            ${ticks.map((t) => `<div class="gl" style="bottom:${(t / top) * 100}%"><span>${num(t, t % 1 ? 1 : 0)}</span></div>`).join("")}
            <svg class="ln-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
              <polygon class="ct-area" points="${pts(cur)} ${X(m.dom).toFixed(1)},1000"/>
              ${prev.length ? `<polyline class="ln ct-prev" points="${pts(prev)}"/>` : ""}
              ${end === null || m.dom >= m.dim ? "" : `<polyline class="ln ct-fore" points="${X(m.dom).toFixed(1)},${Y(cur[cur.length - 1]).toFixed(1)} ${X(m.dim).toFixed(1)},${Y(end).toFixed(1)}"/>`}
              <polyline class="ln ct-cur" points="${pts(cur)}"/></svg>
            <div class="cols">${hit}</div></div></div>
          <div class="yr-r">
            ${fact("calendar-today", "cur", val(m.monthTotal), `até hoje, dia ${m.dom} de ${m.dim}`)}
            ${fact("calendar-end", "fore", val(m.projection), "previsão para o mês inteiro")}
            ${m.prevOk ? fact("calendar-check", "prev", val(m.prevFull), `total de ${mon(m.prevKey)}`) : ""}
          </div>
        </div>`;
    }

    _tileEnSemana() {
      // Mapa de calor: potência média por dia da semana e hora.
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const pick = c.devices.some((d) => String(d.i) === this._enDev) ? +this._enDev : null;
      const pills = c.devices.length > 1 ? `<div class="pills">${[["", "Tudo"], ...c.devices.map((d) => [String(d.i), d.name])].map(([v, l]) => `<button class="pill ${(pick === null ? "" : String(pick)) === v ? "on" : ""}" data-action="en-dev" data-v="${v}">${esc(l)}</button>`).join("")}</div>` : "";
      const head = this._head("A semana hora a hora", "calendar-clock", pills);
      const W = m.week.map((r) => r.map((x) => (pick === null ? x.reduce((a, b) => a + b, 0) : x[pick])));
      const max = Math.max(...W.flat());
      if (!(max > 0)) return `${head}<p class="muted">${m.loaded ? "Sem dados de potência." : "Carregando…"}</p>`;
      const D = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], L = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
      const now = new Date();
      let best = [0, 0];
      const rows = [1, 2, 3, 4, 5, 6, 0].map((d) => `<span class="hm-d">${D[d]}</span>${W[d].map((v, h) => {
        if (v > W[best[0]][best[1]]) best = [d, h];
        return `<i class="${d === now.getDay() && h === now.getHours() ? "now" : ""}" style="--p:${(Math.sqrt(v / max) * 100).toFixed(0)}%" data-tip="${esc(`${L[d]}, ${h}h às ${(h + 1) % 24}h\nmédia ${num(v, 0)} W`)}"></i>`;
      }).join("")}`).join("");
      const byH = Array.from({ length: 24 }, (_, h) => W.reduce((a, r) => a + r[h], 0) / 7);
      const pk = byH.indexOf(Math.max(...byH));
      return `${head}
        <div class="hm" role="img" aria-label="${esc(`Maior consumo: ${L[best[0]]} às ${best[1]}h`)}">${rows}<span></span>${Array.from({ length: 24 }, (_, h) => `<span class="hm-h">${h % 3 ? "" : h}</span>`).join("")}</div>
        <div class="hm-f"><span class="hm-s"><span>0 W</span><b></b><span>${num(max, 0)} W</span></span>
          <span class="muted small">Pico: ${L[best[0]]} às ${best[1]}h. Em média, a hora mais forte é ${pk}h (${num(byH[pk], 0)} W). Últimas 4 semanas.</span></div>`;
    }

    _tileEnImpressoes() {
      this._enLoad();
      const c = this._enConf();
      if (!this._enPrinter(c)) return null;
      const head = (r = "") => this._head("Energia de cada impressão", "printer-3d-nozzle-outline", r);
      const all = this._enPrints();
      if (!all.length) return `${head()}<p class="muted">${this._enData && this._enData.prints ? "Nenhuma impressão nos últimos dias." : "Carregando…"}</p>`;
      const good = all.filter((x) => x.kwh !== null || x.live), out = all.length - good.length;
      const list = good.slice(0, 8), top = Math.max(...list.map((x) => x.kwh || 0), 0.01);
      const when = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
      return `${head(`<span class="muted small">${list.length === 1 ? "a mais recente" : `as ${list.length} medidas mais recentes`}</span>`)}
        <div class="prs">${list.map((x) => `<div class="pr">
          <span class="pr-n"><b>${esc(x.name)}</b><span class="muted small">${when(x.a)} · ${this._dur(x.b - x.a)}${x.g ? ` · ${num(x.g, 0)} g` : ""}${x.live ? " · imprimindo" : x.bad ? " · falhou" : ""}</span></span>
          ${x.kwh === null ? `<span class="muted small">tomada sem sinal em parte do tempo</span><span class="pr-v muted">–</span></div>` : `<span class="bar"><i style="width:${((x.kwh / top) * 100).toFixed(1)}%"></i></span>
          <span class="pr-v"><b>${c.price ? this._money(x.kwh, c) : `${this._kwh(x.kwh)} kWh`}</b>${c.price ? `<span class="muted small">${this._kwh(x.kwh)} kWh</span>` : ""}</span></div>`}`).join("")}</div>
        <div class="muted small">Só a energia da tomada, do início ao fim de cada impressão. O filamento não entra.${out ? ` ${out} ${out === 1 ? "impressão ficou" : "impressões ficaram"} de fora: a tomada perdeu o sinal em parte do tempo.` : ""}</div>`;
    }

    _ticks(max) {
      const raw = max / 3;
      const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
      const step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= raw) || raw;
      const n = Math.max(1, Math.ceil(max / step - 1e-9));
      return Array.from({ length: n }, (_, i) => step * (i + 1));
    }

    _ticksFit(lo, hi) {
      const raw = Math.max(hi - lo, 1) / 4;
      const step = [1, 2, 5, 10, 20, 50].find((x) => x >= raw) || 100;
      const a = Math.floor(lo / step), b = Math.max(Math.ceil(hi / step), a + 1);
      return Array.from({ length: b - a + 1 }, (_, i) => (a + i) * step);
    }

    _tileEnDiario() {
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const totals = m.series.map((s) => (s.vals ? s.vals.reduce((a, b) => a + b, 0) : 0));
      const ticks = this._ticks(Math.max(...totals, m.avg || 0, 0.1));
      const top = ticks[ticks.length - 1];
      const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
      const bars = m.series.map((s, n) => {
        const tot = totals[n];
        const segs = s.vals ? s.vals.map((v, i) => (v > 0 ? `<i class="seg s${i % 4}" style="flex-basis:${(v / top) * 100}%"></i>` : "")).reverse().join("") : "";
        const tip = `${fmt(s.date)}${n === m.series.length - 1 ? " (até agora)" : ""}\n${s.vals ? c.devices.map((d) => `${d.name}: ${this._kwh(s.vals[d.i])} kWh`).join("\n") + `\nTotal: ${this._kwh(tot)} kWh${c.price ? ` · ${num(tot * c.price, 2)} ${c.currency}` : ""}` : "sem dados"}`;
        const lbl = n % 7 === 2 || n === m.series.length - 1 ? `<span class="xl">${n === m.series.length - 1 ? "hoje" : fmt(s.date)}</span>` : "";
        return `<div class="col ${n === m.series.length - 1 ? "today" : ""}" data-tip="${esc(tip)}"><div class="stack">${segs}</div>${lbl}</div>`;
      }).join("");
      const grid = ticks.map((t) => `<div class="gl" style="bottom:${(t / top) * 100}%"><span>${this._kwh(t, 1)}</span></div>`).join("");
      const avgLine = m.avg ? `<div class="avg" style="bottom:${(m.avg / top) * 100}%"><span>média ${this._kwh(m.avg)} kWh</span></div>` : "";
      return `
        ${this._head("Consumo diário", "chart-bar", `<span class="muted small">últimos 30 dias · kWh</span>`)}
        ${this._enLegend(c)}
        <div class="chart"><div class="plot">${grid}${avgLine}<div class="cols">${bars}</div></div></div>`;
    }

    _tileEnPartilha() {
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const tot = m.monthTotal || 0;
      const rows = c.devices.map((d) => ({ d, v: m.month[d.i] })).sort((a, b) => b.v - a.v).map(({ d, v }) => {
        const pct = tot ? (v / tot) * 100 : 0;
        return `<div class="share" data-tip="${esc(`${d.name}\n${this._kwh(v)} kWh este mês (${num(pct, 0)}%)${c.price ? `\n${num(v * c.price, 2)} ${c.currency}` : ""}`)}">
          <div class="share-h"><span><i class="swatch s${d.i % 4}"></i>${esc(d.name)}</span><b>${num(pct, 0)}%</b></div>
          <span class="muted small">${this._kwh(v)} kWh${c.price ? ` · ${this._money(v, c)}` : ""}${d.estimated ? " · estimado" : ""}</span>
        </div>`;
      }).join("");
      let off = 0;
      const arcs = tot ? c.devices.map((d) => {
        const p = (m.month[d.i] / tot) * 100, o = off;
        off += p;
        return p > 0 ? `<circle class="s${d.i % 4}" r="42" pathLength="100" stroke-dasharray="${Math.max(p - (p < 100 ? 1 : 0), 0.5).toFixed(2)} 100" stroke-dashoffset="${(-o).toFixed(2)}" transform="rotate(-90)"/>` : "";
      }).join("") : "";
      const ring = `<div class="dn"><svg viewBox="-54 -54 108 108" role="img" aria-label="${esc(`Total do mês: ${this._kwh(tot, 1)} kWh`)}"><circle class="dn-bg" r="42"/>${arcs}<text class="dn-v" y="4">${this._kwh(tot, 1)}</text><text y="17">kWh</text></svg></div>
        `;
      return `${this._head("Quem gasta mais", "chart-donut", `<span class="muted small">este mês</span>`)}${ring}<div class="shares">${rows}</div>`;
    }

    _tileEnMensal() {
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const data = this._enData;
      const now = new Date();
      const curKey = this._dayKey(now).slice(0, 7);
      const byMonth = {};
      c.devices.forEach((d) => {
        for (const r of (data && data.months && data.months[d.energy]) || []) {
          const k = this._dayKey(r.start).slice(0, 7);
          if (Number.isFinite(r.change)) (byMonth[k] = byMonth[k] || c.devices.map(() => 0))[d.i] += Math.max(r.change, 0);
        }
      });
      byMonth[curKey] = m.month.slice(); // mês atual: o mesmo cálculo do resumo (inclui hoje em tempo real)
      // Primeiro mês com dados até ao mês atual (máx. 12).
      const keys = [];
      for (let n = 11; n >= 0; n--) {
        const k = this._dayKey(new Date(now.getFullYear(), now.getMonth() - n, 1)).slice(0, 7);
        if (keys.length || byMonth[k]) keys.push(k);
      }
      if (!keys.length) return `${this._head("Consumo por mês", "calendar-month-outline")}<p class="muted">${m.loaded ? "Sem dados." : "Carregando…"}</p>`;
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      const totals = keys.map((k) => (byMonth[k] ? sum(byMonth[k]) : 0));
      const full = keys.slice(0, -1).filter((k, i) => totals[i] > 0 && i > 0); // ignora o 1.º mês (pode estar incompleto) e o atual
      const avg = full.length ? sum(full.map((k) => sum(byMonth[k]))) / full.length : null;
      const ticks = this._ticks(Math.max(...totals, m.projection || 0, avg || 0, 1));
      const top = ticks[ticks.length - 1];
      const label = (k, long) => new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString("pt-BR", long ? { month: "long", year: "numeric" } : { month: "short" }).replace(".", "");
      const bars = keys.map((k, n) => {
        const v = byMonth[k];
        const cur = k === curKey;
        const segs = v ? v.map((x, i) => (x > 0 ? `<i class="seg s${i % 4}" style="flex-basis:${(x / top) * 100}%"></i>` : "")).reverse().join("") : "";
        const ghost = cur && m.projection > totals[n] ? `<i class="ghost" style="height:${(m.projection / top) * 100}%"></i>` : "";
        const partial = n === 0 && keys.length > 1 ? " (dados incompletos)" : cur ? " (até agora)" : "";
        const tip = `${label(k, true)}${partial}\n${v ? c.devices.map((d) => `${d.name}: ${this._kwh(v[d.i], 1)} kWh`).join("\n") + `\nTotal: ${this._kwh(totals[n], 1)} kWh${c.price ? ` · ${num(totals[n] * c.price, 2)} ${c.currency}` : ""}` : "sem dados"}${cur && m.projection ? `\nPrevisão: ${this._kwh(m.projection, 0)} kWh` : ""}`;
        const hPct = (Math.max(totals[n], cur && m.projection ? m.projection : 0) / top) * 100;
        return `<div class="col ${cur ? "today" : ""}" style="--h:${hPct}%" data-tip="${esc(tip)}">${ghost}<div class="stack">${segs}</div><span class="xl">${esc(label(k))}</span><span class="vl">${this._kwh(totals[n], 0)}</span></div>`;
      }).join("");
      const grid = ticks.map((t) => `<div class="gl" style="bottom:${(t / top) * 100}%"><span>${this._kwh(t, 0)}</span></div>`).join("");
      const avgLine = avg ? `<div class="avg" style="bottom:${(avg / top) * 100}%"><span>média ${this._kwh(avg, 0)} kWh</span></div>` : "";
      return `
        ${this._head("Consumo por mês", "calendar-month-outline", `<span class="muted small">kWh${m.projection ? " · tracejado = previsão do mês" : ""}</span>`)}
        ${this._enLegend(c)}
        <div class="chart"><div class="plot months">${grid}${avgLine}<div class="cols">${bars}</div></div></div>
        ${keys.length < 4 ? `<div class="muted small">O histórico começou em ${esc(label(keys[0], true))}; o gráfico vai se completando mês a mês.</div>` : ""}`;
    }

    _tileEnAparelho(t) {
      this._enLoad();
      const m = this._enModel();
      const c = m.c;
      const d = c.devices[t.dev];
      if (!d) return "";
      const w = m.nowW[d.i];
      const sw = d.switch && this._st(d.switch);
      const last = m.series.slice(-14);
      const vals = last.map((s) => (s.vals ? s.vals[d.i] : 0));
      const top = Math.max(...vals, 0.01);
      const bars = last.map((s, n) => `<div class="col ${n === last.length - 1 ? "today" : ""}" data-tip="${esc(`${s.date.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" })}\n${this._kwh(vals[n])} kWh`)}"><div class="stack"><i class="seg s${d.i % 4}" style="flex-basis:${(vals[n] / top) * 100}%"></i></div></div>`).join("");
      const state = w === null ? `<span class="chip">sem dados</span>` : d.estimated ? `<span class="chip">estimado</span>` : w < 2 ? `<span class="chip">em repouso</span>` : `<span class="chip on">consumindo</span>`;
      return `
        ${this._head(d.name, (d.icon || "power-plug-outline").replace(/^mdi:/, ""), state)}
        ${this._vt ? `<div class="vd"><div>${this._dial("watt", w || 0)}</div></div>` : ""}
        <div class="stat"><span class="big">${w === null ? "–" : num(w, 0)}<small>W</small></span>
          ${sw ? this._switch(d.switch) : ""}</div>
        <div class="en-mini">
          <div><span class="muted small">Hoje</span><b>${this._kwh(m.today[d.i])} kWh</b></div>
          <div><span class="muted small">Média/dia</span><b>${this._kwh(m.avgDev[d.i])} kWh</b></div>
          <div><span class="muted small">Mês</span><b>${this._kwh(m.month[d.i], 1)} kWh</b></div>
        </div>
        <div class="chart"><div class="plot tiny"><div class="cols">${bars}</div></div></div>
        <div class="muted small">últimos 14 dias${c.price ? ` · ${this._money(m.month[d.i], c)} este mês` : ""}${d.estimated ? "<br>Calculado pelo uso do processador, não medido na tomada." : ""}</div>`;
    }

    /* ---------- painel da impressora (Bambu Lab) ---------- */

    _printerCore(prefix) {
      return prefix.replace(/^sensor\./, "").replace(/_$/, "");
    }

    _spool(s, label) {
      if (!s) return "";
      const a = s.attributes;
      const empty = a.empty || s.state === "Empty" || s.state === "unknown";
      const col = (a.color || "#888888").slice(0, 7);
      const mat = String(a.name || s.state || "").replace(/^Bambu\s+/, "");
      const active = a.active || a.in_extruder;
      return `<button class="spool ${active ? "active" : ""} ${empty ? "empty" : ""}" data-action="more-info" data-entity="${esc(s.entity_id)}">
        <svg viewBox="0 0 48 48" class="spool-ico" aria-hidden="true">
          <circle cx="24" cy="24" r="22" class="spool-rim"/>
          ${empty ? "" : `<circle cx="24" cy="24" r="18" fill="${esc(col)}"/>`}
          <circle cx="24" cy="24" r="7" class="spool-hub"/>
        </svg>
        <span class="spool-slot">${esc(label)}</span>
        <span class="spool-mat">${esc(empty ? "Vazio" : mat)}</span>
        <span class="muted spool-col">${esc(empty ? "" : a.color_name || "")}</span>
        ${active ? `<span class="chip on">Em uso</span>` : ""}
      </button>`;
    }

    _tilePrinterPanel(t) {
      const p = t.prefix;
      if (!p) return null;
      const g = (k) => this._st(`${p}${k}`);
      const status = g("print_status");
      if (!status) return null;
      const core = this._printerCore(p);
      const st = status.state;
      const active = ["running", "pause", "prepare", "init", "slicing"].includes(st);
      const prog = parseFloat((g("print_progress") || {}).state) || 0;
      const rem = parseFloat((g("remaining_time") || {}).state) || 0;
      const task = g("task_name");
      const stage = g("current_stage");
      const layer = g("current_layer");
      const layers = g("total_layer_count");
      const hm = (e) => (e && !dead(e) ? new Date(e.state).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : null);
      const remTxt = rem >= 60 ? `${Math.floor(rem / 60)} h ${Math.round(rem % 60)} min` : `${Math.round(rem)} min`;
      const cover = this._st(t.cover || `image.${core}_cover_image`);
      const coverUrl = cover && !dead(cover) && cover.attributes.entity_picture;

      const temp = (label, ic, cur, tgt, max) => {
        if (!cur) return "";
        const c = parseFloat(cur.state) || 0;
        const tg = tgt ? parseFloat(tgt.state) || 0 : 0;
        return `<div class="gauge">
          <div class="gauge-top">${icon(ic, "mini")}<span>${label}</span><b>${num(c)}°</b>${tg > 0 ? `<span class="muted">/ ${num(tg)}°</span>` : ""}</div>
          <div class="bar thin"><i style="width:${Math.min((c / max) * 100, 100)}%"></i></div>
        </div>`;
      };
      const fans = [["Peça", "cooling_fan_speed"], ["Auxiliar", "aux_fan_speed"], ["Câmara", "chamber_fan_speed"]]
        .map(([l, k]) => g(k) && `<span>${icon("fan", "mini")}${l} ${num(g(k).state)}%</span>`)
        .filter(Boolean)
        .join("");

      const trays = [];
      for (let u = 1; u <= 4; u++)
        for (let n = 1; n <= 4; n++) {
          const s = g(`ams_${u}_tray_${n}`);
          if (s) trays.push(this._spool(s, u > 1 ? `${u}-${n}` : `${n}`));
        }
      const ext = g("externalspool_external_spool");
      const amsH = g("ams_1_humidity_index");
      const amsHum = g("ams_1_humidity");
      const amsT = g("ams_1_temperature");
      const hIdx = amsH ? parseInt(amsH.state, 10) : null;
      const hTxt = hIdx ? (hIdx <= 2 ? "seco" : hIdx === 3 ? "razoável" : hIdx === 4 ? "um pouco úmido" : "úmido") : "";

      const info = [
        [g("print_weight"), "weight-gram", (s) => `${num(s.state, 1)} g`],
        [g("print_length"), "tape-measure", (s) => `${num(s.state, 2)} m`],
        [g("print_bed_type"), "layers-outline", (s) => s.state.replace(/_/g, " ")],
        [g("nozzle_size"), "printer-3d-nozzle-outline", (s) => `${s.state} mm ${(g("nozzle_type") || { state: "" }).state.replace(/_/g, " ")}`],
        [g("speed_profile"), "speedometer", (s) => s.state],
      ]
        .filter(([s]) => s && !dead(s))
        .map(([s, ic, f]) => `<span>${icon(ic, "mini")}${esc(f(s))}</span>`)
        .join("");

      const ctrl = [];
      if (t.light && this._st(t.light)) ctrl.push(`<span class="gsw">${icon("lightbulb-outline", "mini")}Luz ${this._switch(t.light)}</span>`);
      if (t.power && this._st(t.power)) {
        const ps = t.power_sensor && this._st(t.power_sensor);
        ctrl.push(`<span class="gsw">${icon("power-plug-outline", "mini")}Tomada${ps && !dead(ps) ? ` ${num(ps.state)} W` : ""} ${this._switch(t.power)}</span>`);
      }

      return `
        ${this._head(t.title || "Impressora 3D", "printer-3d", `<span class="chip ${active ? "on" : ""}">${esc(PRINT[st] || st)}</span>`)}
        <div class="pp">
          <button class="pp-cover" data-action="more-info" data-entity="${esc(cover ? cover.entity_id : `${p}print_status`)}">
            ${coverUrl ? `<img src="${esc(coverUrl)}" alt="Peça" onerror="this.remove()">` : ""}
            ${icon("cube-outline", "pp-ph")}
          </button>
          <div class="pp-main">
            <div class="pp-task">${esc(task && !dead(task) ? task.state : active ? "Impressão" : "Sem impressão")}</div>
            <div class="muted">${esc(stage ? stageText(stage.state) : "")}</div>
            ${active ? `
              <div class="bar big"><i style="width:${Math.min(prog, 100)}%"></i></div>
              <div class="stat"><span class="big">${num(prog)}<small>%</small></span>
                <span class="muted">${layer && layers && parseInt(layers.state, 10) > 0 ? `camada ${layer.state} de ${layers.state} · ` : ""}faltam ${remTxt}${hm(g("end_time")) ? ` · fim ${hm(g("end_time"))}` : ""}</span></div>` : ""}
            <div class="gauges">
              ${temp("Bico", "printer-3d-nozzle-outline", g("nozzle_temperature"), g("nozzle_target_temperature"), 300)}
              ${temp("Base", "radiator", g("bed_temperature"), g("bed_target_temperature"), 110)}
            </div>
            <div class="facts pp-fans">${fans}</div>
          </div>
        </div>
        ${trays.length || ext ? `
        <div class="ams">
          <div class="ams-head"><b>Filamentos</b>
            <span class="facts">${amsH ? `<span>${icon("water-percent", "mini")}AMS ${esc(hTxt)}${amsHum && !dead(amsHum) ? ` (${num(amsHum.state)}%)` : ""}</span>` : ""}${amsT && !dead(amsT) ? `<span>${icon("thermometer", "mini")}${num(amsT.state, 1)}°</span>` : ""}</span>
          </div>
          <div class="spools">${trays.join("")}${ext ? this._spool(ext, "Ext.") : ""}</div>
        </div>` : ""}
        <div class="pp-foot"><div class="facts">${info}</div><div class="pp-ctrl">${ctrl.join("")}</div></div>`;
    }

    /* ---------- Timeline (logbook do HA) ---------- */

    _tl() {
      if (!this._tlState) this._tlState = { hours: 24, cat: "all", area: "all", events: [], loading: false, limit: 300 };
      return this._tlState;
    }

    _isAdmin() {
      return !!(this._hass && this._hass.user && this._hass.user.is_admin);
    }

    _timelineSub(on) {
      const tl = this._tl();
      if (!on) {
        if (tl.unsub) Promise.resolve(tl.unsub).then((u) => typeof u === "function" && u()).catch(() => {});
        tl.unsub = null;
        tl.subHours = null;
        return;
      }
      if (tl.unsub && tl.subHours === tl.hours) return;
      this._timelineSub(false);
      const c = this._hass && this._hass.connection;
      if (!c) return;
      tl.events = [];
      tl.seen = new Set();
      tl.loading = true;
      tl.subHours = tl.hours;
      const start = new Date(Date.now() - tl.hours * 3600e3).toISOString();
      try {
        tl.unsub = c.subscribeMessage(
          (m) => {
            // Ao reconectar (app em segundo plano, Wi-Fi), o HA reenvia o histórico desde start_time:
            // sem esta chave os eventos apareciam repetidos.
            if (m && Array.isArray(m.events)) {
              for (const e of m.events) {
                const k = [e.when, e.entity_id, e.state, e.message, e.name, e.context_id].join("|");
                if (tl.seen.has(k)) continue;
                tl.seen.add(k);
                tl.events.push(e);
              }
            }
            if (Date.now() - (tl.trimAt || 0) > 60000) {
              tl.trimAt = Date.now();
              const cut = Date.now() / 1000 - tl.hours * 3600;
              if (tl.events.some((e) => e.when < cut - 300)) tl.events = tl.events.filter((e) => e.when >= cut);
            }
            tl.loading = false;
            this._schedule();
          },
          { type: "logbook/event_stream", start_time: start }
        );
        Promise.resolve(tl.unsub).catch(() => {
          tl.loading = false;
          tl.error = true;
          this._schedule();
        });
      } catch (_) {
        tl.loading = false;
      }
    }

    _printerIds() {
      if (this._printerSet && this._printerSetFor === this._hass.entities) return this._printerSet;
      const set = new Set(this._config.timeline && this._config.timeline.printer_entities);
      const prefixes = [];
      const scan = (tiles) => (tiles || []).forEach((t) => /^impressora/.test(t.type) && t.prefix && prefixes.push(t));
      scan(this._config.tiles);
      Object.values(this._config.areas || {}).forEach((a) => scan(a.tiles));
      const devs = new Set();
      prefixes.forEach((t) => {
        const e = this._hass.entities && this._hass.entities[`${t.prefix}print_status`];
        if (e && e.device_id) devs.add(e.device_id);
        if (t.power) set.add(t.power);
        if (t.light) set.add(t.light);
      });
      for (const [id, e] of Object.entries(this._hass.entities || {})) if (e.device_id && devs.has(e.device_id)) set.add(id);
      this._printerSet = set;
      this._printerSetFor = this._hass.entities;
      return set;
    }

    _tlCat(e) {
      const id = e.entity_id || "";
      if (!id) return null;
      const d = id.split(".")[0];
      const s = this._st(id);
      const dc = s && s.attributes.device_class;
      if (this._printerIds().has(id)) {
        if (d === "sensor") return /(print_status|current_stage)$/.test(id) ? "impressora" : null;
        if (["image", "update", "button", "number", "select", "text"].includes(d)) return null;
        return "impressora";
      }
      if (["sensor", "update", "button", "number", "select", "text", "image", "event", "input_text", "input_number", "input_datetime", "tts", "conversation", "sun", "weather", "zone", "device_tracker"].includes(d)) return null;
      const reg = this._hass.entities && this._hass.entities[id];
      if (reg && (reg.entity_category || reg.hidden)) return null;
      if (d === "light") return "luzes";
      if (d === "person") return "pessoas";
      if (["automation", "script", "scene"].includes(d)) return "automacoes";
      if (["camera", "lock", "alarm_control_panel", "siren"].includes(d) || (d === "binary_sensor" && SECURITY_DC.includes(dc))) return "seguranca";
      if (d === "switch") return "tomadas";
      if (["climate", "fan", "humidifier", "water_heater"].includes(d)) return "clima";
      if (d === "media_player") return "media";
      return "outros";
    }

    _tlText(e) {
      const id = e.entity_id || "";
      const d = id.split(".")[0];
      const v = e.state;
      const s = this._st(id);
      const dc = s && s.attributes.device_class;
      if (v === "unavailable") return "ficou indisponível";
      if (v === "unknown") return "sem dados";
      if (/print_status$/.test(id)) return `impressão: ${(PRINT[v] || v).toLowerCase()}`;
      if (/current_stage$/.test(id)) return stageText(v).toLowerCase();
      if (d === "automation") return v === "off" ? "foi desligada" : v === "on" && !e.message ? "foi ligada" : "foi executada";
      if (d === "script") return v === "on" ? "começou" : v === "off" ? "terminou" : "foi executado";
      if (d === "scene") return "foi ativada";
      if (d === "light") return v === "on" ? "acendeu" : v === "off" ? "apagou" : v;
      if (d === "person") {
        if (v === "home") return "chegou em casa";
        if (v === "not_home") return "saiu de casa";
        return `está em ${v}`;
      }
      if (d === "binary_sensor") {
        if (["door", "window", "garage_door", "opening"].includes(dc)) return v === "on" ? "abriu" : "fechou";
        if (["motion", "occupancy", "presence"].includes(dc)) return v === "on" ? "detectou movimento" : "sem movimento";
        if (dc === "problem") return v === "on" ? "tem um problema" : "sem problemas";
        return v === "on" ? "ativou" : "desativou";
      }
      if (d === "media_player") return { playing: "tocando", paused: "em pausa", idle: "parado", off: "desligou", on: "ligou", standby: "em espera", buffering: "carregando" }[v] || v;
      if (d === "lock") return v === "locked" ? "trancou" : v === "unlocked" ? "destrancou" : v;
      if (["switch", "fan", "input_boolean", "climate", "humidifier", "siren", "remote"].includes(d)) return v === "on" ? "ligou" : v === "off" ? "desligou" : v;
      if (d === "camera") return v === "recording" ? "gravando" : v === "streaming" ? "ao vivo" : v === "idle" ? "em repouso" : v;
      return v || e.message || "";
    }

    _tlWho(e) {
      const bits = [];
      if (e.context_user_id) {
        if (!this._tlUsers || this._tlUsersFor !== this._hass.states) {
          this._tlUsersFor = this._hass.states;
          this._tlUsers = {};
          for (const id of Object.keys(this._hass.states)) if (id.startsWith("person.")) this._tlUsers[this._st(id).attributes.user_id] = id;
        }
        const p = this._tlUsers[e.context_user_id];
        if (p) bits.push(`por ${this._name(p).split(/\s+/)[0]}`);
      }
      if (e.context_event_type === "automation_triggered" || e.context_domain === "automation")
        bits.push(`automação ${e.context_name || ""}`.trim());
      else if (e.context_domain === "script" && e.context_name) bits.push(`script ${e.context_name}`);
      return bits;
    }

    _renderTimeline() {
      const tl = this._tl();
      const areas = (this._hass.areas || {});
      const rows = [];
      const counts = {};
      // Um aparelho com várias entidades do mesmo nome (media_player + remote, Cast + DLNA…) muda tudo
      // ao mesmo tempo: mostra uma linha só quando nome e texto se repetem em até 15 s.
      const lastShown = new Map();
      for (const e of tl.events) {
        const cat = this._tlCat(e);
        if (!cat) continue;
        const dk = [e.name || this._name(e.entity_id), e.state, e.message].join("|");
        const prev = lastShown.get(dk);
        if (prev && prev.id !== e.entity_id && Math.abs(e.when - prev.when) <= 15) continue;
        lastShown.set(dk, { when: e.when, id: e.entity_id });
        const area = this._areaOf(e.entity_id);
        if (tl.area !== "all" && area !== tl.area) continue;
        counts[cat] = (counts[cat] || 0) + 1;
        if (tl.cat !== "all" && cat !== tl.cat) continue;
        rows.push([e, cat, area]);
      }
      rows.sort((a, b) => b[0].when - a[0].when);
      const total = Object.values(counts).reduce((a, b) => a + b, 0);

      const ranges = TL_RANGES.map(([h, l]) =>
        `<button class="pill ${tl.hours === h ? "on" : ""}" data-action="tl-range" data-v="${h}">${l}</button>`).join("");
      const cats = [`<button class="pill ${tl.cat === "all" ? "on" : ""}" data-action="tl-cat" data-v="all">Tudo <b>${total}</b></button>`]
        .concat(Object.entries(TL_CATS).filter(([k]) => counts[k] || tl.cat === k).map(([k, [l, ic]]) =>
          `<button class="pill c-${k} ${tl.cat === k ? "on" : ""}" data-action="tl-cat" data-v="${k}">${icon(ic, "mini")}${l} <b>${counts[k] || 0}</b></button>`))
        .join("");
      const areaPills = [`<button class="pill ${tl.area === "all" ? "on" : ""}" data-action="tl-area" data-v="all">Todos os cômodos</button>`]
        .concat(this._areas().map((a) => `<button class="pill ${tl.area === a.area_id ? "on" : ""}" data-action="tl-area" data-v="${esc(a.area_id)}">${esc(a.name)}</button>`))
        .join("");

      const today = new Date().toDateString();
      const yest = new Date(Date.now() - 864e5).toDateString();
      let lastDay = null;
      const list = rows.slice(0, tl.limit).map(([e, cat, area]) => {
        const dt = new Date(e.when * 1000);
        const ds = dt.toDateString();
        let head = "";
        if (ds !== lastDay) {
          lastDay = ds;
          const lbl = ds === today ? "Hoje" : ds === yest ? "Ontem" : dt.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
          head = `<div class="tl-day">${esc(lbl)}</div>`;
        }
        let name = e.name || (e.entity_id && this._name(e.entity_id)) || "";
        if (cat === "impressora" && e.entity_id && !/^(switch|light)\./.test(e.entity_id)) {
          // tira o nome técnico do dispositivo (ex.: "P1S_01P09C… Câmara" passa a "Impressora · Câmara")
          const reg = this._hass.entities && this._hass.entities[e.entity_id];
          const dev = reg && reg.device_id && this._hass.devices && this._hass.devices[reg.device_id];
          const dn = dev ? dev.name_by_user || dev.name : "";
          let rest = dn && name.startsWith(dn) ? name.slice(dn.length).trim() : name;
          if (/(print_status|current_stage)$/.test(e.entity_id)) rest = "";
          name = "Impressora" + (rest ? " · " + rest : "");
        }
        const meta = [area && areas[area] ? areas[area].name : null, ...this._tlWho(e)].filter(Boolean);
        return `${head}<button class="tl-row c-${cat}" ${e.entity_id ? `data-action="more-info" data-entity="${esc(e.entity_id)}"` : ""}>
          <span class="tl-time">${dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
          <span class="tl-dot">${icon(TL_CATS[cat][1], "mini")}</span>
          <span class="tl-txt"><b>${esc(name)}</b> <span>${esc(this._tlText(e))}</span>${meta.length ? `<span class="muted"><i class="tl-sep"> · </i>${esc(meta.join(" · "))}</span>` : ""}</span>
        </button>`;
      }).join("");

      const body = tl.loading
        ? `<p class="muted">Carregando o histórico…</p>`
        : tl.error
          ? `<p class="muted">Não foi possível ler o histórico do HA.</p>`
          : rows.length
            ? `<div class="tl-list">${list}</div>${rows.length > tl.limit ? `<button class="act" data-action="tl-more">Mostrar mais (${rows.length - tl.limit})</button>` : ""}`
            : `<p class="muted">Nada neste período.</p>`;

      return `<div class="tl">
        <div class="tile tl-filters">
          <div class="tl-frow"><span class="muted">Período</span><div class="pills">${ranges}</div></div>
          <div class="tl-frow"><span class="muted">Tipo</span><div class="pills">${cats}</div></div>
          <div class="tl-frow"><span class="muted">Cômodo</span><div class="pills">${areaPills}</div></div>
        </div>
        <div class="tile">${body}</div>
      </div>`;
    }

    /* ---------- ações ---------- */

    _tip(e) {
      // Dica ao passar o rato por cima de barras e linhas dos gráficos (data-tip).
      if (!this._app) return;
      let tip = this._root.querySelector(".tip");
      const el = e && e.target.closest && e.target.closest("[data-tip]");
      if (!el) { if (tip) tip.hidden = true; return; }
      if (!tip) { tip = document.createElement("div"); tip.className = "tip"; this._app.appendChild(tip); }
      tip.textContent = el.dataset.tip;
      tip.hidden = false;
      const r = el.getBoundingClientRect(), a = this._app.getBoundingClientRect();
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = r.left - a.left + r.width / 2 - tw / 2;
      x = Math.max(8, Math.min(x, a.width - tw - 8));
      let y = r.top - a.top - th - 8;
      if (y < 8) y = r.bottom - a.top + 8;
      tip.style.transform = `translate(${x}px, ${y}px)`;
    }

    _onClick(e) {
      const el = e.target.closest("[data-action]");
      if (!el || el.disabled) return;
      const id = el.dataset.entity;
      switch (el.dataset.action) {
        case "drawer":
          this._drawer(!this._drawerOpen);
          break;
        case "nav":
          this._drawer(false);
          this._view = el.dataset.view;
          this._saveView();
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
        case "en-dev":
          this._enDev = el.dataset.v;
          this._render();
          break;
        case "sp-to": {
          const x = this._mdSpot();
          this._spTo = el.dataset.v;
          if (x && x.media && x.a.source !== this._spTo) this._hass.callService("media_player", "select_source", { entity_id: x.s.entity_id, source: this._spTo });
          this._render();
          break;
        }
        case "sp-all":
          this._spAll = !this._spAll;
          this._render();
          break;
        case "sp-play":
          this._spPlay(el.dataset.v);
          break;
        case "md-pad":
          this._mdPad = this._mdPad === el.dataset.v ? null : el.dataset.v;
          this._render();
          break;
        case "te-room":
          this._teRoom = el.dataset.v;
          this._render();
          break;
        case "te-range":
          this._teRange = el.dataset.v;
          this._render();
          break;
        case "srv-range":
          this._srvRange = el.dataset.v;
          this._render();
          break;
        case "tl-range":
          this._tl().hours = parseInt(el.dataset.v, 10);
          this._tl().limit = 300;
          this._render();
          break;
        case "tl-cat":
          this._tl().cat = el.dataset.v;
          this._tl().limit = 300;
          this._render();
          break;
        case "tl-area":
          this._tl().area = el.dataset.v;
          this._tl().limit = 300;
          this._render();
          break;
        case "tl-more":
          this._tl().limit += 300;
          this._render();
          break;
        case "call": {
          const [dom, svc] = (el.dataset.service || "").split(".");
          let extra = {};
          try { extra = el.dataset.data ? JSON.parse(el.dataset.data) : {}; } catch (e) { extra = {}; }
          if (dom && svc) this._hass.callService(dom, svc, { ...(id ? { entity_id: id } : {}), ...extra });
          el.classList.add("flash");
          setTimeout(() => el.classList.remove("flash"), 600);
          break;
        }
        case "speedtest": {
          const s = this._st(id);
          if (!s) break;
          this._speedTesting = s.last_updated;
          this._hass.callService("homeassistant", "update_entity", { entity_id: id });
          this._render();
          break;
        }
        case "goto":
          this._drawer(false);
          this._navigate(el.dataset.path);
          break;
        case "notifications":
          this._drawer(false);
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
/* iPhone (WebKit): a ancoragem de rolagem corrige a posição quando cartões que mudam sozinhos (câmeras, tempo) se redesenham, e a página salta. */
:host, .app, .app * { overflow-anchor:none; }
* { box-sizing:border-box; }
button { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; text-align:left; }
button:disabled { cursor:default; }
ha-icon { --mdc-icon-size: 22px; display:inline-flex; width:var(--mdc-icon-size); height:var(--mdc-icon-size); flex:none; }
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
  --card: rgba(1,14,4,.72); --card-border: rgba(59,255,107,.5); --card-shadow: 0 0 14px rgba(59,255,107,.06) inset;
  --text:#5dff85; --muted:#36c95e; --accent:#3bff6b; --accent-text:#021a07; --on:#3bff6b;
  --soft: rgba(59,255,107,.08); --radius:3px; --radius-sm:2px;
  --font: "VT323", "Consolas", monospace; --font-head: var(--font); --fs:19px;
  --glow: 0 0 3px rgba(59,255,107,.35); --blur:none;
}
/* ---- tema Vault-Tec ---- */

/* camada de efeitos: fora da grelha em todos os temas, senão ocupa uma linha e estica as outras */
.fx { position:absolute; inset:0; pointer-events:none; }
.app[theme="pipboy"] * { text-shadow: var(--glow); }
.app[theme="pipboy"] .fx {
  pointer-events:none; position:absolute; inset:0; z-index:5;
  background:
    repeating-linear-gradient(to bottom, rgba(0,0,0,.12) 0 1px, transparent 1px 4px),
    radial-gradient(ellipse at center, transparent 70%, rgba(0,0,0,.35) 100%);
  animation: flicker 8s infinite steps(1);
}
@keyframes flicker { 0%,100%{opacity:1} 47%{opacity:.97} 48%{opacity:1} }
/* Pip-Boy: o VT323 é fino; os textos pequenos sobem de tamanho para se lerem. */
.app[theme="pipboy"] .small, .app[theme="pipboy"] .kpi-s, .app[theme="pipboy"] .kpi-l, .app[theme="pipboy"] .xl,
.app[theme="pipboy"] .gl span, .app[theme="pipboy"] .row-desc, .app[theme="pipboy"] .g-src,
.app[theme="pipboy"] .chip, .app[theme="pipboy"] .spool-col, .app[theme="pipboy"] .tl-time, .app[theme="pipboy"] .sub { font-size:max(1em, 15px); }
.app[theme="pipboy"] .nav-title { font-size:.85em; opacity:1; }
.app[theme="pipboy"] .muted { color:var(--muted); opacity:1; }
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
.mbar, .scrim { display:none; }
@keyframes casa-drawer-in { from { transform:translateX(-100%); } to { transform:none; } }
@keyframes casa-fade-in { from { opacity:0; } to { opacity:1; } }
.app[kiosk] { --casa-hh: 0px; }
.side-foot .nav-title { padding-top:6px; }
.side-foot .nav { padding:7px 10px; }
.badge { min-width:20px; height:20px; padding:0 6px; border-radius:99px; background:var(--accent); color:var(--accent-text); font-size:.75em; font-weight:700; display:inline-grid; place-items:center; }
.app[theme="pipboy"] .badge { border-radius:0; text-shadow:none; }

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
/* encaixe automático (_fit): 60 colunas finas, linhas sempre cheias; o conteúdo cresce para ocupar o bloco */
.grid.fit { grid-template-columns:repeat(60, minmax(0, 1fr)); column-gap:0; margin:0 calc(var(--gap) / -2); grid-auto-flow:row; }
.grid.fit > .tile { grid-column:span var(--fs, 60); margin:0 calc(var(--gap) / 2); }
.grid.fit-m { align-items:start; }
.app[theme] .grid.fit .tile :is(.favs, .lgrid, .gauges):not(.pp *) { grid-template-columns:repeat(var(--fc, 2), minmax(0, 1fr)); }
.app[theme] .grid.fit .t-clima .vd { grid-template-columns:repeat(var(--fc, 2), minmax(0, 1fr)); }
.app .fit :is(.favs, .t-clima .vd, .t-luzes .pills) > :last-child { grid-column:span var(--fl, 1); }
.fit:not(.fit-m) :is(.lgrid, .t-area_sensores .gauges) { align-content:space-evenly; }
.fit .t-luzes .pills { display:grid; grid-template-columns:repeat(var(--fc, 2), minmax(0, 1fr)); grid-auto-rows:minmax(34px, 1fr); max-height:200px; margin:auto 0; } .fit .t-luzes .pill { justify-content:center; }
.fit:not(.fit-m) :is(.favs, .lgrid, .t-area_sensores .gauges) { flex:1; }
.fit:not(.fit-m) .favs { grid-auto-rows:minmax(min-content, 1fr); max-height:calc(var(--fr, 1) * 190px); margin:auto 0; }
.fit:not(.fit-m) .t-clima .vd { flex:1; align-content:space-evenly; }
.fit:not(.fit-m) .t-luzes .pills { flex:1; align-content:space-evenly; }
.fit:not(.fit-m) :is(.t-tomadas, .t-clima) .rows { flex:1; justify-content:space-evenly; }
.fit:not(.fit-m) :is(.t-impressora, .t-purificador, .t-impressora_painel, .t-tempo, .t-internet) { justify-content:space-between; }
.app .fit .t-cameras .embed.cams { grid-template-columns:repeat(var(--cols, 1), minmax(0, 1fr)); }
.fit:not(.fit-m) .t-cameras .embed { flex:1; align-content:center; }
.fit .t-controle .ctl-row { flex:1; }
.app .fit .pp .gauges { grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); }
.tile.bare { padding:0; overflow:hidden; }
/* cartões do HA embutidos */
.embed {
  --ha-card-background: transparent; --card-background-color: transparent; --ha-card-border-width: 0;
  --ha-card-box-shadow: none; --ha-card-border-radius: var(--radius-sm);
  --primary-text-color: var(--text); --secondary-text-color: var(--muted); --grid-card-gap: 10px;
  --primary-color: var(--accent); --state-icon-color: var(--muted); --divider-color: var(--card-border);
  /* vacuum-card */
  --vc-background: transparent; --vc-primary-text-color: var(--text); --vc-secondary-text-color: var(--muted);
  --vc-icon-color: var(--muted); --vc-toolbar-background: var(--soft); --vc-toolbar-text-color: var(--text);
  --vc-toolbar-icon-color: var(--accent); --vc-divider-color: var(--card-border); --vc-spacing: 10px;
  min-width:0;
}
.embed.cams { display:grid; grid-template-columns: repeat(var(--cols, 1), minmax(0, 1fr)); gap:10px; }
.slot { position:relative; min-width:0; }
.cams .slot { border-radius:var(--radius-sm); overflow:hidden; }

.t-robo .embed .slot { border-radius:var(--radius-sm); overflow:hidden; }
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
/* painel da impressora */
.pp { display:grid; grid-template-columns: minmax(140px, 220px) 1fr; gap:18px; align-items:start; }
.pp-cover { position:relative; aspect-ratio:1; border-radius:var(--radius-sm); background:var(--soft); overflow:hidden; display:grid; place-items:center; }
.pp-cover img { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; z-index:1; }
.pp-ph { --mdc-icon-size:48px; opacity:.35; }
.pp-main { display:flex; flex-direction:column; gap:10px; min-width:0; }
.pp-task { font-family:var(--font-head); font-size:1.3em; font-weight:600; word-break:break-word; }
.bar.big { height:12px; }
.bar.thin { height:6px; }
.gauges { display:grid; grid-template-columns: 1fr 1fr; gap:12px; }
.gauge { display:flex; flex-direction:column; gap:6px; }
.gauge-top { display:flex; align-items:baseline; gap:6px; }
.gauge-top b { margin-left:auto; font-family:var(--font-head); }
.ams { display:flex; flex-direction:column; gap:10px; padding-top:12px; border-top:1px solid var(--card-border); }
.ams-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
.spools { display:grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap:10px; }
.spool { display:flex; flex-direction:column; align-items:center; gap:3px; padding:12px 8px; border-radius:var(--radius-sm); background:var(--soft); text-align:center; position:relative; }
.spool.active { box-shadow: inset 0 0 0 2px var(--accent); }
.spool.empty { opacity:.5; }
.spool-ico { width:52px; height:52px; }
.spool-rim { fill:var(--soft); stroke:var(--muted); stroke-width:1.5; }
.spool-hub { fill:var(--card); stroke:var(--muted); stroke-width:1.5; }
.app[theme="moderno"] .spool-hub { fill:#1b1f33; }
.spool-slot { position:absolute; top:6px; left:8px; font-size:.75em; color:var(--muted); }
.spool-mat { font-weight:600; font-size:.88em; line-height:1.2; }
.spool-col { font-size:.78em; }
.spool .chip { margin-top:4px; }
.pp-foot { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding-top:10px; border-top:1px solid var(--card-border); }
.pp-ctrl { display:flex; gap:16px; flex-wrap:wrap; }
.pp-fans { display:grid; grid-template-columns:repeat(auto-fill, minmax(124px, 1fr)); }
.pp-fans > span, .pp .gauge-top > * { white-space:nowrap; }
.pp .gauge-top { flex-wrap:nowrap; font-variant-numeric:tabular-nums; }
.pp .gauge-top .muted { font-size:.85em; }
.app[theme="pipboy"] .pp-cover img, .app[theme="pipboy"] .spool-ico { filter: grayscale(100%) brightness(.9) contrast(1.2) sepia(70%) hue-rotate(58deg) saturate(170%); }
.app[theme="pipboy"] .pp-cover { border:1px solid #00ee00; box-shadow:0 0 15px rgba(0,238,0,.3); }

@container (max-width: 620px) { .pp { grid-template-columns: 1fr; } .app[theme="pipboy"] .pp .gauges { grid-template-columns:1fr; } .pp-cover { max-width:240px; } }

/* timeline */
.tl { display:flex; flex-direction:column; gap:var(--gap); }
.tl-filters { gap:10px; }
.tl-frow { display:grid; grid-template-columns: 70px 1fr; gap:10px; align-items:center; }
.tl-frow > .muted { font-size:.85em; }
.tl-list { display:flex; flex-direction:column; }
.tl-day { font-family:var(--font-head); font-weight:600; padding:14px 0 6px; color:var(--muted); text-transform:capitalize; }
.tl-day:first-child { padding-top:0; }
.tl-row { display:grid; grid-template-columns: 52px 30px 1fr; gap:10px; align-items:center; padding:7px 6px; border-radius:var(--radius-sm); position:relative; width:100%; }
.tl-row:hover { background:var(--soft); }
.tl-row::before { content:""; position:absolute; left:calc(6px + 52px + 10px + 14px); top:0; bottom:0; width:2px; background:var(--soft); z-index:0; }
.tl-time { font-variant-numeric:tabular-nums; color:var(--muted); font-size:.9em; }
.tl-dot { width:30px; height:30px; border-radius:50%; display:grid; place-items:center; background:var(--card); box-shadow: inset 0 0 0 2px var(--cc, var(--muted)); color:var(--cc, var(--muted)); z-index:1; }
.tl-dot ha-icon.mini { margin:0; }
.tl-txt { min-width:0; line-height:1.35; overflow-wrap:anywhere; }
.c-luzes { --cc:#f5a524; } .c-pessoas { --cc:#4cc38a; } .c-seguranca { --cc:#e5484d; } .c-impressora { --cc:#8e7cff; }
.c-tomadas { --cc:#3fb6e0; } .c-clima { --cc:#5ad1c0; } .c-media { --cc:#e86fb4; } .c-automacoes { --cc:#a0a7bd; } .c-outros { --cc:#6b7280; }
.pill.c-luzes.on, .pill.c-pessoas.on, .pill.c-seguranca.on, .pill.c-impressora.on, .pill.c-tomadas.on, .pill.c-clima.on, .pill.c-media.on, .pill.c-automacoes.on, .pill.c-outros.on { box-shadow: inset 0 0 0 1px var(--cc); color:var(--cc); }
.tl-filters .pill.on { box-shadow: inset 0 0 0 1px var(--accent); }
.app[theme="pipboy"] .tl-row, .app[theme="pipboy"] .tl-row * { --cc: var(--accent); }
.app[theme="pipboy"] .tl-dot { border-radius:0; }

.tl-sep { font-style:normal; white-space:pre; }
@container (min-width: 1000px) {
  .tl { display:grid; grid-template-columns:minmax(250px, 300px) minmax(0, 1fr); align-items:start; }
  .app .tl-filters { position:sticky; top:0; gap:18px; padding-top:24px; } .tl-frow { grid-template-columns:1fr; }
  .tl-txt { display:grid; grid-template-columns:minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1fr); gap:16px; } .tl-sep { display:none; }
}
@container (max-width: 557px) { .tl-frow { grid-template-columns: 1fr; } .tl-row { grid-template-columns: 44px 26px 1fr; } }

/* internet */
.chip.bad { background:#e5484d; color:#fff; }
.net-hero { display:grid; grid-template-columns:auto 1fr auto; align-items:center; gap:14px; }
.net-dot { position:relative; width:18px; height:18px; display:grid; place-items:center; }
.net-dot i { width:10px; height:10px; border-radius:50%; background:var(--muted); position:relative; z-index:1; }
.net-dot::after { content:""; position:absolute; inset:0; border-radius:50%; background:var(--muted); opacity:.35; animation: pulse 2s ease-out infinite; }
.net-dot.good i, .net-dot.good::after { background:#4cc38a; }
.net-dot.warn i, .net-dot.warn::after { background:#f5a524; }
.net-dot.bad i, .net-dot.bad::after { background:#e5484d; }
@keyframes pulse { 0% { transform:scale(.6); opacity:.5; } 100% { transform:scale(1.8); opacity:0; } }
@media (prefers-reduced-motion: reduce) { .net-dot::after { animation:none; } }
.net-q { display:flex; flex-direction:column; min-width:0; }
.net-q b { font-family:var(--font-head); font-size:1.1em; }
.net-lat { display:flex; align-items:baseline; gap:3px; }
.net-lat small { color:var(--muted); font-size:.75em; line-height:1.1; }
.spark-box { display:flex; flex-direction:column; gap:4px; width:100%; }
.spark { width:100%; height:56px; display:block; }
.spark-line { fill:none; stroke:var(--accent); stroke-width:2; vector-effect:non-scaling-stroke; stroke-linejoin:round; }
.spark-fill { fill:var(--accent); opacity:.12; }
.speed-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.speed-box { display:flex; flex-direction:column; gap:6px; padding:12px; border-radius:var(--radius-sm); background:var(--soft); }
.speed-lbl { font-size:.82em; color:var(--muted); display:flex; align-items:center; }
.speed-val { font-family:var(--font-head); font-size:1.6em; font-weight:600; line-height:1; }
.speed-val small { font-size:.45em; font-weight:500; color:var(--muted); margin-left:4px; }
.net-foot { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.act.sm { padding:6px 11px; font-size:.85em; }
.act.busy ha-icon { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.small { font-size:.82em; }
.wifi { display:flex; flex-direction:column; gap:6px; }
.wifi-list { display:flex; flex-wrap:wrap; gap:6px; }
.wifi-dev { padding:5px 10px; border-radius:99px; background:var(--soft); font-size:.85em; opacity:.55; }
.wifi-dev.on { opacity:1; box-shadow: inset 0 0 0 1px var(--on); }
.app[theme="pipboy"] .wifi-dev, .app[theme="pipboy"] .chip.bad, .app[theme="pipboy"] .speed-box { border-radius:0; }
.app[theme="pipboy"] .net-dot i, .app[theme="pipboy"] .net-dot::after { background:var(--accent) !important; border-radius:0; }
.app[theme="pipboy"] .speed-box { border:1px solid var(--card-border); }

/* família na barra lateral */
.nav.fam { padding:5px 10px; }
.fam-st { font-size:.75em; }
.fam-st.home { color:var(--on); opacity:1; }

.row.srow { display:grid; grid-template-columns:auto 1fr auto; align-items:center; gap:10px; text-align:left; }
.row-ico { --mdc-icon-size:20px; color:var(--muted); }
.row-txt { display:flex; flex-direction:column; min-width:0; }
.row-desc { font-size:.78em; line-height:1.3; }

/* internet: página */
.head-r { display:inline-flex; align-items:center; gap:6px; }
.more-btn { display:grid; place-items:center; width:28px; height:28px; border-radius:50%; background:var(--soft); color:var(--text); }
.more-btn ha-icon { --mdc-icon-size:18px; }
.net-hero[role="button"] { cursor:pointer; }
.nav-meta.bad { color:#e5484d; opacity:1; }
.ln-plot { height:200px; }
.ln-svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
.ln { fill:none; stroke:var(--c0); stroke-width:2; vector-effect:non-scaling-stroke; stroke-linejoin:round; stroke-linecap:round; }
/* temperaturas: infográfico */
.app { --water:#338ced; --good:#4cc38a; }
.app[theme="pipboy"] { --water:#3bff6b; --good:#3bff6b; }

.hs { position:relative; overflow:hidden; border-radius:var(--radius-sm); color:#fff; isolation:isolate; min-height:400px; flex:1; display:flex; flex-direction:column; --slab:#d9d3c6; --slab2:#a9a294; }
.hs.dia { background:linear-gradient(#2f6fb4, #a9cdea 190px); } .hs.noite { background:linear-gradient(#070c22, #26345f 190px); }
.app[theme="pipboy"] .hs { background:repeating-linear-gradient(0deg, rgba(59,255,107,.05) 0 1px, transparent 1px 4px), #021a07; color:var(--text); border:1px solid var(--card-border); --slab:#0f5f28; --slab2:#0a3a14; }
.hs-stars i { position:absolute; width:2px; height:2px; border-radius:50%; background:#fff; opacity:.75; } .app[theme="pipboy"] .hs-stars i { background:var(--accent); }
.hs-rain { position:absolute; inset:0; z-index:-1; opacity:.5; background:repeating-linear-gradient(105deg, transparent 0 16px, rgba(255,255,255,.55) 16px 17px, transparent 17px 31px); -webkit-mask-image:repeating-linear-gradient(#000 0 12px, transparent 12px 26px); mask-image:repeating-linear-gradient(#000 0 12px, transparent 12px 26px); }
.hs-sky { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:14px 26px 16px; line-height:1.2; text-shadow:0 1px 3px rgba(0,0,0,.35); } .hs-sky span { display:block; font-size:.9em; }
.hs-out { display:flex; align-items:center; gap:14px; min-width:0; } .hs-out ha-icon { --mdc-icon-size:54px; flex:none; }
.hs-sky b { display:block; font-family:var(--font-head); font-size:2.3em; font-weight:600; line-height:1.1; } .hs-avg { text-align:right; flex:none; }
.hs-house { position:relative; flex:1; display:flex; flex-direction:column; gap:9px; margin:0 26px; padding:0 9px 9px; background:linear-gradient(90deg, var(--slab2), var(--slab) 9px calc(100% - 9px), var(--slab2)); }
.hs-house::before { content:""; flex:none; height:13px; margin:0 -23px -1px; background:linear-gradient(var(--slab), var(--slab2)); box-shadow:0 5px 8px rgba(0,0,0,.35); z-index:1; }
.hs-floor { flex:1; display:grid; grid-template-columns:repeat(var(--n), minmax(0, 1fr)); gap:7px; }
.hs-room { position:relative; overflow:hidden; min-height:136px; padding:9px 11px 13px; display:flex; flex-direction:column; align-items:flex-start; text-align:left; min-width:0; color:#fff; background:color-mix(in srgb, var(--tc, #596069) 60%, #20242c); isolation:isolate; box-shadow:inset 0 0 0 1px rgba(0,0,0,.35); text-shadow:0 1px 3px rgba(0,0,0,.85), 0 0 12px rgba(0,0,0,.5); }
.hs-img { position:absolute; inset:0; z-index:-2; background:50% 100%/cover no-repeat; transition:transform .5s; } .hs-room.flip .hs-img { transform:scaleX(-1); }
.hs-sh { position:absolute; inset:0; z-index:-1; background:radial-gradient(ellipse 190px 130px at 0 0, rgba(8,10,14,.82), rgba(8,10,14,.6) 45%, transparent); } .hs-room.flip { align-items:flex-end; text-align:right; } .hs-room.flip .hs-sh { transform:scaleX(-1); }
.hs-room:hover .hs-img { transform:scale(1.04); } .hs-room.flip:hover .hs-img { transform:scale(-1.04, 1.04); }
.hs-room::before { content:""; position:absolute; inset:0; z-index:-1; background:var(--tc, transparent); mix-blend-mode:color; opacity:.22; } /* cor da temperatura sobre o ambiente */
.hs-room::after { content:""; position:absolute; left:0; right:0; bottom:0; height:6px; background:var(--tc, transparent); }
.hs-room.off .hs-img { filter:grayscale(.85) brightness(.8); } .hs-room.off.lit .hs-img { filter:grayscale(.55); }
.hs.noite .hs-room:not(.lit) .hs-img { filter:brightness(.55) saturate(.8); } .hs.noite .hs-room.off:not(.lit) .hs-img { filter:brightness(.55) grayscale(.85); }
.app[theme="pipboy"] .hs-img { filter:grayscale(1) contrast(1.15) !important; } .app[theme="pipboy"] .hs-room:not(.lit) .hs-img { filter:grayscale(1) brightness(.6) !important; } .app[theme="pipboy"] .hs-room::before { background:#3bff6b; mix-blend-mode:multiply; opacity:.92; } .app[theme="pipboy"] .hs-room { color:#d8ffe0; }
.hs-name { font-size:.92em; font-weight:600; line-height:1.15; } .hs-t { font-family:var(--font-head); font-size:2em; font-weight:600; line-height:1.15; } .hs-no { font-size:.8em; opacity:.85; margin-top:2px; }
.hs-h { font-size:.9em; display:inline-flex; align-items:center; }
.hs-ground { flex:none; height:14px; background:linear-gradient(#4d5a45, #333d2f); } .hs.noite .hs-ground { background:#161c22; } .app[theme="pipboy"] .hs-ground { background:#0f5f28; }
.te-scale { display:flex; align-items:center; gap:10px; font-size:.78em; color:var(--muted); } .te-scale i { flex:1; height:8px; border-radius:99px; }
.ins { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:12px; }
.in { --ic:var(--accent); position:relative; overflow:hidden; display:flex; flex-direction:column; gap:3px; padding:16px; border-radius:var(--radius-sm); background:var(--soft); }
.in.bad { --ic:#e5484d; } .in.warn { --ic:#f5a524; } .in.ok { --ic:var(--good); }
.app[theme="pipboy"] .in { --ic:var(--accent); border:1px solid var(--card-border); }
.in-i { width:44px; height:44px; border-radius:50%; display:grid; place-items:center; background:color-mix(in srgb, var(--ic) 22%, transparent); color:var(--ic); margin-bottom:6px; } .in-i ha-icon { --mdc-icon-size:26px; }

.in b { font-family:var(--font-head); font-size:1.9em; font-weight:600; line-height:1.05; } .in-t { line-height:1.3; }
.rm { display:flex; align-items:center; gap:10px; justify-content:space-between; }
.thermo { flex:none; } .thermo text { font-size:10px; fill:var(--muted); font-family:var(--font); }
.th-tube { fill:color-mix(in srgb, var(--text) 14%, var(--tip-bg, #171b2e)); } .app[theme="pipboy"] .th-tube { fill:#0a3a14; }
.th-tick { stroke:var(--muted); stroke-width:1; } .th-mm { fill:none; stroke:var(--text); stroke-width:1.5; } .th-ok { fill:var(--good); }
.rm-c { display:flex; flex-direction:column; gap:6px; flex:1; min-width:0; } .rm-h { display:flex; flex-direction:column; align-items:center; gap:3px; } .rm-h b { font-family:var(--font-head); font-size:1.15em; }
.drop { display:block; } .drop-bg { fill:color-mix(in srgb, var(--water) 16%, transparent); } .drop-fill { fill:var(--water); } .drop-line { fill:none; stroke:var(--water); stroke-width:1.5; }
.cz { position:relative; height:300px; margin:0 0 20px 34px; border-radius:var(--radius-sm); background:var(--soft); }
.cz svg { position:absolute; inset:0; width:100%; height:100%; } .cz polyline { fill:none; stroke:var(--c); stroke-width:2; opacity:.55; vector-effect:non-scaling-stroke; stroke-linejoin:round; stroke-linecap:round; }
.cz-ok { position:absolute; border-radius:14px; border:2px solid var(--good); background:color-mix(in srgb, var(--good) 18%, transparent); display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; font-size:.86em; line-height:1.3; overflow:hidden; } .cz-ok ha-icon { --mdc-icon-size:34px; color:var(--good); } .cz-ok span { font-size:.88em; color:var(--muted); }
.app[theme="pipboy"] .cz-ok { border-radius:0; }
.cz-q { position:absolute; font-size:.76em; color:var(--muted); }
.cz-dot { position:absolute; width:0; height:0; } .cz-dot i { position:absolute; left:-15px; top:-15px; width:30px; height:30px; border-radius:50%; background:var(--c); color:#10182b; display:grid; place-items:center; box-shadow:0 0 0 3px var(--tip-bg, #171b2e); } .cz-dot i ha-icon { --mdc-icon-size:18px; }
.app[theme="pipboy"] .cz-dot i { box-shadow:0 0 0 3px #021a07; }
.cz-dot span { position:absolute; left:21px; top:-9px; white-space:nowrap; font-size:.84em; font-weight:600; line-height:18px; padding:0 5px; border-radius:6px; background:color-mix(in srgb, var(--tip-bg, #171b2e) 78%, transparent); } .app[theme="pipboy"] .cz-dot span { background:#021a07; } .cz-dot.l span { left:auto; right:21px; } .cz-dot.u span { left:0; top:-41px; transform:translateX(-50%); }
.cz-x { position:absolute; top:100%; transform:translateX(-50%); margin-top:4px; font-size:.7em; color:var(--muted); } .cz-y { position:absolute; right:100%; transform:translateY(50%); margin-right:6px; font-size:.7em; color:var(--muted); }
.um { display:flex; flex-direction:column; gap:6px; } .um-n { font-size:.84em; margin-top:6px; } .um-r { display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); justify-items:center; } .um-r.hd { font-size:.72em; color:var(--muted); }
.um-d { display:flex; flex-direction:column; align-items:center; gap:2px; } .um-d small { font-size:.76em; } .um-d.none { opacity:.35; }
.yr { display:grid; grid-template-columns:minmax(0, 1.15fr) minmax(0, 1fr); gap:28px; align-items:center; } .yr > svg { width:100%; max-width:470px; margin:auto; display:block; }
.yr-b path { stroke-width:2.3; stroke-linecap:round; } .yr-b path:hover { stroke-width:5; } .yr-g { fill:none; stroke:var(--card-border); stroke-width:.7; }
.yr text { font-family:var(--font); fill:var(--muted); text-anchor:middle; } .yr-gt { font-size:8.5px; paint-order:stroke; stroke:var(--tip-bg, #171b2e); stroke-width:3px; } .app[theme="pipboy"] .yr-gt { stroke:#021a07; }
.yr-m { font-size:13px; } .yr .yr-c { font-family:var(--font-head); font-size:30px; font-weight:600; fill:var(--text); } .yr .yr-s { font-size:9.5px; } .yr-now { stroke:var(--text); stroke-width:1.5; }
.yr-r { display:flex; flex-direction:column; gap:16px; } .yr-f { display:flex; align-items:center; gap:14px; } .yr-f div { display:flex; flex-direction:column; } .yr-f b { font-family:var(--font-head); font-size:1.8em; font-weight:600; line-height:1.1; }
.yr-i { width:48px; height:48px; border-radius:50%; display:grid; place-items:center; flex:none; } .yr-i ha-icon { --mdc-icon-size:26px; }
.yr-d { display:flex; flex-direction:column; gap:6px; } .yr-bar { display:flex; gap:2px; height:20px; } .yr-bar i { border-radius:4px; } .yr-l { display:flex; justify-content:space-between; gap:8px; font-size:.84em; }
.t-te_ano .tile-head { flex-wrap:wrap; gap:8px; }
@container (max-width: 700px) { .yr { grid-template-columns:minmax(0, 1fr); } }
@container (max-width: 557px) { .hs-sky { padding:12px 12px 14px; } .hs-sky b { font-size:1.8em; } .hs-out { gap:9px; } .hs-out ha-icon { --mdc-icon-size:38px; } .hs-house { margin:0 8px; padding:0 5px 5px; gap:6px; } .hs-house::before { margin:0 -13px -1px; } .hs-floor { gap:4px; } .hs-room { padding:7px 7px 11px; min-height:150px; } .hs-t { font-size:1.5em; } .hs-name { font-size:.78em; } .hs-h { font-size:.8em; } .cz { height:280px; } .cz-ok span { display:none; } .ins { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; } .in { padding:12px; } .in b { font-size:1.6em; } .in-i { width:36px; height:36px; } .in-i ha-icon { --mdc-icon-size:21px; } }
.te-s { display:flex; flex-direction:column; gap:12px; }
.te-s .chart { padding-bottom:18px; }
.te-s .ln { stroke:var(--c); }
.avg.guide { border-top:1px solid var(--text); }
.te-s .out { --c:var(--muted); }
.te-s .ln.out { stroke-dasharray:3 5; }
.te-s .swatch.out { height:0; width:14px; background:none; border-top:2px dashed var(--muted); border-radius:0; box-shadow:none; }
.t-te_temp .tile-head, .t-te_umid .tile-head { flex-wrap:wrap; gap:8px; }
.app[theme="pipboy"] .ln.s1 { stroke-dasharray:9 4; }
.app[theme="pipboy"] .ln.s2 { stroke-dasharray:14 4 2 4; }

.ln-band { fill:var(--c0); opacity:.18; }
.col.hit:hover { background:var(--soft); }
.t-net_latencia .chart, .t-net_semana .chart { padding-bottom:18px; }
.outs { display:flex; flex-direction:column; gap:6px; }
.out { display:flex; justify-content:space-between; gap:8px; font-size:.88em; }
.out span { display:inline-flex; align-items:center; gap:6px; }
.ok-state { display:flex; align-items:center; gap:12px; }
.ok-state > ha-icon { --mdc-icon-size:36px; color:#4cc38a; }
.app[theme="pipboy"] .ok-state > ha-icon { color:var(--accent); }

.sp-head, .sp-row { display:grid; grid-template-columns:minmax(90px, auto) 1fr 44px 54px; align-items:center; gap:10px; }
.sp-list { display:flex; flex-direction:column; gap:8px; }
.sp-row b { text-align:right; font-family:var(--font-head); }
.sp-row .bar i { background:var(--c0); }
.app[theme="pipboy"] .more-btn { border-radius:0; border:1px solid var(--card-border); }

/* indicadores de sensores */
.gauges { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
.gauge { gap:4px; }
.g-track { fill:none; stroke:var(--card-border); stroke-width:5; }
.g-fill { fill:none; stroke:var(--accent); stroke-width:5; stroke-linecap:round; }
.gauge.ok .g-fill { stroke:#4cc38a; }
.gauge.mid .g-fill { stroke:#f5a524; }
.gauge.warn .g-fill { stroke:#e5484d; }
.gauge.cold .g-fill { stroke:#338ced; }
.g-ico { display:grid; place-items:center; width:40px; height:40px; border-radius:50%; background:var(--card-border); color:var(--text); }
.g-ico ha-icon { --mdc-icon-size:22px; display:block; }
.gauge.ok .g-ico { color:#4cc38a; }
.gauge.mid .g-ico { color:#f5a524; }
.gauge.warn .g-ico { color:#e5484d; }
.gauge.cold .g-ico { color:#338ced; }
.app[theme="pipboy"] .g-ico { border-radius:0; color:var(--accent) !important; background:transparent; border:1px solid var(--card-border); }

.g-val { font-family:var(--font-head); font-size:1.35em; font-weight:600; line-height:1.1; margin-top:2px; }
.g-val small { font-size:.55em; color:var(--muted); margin-left:2px; font-weight:500; }
.g-src { font-size:.74em; line-height:1.25; }
.g-note { margin-top:2px; }
.gauge.ok .g-note { color:#4cc38a; }
.gauge.mid .g-note { color:#f5a524; }
.gauge.warn .g-note { color:#e5484d; }
.g-title { margin-top:4px; }
.app[theme="pipboy"] .gauge .g-fill { stroke:var(--accent) !important; stroke-linecap:butt; }
.app[theme="pipboy"] .gauge .g-note { color:var(--accent) !important; }

/* aspirador */
.robo-btns { display:flex; gap:8px; flex-wrap:wrap; }
.act.sel { box-shadow: inset 0 0 0 1.5px var(--accent); color:var(--accent); }
.act.sel:hover { color:var(--accent-text); }
.ctl-row { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.ctl-row .stat { flex:1 1 140px; }
.dpad { display:grid; grid-template-columns:repeat(3,64px); grid-template-rows:repeat(3,56px); gap:6px; margin:0 auto; }
.dpad .act { align-self:stretch; flex-direction:column; justify-content:center; gap:0; padding:4px; line-height:1.1; }
.dpad .act small { font-size:.7em; }
.dpad .dp-on { grid-area:1/2; } .dpad .dp-prev { grid-area:2/1; } .dpad .dp-next { grid-area:2/3; } .dpad .dp-off { grid-area:3/2; }
.dpad .dp-mid { grid-area:2/2; display:flex; align-items:center; justify-content:center; border-radius:50%; background:var(--soft); opacity:.8; }
.pur-top { display:flex; align-items:center; justify-content:space-between; gap:10px; }
.pur-pw { align-self:center; }
.pur-lv { display:flex; align-items:center; gap:8px; }
.q-ok { color:#30a46c; } .q-mid { color:#f5a524; } .q-bad { color:#e5484d; }
.app[theme="pipboy"] .q-ok, .app[theme="pipboy"] .q-mid { color:var(--text); }
.robo-off { display:flex; align-items:center; gap:12px; }
.robo-off > ha-icon { --mdc-icon-size:34px; color:var(--muted); }
.robo-off.warn > ha-icon { color:#e5484d; }
.robo-off.mid > ha-icon { color:#f5a524; }
.app[theme="pipboy"] .robo-off > ha-icon { color:var(--accent) !important; }

/* energia */
.app[theme="moderno"] { --c0:#f5a524; --c1:#338ced; --c2:#00a888; --c3:#e24d8b; }
.app[theme="pipboy"] { --c0:#3bff6b; --c1:#1f9a43; --c2:#9dffb4; --c3:#0f5f28; }

.s0 { --c:var(--c0); } .s1 { --c:var(--c1); } .s2 { --c:var(--c2); } .s3 { --c:var(--c3); }
.app[theme="pipboy"] .seg.s1, .app[theme="pipboy"] .swatch.s1, .app[theme="pipboy"] .bar i.s1 { background-image:repeating-linear-gradient(45deg, transparent 0 3px, rgba(0,0,0,.45) 3px 5px); }
.tip { position:absolute; left:0; top:0; z-index:20; pointer-events:none; white-space:pre; font-size:.8em; line-height:1.45; padding:8px 10px; border-radius:10px; background:var(--tip-bg, #171b2e); color:var(--text); border:1px solid var(--card-border); box-shadow:0 8px 24px rgba(0,0,0,.35); }
.app[theme="pipboy"] .tip { border-radius:0; background:#021a07; }

.kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; }
.kpi { display:flex; flex-direction:column; gap:4px; padding:12px; border-radius:var(--radius-sm); background:var(--soft); min-width:0; }
.kpi-l { font-size:.8em; color:var(--muted); }
.kpi-v { font-family:var(--font-head); font-size:1.7em; font-weight:600; line-height:1; }
.kpi-v small { font-size:.45em; font-weight:500; color:var(--muted); margin-left:4px; }
.kpi-s { font-size:.76em; line-height:1.3; }
.en-cmp { font-size:.85em; }
.delta { display:inline-flex; align-items:center; gap:2px; color:var(--muted); }
.delta.up b, .delta.down b { color:var(--text); }
.en-legend { display:flex; flex-wrap:wrap; gap:14px; font-size:.82em; color:var(--muted); }
.en-legend span { display:inline-flex; align-items:center; gap:6px; }
.swatch { width:10px; height:10px; border-radius:3px; background:var(--c); display:inline-block; flex:none; }
.chart { width:100%; }
.plot { position:relative; height:190px; margin-left:34px; border-bottom:1px solid var(--card-border); }
.plot.short { height:150px; }
.plot.tiny { height:56px; margin-left:0; }
.gl { position:absolute; left:0; right:0; border-top:1px dashed var(--card-border); opacity:.8; }
.gl span { position:absolute; right:100%; margin-right:6px; transform:translateY(-50%); font-size:.7em; color:var(--muted); white-space:nowrap; }
.avg { position:absolute; left:0; right:0; border-top:2px dashed var(--text); opacity:.55; z-index:2; pointer-events:none; }
.avg span { position:absolute; right:0; bottom:3px; font-size:.72em; color:var(--text); background:var(--tip-bg, #171b2e); padding:0 4px; border-radius:4px; }
.cols { position:absolute; inset:0; display:flex; align-items:stretch; gap:2px; }
.col { flex:1; position:relative; display:flex; flex-direction:column; justify-content:flex-end; min-width:0; cursor:default; }
.col:hover .stack { filter:brightness(1.2); }
.col:hover { background:var(--soft); }
.stack { display:flex; flex-direction:column; justify-content:flex-end; gap:2px; height:100%; }
.seg { display:block; flex:0 0 auto; background:var(--c); min-height:2px; }
.stack .seg:first-child { border-radius:4px 4px 0 0; }
.col.today .seg { opacity:.65; }
.xl { position:absolute; top:100%; left:50%; transform:translateX(-50%); margin-top:4px; font-size:.68em; color:var(--muted); white-space:nowrap; }
.t-en_diario .chart, .t-en_mensal .chart { padding-bottom:18px; }
.plot.months { height:200px; }
.plot.months .cols { gap:14px; padding:0 6px; }
.plot.months .col { max-width:90px; margin:0 auto; width:100%; }
.vl { position:absolute; left:50%; transform:translateX(-50%); bottom:calc(var(--h, 0) + 4px); font-size:.72em; color:var(--text); white-space:nowrap; font-weight:600; }
.ghost { position:absolute; left:0; right:0; bottom:0; border:2px dashed var(--muted); border-bottom:none; border-radius:4px 4px 0 0; pointer-events:none; }
.shares { display:flex; flex-direction:column; gap:14px; }
.share { display:flex; flex-direction:column; gap:5px; }
.share-h { display:flex; justify-content:space-between; align-items:center; }
.share-h span { display:inline-flex; align-items:center; gap:7px; }
.share .bar i { background:var(--c); }
.en-mini { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; }
.en-mini div { display:flex; flex-direction:column; gap:2px; }
.en-mini b { font-family:var(--font-head); font-weight:600; }
.app[theme="pipboy"] .kpi, .app[theme="pipboy"] .swatch, .app[theme="pipboy"] .stack .seg:first-child { border-radius:0; }
.app[theme="pipboy"] .kpi { border:1px solid var(--card-border); }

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
/* Mídia */
.md-g { display:flex; flex-wrap:wrap; gap:12px; } .md-p { flex:1 1 270px; min-width:0; display:flex; container-type:inline-size; padding:14px; border-radius:var(--radius-sm); background:var(--soft); }
.md-p.off { flex-grow:0; } .md-p.play { box-shadow:inset 0 0 0 1.5px var(--accent); }
.md-in { flex:1; min-width:0; display:flex; flex-direction:column; gap:12px; }
.md-top { display:flex; align-items:center; gap:10px; } .md-id { display:flex; align-items:center; gap:12px; min-width:0; flex:1; } .md-nm { display:flex; flex-direction:column; min-width:0; line-height:1.3; } .md-nm .muted { font-size:.85em; }
.md-art { position:relative; flex:none; width:52px; height:52px; border-radius:12px; overflow:hidden; background:var(--soft); display:flex; align-items:center; justify-content:center; --mdc-icon-size:28px; } .md-art i { position:absolute; inset:0; background:center/cover no-repeat; }
.tile.t-md_capa { align-self:stretch; justify-self:stretch; padding:0; overflow:hidden; position:relative; aspect-ratio:1; min-height:0; } .t-md_capa .md-art { position:absolute; inset:0; width:auto; height:auto; border-radius:inherit; border:0; box-shadow:none; --mdc-icon-size:96px; } .app[theme="vaulttec"] .t-md_capa .md-art { box-shadow:inset 0 0 0 1px #000; } .app[theme="vaulttec"] .t-md_capa { border:7px solid #26241e; }
.md-now { display:flex; flex-direction:column; min-height:2.7em; justify-content:center; line-height:1.35; min-width:0; } .md-now b, .md-now .muted { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.md-tr { display:flex; gap:8px; align-items:center; justify-content:center; } .act.md-b { align-self:auto; justify-content:center; min-width:46px; min-height:44px; } .act.md-b:disabled { opacity:.35; pointer-events:none; } .act.md-play { min-width:68px; --mdc-icon-size:28px; }
.act.md-pw { flex:none; }
.md-vol { display:flex; align-items:center; justify-content:center; gap:10px; } .md-vol input[type=range]:not(.lk input) { flex:1; min-width:0; height:26px; margin:0; accent-color:var(--accent); cursor:pointer; touch-action:pan-y; } .md-vol .l-val { min-width:3.2em; text-align:right; font-variant-numeric:tabular-nums; }
.md-apps { margin-top:auto; } .md-apps .pill { min-height:36px; } .md-sel { font:inherit; font-size:.85em; min-height:36px; max-width:100%; padding:4px 10px; border-radius:99px; border:1px solid var(--card-border); background:#1a1f33; color:var(--text); }
.md-pad:not(.open) { display:none; } .md-pad { display:grid; grid-template-columns:repeat(3, 60px); gap:6px; justify-content:center; } .md-pad .act.md-b { min-width:0; min-height:50px; } .md-pad .mp-down { grid-column:2; }
/* aparelho sozinho na linha: atalhos à esquerda, som no meio, controle direcional sempre aberto à direita */
@container (min-width:760px) {
  .md-in { display:grid; grid-template-columns:minmax(0, 1fr) minmax(260px, 340px) auto; grid-template-areas:"top tr pad" "now vol pad" "apps vol pad"; grid-template-rows:auto auto 1fr; gap:14px 36px; align-items:center; }
  .md-in > .md-top { grid-area:top; } .md-in > .md-now { grid-area:now; font-size:1.3em; } .md-in > .md-tr { grid-area:tr; } .md-in > .md-vol { grid-area:vol; } .md-in > .md-pad, .md-in > .md-pad:not(.open) { grid-area:pad; display:grid; }
  .md-in > .md-apps { grid-area:apps; margin:0; align-self:center; display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; } .md-in .md-apps .pill { min-height:54px; justify-content:center; font-size:1em; } .md-in .md-apps .md-sel { width:100%; min-height:54px; font-size:1em; } .md-in .md-ctl { display:none; }
  .md-in .act.md-b { min-width:58px; min-height:54px; } .md-in .act.md-play { min-width:96px; }
}
.md-hero { display:flex; gap:22px; align-items:center; flex:1; } .md-rows { display:flex; flex-direction:column; gap:10px; } .md-r { display:flex; flex-wrap:wrap; align-items:center; gap:10px 18px; padding:10px 12px; border-radius:var(--radius-sm); background:var(--soft); } .md-r .md-id { flex:1 1 170px; } .md-r .md-vol { flex:1 1 230px; } .md-r .md-art { width:44px; height:44px; } .md-r.play .md-art { color:var(--accent); }
.app[theme="vaulttec"] .md-r { background:rgba(0,0,0,.09); box-shadow:inset 0 1px 3px rgba(0,0,0,.45), 0 1px 0 rgba(255,255,255,.18); border-radius:4px; }
.md-ctl { display:flex; flex-direction:column; align-items:center; gap:26px; } .md-ctl .md-to, .md-ctl .md-to .pills { justify-content:center; } .app .md-ctl .md-tr { gap:12px; } .app .md-ctl .act.md-b { min-width:76px; min-height:68px; } .app .md-ctl .md-b ha-icon { --mdc-icon-size:36px; width:36px; height:36px; } .app .md-ctl .act.md-play { min-width:112px; } .app .md-ctl .md-play ha-icon { --mdc-icon-size:44px; width:44px; height:44px; } .md-info > .md-vol { justify-content:flex-start; } .md-info > .md-t { margin-bottom:-18px; } .md-info > span + span { margin-top:-18px; } .md-to { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; } .md-to .pill { min-height:38px; }
.md-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:26px; overflow-wrap:anywhere; } .md-t { font-size:1.9em; line-height:1.2; font-family:var(--font-head); } .md-info .md-tr { justify-content:flex-start; }
.md-pg { display:flex; align-items:center; gap:10px; font-size:.82em; font-variant-numeric:tabular-nums; } .md-pg .bar { flex:1; }
.md-offs { display:flex; flex-wrap:wrap; gap:12px 28px; opacity:.75; } .md-offs .md-id { flex:0 1 auto; }
.sp-bar { display:flex; align-items:center; flex-wrap:wrap; gap:10px 14px; } .sp-q { font:inherit; flex:0 1 320px; min-width:0; min-height:42px; padding:6px 14px; border-radius:99px; border:1px solid var(--card-border); background:var(--soft); color:var(--text); } .sp-q::placeholder { color:var(--muted); opacity:1; }
.sp-g { display:grid; grid-template-columns:repeat(auto-fill, minmax(132px, 1fr)); gap:14px; } .sp-c { display:flex; flex-direction:column; gap:8px; min-width:0; border-radius:var(--radius-sm); } .sp-c .md-art { width:100%; height:auto; aspect-ratio:1; --mdc-icon-size:44px; } .sp-c span:last-child { font-size:.88em; line-height:1.25; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
.sp-c.on .md-art { box-shadow:0 0 0 3px var(--accent); } .sp-c.on span:last-child { font-weight:700; } .sp-c:disabled:not(.busy) { opacity:.45; } .sp-c.busy .md-art { animation:sp-b 1s ease-in-out infinite alternate; } @keyframes sp-b { to { opacity:.4; } } .sp-err { margin:0; }
.app[theme="pipboy"] .sp-q { border-radius:0; border-color:var(--accent); } .app[theme="vaulttec"] .sp-q { background:#161511; color:#f1ead3; border-color:#000; border-radius:3px; } .app[theme="vaulttec"] .sp-q::placeholder { color:#b9b196; } .app[theme="vaulttec"] .sp-c.on .md-art { box-shadow:0 0 0 3px #26241e, 0 0 0 6px #ffa62c; }
.g-md .t-md_agora, .g-md .t-md_grupo, .g-md .t-md_off, .g-md .t-md_listas { grid-column:1 / -1; }
.app[theme="pipboy"] .md-art, .app[theme="pipboy"] .md-sel { border-radius:0; } .app[theme="pipboy"] .md-art { border:1px solid var(--card-border); } .app[theme="pipboy"] .md-art i { filter:grayscale(1) contrast(1.15); } .app[theme="pipboy"] .md-art:has(i)::after { content:""; position:absolute; inset:0; background:#3bff6b; mix-blend-mode:multiply; } .app[theme="pipboy"] .md-sel { background:#021a07; border-color:var(--accent); }
.app[theme="vaulttec"] .md-p { background:rgba(0,0,0,.09); box-shadow:inset 0 1px 3px rgba(0,0,0,.45), 0 1px 0 rgba(255,255,255,.18); border-radius:4px; } .app[theme="vaulttec"] .md-art { background:#161511; color:#ffa62c; border-radius:4px; box-shadow:0 0 0 3px #26241e, 0 2px 4px rgba(0,0,0,.6); } .app[theme="vaulttec"] .md-sel { background:#161511; color:#f1ead3; border-color:#000; border-radius:3px; }
@container (min-width:558px) and (max-width:999px) { .g-md .t-md_capa { grid-column:1 / -1; aspect-ratio:2.2; } }
@container (max-width: 557px) { .sp-g.min .sp-c:nth-child(n+7) { display:none; } .md-p.off { flex-grow:1; } .md-hero { gap:14px; align-items:flex-start; } .md-t { font-size:1.3em; } }
.favs { display:grid; grid-template-columns: repeat(auto-fill, minmax(110px,1fr)); gap:8px; }
.fav { display:flex; flex-direction:column; gap:8px; padding:12px; border-radius:var(--radius-sm); background:var(--soft); min-height:104px; align-items:center; justify-content:center; text-align:center; transition: transform .15s, background .2s; }
.fav:hover { transform:translateY(-1px); }
.fav.on, .fav.flash { background:var(--accent); color:var(--accent-text); }
.act.flash { background:var(--accent); color:var(--accent-text); }
.app[theme="pipboy"] .fav.on *, .app[theme="pipboy"] .fav.flash * { text-shadow:none; }
.fav.dis { opacity:.4; }
.fav > ha-icon { --mdc-icon-size:38px; } .fav span { font-size:.88em; line-height:1.2; max-width:100%; overflow-wrap:anywhere; hyphens:auto; } .fav small { font-size:.76em; line-height:1.1; opacity:.8; margin-top:-3px; }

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
.ltile { display:flex; flex-direction:column; gap:8px; padding:14px; border-radius:var(--radius-sm); background:var(--soft); min-height:104px; transition: background .2s; }
.ltile .lt-btn { display:flex; flex-direction:column; gap:6px; flex:1; }
.ltile .lbr { width:100%; margin:0; height:22px; accent-color:currentColor; cursor:pointer; touch-action:pan-y; }
.ltile:not(.on) .lbr { opacity:.55; }
.ltile ha-icon { --mdc-icon-size:26px; }
.ltile.on { background:var(--accent); color:var(--accent-text); }
.ltile.on .muted { color:inherit; opacity:.75; }
.app[theme="pipboy"] .ltile.on * { text-shadow:none; }
.ltile.dis { opacity:.4; }
.l-name { font-weight:600; line-height:1.2; }

/* ---- Googie: estrelas atómicas, bumerangues, cantos em ângulo ---- */

/* ---- cores Vault-Tec: azul e amarelo ---- */

/* Páginas de dados em tela larga: cada linha fecha a largura toda, sem sobras */
@container (min-width: 1000px) {
  .g-w { grid-template-columns:repeat(12, minmax(0, 1fr)); } .g-w .tile { grid-column:span 6; order:3; } .g-te .t-te_casa { order:0; } .g-te .t-te_destaques { order:1; } .g-te .t-te_comodo { order:2; }
  .sp-g { grid-template-columns:repeat(6, minmax(0, 1fr)); } .g-md .t-md_capa { grid-column:span 5; } .g-md .t-md_capa:not([hidden]) + .t-md_agora { grid-column:span 7; } .g-md .t-md_agora, .g-md .t-md_grupo, .g-md .t-md_off, .g-md .t-md_listas { grid-column:1 / -1; }
  .g-te .t-te_casa { grid-column:span 6; } .g-te .t-te_comodo { grid-column:span calc(12 / var(--rn)); } .g-te .t-te_conforto { grid-column:span 7; } .g-te .t-te_umidos { grid-column:span 5; } .g-te .t-te_ano { grid-column:span 12; }
  .g-w .ins { flex:1; grid-template-columns:repeat(2, minmax(0, 1fr)); grid-auto-rows:1fr; }
  .g-te .t-te_conforto .te-s { flex:1; } .g-te .cz { flex:1; height:auto; min-height:320px; }
  .g-te .um { flex:1; justify-content:space-evenly; } .g-te .um .drop { width:34px; height:44px; } .g-te .um-n { font-size:.95em; } .g-te .um-r.hd, .g-te .um-d small { font-size:.88em; }
  .g-te .ln-plot { height:260px; } .g-te { --dw:230px; } .g-te .rmv { flex:1; align-items:center; } .g-te .rmv .tag { font-size:1.25em; } .g-te .rmv-t { font-size:.95em; }
  .g-te .rm { flex:1; justify-content:space-evenly; } .g-te .thermo { width:96px; height:195px; } .g-te .rm-c { flex:0 1 auto; } .g-te .rm-c .big { font-size:2.5em; } .g-te .rm-h .drop { width:64px; height:84px; } .g-te .rm-h b { font-size:1.4em; }
  /* Energia */
  .g-en .t-en_fluxo { order:0; } .g-en .t-en_destaques { order:1; } .g-en .t-en_aparelho, .g-en .t-en_partilha { order:2; grid-column:span calc(12 / var(--rn)); } .g-en .t-en_impressoes, .g-en .t-en_vazio { grid-column:1 / -1; }
  .g-en .flx { flex:1; } .g-en .ct { flex:1; } .g-en .plot.tiny { height:84px; } .g-en .t-en_aparelho > .muted:last-child { margin-top:auto; }
  /* Internet */
  .g-ne .t-net_latencia { grid-column:1 / -1; } .g-ne .t-net_semana { grid-column:span 8; } .g-ne .t-net_quedas { grid-column:span 4; }
  .g-ne:has(> .t-net_rede) .t-net_semana { grid-column:span 6; } .g-ne:has(> .t-net_rede) .t-net_quedas, .g-ne .t-net_rede { grid-column:span 3; }
  .g-ne .cm { flex:1; align-content:center; } .g-ne .sv { grid-template-columns:repeat(2, minmax(0, 1fr)); } .g-ne .sv .yr-r { grid-column:1 / -1; }
  .g-ne .hm.nd { flex:1; align-content:space-evenly; }
  .g-ne .t-net_quedas .ok-state { flex:1; flex-direction:column; justify-content:center; text-align:center; } .g-ne .t-net_quedas .ok-state > ha-icon { --mdc-icon-size:72px; } .g-ne .t-net_quedas .ok-state b { font-size:1.4em; }
  .g-en .t-en_partilha svg { width:210px; height:210px; } .g-en .t-en_partilha .shares { flex:1; justify-content:space-evenly; }
}
@container (min-width: 1000px) and (max-width: 1499px) { .g-ne .cm-n { width:96px; font-size:.95em; } .g-ne .cm .fx-node { width:66px; height:66px; } .g-ne .cm-w { height:66px; margin:0 -16px; } }
@container (min-width: 1500px) {
  .g-w { grid-template-columns:repeat(60, minmax(0, 1fr)); column-gap:0; margin:0 calc(var(--gap) / -2); } .g-w .tile { margin:0 calc(var(--gap) / 2); grid-column:span 30; }
  .sp-g { grid-template-columns:repeat(12, minmax(0, 1fr)); } .g-md .t-md_capa { grid-column:span 15; } .g-md .t-md_capa:not([hidden]) + .t-md_agora { grid-column:span 45; } .g-md .t-md_agora, .g-md .t-md_grupo, .g-md .t-md_off, .g-md .t-md_listas { grid-column:1 / -1; }
  .g-te .t-te_casa { grid-column:span 24; grid-row:span var(--rl); } .g-te .t-te_comodo { grid-column:span calc(36 / var(--rn)); } .g-te .t-te_destaques { grid-column:span 36; order:2; } .g-te .t-te_comodo { order:1; }
  .g-te .t-te_conforto { grid-column:span 20; } .g-te .t-te_umidos { grid-column:span 14; } .g-te .t-te_ano { grid-column:span 26; }
  :is(.g-te, .g-en) .ins { grid-auto-flow:column; grid-auto-columns:minmax(0, 1fr); grid-template-columns:none; }
  .g-en { --dw:210px; } .g-en .t-en_fluxo { grid-column:span 24; grid-row:span var(--rl); } .g-en .t-en_aparelho, .g-en .t-en_partilha { order:1; grid-column:span calc(36 / var(--rn)); } .g-en .t-en_destaques { order:2; grid-column:span 36; }
  .g-en .t-en_impressoes { grid-column:span 24; } .g-en .t-en_diario, .g-en .t-en_mensal { grid-column:span 18; } .g-en:has(> .t-en_impressoes[hidden]) :is(.t-en_diario, .t-en_mensal) { grid-column:span 30; }
  .g-en .t-en_diario .plot, .g-en .t-en_mensal .plot { height:260px; }
  .g-ne .t-net_latencia { grid-column:span 26; } .g-ne .t-net_semana { grid-column:span 20; } .g-ne .t-net_quedas { grid-column:span 14; }
  .g-ne:has(> .t-net_rede) .t-net_latencia { grid-column:span 22; } .g-ne:has(> .t-net_rede) .t-net_semana { grid-column:span 16; } .g-ne:has(> .t-net_rede) :is(.t-net_quedas, .t-net_rede) { grid-column:span 11; }
  .g-ne .ins { grid-auto-flow:row; grid-auto-columns:auto; grid-template-columns:repeat(2, minmax(0, 1fr)); } .g-ne .sv { flex:1; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr) minmax(220px, 1.1fr); } .g-ne .sv .yr-r { grid-column:auto; }
  .g-ne .hm.nd i { height:30px; } .app[theme="vaulttec"] .g-ne .hm.nd i { width:min(100%, 27px); } .g-w .ln-plot { height:260px; }
  .g-en .t-en_aparelho .chart { flex:1; display:flex; flex-direction:column; } .g-en .t-en_aparelho .plot.tiny { flex:1; height:auto; min-height:84px; } .g-en .t-en_partilha svg { width:240px; height:240px; }
}
@container (min-width: 1500px) and (max-width: 1899px) { .g-te .rm-c .big { font-size:2em; } }
@container (min-width: 1900px) { .g-en .flx { zoom:1.3; } }
.t-en_aparelho .tile-head { flex-wrap:wrap; gap:6px; }
/* Servidor */
.srv-wake { display:flex; align-items:center; gap:14px; margin:4px 0 12px; } .srv-wake p { margin:0; flex:1; min-width:0; } .srv-wake .pill { min-height:44px; padding:8px 18px; gap:8px; font-size:1em; white-space:nowrap; flex:none; }
.sv.srv-d { grid-template-columns:repeat(var(--d, 4), minmax(0, 1fr)); align-items:start; } .srv-d .sv-d { min-width:0; text-align:center; } .srv-d .sv-l { flex-wrap:wrap; justify-content:center; gap:0 8px; } .srv-d .sv-l b { font-size:1.7em; }
.srv-d .warn .sv-on { stroke:#e5484d; } .app[theme="pipboy"] .srv-d .warn .sv-on { stroke:var(--accent); } .t-srv_painel .kpis { grid-template-columns:repeat(var(--k), minmax(0, 1fr)); }

@container (max-width: 700px) { .srv-wake { flex-direction:column; align-items:stretch; gap:8px; } .srv-wake .pill { justify-content:center; } .t-srv_painel .kpis { grid-template-columns:repeat(var(--km), minmax(0, 1fr)); } .sv.srv-d { grid-template-columns:repeat(2, minmax(0, 1fr)); } .srv-d .sv-d:nth-child(odd):last-child { grid-column:1 / -1; width:calc(50% - 7px); justify-self:center; } .t-srv_painel .kpi { padding:10px 8px; } .t-srv_painel .kpi-v { font-size:1.35em; } .app[theme="pipboy"] .t-srv_painel .kpis { grid-template-columns:repeat(2, minmax(0, 1fr)); } }
@container (min-width: 1000px) {
  .g-sv .t-srv_painel { order:0; grid-column:1 / -1; } .g-sv .t-srv_destaques { order:1; grid-column:1 / -1; } .g-sv .t-srv_destaques .ins { grid-template-columns:repeat(4, minmax(0, 1fr)); } .g-sv .t-srv_rede { grid-column:1 / -1; } .g-sv .ln-plot { height:260px; }
}
@container (min-width: 1500px) {
  .g-sv .t-srv_painel { grid-column:span 36; } .g-sv .t-srv_destaques { grid-column:span 24; } .g-sv .t-srv_destaques .ins { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .g-sv .srv-c { grid-column:span 20; } .g-sv:not(:has(> .t-srv_rede)) .srv-c { grid-column:span 30; } .g-sv .srv-d { flex:1; align-items:center; }
}
/* cartões largos encolhem quando não há colunas que cheguem */
@container (max-width: 845px) { .tile.s3 { grid-column: span 2; } }
@container (max-width: 557px) { .tile.s2, .tile.s3 { grid-column: span 1; } }

/* ---- telemóvel ---- */
@media (max-width: 820px) {
  .app { grid-template-columns: 1fr; grid-template-rows: auto auto; align-content:start; }
  /* iPhone: vídeo ao vivo das câmeras dentro de camadas com desfoque (backdrop-filter), corte e áreas de
     rolagem internas faz a página saltar ao rolar. No telemóvel ficam sem desfoque e com uma só área de rolagem. */
  .app[theme] { --blur:none !important; overflow:visible; overflow-x:clip; }
  .content { overflow:visible; }
  .app > .fx { grid-area: 1 / 1 / -1 / -1; }
  /* sem a barra do HA, a app do iPhone desenha por baixo do relógio: reserva esse espaço */
  /* barra de cima: marca (abre o menu) + usuário. Fixa na tela e a página rola por baixo: com position:sticky ela treme ao rolar no iPhone. Fundo sólido, sem desfoque e sem rolagem própria (ver v0.7.20) */
  .app { --mb:62px; padding-top:var(--mb); } .app[kiosk] { --mb:calc(62px + env(safe-area-inset-top, 0px)); }
  .mbar { display:flex; align-items:center; justify-content:space-between; gap:10px; height:var(--mb); padding:0 14px; border-bottom:1px solid var(--side-border);
    position:fixed; top:var(--casa-hh, var(--header-height, 56px)); left:0; right:0; z-index:25; transform:translateZ(0); box-shadow:0 3px 10px rgba(0,0,0,.35); }
  .app:not([theme="vaulttec"]) .mbar { background:linear-gradient(var(--side), var(--side)), var(--drawer); }
  .app[kiosk] .mbar { padding-top:env(safe-area-inset-top, 0px); }
  .mbrand { padding:0; position:relative; }
  .mbrand .badge { position:absolute; top:-4px; left:30px; }
  .muser { display:grid; place-items:center; padding:4px; }
  /* menu lateral que desliza da esquerda */
  .app { --drawer:#12152a; }
  .app[theme="pipboy"] { --drawer:#031407; }
  /* Fechado, o menu e o fundo escuro não existem na página (display:none): no iPhone, camadas fixas
     com rolagem própria junto das câmeras ao vivo fazem o Início saltar (ver v0.7.20). */
  .side { display:none; position:fixed; top:var(--casa-hh, var(--header-height, 56px)); left:0; bottom:0; z-index:30; width:min(300px, 86vw); height:auto; max-height:none;
    padding: calc(18px + env(safe-area-inset-top, 0px)) 14px calc(18px + env(safe-area-inset-bottom, 0px));
    overflow-y:auto; overscroll-behavior:contain; box-shadow: 0 0 40px rgba(0,0,0,.5); }
  .app:not([theme="vaulttec"]) .side { background: linear-gradient(var(--side), var(--side)), var(--drawer); }
  .app[drawer] .side { display:flex; animation: casa-drawer-in .22s ease; }
  .scrim { display:none; position:fixed; inset:var(--casa-hh, var(--header-height, 56px)) 0 0 0; z-index:29; background:rgba(0,0,0,.5); }
  .app[drawer] .scrim { display:block; animation: casa-fade-in .22s ease; }
  .top { padding:18px 16px 4px; gap:8px; }
  .top-right { gap:8px; }
  .top-left { min-width:0; }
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
/* ---- Energia em infográfico ---- */
.flx { display:grid; grid-template-columns:minmax(130px, 200px) minmax(0, 1fr); align-items:stretch; padding:6px 0; }
.fx-src { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:3px; } .fx-src b { font-family:var(--font-head); font-size:2em; font-weight:600; line-height:1.1; }
.fx-bolt { width:92px; height:92px; border-radius:50%; display:grid; place-items:center; background:color-mix(in srgb, var(--accent) 20%, transparent); color:var(--accent); } .fx-bolt ha-icon { --mdc-icon-size:52px; }
.fx-rows { position:relative; display:grid; grid-auto-rows:minmax(104px, 1fr); }
.fx-rows::before { content:""; position:absolute; left:0; width:5px; top:calc(50% / var(--n)); bottom:calc(50% / var(--n)); background:var(--accent); border-radius:3px; }
.fx-rows::after { content:""; position:absolute; right:100%; top:calc(50% - 2.5px); height:5px; width:26px; background:var(--accent); }
.fx-row { display:grid; grid-template-columns:minmax(24px, 1fr) auto minmax(130px, 220px); align-items:center; }
.fx-wire { height:var(--h); overflow:hidden; background:color-mix(in srgb, var(--c) 30%, transparent); min-width:0; } .fx-row:not(.on) .fx-wire { background:var(--card-border); }
.fx-wire i { display:none; height:100%; margin-left:-40px; background:repeating-linear-gradient(90deg, var(--c) 0 22px, transparent 22px 40px); } .fx-row.on .fx-wire i { display:block; animation:fx var(--v) linear infinite; }
@keyframes fx { to { transform:translateX(40px); } }
@media (prefers-reduced-motion: reduce) { .fx-row.on .fx-wire i { animation:none; } }
.fx-node { width:72px; height:72px; border-radius:50%; display:grid; place-items:center; border:4px solid var(--card-border); color:var(--muted); } .fx-node ha-icon { --mdc-icon-size:36px; } .fx-row.on .fx-node { border-color:var(--c); color:var(--text); }
.fx-t { display:flex; flex-direction:column; padding-left:14px; line-height:1.3; min-width:0; } .fx-t b { font-family:var(--font-head); font-size:1.5em; font-weight:600; line-height:1.1; }
.ct { display:grid; grid-template-columns:minmax(0, 2.2fr) minmax(190px, 1fr); gap:26px; align-items:center; } .ct .chart { padding-bottom:18px; }
.ln.ct-cur { stroke:var(--accent); stroke-width:3; } .ln.ct-fore { stroke:var(--accent); stroke-dasharray:7 6; } .ln.ct-prev { stroke:var(--muted); opacity:.8; } .ct-area { fill:var(--accent); opacity:.16; }
.yr-i.ct-cur { background:var(--accent); color:var(--accent-text); } .yr-i.ct-fore { border:2px dashed var(--accent); color:var(--accent); } .yr-i.ct-prev { border:2px solid var(--muted); color:var(--muted); }
.hm { display:grid; grid-template-columns:32px repeat(24, minmax(0, 1fr)); gap:3px; } .hm i { height:26px; border-radius:3px; background:color-mix(in srgb, var(--accent) var(--p), var(--soft)); } .hm i.now { outline:2px solid var(--text); outline-offset:-1px; }
.hm-d { font-size:.8em; align-self:center; color:var(--muted); } .hm-h { font-size:.7em; color:var(--muted); text-align:center; }
.hm-f { display:flex; flex-wrap:wrap; gap:8px 20px; align-items:center; } .hm-s { display:flex; align-items:center; gap:8px; font-size:.78em; } .hm-s b { width:120px; height:10px; border-radius:3px; background:linear-gradient(90deg, var(--soft), var(--accent)); }
.dn { display:grid; place-items:center; } .dn svg { width:170px; max-width:100%; } .dn circle { fill:none; stroke-width:15; stroke:var(--c); } .dn circle.dn-bg { stroke:var(--soft); } .dn text { font-family:var(--font); fill:var(--muted); text-anchor:middle; font-size:8.5px; } .dn .dn-v { font-family:var(--font-head); font-size:19px; font-weight:600; fill:var(--text); }
.prs { display:flex; flex-direction:column; } .pr { display:grid; grid-template-columns:minmax(0, 1.3fr) minmax(60px, 1fr) 84px; gap:16px; align-items:center; padding:9px 0; border-bottom:1px solid var(--card-border); } .pr:last-child { border-bottom:0; }
.pr-n, .pr-v { display:flex; flex-direction:column; min-width:0; } .pr-n b { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .pr-v { text-align:right; } .pr-v b { font-family:var(--font-head); font-size:1.15em; font-weight:600; }
.robo-info { display:flex; flex-wrap:wrap; gap:6px 12px; align-items:center; min-height:28px; } .robo-info > span { display:inline-flex; align-items:center; gap:5px; }
@container (max-width: 700px) { .ct { grid-template-columns:minmax(0, 1fr); } }
@container (max-width: 557px) { .flx { grid-template-columns:minmax(0, 92px) minmax(0, 1fr); } .fx-bolt { width:62px; height:62px; } .fx-bolt ha-icon { --mdc-icon-size:36px; } .fx-src b { font-size:1.45em; } .fx-rows::after { width:10px; } .fx-node { width:54px; height:54px; } .fx-node ha-icon { --mdc-icon-size:28px; }
  .fx-row { grid-template-columns:minmax(16px, 1fr) auto 104px; } .fx-t { padding-left:9px; font-size:.92em; } .hm { gap:1.5px; grid-template-columns:26px repeat(24, minmax(0, 1fr)); } .hm i { border-radius:1px; } .pr { grid-template-columns:minmax(0, 1fr) 74px; gap:5px 12px; } .pr .bar { grid-column:1 / -1; grid-row:2; } }

/* ---- Internet em infográfico ---- */
.cm { display:grid; grid-template-columns:auto minmax(20px, 1fr) auto minmax(20px, 1fr) auto; padding:14px 4px 6px; }
.cm-n { display:flex; flex-direction:column; align-items:center; text-align:center; width:150px; line-height:1.3; } .cm-n b { margin-top:8px; font-weight:600; } .cm .fx-node { width:86px; height:86px; } .cm .fx-node ha-icon { --mdc-icon-size:44px; }
.cm-n.on .fx-node { border-color:var(--accent); color:var(--text); } .cm-n.bad .fx-node { border-color:#e5484d; color:#e5484d; }
.cm-w { position:relative; height:86px; margin:0 -32px; display:grid; align-items:center; --c:var(--accent); } .cm-w .fx-wire { --h:10px; } .cm-w:not(.on) .fx-wire { background:var(--card-border); } .cm-w.on .fx-wire i { display:block; animation:fx var(--v) linear infinite; }
.cm-w.bad .fx-wire { background:repeating-linear-gradient(90deg, #e5484d 0 10px, transparent 10px 20px); } .cm-w > ha-icon { position:absolute; left:50%; top:50%; transform:translate(-50%, -50%); --mdc-icon-size:40px; color:#e5484d; }
@media (prefers-reduced-motion: reduce) { .cm-w.on .fx-wire i { animation:none; } }
.sv { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr) minmax(220px, 1.1fr); gap:22px; align-items:center; } .sv-d { display:flex; flex-direction:column; align-items:center; gap:8px; } .sv-d svg { width:100%; max-width:270px; }
.sv path { fill:none; stroke-width:17; } .sv-bg { stroke:var(--soft); } .sv-on { stroke:var(--accent); } .sv path.sv-n { fill:var(--text); stroke:none; } .sv-c { fill:var(--text); } .sv text { font-family:var(--font); fill:var(--muted); text-anchor:middle; font-size:9.5px; }
.sv-l { color:var(--muted); display:flex; align-items:baseline; gap:8px; } .sv-l b { font-family:var(--font-head); font-size:2.1em; font-weight:600; color:var(--text); line-height:1; }
.hm.nd { grid-template-columns:44px repeat(24, minmax(0, 1fr)); } .nd i { position:relative; display:grid; place-items:center; font:700 12px/1 var(--font); font-style:normal; color:#10182b; }
.nd i.ok { background:var(--good); opacity:.8; } .nd i.slow { background:#f5c84b; } .nd i.loss { background:#f08c2e; } .nd i.bad { background:#e5484d; color:#fff; } .nd i.none { background:none; box-shadow:inset 0 0 0 1px var(--card-border); } .nd i.fut { background:none; }
.nd i.slow::after { content:"~"; } .nd i.loss::after { content:"!"; } .nd i.bad::after { content:"×"; font-size:16px; }
.app[theme="pipboy"] .nd i.ok { background:#0f5f28; opacity:1; } .app[theme="pipboy"] .nd i.slow { background:#1f9a43; } .app[theme="pipboy"] .nd i.loss { background:#3bff6b; color:#021a07; } .app[theme="pipboy"] .nd i.bad { background:#e2ffe9; color:#021a07; }
.app[theme="pipboy"] .cm-n.bad .fx-node, .app[theme="pipboy"] .cm-w > ha-icon { color:#e2ffe9; border-color:#e2ffe9; } .app[theme="pipboy"] .cm-w.bad .fx-wire { background:repeating-linear-gradient(90deg, #e2ffe9 0 10px, transparent 10px 20px); }
.nd .hm-d { white-space:nowrap; } .nd-l { display:flex; flex-wrap:wrap; gap:6px 16px; font-size:.82em; } .nd-l span { display:inline-flex; align-items:center; gap:6px; } .nd-l i { width:18px; height:18px; border-radius:3px; }
@container (max-width: 700px) { .sv { grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:14px; } .sv .yr-r { grid-column:1 / -1; } }
@container (max-width: 557px) { .cm-n { width:82px; font-size:.92em; } .cm .fx-node { width:60px; height:60px; } .cm .fx-node ha-icon { --mdc-icon-size:31px; } .cm-w { height:60px; margin:0 -14px; } .cm-w .fx-wire { --h:7px; } .cm-w > ha-icon { --mdc-icon-size:28px; } .hm.nd { grid-template-columns:38px repeat(24, minmax(0, 1fr)); } .nd i { font-size:9px; } .nd .hm-d { font-size:10px; } .nd i.bad::after { font-size:11px; } .sv-l b { font-size:1.6em; } .sv-l { flex-direction:column; align-items:center; gap:2px; } }

/* ================= Vault-Tec: painel de controle técnico (até os anos 80) =================
   As peças (chapas, mostradores, teclas, LEDs) são imagens de vault-tec-pecas.js, em variáveis --i-*.
   Se o arquivo não carregar, o cartão usa o formato comum (atributo sem-pecas) e tenta de novo a cada 30 s. */
.app[theme="vaulttec"] {
  --bg:#343c33; --side:#2b322b; --side-border:#0c0e0b;
  --card:#a5c9ae; --card-border:rgba(12,18,12,.38); --card-shadow:none;
  --text:#0e150f; --muted:#1f2c22; --accent:#ffa62c; --accent-text:#241300; --on:#ffa62c;
  --soft:rgba(10,20,12,.13); --radius:5px; --radius-sm:4px;
  --font:"Libre Franklin", "Franklin Gothic Medium", "Arial Narrow", sans-serif; --font-head:var(--font); --fs:15px;
  --glow:none; --blur:none; --gap:9px; --tip-bg:#e9dfbf;
  --cream:#f1ead3; --water:#1c5a72; --good:#1f6b40;
  --c0:#1d3f8f; --c1:#b3301a; --c2:#1f6b45; --c3:#a86400;
  background:#343c33 var(--i-tex-oliva, none) 0 0/620px;
}
/* Mídia: gabinete de madeira envernizada atrás dos painéis de metal */
.app[theme="vaulttec"][view="dados:midia"]:not([sem-pecas]) { background:#4a2813 var(--i-tex-madeira, none) 0 0/1000px; }
.app[theme="vaulttec"] .side { background:#2b322b var(--i-tex-oliva, none) -200px 0/620px; border-right:0; box-shadow:inset -2px 0 0 #0c0e0b, inset -3px 0 0 rgba(255,255,255,.14); color:var(--cream); --muted:#c9cdb8; gap:10px; }
.app[theme="vaulttec"] .mbar { background:#2b322b var(--i-tex-oliva, none) 0 -90px/620px; border-bottom:2px solid #0c0e0b; color:var(--cream); }
.app[theme="vaulttec"] .top { color:var(--cream); padding-bottom:10px; align-items:center; }
.app[theme="vaulttec"] .sub, .app[theme="vaulttec"] .side-weather { color:#d3d6c2; }
.app[theme="vaulttec"] h1 { font-weight:700; letter-spacing:.01em; text-shadow:0 1px 1px #000; }
.app[theme="vaulttec"] .brand-mark { background:none; border:9px solid transparent; border-image:var(--i-moldura, none) 46 fill / 9px; color:#ffa62c; border-radius:0; }
.app[theme="vaulttec"] .brand-text b { font-weight:700; }
.app[theme="vaulttec"] nav { gap:4px; }
.app[theme="vaulttec"] .nav-title { color:#d3d6c2; font-size:.8em; letter-spacing:.06em; text-transform:none; padding:10px 6px 4px; }
.app[theme="vaulttec"] .ver { color:#c9cdb8; }
/* teclas: menu, favoritos, botões */
.app[theme="vaulttec"] .nav, .app[theme="vaulttec"] .fav, .app[theme="vaulttec"] .act, .app[theme="vaulttec"] .pill, .app[theme="vaulttec"] .theme-btn, .app[theme="vaulttec"] .more-btn { border:8px solid transparent; border-image:var(--i-tecla-off, none) 24 fill / 9px; background:#cfc4a0 padding-box; color:#201a0d; border-radius:0; box-shadow:none; font-weight:500; }
.app[theme="vaulttec"] .nav { padding:1px 4px; min-height:40px; }
.app[theme="vaulttec"] .nav:hover:not(:disabled), .app[theme="vaulttec"] .act:hover, .app[theme="vaulttec"] .fav:hover { filter:brightness(1.07); background-color:#cfc4a0; color:#201a0d; }
.app[theme="vaulttec"] .nav-meta { opacity:1; color:#4a4028; }
.app[theme="vaulttec"] .nav.active, .app[theme="vaulttec"] .fav.on, .app[theme="vaulttec"] .fav.flash, .app[theme="vaulttec"] .act.sel, .app[theme="vaulttec"] .act.flash, .app[theme="vaulttec"] .pill.on, .app[theme="vaulttec"] .tl-filters .pill.on, .app[theme="vaulttec"] .theme-btn.active { border-image-source:var(--i-tecla-on, none); background-color:#e08a1c; color:#201000; box-shadow:none; }
.app[theme="vaulttec"] .nav.active .nav-meta { color:#201000; }
.app[theme="vaulttec"] .act.armed { border-image:var(--i-aviso-vermelho, none) 26 fill / 9px; background-color:#b92a1c; color:#fff; }
.app[theme="vaulttec"] .mini.on { color:#a34e00; } .app[theme="vaulttec"] .nav.active .mini.on { color:#201000; }
.app[theme="vaulttec"] .nav.fam { border:0; background:none; color:var(--cream); min-height:0; padding:4px 6px; }
.app[theme="vaulttec"] .nav.fam .nav-meta { color:#d3d6c2; } .app[theme="vaulttec"] .nav.fam .fam-st.home { color:#8df0a0; }
.app[theme="vaulttec"] .themes { background:none; padding:0; gap:3px; } .app[theme="vaulttec"] .theme-btn { padding:3px 0; font-size:.78em; }
.app[theme="vaulttec"] .pill { padding:1px 5px; gap:4px; } .app[theme="vaulttec"] .act { padding:4px 8px; } .app[theme="vaulttec"] .act.sm { padding:1px 5px; }
.app[theme="vaulttec"] .more-btn { width:34px; height:32px; }
.app[theme="vaulttec"] .fav { padding:5px 4px; min-height:108px; } .app[theme="vaulttec"] .fav small { opacity:1; } .app[theme="vaulttec"] .fav span { font-size:.84em; } .app[theme="vaulttec"] .favs { grid-template-columns:repeat(auto-fill, minmax(118px, 1fr)); } .app[theme="vaulttec"] .fav.on, .app[theme="vaulttec"] .nav.active { filter:drop-shadow(0 0 7px rgba(255,160,40,.45)); }
.app[theme="vaulttec"] .badge { background:#c8301c; color:#fff; box-shadow:0 0 0 2px #14130f; }
.app[theme="vaulttec"] button:focus-visible, .app[theme="vaulttec"] .lk:has(input:focus-visible) { outline:3px solid #ffa62c; outline-offset:2px; }
/* chapas */
.app[theme="vaulttec"] .tile { position:relative; border:0; color:var(--text); padding:16px 20px 24px; gap:14px; border-radius:5px;
  background:var(--i-parafuso, none) left 7px top 7px/15px no-repeat, var(--i-parafuso, none) right 7px top 7px/15px no-repeat, var(--i-parafuso, none) left 7px bottom 7px/15px no-repeat, var(--i-parafuso, none) right 7px bottom 7px/15px no-repeat, #a5c9ae var(--i-tex-verde, none) var(--tx, 0) var(--ty, 0)/640px;
  box-shadow:0 0 0 1.5px #10130e, inset 1px 1.5px 0 rgba(255,255,255,.4), inset -1px -1.5px 1px rgba(0,0,0,.45), 0 3px 5px rgba(0,0,0,.65); }
.app[theme="vaulttec"] .grid > .tile:nth-child(3n+2) { --text:#f1ead3; --muted:#dfe2d0; --soft:rgba(0,0,0,.26); --card-border:rgba(240,235,210,.26); --water:#8fd0dc; --good:#7fe39a;
  background:var(--i-parafuso, none) left 7px top 7px/15px no-repeat, var(--i-parafuso, none) right 7px top 7px/15px no-repeat, var(--i-parafuso, none) left 7px bottom 7px/15px no-repeat, var(--i-parafuso, none) right 7px bottom 7px/15px no-repeat, #47524a var(--i-tex-oliva, none) var(--tx, 0) var(--ty, 0)/640px; }
.app[theme="vaulttec"] .grid > .tile:nth-child(4n+1) { --tx:-170px; --ty:-60px; } .app[theme="vaulttec"] .grid > .tile:nth-child(4n+2) { --tx:-390px; --ty:-310px; } .app[theme="vaulttec"] .grid > .tile:nth-child(4n+3) { --tx:-90px; --ty:-480px; }
.app[theme="vaulttec"] .tile.bare { padding:26px; }
.app[theme="vaulttec"] .tile-head { padding:0 8px; min-height:32px; flex-wrap:wrap; justify-content:flex-start; gap:6px 14px; } .app[theme="vaulttec"] .tile-head h3 { margin-right:auto; }
.app[theme="vaulttec"] .muted, .app[theme="vaulttec"] .small, .app[theme="vaulttec"] .row-sub, .app[theme="vaulttec"] .facts { font-weight:500; }
.app[theme="vaulttec"] .tile-head h3, .app[theme="vaulttec"] .tag, .app[theme="vaulttec"] .l-name { border:0 solid transparent; border-image:var(--i-plaqueta, none) 0 72 fill / 0 26px; background:#161511; color:#f1ead3; font-weight:500; font-size:.94em; padding:6px 26px 7px; line-height:1.15; }
.app[theme="vaulttec"] .h-ico { display:none; }
.app[theme="vaulttec"] .tag { display:inline-block; font-size:.84em; padding:4px 18px 5px; border-image-width:0 17px; text-align:center; } .app[theme="vaulttec"] .tag b { font-weight:500; color:#ffc964; }
.app[theme="vaulttec"] .chip { border-radius:2px; background:#161511; color:#f1ead3; box-shadow:0 1px 0 rgba(255,255,255,.25), inset 0 0 0 1px #000; } .app[theme="vaulttec"] .chip.on { background:#e8951f; color:#201000; box-shadow:0 0 9px rgba(255,160,40,.55), inset 0 0 0 1px #000; } .app[theme="vaulttec"] .chip.bad { background:#c8301c; color:#fff; }
/* LED de sete segmentos e contador */
.d7s { display:inline-flex; vertical-align:middle; border:.24em solid transparent; border-image:var(--i-moldura, none) 46 fill / .26em; background:#120303 padding-box; line-height:0; }
.d7s i { display:block; width:.59em; height:1em; background:center/100% 100% no-repeat; } .d7s i.p { width:.242em; } .d7s i { filter:brightness(1.3); }
.app[theme="vaulttec"] .clock { font-size:2.1em; line-height:0; }
.app[theme="vaulttec"] .big { font-size:2.5em; } .app[theme="vaulttec"] .big.sm { font-size:1.8em; } .app[theme="vaulttec"] .stat { align-items:center; }
.app[theme="vaulttec"] .big small, .app[theme="vaulttec"] .kpi-v small, .app[theme="vaulttec"] .speed-val small { font-size:15px; margin-left:7px; font-weight:500; color:inherit; }
.app[theme="vaulttec"] .kpi, .app[theme="vaulttec"] .speed-box, .app[theme="vaulttec"] .spool, .app[theme="vaulttec"] .day, .app[theme="vaulttec"] .wifi-dev { background:var(--soft); border-radius:4px; box-shadow:inset 0 2px 4px rgba(0,0,0,.35), 0 1px 0 rgba(255,255,255,.22); }
.app[theme="vaulttec"] .wifi-dev { opacity:.75; } .app[theme="vaulttec"] .wifi-dev.on { opacity:1; background:#161511; color:#8df0a0; }
.app[theme="vaulttec"] .kpi { gap:7px; } .app[theme="vaulttec"] .kpi-l { color:var(--text); font-weight:500; }
/* mostradores */
.dial { position:relative; display:block; width:100%; max-width:var(--dw, 190px); aspect-ratio:1; overflow:clip; filter:drop-shadow(3px 6px 4px rgba(0,0,0,.55)); }
.dial i { position:absolute; inset:0; background:center/100% 100% no-repeat; } .dial .nd { transform-origin:50% 67.1%; transition:transform .6s cubic-bezier(.3,1.4,.5,1); } .dial .gl0 { inset:8%; mix-blend-mode:screen; opacity:.7; }
@media (prefers-reduced-motion: reduce) { .dial .nd { transition:none; } }
.vd { display:grid; grid-template-columns:repeat(auto-fit, minmax(100px, 1fr)); gap:14px 10px; } .vd.out-d { --dw:150px; margin:auto 0; } .vd > * { display:flex; flex-direction:column; align-items:center; gap:7px; min-width:0; text-align:center; }
.app[theme="vaulttec"] .gauges:not(.pp .gauges) { grid-template-columns:repeat(auto-fill, minmax(136px, 1fr)); }
.app[theme="vaulttec"] .pp .gauges { grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); }
.app[theme="vaulttec"] .spool.gauge { background:none; box-shadow:none; padding:4px; gap:6px; }
.app[theme="vaulttec"] .g-ico { background:#161511; color:#f1ead3 !important; } .app[theme="vaulttec"] .gauge .g-note { color:#f1ead3; } .app[theme="vaulttec"] .gauge.warn .g-note { background:#c8301c; color:#fff; } .app[theme="vaulttec"] .gauge.ok .g-note { background:#2f7d47; color:#fff; } .app[theme="vaulttec"] .gauge.cold .g-note { background:#27567d; color:#fff; } .app[theme="vaulttec"] .gauge.mid .g-note { background:#e8951f; color:#201000; }
.rmv { display:grid; grid-template-columns:1fr 1fr; gap:12px; justify-items:center; } .rmv > div { display:flex; flex-direction:column; align-items:center; gap:8px; width:100%; text-align:center; } .rmv-t { display:flex; flex-wrap:wrap; justify-content:center; gap:2px 14px; font-size:.88em; }
/* chaves e botões giratórios */
.app[theme="vaulttec"]:not([sem-pecas]) .sw { width:80px; height:45px; border-radius:0; box-shadow:none; background:var(--i-bas-off, none) center/100% 100% no-repeat; transition:none; } .app[theme="vaulttec"]:not([sem-pecas]) .sw.on { background-image:var(--i-bas-on, none); filter:drop-shadow(0 0 5px rgba(70,230,90,.5)); } .app[theme="vaulttec"]:not([sem-pecas]) .sw i { display:none; }
/* volume: cursor de equalizador, com fenda e escala gravadas direto no painel */
.app[theme="vaulttec"]:not([sem-pecas]) .md-vol input[type=range]:not(.lk input) { -webkit-appearance:none; appearance:none; height:44px; border:0; border-radius:0; box-shadow:none; color:inherit;
  --mk:color-mix(in srgb, currentColor 62%, transparent); --tk:linear-gradient(var(--mk), var(--mk)); --rg:repeating-linear-gradient(90deg, var(--mk) 0 2px, transparent 2px 10%);
  background:linear-gradient(#050505, #24231f 5px, rgba(255,255,255,.4) 6px) center/calc(100% - 12px) 7px no-repeat,
    var(--rg) center top 4px/calc(100% - 22px) 8px no-repeat, var(--rg) center bottom 4px/calc(100% - 22px) 8px no-repeat,
    var(--tk) right 10px top 4px/2px 8px no-repeat, var(--tk) right 10px bottom 4px/2px 8px no-repeat; }
.app[theme="vaulttec"]:not([sem-pecas]) .md-vol input[type=range]:not(.lk input)::-webkit-slider-runnable-track { height:42px; background:none; }
.app[theme="vaulttec"]:not([sem-pecas]) .md-vol input[type=range]:not(.lk input)::-moz-range-track { height:42px; background:none; }
.app[theme="vaulttec"]:not([sem-pecas]) .md-vol input[type=range]:not(.lk input)::-webkit-slider-thumb { -webkit-appearance:none; width:22px; height:38px; margin-top:2px; border:0; border-radius:2px; background:#d8d7d2 var(--i-cursor, none) center/100% 100% no-repeat; box-shadow:0 0 0 1px rgba(20,20,16,.75), 2px 4px 6px rgba(0,0,0,.65); }
.app[theme="vaulttec"]:not([sem-pecas]) .md-vol input[type=range]:not(.lk input)::-moz-range-thumb { width:22px; height:38px; border:0; border-radius:2px; background:#d8d7d2 var(--i-cursor, none) center/100% 100% no-repeat; box-shadow:0 0 0 1px rgba(20,20,16,.75), 2px 4px 6px rgba(0,0,0,.65); }
/* sem sinal: peça sólida e apagada, nunca transparente */
.app[theme="vaulttec"] :is(.ltile.dis, .fav.dis, .sw:disabled, .act.md-b:disabled) { opacity:1; } .app[theme="vaulttec"] .md-offs { opacity:1; } .app[theme="vaulttec"] .md-offs .md-art { filter:grayscale(.8) brightness(.75); }
.app[theme="vaulttec"] .ltile.dis .pc, .app[theme="vaulttec"]:not([sem-pecas]) .sw:disabled { filter:grayscale(.75) brightness(.72) contrast(.9); }
.app[theme="vaulttec"] :is(.fav.dis, .act.md-b:disabled) { filter:grayscale(.6) brightness(.68); }
.app[theme="vaulttec"] .gsw { color:inherit; } .app[theme="vaulttec"] .row { padding:3px 6px; }
.app[theme="vaulttec"] .lgrid { gap:18px 10px; }
.app[theme="vaulttec"] .ltile, .app[theme="vaulttec"] .ltile.on { background:none; color:inherit; padding:4px; align-items:center; gap:10px; }
.app[theme="vaulttec"] .ltile .lt-btn { align-items:center; gap:9px; flex:none; text-align:center; }
.app[theme="vaulttec"] .l-name { padding:5px 18px 6px; border-image-width:0 17px; font-size:.86em; }
.app[theme="vaulttec"] .ltile .muted, .app[theme="vaulttec"] .ltile.on .muted { color:inherit; opacity:1; }
.pc { display:block; background:center/100% 100% no-repeat; } .pc.lamp { width:38px; height:38px; } .ltile.on .pc.lamp { filter:drop-shadow(0 0 8px rgba(255,165,50,.95)); } .pc.chave { width:74px; height:111px; filter:drop-shadow(2px 4px 3px rgba(0,0,0,.55)); }
.lk { position:relative; flex:none; width:var(--kw, 150px); aspect-ratio:128/112; cursor:pointer; touch-action:pan-y; } .lk input { position:absolute; inset:0; opacity:0; pointer-events:none; } .lk .pc { position:absolute; left:18.75%; top:14.3%; width:62.5%; height:71.4%; pointer-events:none; filter:drop-shadow(3px 5px 4px rgba(0,0,0,.6)); }
.l-val.kv { display:inline-flex; align-items:center; gap:7px; min-width:0; font-size:28px; line-height:1; } .kv .pct { font-size:19px; font-weight:600; font-family:var(--font-head); color:var(--text); }
.lk span { position:absolute; font-size:clamp(11.5px, calc(var(--kw, 150px) * .075), 14px); line-height:1; transform:translate(-50%, -50%); pointer-events:none; }
/* luzes-piloto e barras */
.app[theme="vaulttec"] .net-dot { width:34px; height:34px; } .app[theme="vaulttec"] .net-dot::after { display:none; } .app[theme="vaulttec"] .net-dot i { width:34px; height:34px; border-radius:0; background:var(--i-lamp-ambar-off, none) center/100% 100%; } .app[theme="vaulttec"] .net-dot.good i { background:var(--i-lamp-verde-on, none) center/100% 100%; } .app[theme="vaulttec"] .net-dot.warn i { background:var(--i-lamp-ambar-on, none) center/100% 100%; } .app[theme="vaulttec"] .net-dot.bad i { background:var(--i-lamp-vermelha-on, none) center/100% 100%; }
.app[theme="vaulttec"] .bar, .app[theme="vaulttec"] .bar.thin, .app[theme="vaulttec"] .bar.big { height:16px; padding:4px; border-radius:3px; background:#0d0b09; box-shadow:inset 0 2px 4px #000, 0 1px 0 rgba(255,255,255,.3); display:block; font-size:1em; }
.app[theme="vaulttec"] .bar i { border-radius:0; background:#ffa62c; -webkit-mask-image:repeating-linear-gradient(90deg, #000 0 5px, transparent 5px 7px); mask-image:repeating-linear-gradient(90deg, #000 0 5px, transparent 5px 7px); } .app[theme="vaulttec"] .share .bar i, .app[theme="vaulttec"] .sp-row .bar i { background:#ffa62c; }
.app[theme="vaulttec"] .avatar { background:#1c1e1a; color:#f1ead3; border:0; box-shadow:0 0 0 2px #14130f, 0 0 0 4px #9a9c92; } .app[theme="vaulttec"] .avatar.home { box-shadow:0 0 0 2px #14130f, 0 0 0 4px #58e07a, 0 0 10px rgba(88,224,122,.5); } .app[theme="vaulttec"] .avatar.away { opacity:.7; } .app[theme="vaulttec"] .people { gap:12px; } .app[theme="vaulttec"] .people .avatar { margin:0; }
.app[theme="vaulttec"] .dpad .dp-mid { background:#161511; color:#ffa62c; opacity:1; } .app[theme="vaulttec"] .dpad .act { padding:0; border-width:7px; }
.app[theme="vaulttec"] .q-ok { color:inherit; } .app[theme="vaulttec"] .q-mid, .app[theme="vaulttec"] .q-bad { background:#c8301c; color:#fff; padding:1px 7px; border-radius:2px; } .app[theme="vaulttec"] .q-mid { background:#e8951f; color:#201000; }
.app[theme="vaulttec"] .robo-off > ha-icon, .app[theme="vaulttec"] .ok-state > ha-icon, .app[theme="vaulttec"] .big-ico ha-icon { color:inherit; }
/* quadro de avisos */
.app[theme="vaulttec"] .ins { gap:6px; } .app[theme="vaulttec"] .in { padding:8px 10px; border:13px solid transparent; border-image:var(--i-aviso-ambar, none) 26 fill / 13px; background:#d08a20 padding-box; color:#1d1000; border-radius:0; } .app[theme="vaulttec"] .in.bad { border-image-source:var(--i-aviso-vermelho, none); background-color:#b92a1c; color:#fff; } .app[theme="vaulttec"] .in.ok { border-image-source:var(--i-aviso-verde, none); background-color:#3f9a55; color:#04180a; } .app[theme="vaulttec"] .in .muted { color:inherit; }
.app[theme="vaulttec"] .in-i { background:none; color:inherit; width:34px; height:34px; margin:0; } .app[theme="vaulttec"] .in-i ha-icon { --mdc-icon-size:32px; }
/* registradores em papel */
.app[theme="vaulttec"] .chart, .app[theme="vaulttec"] .t-te_conforto .te-s, .app[theme="vaulttec"] .yr, .app[theme="vaulttec"] .tl-list { --text:#221c10; --muted:#5a4c30; --soft:rgba(70,45,10,.12); --card-border:rgba(130,62,34,.4); --good:#1f6b40; --water:#1c5a72; color:var(--text);
  border:15px solid transparent; border-image:var(--i-moldura, none) 46 / 16px; background:#e6d5a6 var(--i-tex-papel, none) 0 0/330px padding-box; box-shadow:none; }
.app[theme="vaulttec"] .chart { padding:16px 14px 26px 6px; } .app[theme="vaulttec"] .t-en_aparelho .chart { padding:8px; } .app[theme="vaulttec"] .gl { opacity:1; border-top-style:solid; border-color:rgba(168,88,58,.32); } .app[theme="vaulttec"] .avg span { background:#e6d5a6; } .app[theme="vaulttec"] .avg { opacity:.8; }
.app[theme="vaulttec"] .seg { border-radius:0 !important; } .app[theme="vaulttec"] .ghost { border-color:#5a4c30; border-radius:0; }
.app[theme="vaulttec"] .en-legend { align-self:flex-start; background:#e6d5a6 var(--i-tex-papel, none) 0 0/330px; color:#221c10; padding:5px 12px; box-shadow:0 1px 3px rgba(0,0,0,.5); font-size:.88em; }
.app[theme="vaulttec"] .swatch { border-radius:0; } .app[theme="vaulttec"] .share .swatch { box-shadow:0 0 0 1px #f1ead3; }
.app[theme="vaulttec"] .t-te_conforto .te-s { padding:14px 14px 10px 8px; } .app[theme="vaulttec"] .cz { background:none; border:1px solid rgba(130,62,34,.45); border-radius:0; } .app[theme="vaulttec"] .cz-ok { border-radius:0; } .app[theme="vaulttec"] .cz-dot i { color:#fff; box-shadow:0 0 0 2px #221c10; } .app[theme="vaulttec"] .cz-dot span { background:#e6d5a6; border-radius:0; } .app[theme="vaulttec"] .cz polyline { opacity:.8; }
.app[theme="vaulttec"] .yr { padding:14px 20px; } .app[theme="vaulttec"] .yr-gt { stroke:#e6d5a6; } .app[theme="vaulttec"] .yr-g { stroke:rgba(130,62,34,.5); } .app[theme="vaulttec"] .yr-b path { stroke-width:2.6; } .app[theme="vaulttec"] .yr-bar i { border-radius:0; }
.app[theme="vaulttec"] .tl-list { padding:6px 12px; } .app[theme="vaulttec"] .tl-dot { background:#e6d5a6; box-shadow:inset 0 0 0 2px #221c10; color:#221c10; } .app[theme="vaulttec"] .tl-row::before { background:rgba(130,62,34,.4); } .app[theme="vaulttec"] .tl-day { color:#8a2414; }
/* telas de fósforo verde */
.app[theme="vaulttec"] .t-te_temp .te-s, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .te-s, .app[theme="vaulttec"] .t-net_latencia .chart, .app[theme="vaulttec"] .spark { --text:#c4ffcf; --muted:#7dff98; --soft:rgba(93,255,128,.12); --card-border:rgba(93,255,128,.3); --c0:#d8ffdf; --c1:#5dff80; --c2:#a8f05a; --c3:#35c95c; color:var(--text);
  border:20px solid transparent; border-image:var(--i-crt, none) 62 fill / 26px; background:#0c2413 padding-box; padding:14px 12px 8px; box-shadow:none; }
.app[theme="vaulttec"] .t-net_latencia .chart { padding:14px 12px 26px 6px; } .app[theme="vaulttec"] .t-te_temp .chart, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .chart { border:0; background:none; padding:4px 0 20px; color:inherit; --text:inherit; --muted:#7dff98; --soft:rgba(93,255,128,.12); --card-border:rgba(93,255,128,.3); }
.app[theme="vaulttec"] .t-te_temp .en-legend, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .en-legend { background:none; box-shadow:none; color:#7dff98; padding:0; align-self:auto; }
.app[theme="vaulttec"] .t-te_temp .gl, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .gl, .app[theme="vaulttec"] .t-net_latencia .gl { border-color:rgba(93,255,128,.22); } .app[theme="vaulttec"] .t-net_latencia .avg span { background:#0c2413; color:#c4ffcf; } .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .guide { border-color:#7dff98; }
.app[theme="vaulttec"] .t-te_temp .ln, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .ln, .app[theme="vaulttec"] .t-net_latencia .ln, .app[theme="vaulttec"] .spark-line { stroke-width:2.2; } .app[theme="vaulttec"] .t-te_temp .ln.s1, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .ln.s1 { stroke-dasharray:9 5; } .app[theme="vaulttec"] .t-te_temp .ln.s2, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .ln.s2 { stroke-dasharray:15 4 2 4; } .app[theme="vaulttec"] .te-s .ln.out { stroke-dasharray:2 6; }
.app[theme="vaulttec"] .t-te_temp .swatch, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .swatch { width:24px; height:3px; } .app[theme="vaulttec"] .t-te_temp .swatch.s1, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .swatch.s1 { background:repeating-linear-gradient(90deg, var(--c1) 0 6px, transparent 6px 9px); } .app[theme="vaulttec"] .t-te_temp .swatch.s2, .app[theme="vaulttec"] :is(.t-te_umid, .srv-c) .swatch.s2 { background:linear-gradient(90deg, var(--c2) 0 13px, transparent 13px 16px, var(--c2) 16px 18px, transparent 18px); } .app[theme="vaulttec"] .te-s .swatch.out { height:0; border-top:2px dotted #7dff98; background:none; }
.app[theme="vaulttec"] .spark { height:96px; padding:6px; border-width:12px; border-image-width:16px; } .app[theme="vaulttec"] .spark-line { stroke:#8dffa6; } .app[theme="vaulttec"] .spark-fill { fill:#5dff80; }
.app[theme="vaulttec"] .tip { background:#e6d5a6; color:#221c10; border:1px solid #221c10; border-radius:0; }
/* casa em corte: painel sinótico esmaltado */
.app[theme="vaulttec"] .hs { border:16px solid transparent; border-image:var(--i-moldura, none) 46 / 17px; border-radius:0; background-clip:padding-box; }
.app[theme="vaulttec"] .hs { --slab:#6d7a6e; --slab2:#39443c; color:#f1ead3; } .app[theme="vaulttec"] .hs.dia { background:linear-gradient(#4d6f78, #a5b9a6 190px) padding-box; } .app[theme="vaulttec"] .hs.noite { background:linear-gradient(#0a1210, #22332b 190px) padding-box; }
.app[theme="vaulttec"] .hs-ground { background:#2a2f24; }
/* Energia no painel */
.app[theme="vaulttec"] .flx { padding:14px 12px; border:16px solid transparent; border-image:var(--i-moldura, none) 46 / 17px; background:#16221c padding-box; color:#f1ead3; --text:#f1ead3; --muted:#c9cdb8; --card-border:#4a5a50; --c0:#6fb4e8; --c1:#ff7d55; --c2:#7fe39a; --c3:#ffc964; }
.app[theme="vaulttec"] .fx-row.on .fx-node { background:#0d1511; box-shadow:0 0 12px color-mix(in srgb, var(--c) 45%, transparent); }
.app[theme="vaulttec"] .hm { padding:10px; border:15px solid transparent; border-image:var(--i-moldura, none) 46 / 16px; background:#120b05 padding-box; --muted:#d9c9a4; } .app[theme="vaulttec"] .hm i { border-radius:1px; background:color-mix(in srgb, #ffa62c var(--p), #2a1a0b); } .app[theme="vaulttec"] .hm i.now { outline-color:#fff; } .app[theme="vaulttec"] .hm-s b { background:linear-gradient(90deg, #2a1a0b, #ffa62c); border-radius:0; }
.app[theme="vaulttec"] .prs { --text:#221c10; --muted:#5a4c30; --card-border:rgba(130,62,34,.4); color:var(--text); padding:4px 14px; border:15px solid transparent; border-image:var(--i-moldura, none) 46 / 16px; background:#e6d5a6 var(--i-tex-papel, none) 0 0/330px padding-box; }
.app[theme="vaulttec"] .ct .chart { --accent:#b3301a; } .app[theme="vaulttec"] .yr-i.ct-cur { background:#b3301a; color:#fff; } .app[theme="vaulttec"] .yr-i.ct-fore { border-color:currentColor; color:inherit; } .app[theme="vaulttec"] .yr-i.ct-prev { border-color:currentColor; color:inherit; }
.app[theme="vaulttec"] .dn circle:not(.dn-bg) { stroke-width:16; } .app[theme="vaulttec"] .dn .dn-bg { stroke:#14130f; stroke-width:20; }
@container (max-width: 557px) { .app[theme="vaulttec"] .flx { padding:8px 2px; margin:0 -6px; } .app[theme="vaulttec"] .hm { padding:6px 4px; margin:0 -6px; } .app[theme="vaulttec"] .prs { padding:2px 6px; } }
/* Internet no painel */
.app[theme="vaulttec"] .cm { padding:20px 12px 16px; border:16px solid transparent; border-image:var(--i-moldura, none) 46 / 17px; background:#16221c padding-box; color:#f1ead3; --text:#f1ead3; --muted:#c9cdb8; --card-border:#4a5a50; --accent:#58e07a; }
.app[theme="vaulttec"] .cm-n .fx-node { background:#0d1511; } .app[theme="vaulttec"] .cm-n.on .fx-node { box-shadow:0 0 12px rgba(88,224,122,.4); } .app[theme="vaulttec"] .cm-n.bad .fx-node { border-color:#ff5a46; color:#ff5a46; } .app[theme="vaulttec"] .cm-w > ha-icon { color:#ff5a46; }
.app[theme="vaulttec"] .nd i { border-radius:50%; } .app[theme="vaulttec"] .hm.nd i { height:auto; aspect-ratio:1; width:min(100%, 22px); justify-self:center; align-self:center; border-radius:50%; background:none; } .app[theme="vaulttec"] .hm.nd { --card-border:#4a3a22; } .app[theme="vaulttec"] .hm.nd i.now { outline:2px solid #fff; outline-offset:1px; }
.app[theme="vaulttec"] .nd i.ok, .app[theme="vaulttec"] .hm.nd i.ok { background:#35b559; opacity:1; box-shadow:0 0 5px rgba(88,224,122,.5); } .app[theme="vaulttec"] .nd i.slow, .app[theme="vaulttec"] .hm.nd i.slow { background:#ffd25a; } .app[theme="vaulttec"] .nd i.loss, .app[theme="vaulttec"] .hm.nd i.loss { background:#ff9a2e; box-shadow:0 0 6px rgba(255,150,40,.7); } .app[theme="vaulttec"] .nd i.bad, .app[theme="vaulttec"] .hm.nd i.bad { background:#ff4a36; box-shadow:0 0 6px rgba(255,80,60,.8); }
.app[theme="vaulttec"] .nd-l i.none { box-shadow:inset 0 0 0 1.5px currentColor; } .app[theme="vaulttec"] .sv { --dw:220px; }
@container (max-width: 557px) { .app[theme="vaulttec"] .cm { padding:12px 0 8px; margin:0 -6px; } .app[theme="vaulttec"] .cm-n { width:80px; } .app[theme="vaulttec"] .hm.nd { grid-template-columns:34px repeat(24, minmax(0, 1fr)); } }
/* impressora, câmeras, cartões embutidos */
.app[theme="vaulttec"] .pp-cover { background:#1c1e1a; color:#f1ead3; border:12px solid transparent; border-image:var(--i-moldura, none) 46 fill / 13px; border-radius:0; } .app[theme="vaulttec"] .ams, .app[theme="vaulttec"] .pp-foot { border-top:2px solid var(--card-border); } .app[theme="vaulttec"] .spool.active { box-shadow:inset 0 0 0 2px #ffa62c, 0 0 9px rgba(255,160,40,.5); } .app[theme="vaulttec"] .spool-hub { fill:#14130f; }
.app[theme="vaulttec"] .cams .slot { border:14px solid transparent; border-image:var(--i-moldura, none) 46 / 15px; border-radius:0; background:#0a0a09 padding-box; }
@container (max-width: 557px) { .app[theme="vaulttec"] .tile { padding:14px 14px 24px; } .app[theme="vaulttec"] .tile-head { padding:0 12px; } .app[theme="vaulttec"] .yr { padding:10px 8px; } .app[theme="vaulttec"] .vd { grid-template-columns:repeat(auto-fit, minmax(84px, 1fr)); } }
@media (max-width: 820px) { .app[theme="vaulttec"] .clock { font-size:1.5em; } .app[theme="vaulttec"] h1 { font-size:21px; } .app[theme="vaulttec"] .top .people { gap:8px; } .app[theme="vaulttec"] .top .avatar { width:27px; height:27px; font-size:9.5px; } .app[theme="vaulttec"] .top-left .sub { font-size:.9em; } }
`;

  if (!customElements.get("casa-dashboard")) customElements.define("casa-dashboard", CasaDashboard);
  window.customCards = window.customCards || [];
  if (!window.customCards.find((c) => c.type === "casa-dashboard"))
    window.customCards.push({ type: "casa-dashboard", name: "Casa dashboard", description: "Dashboard da casa com 3 temas" });
  console.info(`%c casa-dashboard %c ${VERSION} `, "background:#f5a524;color:#1d1404;font-weight:700", "background:#222;color:#fff");
})();
