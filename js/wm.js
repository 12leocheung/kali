/* ═══════════════════════════════════════════════════════════════
   wm.js — window manager, panel, dock, app menu, notifications
   ═══════════════════════════════════════════════════════════════ */
window.Kali = window.Kali || {};
(function (K) {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const el = K.Term.el;

  const W = {
    windows: [], z: 100, cascade: 0, currentWs: 1,
    active: null
  };

  /* ── window creation ──────────────────────────────────────── */
  function clampPos(x, y, w, h) {
    const maxX = window.innerWidth - 120;
    const maxY = window.innerHeight - 80;
    return {
      x: Math.max(-w + 160, Math.min(x, maxX)),
      y: Math.max(32, Math.min(y, maxY))
    };
  }

  function open(def, opts) {
    opts = opts || {};
    const layer = $('#windows-layer');
    const w = Math.min(opts.w || def.w || 780, window.innerWidth - 40);
    const h = Math.min(opts.h || def.h || 520, window.innerHeight - 100);
    const step = (W.cascade++ % 7) * 26;
    const pos = clampPos(Math.round((window.innerWidth - w) / 2) - 60 + step, 70 + step, w, h);

    const winEl = el('div', 'window');
    winEl.style.width = w + 'px';
    winEl.style.height = h + 'px';
    winEl.style.left = pos.x + 'px';
    winEl.style.top = pos.y + 'px';
    winEl.innerHTML =
      '<div class="titlebar">' +
      '<svg class="wicon"><use href="#' + (def.icon || 'i-file') + '"/></svg>' +
      '<span class="wtitle"></span>' +
      '<div class="wbtns">' +
      '<button class="wbtn min" title="Minimize"><svg viewBox="0 0 12 12"><path d="M2.5 6h7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>' +
      '<button class="wbtn max" title="Maximize"><svg viewBox="0 0 12 12"><rect x="2.6" y="2.6" width="6.8" height="6.8" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button>' +
      '<button class="wbtn close" title="Close"><svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>' +
      '</div></div><div class="wbody"></div><div class="wresize"></div>';
    layer.appendChild(winEl);

    const win = {
      id: 'w' + Date.now() + Math.floor(Math.random() * 999),
      app: def.id, def, el: winEl, body: $('.wbody', winEl),
      title: opts.title || def.name, minimized: false, maximized: false,
      ws: W.currentWs, api: {}, prevRect: null
    };
    win.setTitle = (t) => {
      win.title = t;
      $('.wtitle', winEl).textContent = t;
      renderTasks();
    };
    W.windows.push(win);
    $('.wtitle', winEl).textContent = win.title;

    /* buttons */
    $('.wbtn.close', winEl).addEventListener('click', (e) => { e.stopPropagation(); close(win); });
    $('.wbtn.min', winEl).addEventListener('click', (e) => { e.stopPropagation(); minimize(win); });
    $('.wbtn.max', winEl).addEventListener('click', (e) => { e.stopPropagation(); toggleMax(win); });
    $('.titlebar', winEl).addEventListener('dblclick', () => toggleMax(win));
    winEl.addEventListener('mousedown', () => focus(win));

    /* drag */
    const tb = $('.titlebar', winEl);
    tb.addEventListener('mousedown', (e) => {
      if (e.target.closest('.wbtn') || win.maximized) return;
      e.preventDefault();
      focus(win);
      const startX = e.clientX, startY = e.clientY;
      const ox = winEl.offsetLeft, oy = winEl.offsetTop;
      winEl.classList.add('dragging');
      const move = (ev) => {
        const nx = Math.max(-winEl.offsetWidth + 160, Math.min(window.innerWidth - 100, ox + ev.clientX - startX));
        const ny = Math.max(30, Math.min(window.innerHeight - 50, oy + ev.clientY - startY));
        winEl.style.left = nx + 'px';
        winEl.style.top = ny + 'px';
      };
      const up = () => {
        winEl.classList.remove('dragging');
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    });

    /* resize */
    const rz = $('.wresize', winEl);
    rz.addEventListener('mousedown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const sx = e.clientX, sy = e.clientY;
      const ow = winEl.offsetWidth, oh = winEl.offsetHeight;
      const move = (ev) => {
        winEl.style.width = Math.max(320, ow + ev.clientX - sx) + 'px';
        winEl.style.height = Math.max(160, oh + ev.clientY - sy) + 'px';
        winEl.dispatchEvent(new CustomEvent('winresize'));
      };
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    });

    try {
      if (def.mount) win.api = def.mount(win.body, opts, win) || {};
    } catch (err) {
      win.body.innerHTML = '<div style="padding:16px;color:#e2637a;font-family:monospace">' +
        'app failed to start:<br>' + K.Term.esc(String(err && err.stack || err)) + '</div>';
    }

    focus(win);
    renderTasks();
    W.cascade = 0;
    return win;
  }

  function focus(win) {
    if (!win || win.minimized) return;
    W.active = win;
    W.windows.forEach((w) => w.el.classList.toggle('focused', w === win));
    win.el.style.zIndex = ++W.z;
    renderTasks();
    if (win.def && win.def.onFocus) { try { win.def.onFocus(win); } catch (e) {} }
  }

  function minimize(win) {
    win.minimized = true;
    win.el.classList.add('minimized');
    renderTasks();
  }
  function restore(win) {
    win.minimized = false;
    win.el.classList.remove('minimized');
    if (win.ws !== W.currentWs) setWs(win.ws);
    focus(win);
    if (win.def && win.def.onFocus) { try { win.def.onFocus(win); } catch (e) {} }
  }
  function toggleMax(win) {
    if (win.maximized) {
      win.maximized = false;
      win.el.classList.remove('maximized');
      if (win.prevRect) {
        win.el.style.left = win.prevRect.l; win.el.style.top = win.prevRect.t;
        win.el.style.width = win.prevRect.w; win.el.style.height = win.prevRect.h;
      }
    } else {
      win.prevRect = { l: win.el.style.left, t: win.el.style.top, w: win.el.style.width, h: win.el.style.height };
      win.maximized = true;
      win.el.classList.add('maximized');
      Object.assign(win.el.style, { left: '0px', top: '0px', width: '100%', height: '100%' });
    }
    win.el.dispatchEvent(new CustomEvent('winresize'));
  }
  function close(win) {
    if (win.def && win.def.onClose) { try { win.def.onClose(win); } catch (e) {} }
    win.el.remove();
    W.windows = W.windows.filter((w) => w !== win);
    if (W.active === win) W.active = W.windows.filter((w) => !w.minimized).slice(-1)[0] || null;
    if (W.active) focus(W.active);
    renderTasks();
  }
  function closeByEl(node) {
    const w = W.windows.find((x) => x.el === node || x.el.contains(node));
    if (w) close(w);
  }

  /* ── workspaces + taskbar ─────────────────────────────────── */
  function setWs(n) {
    W.currentWs = n;
    W.windows.forEach((w) => {
      w.el.style.display = w.ws === n ? '' : 'none';
    });
    renderWs();
    renderTasks();
  }
  function renderWs() {
    const box = $('#workspaces');
    box.innerHTML = '';
    for (let i = 1; i <= 4; i++) {
      const b = el('button', 'ws' + (i === W.currentWs ? ' on' : ''));
      b.textContent = i;
      b.title = 'Workspace ' + i;
      b.addEventListener('click', () => setWs(i));
      box.appendChild(b);
    }
  }
  function renderTasks() {
    const list = $('#tasklist');
    if (!list) return;
    list.innerHTML = '';
    W.windows.filter((w) => w.ws === W.currentWs).forEach((w) => {
      const b = el('button', 'task' + (W.active === w && !w.minimized ? ' active' : ''));
      b.innerHTML = '<svg><use href="#' + (w.def.icon || 'i-file') + '"/></svg><span></span>';
      b.querySelector('span').textContent = w.title;
      b.title = w.title;
      b.addEventListener('click', () => {
        if (W.active === w && !w.minimized) minimize(w);
        else if (w.minimized) restore(w);
        else focus(w);
      });
      list.appendChild(b);
    });
  }

  /* ── dock ─────────────────────────────────────────────────── */
  function renderDock() {
    const dock = $('#dock');
    if (!dock) return;
    dock.innerHTML = '';
    (K.DOCK || []).forEach((id) => {
      const def = (K.APPS || []).find((a) => a.id === id);
      if (!def) return;
      const b = el('button', 'dock-item');
      b.innerHTML = '<svg><use href="#' + def.icon + '"/></svg><span class="dock-tip"></span>';
      b.querySelector('.dock-tip').textContent = def.name;
      b.title = def.name;
      b.addEventListener('click', () => K.openApp(id));
      dock.appendChild(b);
    });
    const sep = el('div', 'dock-sep');
    dock.appendChild(sep);
    const showDesktop = el('button', 'dock-item');
    showDesktop.innerHTML = '<svg><use href="#i-folder"/></svg><span class="dock-tip"></span>';
    showDesktop.querySelector('.dock-tip').textContent = 'Show desktop';
    showDesktop.addEventListener('click', () => {
      W.windows.forEach((w) => { if (w.ws === W.currentWs) minimize(w); });
    });
    dock.appendChild(showDesktop);
  }

  /* ── app menu ─────────────────────────────────────────────── */
  function renderMenu(filter) {
    const body = $('#menu-body');
    if (!body) return;
    const q = (filter || '').toLowerCase().trim();
    body.innerHTML = '';
    const cats = {};
    (K.APPS || []).forEach((a) => {
      if (q && !(a.name + ' ' + a.cat + ' ' + (a.desc || '')).toLowerCase().includes(q)) return;
      (cats[a.cat] = cats[a.cat] || []).push(a);
    });
    const order = ['System', 'Information Gathering', 'Web', 'Exploitation', 'Passwords', 'Wireless', 'Sniffing', 'Utilities'];
    order.concat(Object.keys(cats).filter((c) => !order.includes(c))).forEach((cat) => {
      if (!cats[cat]) return;
      const h = el('div', 'menu-cat');
      h.textContent = cat;
      body.appendChild(h);
      cats[cat].forEach((a) => {
        const b = el('button', 'menu-item');
        b.innerHTML = '<svg><use href="#' + a.icon + '"/></svg><span class="mi-name"></span><span class="mi-desc"></span>';
        b.querySelector('.mi-name').textContent = a.name;
        b.querySelector('.mi-desc').textContent = a.desc || '';
        b.addEventListener('click', () => { hideMenu(); K.openApp(a.id); });
        body.appendChild(b);
      });
    });
    if (!body.children.length) {
      body.innerHTML = '<div class="menu-cat">no matches</div>';
    }
  }
  function showMenu() {
    $('#app-menu').classList.remove('hidden');
    $('#menu-search').value = '';
    renderMenu('');
    $('#menu-search').focus();
  }
  function hideMenu() { $('#app-menu').classList.add('hidden'); }

  /* ── context menu ─────────────────────────────────────────── */
  function showCtx(x, y, items) {
    const m = $('#ctx-menu');
    m.innerHTML = '';
    items.forEach((it) => {
      if (it.sep) { m.appendChild(el('div', 'ctx-sep')); return; }
      const b = el('button', 'ctx-item');
      b.innerHTML = '<svg><use href="#' + (it.icon || 'i-file') + '"/></svg><span></span>' + (it.kbd ? '<span class="kbd"></span>' : '');
      b.querySelector('span').textContent = it.label;
      if (it.kbd) b.querySelector('.kbd').textContent = it.kbd;
      b.addEventListener('click', () => { hideCtx(); it.run(); });
      m.appendChild(b);
    });
    m.classList.remove('hidden');
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px';
    m.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px';
  }
  function hideCtx() { $('#ctx-menu').classList.add('hidden'); }

  /* ── notifications ────────────────────────────────────────── */
  function notify(title, sub, kind) {
    const box = $('#toasts');
    if (!box) return;
    const t = el('div', 'toast ' + (kind || ''));
    t.innerHTML = '<b></b>' + (sub ? '<div class="t-sub"></div>' : '');
    t.querySelector('b').textContent = title;
    if (sub) t.querySelector('.t-sub').textContent = sub;
    box.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity .25s, transform .25s';
      t.style.opacity = '0';
      t.style.transform = 'translateY(6px)';
      setTimeout(() => t.remove(), 300);
    }, 4200);
  }

  /* ── public API ───────────────────────────────────────────── */
  K.wm = {
    get windows() { return W.windows; },
    get activeWin() { return W.active; },
    open, focus, close, closeByEl, minimize, restore, toggleMax,
    setWs, renderTasks, renderDock, renderMenu, showMenu, hideMenu,
    showCtx, hideCtx, notify,
    openApp(id, opts) {
      const def = (K.APPS || []).find((a) => a.id === id);
      if (!def) { console.warn('unknown app', id); return null; }
      if (def.singleton) {
        const found = W.windows.find((w) => w.app === id);
        if (found) {
          if (found.minimized) restore(found); else focus(found);
          if (def.onReopen) { try { def.onReopen(found, opts); } catch (e) {} }
          return found;
        }
      }
      return open(def, opts);
    }
  };
  K.openApp = K.wm.openApp;
  K.notify = notify;

  /* ── global chrome wiring ─────────────────────────────────── */
  function bindChrome() {
    renderWs();
    renderDock();
    renderTasks();

    $('#menu-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const m = $('#app-menu');
      if (m.classList.contains('hidden')) showMenu(); else hideMenu();
    });
    $('#menu-search').addEventListener('input', (e) => renderMenu(e.target.value));
    $('#menu-search').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { hideMenu(); return; }
      if (e.key === 'Enter') {
        const first = $('#menu-body .menu-item');
        if (first) first.click();
      }
      e.stopPropagation();
    });
    $('#menu-lock').addEventListener('click', () => { hideMenu(); K.lock(); });
    $('#menu-logout').addEventListener('click', () => { hideMenu(); K.logout(); });

    $('#tray-net').addEventListener('click', () => {
      notify('lab0 — connected', '10.10.10.42/24 · gateway 10.10.10.1 · 8 lab hosts', 'ok');
    });
    $('#tray-vol').addEventListener('click', () => notify('Volume 78%', 'Built-in Audio Analog Stereo', ''));

    /* desktop context menu */
    $('#desktop').addEventListener('contextmenu', (e) => {
      if (e.target.closest('.window') || e.target.closest('.panel') || e.target.closest('.dock')) return;
      e.preventDefault();
      showCtx(e.clientX, e.clientY, [
        { label: 'Open Terminal', icon: 'i-term', kbd: 'Ctrl+Alt+T', run: () => K.openApp('terminal') },
        { label: 'Lab Guide', icon: 'i-book', run: () => K.openApp('guide') },
        { sep: true },
        { label: 'Files', icon: 'i-folder', run: () => K.openApp('files') },
        { label: 'Change Wallpaper', icon: 'i-gear', run: () => K.openApp('settings') },
        { sep: true },
        { label: 'Lock Screen', icon: 'i-shield', run: () => K.lock() }
      ]);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#ctx-menu')) hideCtx();
      if (!e.target.closest('#app-menu') && !e.target.closest('#menu-btn')) hideMenu();
    });

    /* clock */
    const tick = () => {
      const d = new Date();
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      $('#clock .clock-time').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      $('#clock .clock-date').textContent = days[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + ' ' + mon[d.getMonth()];
      const lt = $('#login-time'), ld = $('#login-date');
      if (lt) lt.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      if (ld) ld.textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    };
    tick();
    setInterval(tick, 15000);

    /* shortcuts */
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.altKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault(); K.openApp('terminal'); return;
      }
      if (e.ctrlKey && e.altKey && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault(); K.lock(); return;
      }
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        const open = W.windows.filter((w) => !w.minimized && w.ws === W.currentWs);
        if (open.length < 2) return;
        const idx = open.indexOf(W.active);
        focus(open[(idx + 1) % open.length]);
        return;
      }
      if (e.key === 'Escape') { hideMenu(); hideCtx(); }
    });

    /* desktop icons */
    const icons = $('#desktop-icons');
    const desk = [
      { name: 'Home', icon: 'i-folder', run: () => K.openApp('files', { path: '/home/kali' }) },
      { name: 'Terminal', icon: 'i-term', run: () => K.openApp('terminal') },
      { name: 'Lab Guide', icon: 'i-book', run: () => K.openApp('guide') }
    ];
    desk.forEach((d) => {
      const b = el('button', 'dicon');
      b.innerHTML = '<svg><use href="#' + d.icon + '"/></svg><span></span>';
      b.querySelector('span').textContent = d.name;
      b.addEventListener('dblclick', d.run);
      b.addEventListener('click', () => {
        icons.querySelectorAll('.dicon').forEach((n) => n.classList.remove('sel'));
        b.classList.add('sel');
      });
      icons.appendChild(b);
    });
    $('#wallpaper').addEventListener('dblclick', (e) => {
      if (!e.target.closest('.dicon')) return;
    });
  }

  K.bindChrome = bindChrome;
})(window.Kali);
