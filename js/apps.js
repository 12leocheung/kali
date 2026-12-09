/* ═══════════════════════════════════════════════════════════════
   apps.js — application registry + core desktop apps
   ═══════════════════════════════════════════════════════════════ */
window.Kali = window.Kali || {};
(function (K) {
  'use strict';
  const el = K.Term.el, esc = K.Term.esc, FS = K.FS, LAB = K.LAB;
  const $ = (s, r) => {
    if (!r) return document.querySelector(s);
    if (s[0] === '#') {
      const id = s.slice(1);
      return Array.from(r.querySelectorAll('[id]')).find((n) => n.id === id) || null;
    }
    return r.querySelector(s);
  };
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const APPS = [];
  const GUIDE_REFRESH = [];
  K.Guide = {
    refresh() { GUIDE_REFRESH.forEach((f) => { try { f(); } catch (e) {} }); }
  };
  LAB.onProgress(() => K.Guide.refresh());

  /* ═══════════════════════ Terminal ═══════════════════════ */
  APPS.push({
    id: 'terminal', name: 'Terminal', cat: 'System', icon: 'i-term', desc: 'zsh',
    w: 880, h: 540,
    mount(body, opts, win) {
      const term = K.Term.create(body, { win, cwd: opts.path });
      const id = setInterval(() => {
        if (!document.body.contains(term.el)) { clearInterval(id); return; }
        let t = 'kali@kali: ' + (term.cwd === FS.HOME ? '~' : term.cwd);
        if (term.mode === 'remote' || term.mode === 'meterpreter') t = term.sess ? term.sess.user + '@' + term.sess.host : 'session';
        if (term.mode === 'msf') t = 'msf6';
        if (win.title !== t) win.setTitle(t);
      }, 700);
      win.api.term = term;
      const prevClose = win.def;
      return { term, dispose: () => clearInterval(id) };
    },
    onFocus(win) { if (win.api && win.api.term) win.api.term.focusDom(); },
    onClose(win) { if (win.api && win.api.dispose) win.api.dispose(); }
  });

  /* ═══════════════════════ Files ═══════════════════════ */
  APPS.push({
    id: 'files', name: 'Files', cat: 'System', icon: 'i-folder', desc: 'Thunar',
    w: 900, h: 540,
    mount(body, opts, win) {
      let path = opts.path || FS.HOME;
      const history = [];
      body.innerHTML = '<div class="fm"><div class="fm-side"></div><div class="fm-main">' +
        '<div class="fm-bar"><button class="fm-nav back" title="Back"></button><button class="fm-nav up" title="Up"></button>' +
        '<div class="fm-crumb"></div><button class="fm-nav newfolder" title="New folder">+</button></div>' +
        '<div class="fm-list"></div><div class="fm-status"></div></div></div>';
      const side = $('.fm-side', body), list = $('.fm-list', body), crumb = $('.fm-crumb', body), status = $('.fm-status', body);

      const places = [
        ['Home', 'i-folder', FS.HOME], ['Desktop', 'i-folder', FS.HOME + '/Desktop'],
        ['Documents', 'i-folder', FS.HOME + '/Documents'], ['Downloads', 'i-folder', FS.HOME + '/Downloads'],
        ['Tools', 'i-folder', FS.HOME + '/tools'], ['Wordlists', 'i-folder', '/usr/share/wordlists'],
        ['/etc', 'i-folder', '/etc'], ['/tmp', 'i-folder', '/tmp'], ['root', 'i-shield', '/root']
      ];
      const renderSide = () => {
        side.innerHTML = '<div class="fm-side-title">Places</div>';
        places.forEach(([name, icon, p]) => {
          const b = el('button', 'fm-place' + (p === path ? ' on' : ''));
          b.innerHTML = '<svg><use href="#' + icon + '"/></svg><span></span>';
          b.querySelector('span').textContent = name;
          b.addEventListener('click', () => navigate(p, true));
          side.appendChild(b);
        });
      };
      const crumbFor = (p) => {
        crumb.innerHTML = '';
        const parts = p.split('/').filter(Boolean);
        const homeBtn = el('button');
        homeBtn.textContent = '/';
        homeBtn.addEventListener('click', () => navigate('/', true));
        crumb.appendChild(homeBtn);
        parts.forEach((seg, i) => {
          const s = el('span', 'slash'); s.textContent = ' › '; crumb.appendChild(s);
          const b = el('button', i === parts.length - 1 ? 'last' : '');
          b.textContent = seg;
          b.addEventListener('click', () => navigate('/' + parts.slice(0, i + 1).join('/'), true));
          crumb.appendChild(b);
        });
      };
      const render = () => {
        renderSide();
        crumbFor(path);
        const entries = FS.list(path, '/');
        list.innerHTML = '';
        const head = el('div', 'fm-row header');
        head.innerHTML = '<div>Name</div><div>Size</div><div>Modified</div>';
        list.appendChild(head);
        if (!entries) {
          list.innerHTML += '<div style="padding:20px;color:#e2637a;font-family:monospace">Permission denied</div>';
          status.textContent = 'Cannot open ' + path;
          return;
        }
        entries.forEach((e) => {
          const row = el('div', 'fm-row');
          const size = e.node.type === 'dir' ? '—' : K.Term.fmt.sizeStr(FS.size(e.node), true);
          row.innerHTML = '<div class="fm-name' + (e.node.type === 'dir' ? ' dir' : '') + '">' +
            '<svg><use href="#' + (e.node.type === 'dir' ? 'i-folder' : 'i-file') + '"/></svg><span></span></div>' +
            '<div class="fm-meta">' + size + '</div><div class="fm-meta">' + K.Term.fmt.dateStr(e.node.mtime) + '</div>';
          row.querySelector('.fm-name span').textContent = e.name;
          const openIt = () => {
            const full = (path === '/' ? '' : path) + '/' + e.name;
            if (e.node.type === 'dir') navigate(full, true);
            else K.openApp('editor', { path: full });
          };
          row.addEventListener('dblclick', openIt);
          row.addEventListener('click', () => {
            $$('.fm-row.sel', list).forEach((r) => r.classList.remove('sel'));
            row.classList.add('sel');
          });
          row.addEventListener('contextmenu', (ev) => {
            ev.preventDefault();
            const full = (path === '/' ? '' : path) + '/' + e.name;
            K.wm.showCtx(ev.clientX, ev.clientY, [
              { label: 'Open', icon: 'i-file', run: openIt },
              { label: 'Open in editor', icon: 'i-file', run: () => K.openApp('editor', { path: full }) },
              { sep: true },
              { label: 'Delete', icon: 'i-shield', run: () => { FS.rm(full, '/', true); render(); } }
            ]);
          });
          list.appendChild(row);
        });
        const files = entries.filter((e) => e.node.type === 'file').length;
        status.textContent = entries.length + ' items · ' + (entries.length - files) + ' folders, ' + files + ' files · ' + path;
      };
      const navigate = (p, record) => {
        if (!FS.isDir(p, '/')) return;
        if (record) history.push(path);
        path = p;
        win.setTitle('Files — ' + (p === FS.HOME ? 'Home' : p.split('/').pop() || '/'));
        render();
      };
      $('.back', body).innerHTML = '<svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      $('.up', body).innerHTML = '<svg viewBox="0 0 16 16"><path d="M8 12V4M4 8l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      $('.back', body).addEventListener('click', () => { const p = history.pop(); if (p) { path = p; render(); } });
      $('.up', body).addEventListener('click', () => navigate(FS.parentPath(path) || '/', true));
      $('.newfolder', body).addEventListener('click', () => {
        let n = 1;
        while (FS.exists((path === '/' ? '' : path) + '/New Folder' + (n > 1 ? ' ' + n : ''), '/')) n++;
        FS.mkdir((path === '/' ? '' : path) + '/New Folder' + (n > 1 ? ' ' + n : ''), '/');
        render();
      });
      const off = FS.onChange(() => { if (document.body.contains(body)) render(); else off(); });
      win.setTitle('Files — ' + (path === FS.HOME ? 'Home' : path.split('/').pop()));
      render();
      return {};
    }
  });

  /* ═══════════════════════ Text editor ═══════════════════════ */
  APPS.push({
    id: 'editor', name: 'Text Editor', cat: 'System', icon: 'i-file', desc: 'mousepad',
    w: 760, h: 540,
    mount(body, opts, win) {
      let path = opts.path || '';
      if (path && !/^\//.test(path)) path = FS.abspath(path, opts.cwd || FS.HOME);
      body.innerHTML = '<div class="ed"><div class="ed-bar"><span class="path"></span>' +
        '<span class="state mono"></span><button class="ed-btn reload">Reload</button>' +
        '<button class="ed-btn primary save">Save</button></div>' +
        '<textarea class="ed-area" spellcheck="false"></textarea></div>';
      const area = $('.ed-area', body), state = $('.state', body), pathEl = $('.path', body);
      let dirty = false;
      const load = () => {
        if (!path) { area.value = ''; pathEl.textContent = 'untitled'; return; }
        const r = FS.read(path, '/');
        if (!r.ok) { area.value = ''; pathEl.textContent = path + ' — ' + r.err; return; }
        if (r.virtual) {
          area.value = '# ' + path + '\n# (generated wordlist — ' + FS.virtualCount(r.node).toLocaleString('en-US') + ' lines, read only)\n' +
            FS.virtualLine(r.node, 0) + '\n' + FS.virtualLine(r.node, 1) + '\n…';
          area.readOnly = true;
        } else {
          area.value = r.content;
          area.readOnly = false;
        }
        pathEl.textContent = path;
        state.textContent = FS.size(r.node).toLocaleString('en-US') + ' bytes';
        dirty = false;
      };
      const save = () => {
        if (!path) {
          path = FS.HOME + '/untitled.txt';
          FS.write(path, area.value, '/');
        } else {
          const r = FS.write(path, area.value, '/');
          if (!r.ok) { state.textContent = 'error: ' + r.err; return; }
        }
        dirty = false;
        state.textContent = 'saved ' + new Date().toLocaleTimeString();
        win.setTitle('Text Editor — ' + path.split('/').pop());
      };
      area.addEventListener('input', () => {
        dirty = true;
        state.textContent = 'modified';
      });
      area.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
        if (e.key === 'Tab') {
          e.preventDefault();
          const s = area.selectionStart;
          area.value = area.value.slice(0, s) + '  ' + area.value.slice(area.selectionEnd);
          area.selectionStart = area.selectionEnd = s + 2;
        }
      });
      $('.save', body).addEventListener('click', save);
      $('.reload', body).addEventListener('click', load);
      win.setTitle('Text Editor — ' + (path ? path.split('/').pop() : 'untitled'));
      load();
      return {};
    }
  });

  /* ═══════════════════════ Lab Guide ═══════════════════════ */
  APPS.push({
    id: 'guide', name: 'Lab Guide', cat: 'System', icon: 'i-book', desc: '9 missions',
    w: 940, h: 600, singleton: true,
    mount(body, opts, win) {
      let current = 0;
      body.innerHTML = '<div class="guide"><div class="guide-list"></div><div class="guide-main"></div></div>';
      const list = $('.guide-list', body), main = $('.guide-main', body);
      const P = LAB.progress;

      const countDone = (s) => s.objectives.filter((o) => { try { return o.check(P); } catch (e) { return false; } }).length;
      const render = () => {
        list.innerHTML = '';
        LAB.SCENARIOS.forEach((s, i) => {
          const done = countDone(s), total = s.objectives.length;
          const b = el('button', 'gi' + (i === current ? ' on' : '') + (done === total ? ' done' : ''));
          b.innerHTML = '<span class="dot">' + (done === total ? '✓' : '') + '</span><span class="gi-t"></span>';
          const t = b.querySelector('.gi-t');
          t.textContent = s.title;
          const sub = el('span', 'gi-s');
          sub.textContent = s.sub + ' · ' + done + '/' + total;
          t.appendChild(sub);
          b.addEventListener('click', () => { current = i; render(); });
          list.appendChild(b);
        });

        const s = LAB.SCENARIOS[current];
        const done = countDone(s);
        main.innerHTML = '';
        const h = el('h2'); h.textContent = s.title; main.appendChild(h);
        const sub = el('div', 'g-diff');
        sub.textContent = s.sub + ' · ' + done + '/' + s.objectives.length + ' objectives complete';
        main.appendChild(sub);
        const brief = el('p', 'app-p'); brief.textContent = s.brief; main.appendChild(brief);
        s.objectives.forEach((o) => {
          const ok = (() => { try { return o.check(P); } catch (e) { return false; } })();
          const d = el('div', 'obj' + (ok ? ' ok' : ''));
          d.innerHTML = '<span class="chk">' + (ok ? '✓' : '') + '</span><div><div class="o-t"></div><div class="o-h"></div></div>';
          d.querySelector('.o-t').textContent = o.text;
          d.querySelector('.o-h').textContent = o.cmd;
          main.appendChild(d);
        });
        const hint = el('div', 'hintbox');
        hint.innerHTML = '<b>Hint</b><br>' + s.hint;
        main.appendChild(hint);
        const note = el('div', 'hintbox');
        note.style.background = '#1a1f26';
        note.style.borderColor = '#2c333c';
        note.innerHTML = '<b>Note</b><br>All targets are simulated inside this page. Close the guide, open a terminal and use the commands above — progress ticks automatically.';
        main.appendChild(note);
      };
      GUIDE_REFRESH.push(render);
      render();
      return { render };
    },
    onFocus(win) { if (win.api && win.api.render) win.api.render(); },
    onReopen(win) { K.Guide.refresh(); }
  });

  /* ═══════════════════════ Settings ═══════════════════════ */
  APPS.push({
    id: 'settings', name: 'Settings', cat: 'System', icon: 'i-gear', desc: 'XFCE appearance',
    w: 720, h: 560, singleton: true,
    mount(body) {
      body.innerHTML = '<div class="app"><div class="app-scroll"></div></div>';
      const s = $('.app-scroll', body);
      const wall = K.store.get('kali.wallpaper', 'dragon');
      const fs = K.store.get('kali.termfont', '13.2');
      s.innerHTML =
        '<h2 class="app-h1">Appearance</h2>' +
        '<p class="app-p">Session settings for this virtual Kali desktop. Changes apply immediately.</p>' +
        '<div class="card"><h3>Wallpaper</h3><div class="wall-pick">' +
        '<div class="wp" data-w="dragon" style="background-image:url(assets/wallpaper.jpg)"></div>' +
        '<div class="wp" data-w="dark" style="background:linear-gradient(160deg,#12161c,#0a0d11 60%,#0d1219)"></div>' +
        '<div class="wp" data-w="blue" style="background:radial-gradient(circle at 30% 20%,#1d3b6b,#0a1018 70%)"></div>' +
        '</div></div>' +
        '<div class="card"><h3>Terminal</h3>' +
        '<div class="set-row"><div class="grow"><div class="sr-t">Font size</div><div class="sr-s">Applies to all terminals</div></div>' +
        '<input type="range" min="11" max="17" step="0.4" value="' + fs + '" id="fontrange" style="width:170px">' +
        '<span class="mono muted" id="fontval">' + fs + 'px</span></div></div>' +
        '<div class="card"><h3>Practice environment</h3>' +
        '<div class="set-row"><div class="grow"><div class="sr-t">Lab progress</div><div class="sr-s">Objective ticks across all missions</div></div>' +
        '<button class="btn" id="resetprogress">Reset progress</button></div>' +
        '<div class="set-row" style="border-bottom:0"><div class="grow"><div class="sr-t">Filesystem</div><div class="sr-s">Restores ~/Documents, Desktop and wordlists to defaults</div></div>' +
        '<button class="btn danger" id="resetfs">Restore files</button></div></div>' +
        '<div class="card"><h3>About</h3><p class="app-p" style="margin:0">Kali GNU/Linux 2024.4 · XFCE 4.18 · kernel 6.8.11-amd64<br>' +
        'This is an interactive simulation for practising ethical hacking workflows. Nothing here touches a real network, and every tool output you see is generated locally. Use it to build muscle memory before you work on authorised systems.</p>' +
        '<p class="app-p" style="margin:10px 0 0">Offline simulator · no telemetry · progress stored in your browser.</p></div>';

      const paintWp = () => {
        const wallEl = $('#wallpaper');
        const v = K.store.get('kali.wallpaper', 'dragon');
        wallEl.className = 'wallpaper' + (v === 'dragon' ? '' : ' plain');
        if (v === 'blue') wallEl.style.background = 'radial-gradient(circle at 30% 20%,#1d3b6b,#0a1018 70%)';
        else if (v === 'dark') wallEl.style.background = 'linear-gradient(160deg,#12161c,#0a0d11 60%,#0d1219)';
        else wallEl.style.background = '';
        $$('.wp', s).forEach((w) => w.classList.toggle('on', w.dataset.w === v));
      };
      paintWp();
      $$('.wp', s).forEach((w) => w.addEventListener('click', () => {
        K.store.set('kali.wallpaper', w.dataset.w);
        paintWp();
        K.notify('Wallpaper changed', 'Desktop appearance updated', 'ok');
      }));
      $('#fontrange', s).addEventListener('input', (e) => {
        const v = e.target.value;
        K.store.set('kali.termfont', v);
        document.documentElement.style.setProperty('--term-size', v + 'px');
        $('#fontval', s).textContent = v + 'px';
      });
      $('#resetprogress', s).addEventListener('click', () => {
        K.store.del('kali.lab.v1');
        Object.keys(LAB.progress).forEach((k) => { LAB.progress[k] = {}; });
        K.Guide.refresh();
        K.notify('Lab progress cleared', 'All missions reset', 'ok');
      });
      $('#resetfs', s).addEventListener('click', () => {
        FS.reset();
        K.notify('Filesystem restored', 'Default lab files recreated', 'ok');
      });
      return {};
    }
  });

  K.APPS = APPS;
  K.DOCK = ['terminal', 'files', 'browser', 'zenmap', 'wireshark', 'guide', 'editor', 'settings'];
})(window.Kali);
