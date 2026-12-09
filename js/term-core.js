/* ═══════════════════════════════════════════════════════════════
   term-core.js — terminal engine: DOM, prompt, ANSI, keyboard,
   history, completion, command dispatch plumbing.
   ═══════════════════════════════════════════════════════════════ */
window.Kali = window.Kali || {};
(function (K) {
  'use strict';

  const C = {
    reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m', ul: '\x1b[4m',
    red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', blue: '\x1b[34m',
    magenta: '\x1b[35m', cyan: '\x1b[36m', white: '\x1b[37m',
    bred: '\x1b[91m', bgreen: '\x1b[92m', byellow: '\x1b[93m', bblue: '\x1b[94m',
    bmagenta: '\x1b[95m', bcyan: '\x1b[96m', bwhite: '\x1b[97m'
  };
  const ANSI_NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];

  function esc(s) {
    return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  }
  function el(tag, cls) { const n = document.createElement(tag); if (cls) n.className = cls; return n; }

  /* ── ANSI → spans ─────────────────────────────────────────── */
  function ansiFragment(text) {
    const frag = document.createDocumentFragment();
    const re = /\x1b\[([0-9;]*)m/g;
    let cls = [], last = 0, m;
    const push = (s) => {
      if (!s) return;
      const n = document.createElement('span');
      if (cls.length) n.className = cls.join(' ');
      n.textContent = s;
      frag.appendChild(n);
    };
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index));
      const codes = m[1].split(';').filter((x) => x !== '').map(Number);
      if (!codes.length) codes.push(0);
      codes.forEach((c) => {
        if (c === 0) cls = [];
        else if (c === 1) cls.push('ansi-bold');
        else if (c === 2) cls.push('ansi-dim');
        else if (c === 4) cls.push('ansi-underline');
        else if (c >= 30 && c <= 37) cls.push('ansi-' + ANSI_NAMES[c - 30]);
        else if (c >= 90 && c <= 97) cls.push('ansi-bright-' + ANSI_NAMES[c - 90]);
        else if (c >= 40 && c <= 47) cls.push('ansi-bg-' + ANSI_NAMES[c - 40]);
        else if (c === 39) cls = cls.filter((x) => !/^ansi-(black|red|green|yellow|blue|magenta|cyan|white)$/.test(x));
      });
      last = re.lastIndex;
    }
    push(text.slice(last));
    return frag;
  }
  function stripAnsi(s) { return String(s).replace(/\x1b\[[0-9;]*m/g, ''); }

  /* ── tokenizer ────────────────────────────────────────────── */
  function tokenize(line) {
    const out = [];
    let cur = '', quote = null;
    for (let i = 0; i < String(line).length; i++) {
      const ch = line[i];
      if (quote) {
        if (ch === quote) { quote = null; continue; }
        cur += ch; continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = ''; } continue; }
      cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  class Term {
    constructor(body, opts) {
      opts = opts || {};
      this.opts = opts;
      this.win = opts.win || null;
      this.el = el('div', 'term');
      this.el.tabIndex = 0;
      this.out = el('div', 'term-out');
      this.el.appendChild(this.out);
      body.appendChild(this.el);

      this.cwd = opts.cwd || K.FS.HOME;
      this.user = 'kali';
      this.host = 'kali';
      this.rootMode = false;
      this.mode = 'local';
      this.msf = null;
      this.sess = null;
      this.smbSess = null;

      this.buf = '';
      this.cursor = 0;
      this.hist = [];
      this.histIdx = 0;
      this.busy = false;
      this.aborted = false;
      this._timers = [];
      this.askResolve = null;
      this.env = {
        HOME: K.FS.HOME, USER: 'kali', SHELL: '/usr/bin/zsh', TERM: 'xterm-256color',
        PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', DISPLAY: ':0.0'
      };

      this.inputLine = null;
      this.el.addEventListener('keydown', (e) => this.onKey(e));
      this.el.addEventListener('mouseup', (e) => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) return;
        if (e.button === 0) this.focus();
      });
      this.el.addEventListener('contextmenu', (e) => e.stopPropagation());
      this.paintInput();
    }

    /* ── rendering ──────────────────────────────────────────── */
    write(s) {
      String(s).split('\n').forEach((part, i) => {
        if (i > 0) this.cur = null;
        if (!part) return;
        if (!this.cur) {
          this.cur = el('div', 'term-line');
          this.out.appendChild(this.cur);
        }
        this.cur.appendChild(ansiFragment(part));
      });
      this.scroll();
    }
    writeln(s) { this.write((s == null ? '' : s) + '\n'); }
    print(s) { this.write((s == null ? '' : s) + '\n'); }
    scroll() { this.out.scrollTop = this.out.scrollHeight; }
    clear() { this.out.innerHTML = ''; this.cur = null; this.inputLine = null; }

    promptHTML() {
      if (this.mode === 'remote') {
        const s = this.sess;
        return '<span class="p-user">' + esc(s.user) + '@' + esc(s.host) + '</span>:<span class="p-path">' +
          esc(s.cwd) + '</span>' + (s.user === 'root' ? '# ' : '$ ');
      }
      if (this.mode === 'meterpreter') return 'meterpreter > ';
      if (this.mode === 'msf') return '<span class="p-host">msf6</span>' +
        (this.msf && this.msf.module ? ' <span class="ansi-bright-red">' + esc(this.msf.module.split('/').slice(-1)[0]) + '</span>' : '') + ' > ';
      if (this.mode === 'smb') return 'smb: <span class="p-path">' + esc(this.smbSess.path || '\\') + '</span> > ';
      if (this.mode === 'sqlite') return 'sqlite> ';
      const path = this.cwd === K.FS.HOME ? '~' : this.cwd.replace(K.FS.HOME + '/', '~/');
      return '<span class="ansi-dim">┌──(</span><span class="p-user">' + esc(this.user) + '</span><span class="ansi-dim">㉿</span>' +
        '<span class="p-host">' + esc(this.host) + '</span><span class="ansi-dim">)-[</span><span class="p-path">' + esc(path) +
        '</span><span class="ansi-dim">]</span>\n<span class="ansi-dim">└─</span><span class="p-user">' + (this.rootMode ? '#' : '$') + '</span> ';
    }

    hideInput() {
      if (this.inputLine) { this.inputLine.remove(); this.inputLine = null; }
    }
    paintInput() {
      if (!this.inputLine) {
        this.inputLine = el('div', 'term-line term-input-line');
        this.promptEl = el('span');
        this.before = el('span', 'term-input');
        this.caret = el('span', 'term-caret');
        this.after = el('span', 'term-input');
        this.inputLine.append(this.promptEl, this.before, this.caret, this.after);
        this.out.appendChild(this.inputLine);
      }
      this.promptEl.innerHTML = this.promptHTML();
      this.before.textContent = this.buf.slice(0, this.cursor);
      this.after.textContent = this.buf.slice(this.cursor);
      this.caret.style.visibility = this.askResolve ? 'hidden' : 'visible';
      this.scroll();
    }

    echo(line) {
      const n = el('div', 'term-line term-input-line');
      const p = el('span');
      p.innerHTML = this.promptHTML();
      n.appendChild(p);
      const tx = el('span');
      tx.textContent = line;
      n.appendChild(tx);
      this.out.appendChild(n);
      this.cur = null;
      this.scroll();
    }

    /* ── helpers used by every command module ───────────────── */
    sleep(ms) {
      return new Promise((resolve) => {
        const id = setTimeout(() => {
          this._timers = this._timers.filter((x) => x.id !== id);
          resolve();
        }, ms);
        this._timers.push({ id, res: resolve });
      });
    }
    abort() {
      this.aborted = true;
      this._timers.forEach((x) => { clearTimeout(x.id); x.res(); });
      this._timers = [];
      this.write('^C\n');
    }
    ask(question, secret) {
      this.echo(question);
      this.hideInput();
      this.buf = '';
      this.cursor = 0;
      this.paintInput();
      if (secret) this.caret.style.visibility = 'hidden';
      const self = this;
      return new Promise((resolve) => {
        self.askResolve = (val) => {
          if (secret) self.echo('');
          resolve(val);
        };
      });
    }
    focusDom() {
      this.el.focus({ preventScroll: true });
      K.Term.active = this;
    }
    focus() {
      this.focusDom();
      if (this.win && K.wm && K.wm.focus) K.wm.focus(this.win);
    }
    openApp(id, opts) {
      if (K.openApp) K.openApp(id, opts);
    }
    size() { return { cols: Math.max(40, Math.floor(this.out.clientWidth / 7.6)), rows: 24 }; }

    /* ── keyboard ───────────────────────────────────────────── */
    insert(s) {
      this.buf = this.buf.slice(0, this.cursor) + s + this.buf.slice(this.cursor);
      this.cursor += s.length;
      this.paintInput();
    }
    onKey(e) {
      if (e.ctrlKey && e.altKey) return;
      const k = e.key;
      if (this.askResolve && !e.ctrlKey) {
        if (k === 'Backspace') { e.preventDefault(); this.buf = this.buf.slice(0, -1); this.cursor = this.buf.length; }
        else if (k.length === 1) { e.preventDefault(); this.buf += k; this.cursor = this.buf.length; this.caret.style.visibility = 'hidden'; }
        else if (k === 'Enter') { e.preventDefault(); this.submit(); }
        return;
      }
      if (this.busy) {
        if (e.ctrlKey && (k === 'c' || k === 'C')) { e.preventDefault(); this.abort(); }
        return;
      }
      if (e.ctrlKey) {
        if (k === 'c' || k === 'C') {
          e.preventDefault(); this.write('^C\n'); this.buf = ''; this.cursor = 0; this.paintInput(); return;
        }
        if (k === 'l' || k === 'L') { e.preventDefault(); this.clear(); this.paintInput(); return; }
        if (k === 'u' || k === 'U') { e.preventDefault(); this.buf = this.buf.slice(this.cursor); this.cursor = 0; this.paintInput(); return; }
        if (k === 'k' || k === 'K') { e.preventDefault(); this.buf = this.buf.slice(0, this.cursor); this.paintInput(); return; }
        if (k === 'a' || k === 'A') { e.preventDefault(); this.cursor = 0; this.paintInput(); return; }
        if (k === 'e' || k === 'E') { e.preventDefault(); this.cursor = this.buf.length; this.paintInput(); return; }
        if (k === 'w' || k === 'W') {
          e.preventDefault();
          const left = this.buf.slice(0, this.cursor).replace(/\s*\S+\s*$/, '');
          this.buf = left + this.buf.slice(this.cursor);
          this.cursor = left.length;
          this.paintInput(); return;
        }
        if (k === 'd' || k === 'D') {
          e.preventDefault();
          if (!this.buf) { this.writeln('logout'); if (this.win && K.wm) K.wm.close(this.win); }
          return;
        }
        return;
      }
      if (k === 'Enter') { e.preventDefault(); this.submit(); return; }
      if (k === 'Backspace') {
        e.preventDefault();
        if (this.cursor > 0) {
          this.buf = this.buf.slice(0, this.cursor - 1) + this.buf.slice(this.cursor);
          this.cursor--;
          this.paintInput();
        }
        return;
      }
      if (k === 'Delete') {
        e.preventDefault();
        this.buf = this.buf.slice(0, this.cursor) + this.buf.slice(this.cursor + 1);
        this.paintInput(); return;
      }
      if (k === 'ArrowLeft') { e.preventDefault(); this.cursor = Math.max(0, this.cursor - 1); this.paintInput(); return; }
      if (k === 'ArrowRight') { e.preventDefault(); this.cursor = Math.min(this.buf.length, this.cursor + 1); this.paintInput(); return; }
      if (k === 'Home') { e.preventDefault(); this.cursor = 0; this.paintInput(); return; }
      if (k === 'End') { e.preventDefault(); this.cursor = this.buf.length; this.paintInput(); return; }
      if (k === 'ArrowUp') {
        e.preventDefault();
        if (!this.hist.length) return;
        this.histIdx = Math.max(0, this.histIdx - 1);
        this.buf = this.hist[this.histIdx] || '';
        this.cursor = this.buf.length;
        this.paintInput(); return;
      }
      if (k === 'ArrowDown') {
        e.preventDefault();
        if (!this.hist.length) return;
        this.histIdx = Math.min(this.hist.length, this.histIdx + 1);
        this.buf = this.hist[this.histIdx] || '';
        this.cursor = this.buf.length;
        this.paintInput(); return;
      }
      if (k === 'Tab') { e.preventDefault(); this.complete(); return; }
      if (k === 'Escape') { e.preventDefault(); this.buf = ''; this.cursor = 0; this.paintInput(); return; }
      if (k.length === 1 && !e.metaKey) { e.preventDefault(); this.insert(k); }
    }

    /* ── tab completion ─────────────────────────────────────── */
    complete() {
      const upto = this.buf.slice(0, this.cursor);
      const parts = upto.split(/\s+/);
      const isFirst = parts.length === 1;
      const frag = parts[parts.length - 1];

      if (isFirst) {
        const names = Object.keys(K.Term.commands).sort();
        const hits = names.filter((n) => n.startsWith(frag));
        if (hits.length === 1) { this.buf = hits[0] + ' '; this.cursor = this.buf.length; this.paintInput(); return; }
        if (hits.length > 1) {
          const common = hits.reduce((a, b) => {
            let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
            return a.slice(0, i);
          });
          if (common.length > frag.length) {
            this.buf = common; this.cursor = common.length; this.paintInput(); return;
          }
          this.writeln('');
          this.print(hits.join('   '));
          return;
        }
        return;
      }
      /* path completion */
      const slash = frag.lastIndexOf('/');
      const dirPart = slash >= 0 ? frag.slice(0, slash + 1) : '';
      const namePart = slash >= 0 ? frag.slice(slash + 1) : frag;
      const abs = dirPart ? K.FS.abspath(dirPart, this.cwd) : this.cwd;
      const entries = K.FS.list(abs) || [];
      const hits = entries.filter((e) => e.name.startsWith(namePart));
      if (hits.length === 1) {
        const e = hits[0];
        const insert = dirPart + e.name + (e.node.type === 'dir' ? '/' : ' ');
        this.buf = upto.slice(0, upto.length - frag.length) + insert;
        this.cursor = this.buf.length;
        this.paintInput(); return;
      }
      if (hits.length > 1) {
        this.writeln('');
        this.print('  ' + hits.map((h) => h.name).join('   '));
      }
    }

    /* ── submit ─────────────────────────────────────────────── */
    submit() {
      const line = this.buf;
      const ask = this.askResolve;
      this.buf = '';
      this.cursor = 0;
      if (ask) {
        this.askResolve = null;
        this.hideInput();
        Promise.resolve().then(() => ask(line));
        return;
      }
      this.hideInput();
      if (!line.trim()) { this.paintInput(); return; }
      this.hist.push(line);
      this.histIdx = this.hist.length;
      this.echo(line);
      const self = this;
      this.busy = true;
      this.aborted = false;
      Promise.resolve()
        .then(() => K.Term.dispatch(self, line))
        .catch((err) => { self.writeln(C.red + 'error: ' + (err && err.message ? err.message : err) + C.reset); })
        .then(() => {
          self.busy = false;
          self.aborted = false;
          if (self.mode === 'closed') return;
          self.paintInput();
          self.focus();
        });
    }

    /* ── local cwd helpers ──────────────────────────────────── */
    cd(path) {
      const abs = K.FS.abspath(path || K.FS.HOME, this.cwd);
      if (!K.FS.isDir(abs, '/')) { this.print("cd: no such file or directory: " + path); return false; }
      this.cwd = abs;
      return true;
    }
  }

  K.Term = K.Term || {};
  Object.assign(K.Term, {
    commands: K.Term.commands || {},
    register(name, fn) { K.Term.commands[name] = fn; },
    C, esc, ansiFragment, stripAnsi, el, tokenize,
    active: null,
    create(body, opts) { return new Term(body, opts); },
    TermClass: Term
  });
  K.Term.col = (s, name) => C[name] + s + C.reset;

  /* Typing always reaches the active terminal: when focus has drifted to the
     page body (clicked the desktop, dismissed a dialog, …) keys are forwarded
     here so the prompt stays usable without hunting for the right pixel. */
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const t = K.Term.active;
    if (!t || !t.el || !document.body.contains(t.el)) return;
    if (K.wm && K.wm.activeWin !== t.win) return;
    if (document.activeElement !== document.body) return;
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) {
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed) return;
    }
    t.onKey(e);
  });
})(window.Kali);
