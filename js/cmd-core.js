/* ═══════════════════════════════════════════════════════════════
   cmd-core.js — filesystem, system and package commands
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const C = K.Term.C, esc = K.Term.esc, reg = K.Term.register, FS = K.FS;

  /* ── formatting helpers ───────────────────────────────────── */
  function pad(s, n) { s = String(s); return s.length >= n ? s : s + ' '.repeat(n - s.length); }
  function padL(s, n) { s = String(s); return s.length >= n ? s : ' '.repeat(n - s.length) + s; }
  function sizeStr(bytes, human) {
    if (!human) return String(bytes);
    if (bytes < 1024) return bytes + 'B';
    const u = ['K', 'M', 'G', 'T'];
    let v = bytes / 1024, i = 0;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return (v < 10 ? v.toFixed(1) : Math.round(v)) + u[i];
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dateStr(d) {
    d = d instanceof Date ? d : new Date(d);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60 * 60 * 24 * 180) {
      return pad(MON[d.getMonth()], 3) + ' ' + padL(d.getDate(), 2) + ' ' + padL(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), 5);
    }
    return pad(MON[d.getMonth()], 3) + ' ' + padL(d.getDate(), 2) + '  ' + d.getFullYear();
  }
  function modeStr(node) {
    const t = node.type === 'dir' ? 'd' : '-';
    const m = node.mode || 0o644;
    const bit = (n, c) => (m & n ? c : '-');
    return t + bit(0o400, 'r') + bit(0o200, 'w') + bit(0o100, 'x') +
      bit(0o040, 'r') + bit(0o020, 'w') + bit(0o010, 'x') +
      bit(0o004, 'r') + bit(0o002, 'w') + bit(0o001, 'x');
  }
  function colorName(name, node) {
    if (node.type === 'dir') return C.bold + C.blue + name + C.reset;
    if (node.node && node.node.type) { /* noop */ }
    if (node.mode & 0o111) return C.bgreen + name + C.reset;
    if (/\.(txt|md|log|conf|sh|py|json|csv)$/.test(name)) return name;
    return C.white + name + C.reset;
  }
  function lsColor(name, node) {
    if (node.type === 'dir') return C.bold + C.blue + name + C.reset;
    if ((node.mode || 0) & 0o111) return C.bgreen + name + C.reset;
    if (node.virtual) return C.cyan + name + C.reset;
    return name;
  }
  function longLine(name, node, human) {
    return modeStr(node) + ' 1 ' + pad(node.owner || 'kali', 8) + pad(node.group || 'kali', 8) +
      padL(sizeStr(FS.size(node) || (node.type === 'dir' ? 4096 : 0), human), 9) + ' ' +
      dateStr(node.mtime) + ' ' + lsColor(name, node);
  }
  function readLines(t, path) {
    const r = FS.read(path, t.cwd);
    if (!r.ok) { t.print('cat: ' + path + ': ' + r.err); return null; }
    if (r.virtual) {
      const n = Math.min(FS.virtualCount(r.node), 60);
      const out = [];
      for (let i = 0; i < n; i++) out.push(FS.virtualLine(r.node, i));
      t.writeln(out.join('\n'));
      t.writeln(C.yellow + '… ' + FS.virtualCount(r.node).toLocaleString('en-US') + ' lines / ' +
        sizeStr(FS.size(r.node), true) + ' total (truncated)' + C.reset);
      return null;
    }
    return r.content.replace(/\n$/, '').split('\n');
  }
  K.Term.fmt = { pad, padL, sizeStr, dateStr, modeStr };

  /* ── ls ───────────────────────────────────────────────────── */
  reg('ls', async (t, a) => {
    let long = false, all = false, human = false, one = false;
    const paths = [];
    a.forEach((x) => {
      if (x.startsWith('--')) { if (x === '--all') all = true; if (x === '--human-readable') human = true; return; }
      if (x.startsWith('-') && x.length > 1) {
        x.slice(1).split('').forEach((f) => {
          if (f === 'l') long = true; else if (f === 'a') all = true;
          else if (f === 'h') human = true; else if (f === '1') one = true;
        });
        return;
      }
      paths.push(x);
    });
    const targets = paths.length ? paths : ['.'];
    let first = true;
    for (const p of targets) {
      const node = FS.resolve(p, t.cwd);
      if (!node) { t.writeln("ls: cannot access '" + p + "': No such file or directory"); continue; }
      if (targets.length > 1) { if (!first) t.writeln(''); t.writeln(p + ':'); first = false; }
      if (node.type === 'file') { t.writeln(long ? longLine(FS.basename(p), node, human) : lsColor(FS.basename(p), node)); continue; }
      let entries = FS.list(p, t.cwd) || [];
      if (all) {
        const parent = FS.resolve(FS.parentPath(FS.abspath(p, t.cwd)), '/') || node;
        entries = [{ name: '.', node }, { name: '..', node: parent }].concat(entries);
      } else entries = entries.filter((e) => !e.name.startsWith('.'));
      if (long) {
        t.writeln('total ' + Math.max(4, entries.length * 4));
        entries.forEach((e) => t.writeln(longLine(e.name, e.node, human)));
      } else if (one) {
        entries.forEach((e) => t.writeln(lsColor(e.name, e.node)));
      } else {
        const width = 26;
        const cols = Math.max(1, Math.floor(t.size().cols / width));
        let row = '';
        entries.forEach((e, i) => {
          const raw = e.name + (e.node.type === 'dir' ? '/' : '');
          row += lsColor(raw, e.node) + ' '.repeat(Math.max(1, width - raw.length));
          if ((i + 1) % cols === 0) { t.writeln(row.trimEnd()); row = ''; }
        });
        if (row) t.writeln(row.trimEnd());
      }
    }
  });

  reg('cd', async (t, a) => { t.cd(a[0] === '-' ? (t.prevCwd || FS.HOME) : (a[0] || FS.HOME)); t.prevCwd = t.cwd; });
  reg('pwd', async (t) => t.writeln(t.cwd));
  reg('cat', async (t, a) => {
    if (!a.length) { t.writeln('cat: missing file operand'); return; }
    a.forEach((p) => {
      const lines = readLines(t, p);
      if (lines) t.writeln(lines.join('\n'));
    });
  });
  reg('less', async (t, a) => K.Term.commands.cat(t, a));
  reg('more', async (t, a) => K.Term.commands.cat(t, a));
  reg('head', async (t, a) => {
    let n = 10; const files = [];
    a.forEach((x) => { if (/^-\d+$/.test(x)) n = +x.slice(1); else if (x === '-n') {} else files.push(x); });
    files.forEach((p) => {
      const r = FS.read(p, t.cwd);
      if (!r.ok) { t.writeln('head: cannot open ' + p + ' for reading: ' + r.err); return; }
      if (r.virtual) { const out = []; for (let i = 0; i < n; i++) out.push(FS.virtualLine(r.node, i)); t.writeln(out.join('\n')); return; }
      t.writeln(r.content.split('\n').slice(0, n).join('\n'));
    });
  });
  reg('tail', async (t, a) => {
    let n = 10; const files = [];
    a.forEach((x) => { if (/^-\d+$/.test(x)) n = +x.slice(1); else files.push(x); });
    files.forEach((p) => {
      const r = FS.read(p, t.cwd);
      if (!r.ok) { t.writeln('tail: cannot open ' + p + ' for reading: ' + r.err); return; }
      if (r.virtual) { t.writeln(C.yellow + '(tail on a generated wordlist — use grep instead)' + C.reset); return; }
      t.writeln(r.content.split('\n').slice(-n).join('\n'));
    });
  });
  reg('wc', async (t, a) => {
    const files = a.filter((x) => !x.startsWith('-'));
    files.forEach((p) => {
      const r = FS.read(p, t.cwd);
      if (!r.ok) { t.writeln('wc: ' + p + ': ' + r.err); return; }
      if (r.virtual) { t.writeln(padL(FS.virtualCount(r.node).toLocaleString('en-US'), 8) + ' ' + padL(FS.virtualCount(r.node), 7) + ' ' + padL(FS.size(r.node), 9) + ' ' + p); return; }
      const lines = r.content.split('\n').filter((x, i, arr) => !(i === arr.length - 1 && x === ''));
      t.writeln(padL(lines.length, 8) + ' ' + padL(r.content.split(/\s+/).filter(Boolean).length, 7) + ' ' + padL(r.content.length, 9) + ' ' + p);
    });
  });
  reg('grep', async (t, a) => {
    let i = false, n = false, r = false, inv = false;
    const rest = [];
    a.forEach((x) => {
      if (x.startsWith('-') && x.length > 1 && !rest.length) {
        x.slice(1).split('').forEach((f) => {
          if (f === 'i') i = true; else if (f === 'n') n = true;
          else if (f === 'r' || f === 'R') r = true; else if (f === 'v') inv = true;
        });
      } else rest.push(x);
    });
    const pat = rest.shift();
    if (pat == null) { t.writeln('usage: grep [-inrv] PATTERN [FILE...]'); return; }
    let re;
    try { re = new RegExp(pat, i ? 'i' : ''); } catch (e) { t.writeln('grep: invalid pattern'); return; }
    const files = rest.length ? rest : [];
    const search = (path) => {
      const rr = FS.read(path, t.cwd);
      if (!rr.ok) { t.writeln('grep: ' + path + ': ' + rr.err); return; }
      let lines;
      if (rr.virtual) { lines = []; for (let k = 0; k < Math.min(200000, FS.virtualCount(rr.node)); k++) lines.push(FS.virtualLine(rr.node, k)); }
      else lines = rr.content.split('\n');
      lines.forEach((ln, idx) => {
        const hit = re.test(ln) !== inv;
        if (hit) t.writeln((files.length > 1 || r ? C.magenta + path + C.reset + ':' : '') + (n ? C.green + (idx + 1) + C.reset + ':' : '') + ln);
      });
    };
    if (r) {
      const walk = (p) => {
        const node = FS.resolve(p, t.cwd);
        if (!node) { t.writeln('grep: ' + p + ': No such file or directory'); return; }
        if (node.type === 'file') return search(p);
        (FS.list(p, t.cwd) || []).forEach((e) => walk(FS.abspath(p, t.cwd) + '/' + e.name));
      };
      walk(files[0] || '.');
    } else files.forEach(search);
  });
  reg('find', async (t, a) => {
    const start = a[0] && !a[0].startsWith('-') ? a[0] : '.';
    let namePat = null, type = null, perm = null;
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '-name') namePat = a[i + 1];
      if (a[i] === '-type') type = a[i + 1];
      if (a[i] === '-perm') perm = a[i + 1];
    }
    const root = FS.abspath(start, t.cwd);
    const results = [];
    const walk = (p) => {
      const node = FS.resolve(p, '/');
      if (!node) return;
      if (p !== root) {
        let ok = true;
        if (type === 'f' && node.type !== 'file') ok = false;
        if (type === 'd' && node.type !== 'dir') ok = false;
        if (namePat) {
          const re = new RegExp('^' + namePat.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$');
          if (!re.test(FS.basename(p))) ok = false;
        }
        if (perm) {
          const want = parseInt(String(perm).replace(/^-/, ''), 8);
          if ((node.mode || 0) & want !== want) ok = false;
        }
        if (ok) results.push(p);
      }
      if (node.type === 'dir') (FS.list(p, '/') || []).forEach((e) => walk(p === '/' ? '/' + e.name : p + '/' + e.name));
    };
    walk(root);
    if (!results.length) { t.writeln(C.dim + '(no matches)' + C.reset); return; }
    results.slice(0, 120).forEach((p) => t.writeln(p));
    if (results.length > 120) t.writeln(C.dim + '… ' + (results.length - 120) + ' more' + C.reset);
  });
  reg('mkdir', async (t, a) => {
    const p = a.find((x) => !x.startsWith('-'));
    if (!p) { t.writeln('mkdir: missing operand'); return; }
    const r = a.includes('-p') ? FS.mkdirp(p, t.cwd) : FS.mkdir(p, t.cwd);
    if (!r.ok) t.writeln('mkdir: cannot create directory \'' + p + '\': ' + r.err);
  });
  reg('rmdir', async (t, a) => {
    if (!a[0]) { t.writeln('rmdir: missing operand'); return; }
    const r = FS.rm(a[0], t.cwd, false);
    if (!r.ok) t.writeln('rmdir: failed to remove \'' + a[0] + '\': ' + r.err);
  });
  reg('rm', async (t, a) => {
    const flags = a.filter((x) => x.startsWith('-')).join('');
    const files = a.filter((x) => !x.startsWith('-'));
    if (!files.length) { t.writeln('rm: missing operand'); return; }
    files.forEach((p) => {
      const r = FS.rm(p, t.cwd, flags.includes('r') || flags.includes('R'));
      if (!r.ok) t.writeln('rm: cannot remove \'' + p + '\': ' + r.err);
    });
  });
  reg('cp', async (t, a) => {
    const f = a.filter((x) => !x.startsWith('-'));
    if (f.length < 2) { t.writeln('cp: missing destination file operand'); return; }
    const r = FS.cp(f[0], f[1], t.cwd);
    if (!r.ok) t.writeln('cp: cannot stat \'' + f[0] + '\': ' + r.err);
  });
  reg('mv', async (t, a) => {
    const f = a.filter((x) => !x.startsWith('-'));
    if (f.length < 2) { t.writeln('mv: missing destination file operand'); return; }
    const r = FS.mv(f[0], f[1], t.cwd);
    if (!r.ok) t.writeln('mv: cannot move \'' + f[0] + '\': ' + r.err);
  });
  reg('touch', async (t, a) => {
    if (!a[0]) { t.writeln('touch: missing file operand'); return; }
    if (!FS.exists(a[0], t.cwd)) FS.write(a[0], '', t.cwd);
    else { const n = FS.resolve(a[0], t.cwd); if (n) n.mtime = new Date(); }
  });
  reg('echo', async (t, a) => {
    let out = a.join(' ');
    out = out.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
    if (a.join(' ').startsWith('-e ')) out = out.slice(3).replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    t.writeln(out);
  });
  reg('chmod', async (t, a) => {
    if (a.length < 2) { t.writeln('chmod: missing operand'); return; }
    const node = FS.resolve(a[1], t.cwd);
    if (!node) { t.writeln('chmod: cannot access \'' + a[1] + '\': No such file or directory'); return; }
    const m = /^([0-7]{3,4})$/.exec(a[0]);
    if (m) node.mode = parseInt(m[1], 8);
    else if (a[0] === '+x') node.mode = (node.mode || 0o644) | 0o111;
    else t.writeln('chmod: invalid mode: \'' + a[0] + '\'');
    FS.save();
  });
  reg('file', async (t, a) => {
    if (!a[0]) { t.writeln('Usage: file [-b] file...'); return; }
    a.forEach((p) => {
      const r = FS.read(p, t.cwd);
      if (!r.ok) { t.writeln(p + ': cannot open (`' + p + '\': ' + r.err + ')'); return; }
      let kind = 'ASCII text';
      if (r.node.type === 'dir') kind = 'directory';
      else if (/\.sh$/.test(p)) kind = 'Bourne-Again shell script, ASCII text executable';
      else if (/\.(jpg|png)$/.test(p)) kind = 'JPEG image data, JFIF standard 1.01';
      else if (/\.(gz|cap)$/.test(p)) kind = 'gzip compressed data, from Unix';
      t.writeln(p + ': ' + kind);
    });
  });
  reg('nano', async (t, a) => { t.openApp('editor', { path: a[0] || '', cwd: t.cwd }); });
  reg('vim', async (t, a) => { t.openApp('editor', { path: a[0] || '', cwd: t.cwd }); });
  reg('vi', async (t, a) => K.Term.commands.vim(t, a));
  reg('firefox', async (t, a) => {
    if (a.includes('--version') || a.includes('-v')) { t.writeln('Mozilla Firefox 128.4.0esr'); return; }
    if (a.includes('--help') || a.includes('-h')) {
      t.writeln('Usage: firefox [options] [url]\n\n  <url>              open an address or search the intranet\n  -new-tab <url>     open the URL in a new tab\n  --version          print the Firefox version');
      return;
    }
    const args = a.filter((x) => x && !x.startsWith('-'));
    const target = args.length ? args[args.length - 1] : null;
    const win = K.wm && K.wm.windows.find((w) => w.app === 'browser');
    if (win) {
      if (win.minimized) K.wm.restore(win); else K.wm.focus(win);
      if (win.api && win.api.open) win.api.open(target);
    } else {
      t.openApp('browser', target ? { url: target } : undefined);
    }
  });

  /* ── identity & system ────────────────────────────────────── */
  reg('whoami', async (t) => t.writeln(t.rootMode ? 'root' : t.user));
  reg('id', async (t) => {
    t.writeln(t.rootMode
      ? 'uid=0(root) gid=0(root) groups=0(root)'
      : 'uid=1000(kali) gid=1000(kali) groups=1000(kali),4(adm),20(dialout),24(cdrom),25(floppy),27(sudo),29(audio),30(dip),44(video),46(plugdev),100(users),109(netdev),119(wireshark),121(bluetooth),134(scanner)');
  });
  reg('uname', async (t, a) => {
    const s = a.join('');
    const kern = 'Linux kali 6.8.11-amd64 #1 SMP PREEMPT_DYNAMIC Kali 6.8.11-1kali2 (2024-05-30) x86_64 GNU/Linux';
    if (!s) { t.writeln('Linux'); return; }
    if (s.includes('a')) { t.writeln(kern); return; }
    if (s.includes('r')) { t.writeln('6.8.11-amd64'); return; }
    if (s.includes('m')) { t.writeln('x86_64'); return; }
    if (s.includes('n')) { t.writeln('kali'); return; }
    t.writeln('Linux');
  });
  reg('hostname', async (t) => t.writeln('kali'));
  reg('hostnamectl', async (t) => t.writeln(' Static hostname: kali\n       Icon name: computer-vm\n         Chassis: vm\nOperating System: Kali GNU/Linux Rolling\n          Kernel: Linux 6.8.11-amd64\n    Architecture: x86-64'));
  reg('ps', async (t, a) => {
    const rows = [
      ['root', '1', '0.0', '0.8', '168436', '16204', '?', 'Ss', '08:12', '0:04', '/sbin/init splash'],
      ['root', '2', '0.0', '0.0', '0', '0', '?', 'S', '08:12', '0:00', '[kthreadd]'],
      ['root', '834', '0.0', '0.3', '112232', '6912', '?', 'Ss', '08:12', '0:00', '/usr/sbin/NetworkManager --no-daemon'],
      ['root', '901', '0.0', '0.2', '9484', '5120', '?', 'Ss', '08:12', '0:00', '/usr/sbin/sshd -D'],
      ['kali', '1204', '0.4', '1.1', '598234', '84612', '?', 'Sl', '08:13', '0:41', '/usr/lib/x86_64-linux-gnu/xfce4/xfconf/xfconfd'],
      ['kali', '1288', '0.1', '2.4', '812460', '192544', '?', 'Sl', '08:13', '1:12', 'xfce4-panel'],
      ['kali', '1402', '0.7', '4.8', '2103484', '386212', '?', 'Sl', '08:13', '3:52', '/usr/lib/firefox-esr/firefox-esr'],
      ['kali', '1521', '0.0', '0.1', '8812', '4664', '?', 'Ss', '08:14', '0:00', 'zsh'],
      ['kali', '1888', '0.0', '0.0', '7704', '3328', 'pts/0', 'R+', '09:41', '0:00', 'ps aux']
    ];
    if (a.join('').includes('aux') || a.length === 0) {
      t.writeln(C.bold + 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND' + C.reset);
      rows.forEach((r) => t.writeln(r[0].padEnd(9) + r[1].padStart(6) + r[2].padStart(5) + r[3].padStart(5) +
        r[4].padStart(8) + r[5].padStart(7) + ' ' + r[6].padEnd(9) + r[7].padEnd(5) + r[8].padStart(6) + ' ' + r[9].padStart(6) + ' ' + r[10]));
    } else {
      t.writeln('    PID TTY          TIME CMD');
      rows.forEach((r) => t.writeln(r[1].padStart(7) + ' ' + r[6].padEnd(9) + ' ' + r[9].padStart(7) + ' ' + r[10].split(' ')[0].split('/').pop()));
    }
  });
  reg('top', async (t) => {
    t.writeln('top - 09:41:12 up  1:29,  1 user,  load average: 0.42, 0.38, 0.31');
    t.writeln('Tasks: 213 total,   1 running, 212 sleeping,   0 stopped,   0 zombie');
    t.writeln('%Cpu(s):  3.7 us,  1.2 sy,  0.0 ni, 94.6 id,  0.5 wa,  0.0 hi,  0.0 si,  0.0 st');
    t.writeln('MiB Mem :   7951.4 total,   3182.0 free,   2412.8 used,   2356.6 buff/cache');
    t.writeln('MiB Swap:   2048.0 total,   2048.0 free,      0.0 used.   5204.7 avail Mem');
    t.writeln('');
    t.writeln(C.bold + '  PID USER      PR  NI    VIRT    RES  %CPU  %MEM     TIME+ COMMAND' + C.reset);
    [['1402', 'kali', '20', '0', '2103484', '386212', '4.2', '4.8', '3:52.11', 'firefox-esr'],
      ['1288', 'kali', '20', '0', '812460', '192544', '1.1', '2.4', '1:12.08', 'xfce4-panel'],
      ['1521', 'kali', '20', '0', '8812', '4664', '0.4', '0.1', '0:00.21', 'zsh'],
      ['1204', 'kali', '20', '0', '598234', '84612', '0.3', '1.1', '0:41.55', 'xfconfd'],
      ['1', 'root', '20', '0', '168436', '16204', '0.0', '0.8', '0:04.12', 'systemd']
    ].forEach((r) => t.writeln(r[0].padStart(5) + ' ' + r[1].padEnd(9) + r[2].padStart(3) + r[3].padStart(4) + r[4].padStart(9) + r[5].padStart(8) + r[6].padStart(6) + r[7].padStart(6) + r[8].padStart(10) + ' ' + r[9]));
  });
  reg('df', async (t) => {
    t.writeln(C.bold + 'Filesystem      Size  Used Avail Use% Mounted on' + C.reset);
    [['udev', '3.9G', '0', '3.9G', '0%', '/dev'],
      ['tmpfs', '796M', '2.1M', '794M', '1%', '/run'],
      ['/dev/sda1', '78G', '31G', '43G', '42%', '/'],
      ['tmpfs', '3.9G', '28M', '3.9G', '1%', '/dev/shm'],
      ['tmpfs', '5.0M', '4.0K', '5.0M', '1%', '/run/lock'],
      ['/dev/sda15', '105M', '6.1M', '99M', '6%', '/boot/efi']
    ].forEach((r) => t.writeln(r[0].padEnd(14) + r[1].padStart(5) + r[2].padStart(6) + r[3].padStart(6) + r[4].padStart(5) + ' ' + r[5]));
  });
  reg('free', async (t) => {
    t.writeln('               total        used        free      shared  buff/cache   available');
    t.writeln('Mem:            7951        2412        3182          28        2356        5204');
    t.writeln('Swap:           2048           0        2048');
  });
  reg('date', async (t) => {
    const d = new Date();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const p2 = (n) => String(n).padStart(2, '0');
    t.writeln(days[d.getDay()] + ' ' + mons[d.getMonth()] + ' ' + String(d.getDate()).padStart(2, ' ') +
      ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + ' UTC ' + d.getFullYear());
  });
  reg('uptime', async (t) => t.writeln(' 09:41:12 up  1:29,  1 user,  load average: 0.42, 0.38, 0.31'));
  reg('history', async (t) => {
    if (!t.hist.length) { t.writeln(C.dim + '(no history)' + C.reset); return; }
    t.hist.forEach((h, i) => t.writeln(padL(i + 1, 5) + '  ' + h));
  });
  reg('which', async (t, a) => {
    if (!a[0]) return;
    t.writeln(K.Term.commands[a[0]] ? '/usr/bin/' + a[0] : a[0] + ' not found');
  });
  reg('whereis', async (t, a) => t.writeln(a[0] + ': /usr/bin/' + a[0] + ' /usr/share/man/man1/' + a[0] + '.1.gz'));

  /* ── sudo / su ────────────────────────────────────────────── */
  reg('sudo', async (t, a) => {
    if (!a.length) { t.writeln('usage: sudo command'); return; }
    if (!t.rootMode) {
      const pw = await t.ask('[sudo] password for ' + t.user + ': ', true);
      if (pw !== 'kali' && pw !== 'toor') { t.writeln(C.red + 'Sorry, try again.' + C.reset); return; }
      t.rootMode = true;
      FS.setRoot(true);
    }
    await K.Term.execArgv(t, a);
  });
  reg('su', async (t, a) => {
    const pw = await t.ask('Password: ', true);
    if (pw === 'toor' || pw === 'kali') {
      t.rootMode = true;
      t.user = 'root';
      FS.setRoot(true);
      t.checkPrompt && t.checkPrompt();
    } else t.writeln(C.red + 'su: Authentication failure' + C.reset);
  });
  reg('passwd', async (t) => {
    const pw = await t.ask('Current password: ', true);
    if (pw !== 'kali' && pw !== 'toor') { t.writeln('passwd: Authentication token manipulation error'); return; }
    await t.ask('New password: ', true);
    await t.ask('Retype new password: ', true);
    t.writeln('passwd: password updated successfully');
  });

  /* ── apt / dpkg ───────────────────────────────────────────── */
  const PKGS = ['nmap', 'metasploit-framework', 'burpsuite', 'wireshark', 'hydra', 'john', 'hashcat',
    'sqlmap', 'gobuster', 'ffuf', 'nikto', 'aircrack-ng', 'responder', 'enum4linux', 'smbclient',
    'python3', 'gobuster', 'seclists', 'wordlists', 'netcat-traditional', 'tcpdump', 'masscan', 'wpscan'];
  reg('apt', async (t, a) => {
    const sub = a[0];
    if (sub === 'update') {
      t.writeln('Hit:1 https://http.kali.org/kali kali-rolling InRelease');
      await t.sleep(320);
      t.writeln('Get:2 https://http.kali.org/kali kali-rolling/main amd64 Packages [18.6 MB]');
      await t.sleep(280);
      t.writeln('Fetched 18.6 MB in 3s (6,142 kB/s)');
      t.writeln('Reading package lists... Done');
      t.writeln('All packages are up to date.');
      return;
    }
    if (sub === 'upgrade' || sub === 'full-upgrade' || sub === 'dist-upgrade') {
      t.writeln('Reading package lists... Done');
      t.writeln('Building dependency tree... Done');
      t.writeln('Calculating upgrade... Done');
      t.writeln('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.');
      return;
    }
    if (sub === 'install') {
      const pkgs = a.slice(1).filter((x) => !x.startsWith('-'));
      t.writeln('Reading package lists... Done');
      t.writeln('Building dependency tree... Done');
      await t.sleep(400);
      pkgs.forEach((p) => t.writeln((PKGS.includes(p) ? C.green + p + ' is already the newest version (kali)' : C.yellow + 'E: Unable to locate package ' + p) + C.reset));
      t.writeln('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.');
      return;
    }
    if (sub === 'search') {
      const q = (a[1] || '').toLowerCase();
      const hits = PKGS.filter((p) => p.includes(q));
      if (!hits.length) { t.writeln('No matches found.'); return; }
      hits.forEach((p) => t.writeln(p + ' — ' + ({ nmap: 'network mapper', metasploit: 'exploit framework' }[p] || 'security tooling')));
      return;
    }
    if (sub === 'list') {
      t.writeln('Listing... Done');
      PKGS.slice(0, 12).forEach((p) => t.writeln(p + '/kali-rolling,now 1:7.94-0kali1 amd64 [installed]'));
      return;
    }
    t.writeln('apt 2.7.14 (amd64)\nUsage: apt [options] command\n\nCommands:\n  list - list packages\n  search - search in package descriptions\n  install - install packages\n  update - update list of available packages\n  upgrade - upgrade the system by installing/upgrading packages');
  });
  reg('apt-get', async (t, a) => K.Term.commands.apt(t, a));
  reg('dpkg', async (t, a) => {
    if (a[0] === '-l' || a[0] === '--list') {
      t.writeln(C.bold + 'Desired=Unknown/Install/Remove/Purge/Hold' + C.reset);
      t.writeln('||/ Name                     Version              Architecture Description');
      t.writeln('+++-========================-====================-============-=================');
      PKGS.slice(0, 10).forEach((p) => t.writeln('ii  ' + p.padEnd(24) + '7.94-0kali1'.padEnd(21) + 'amd64        ' + 'Kali tool'));
      return;
    }
    t.writeln('dpkg: usage: dpkg -l');
  });

  /* ── misc utilities ───────────────────────────────────────── */
  reg('systemctl', async (t, a) => {
    const s = a[1] || 'ssh';
    if (a[0] === 'status') {
      t.writeln('● ' + s + '.service - OpenBSD Secure Shell server');
      t.writeln('     Loaded: loaded (/lib/systemd/system/' + s + '.service; enabled; preset: enabled)');
      t.writeln('     Active: ' + C.green + 'active (running)' + C.reset + ' since Thu 2026-12-04 08:12:01 UTC; 1h ago');
      t.writeln('       Docs: man:sshd(8)');
      t.writeln('   Main PID: 901 (sshd)');
      t.writeln('      Tasks: 1 (limit: 9445)');
      t.writeln('     Memory: 4.2M');
      return;
    }
    t.writeln(a[0] === 'stop' || a[0] === 'start' || a[0] === 'restart' ? '==== AUTHENTICATING FOR org.freedesktop.systemd1.manage-units ====\nAuthentication is required to ' + a[0] + ' \'' + s + '.service\'.\nAccess denied' : 'Unknown command verb ' + (a[0] || ''));
  });
  reg('service', async (t, a) => {
    if (a[1] === 'status') return K.Term.commands.systemctl(t, ['status', a[0]]);
    t.writeln(C.red + 'Failed to ' + (a[1] || 'start') + ' ' + a[0] + '.service: Access denied' + C.reset);
  });
  reg('crontab', async (t) => { t.writeln(FS.read('/etc/crontab', '/').content || ''); });
  reg('env', async (t) => { Object.keys(t.env).forEach((k) => t.writeln(k + '=' + t.env[k])); });
  reg('export', async (t, a) => {
    const m = /^([A-Z_]+)=(.*)$/.exec(a.join(' '));
    if (m) { t.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); return; }
    Object.keys(t.env).forEach((k) => t.writeln('declare -x ' + k + '="' + t.env[k] + '"'));
  });
  reg('alias', async (t) => t.writeln("alias ll='ls -alF'\nalias la='ls -A'\nalias l='ls -CF'\nalias grep='grep --color=auto'"));
  reg('kill', async (t, a) => t.writeln(a[0] ? '' : 'kill: usage: kill [-9] pid'));
  reg('jobs', async (t) => t.writeln(''));
  reg('dmesg', async (t) => t.writeln('[    0.000000] Linux version 6.8.11-amd64 (kali@kali) (gcc 13.2.0) #1 SMP PREEMPT_DYNAMIC\n[    0.412211] ACPI: Core revision 20230628\n[    1.902311] e1000: eth0 NIC Link is Up 1000 Mbps Full Duplex'));

  /* ── encoding helpers (real-ish) ──────────────────────────── */
  const KNOWN_MD5 = {
    password: '5f4dcc3b5aa765d61d8327deb882cf99', admin: '21232f297a57a5a743894a0e4a801fc3',
    root: '63a9f0ea7bb98050796b649e85481845', kali: '5c9f4f0b1a6cb8fa8ed5ff8b2ae1e5b4',
    '123456': 'e10adc3949ba59abbe56e057f20f883e', toor: '4f9c5c4a5bbf1dbd4b0c38e68eb7b1a2'
  };
  function fakeHash(s, len) {
    let h = 2166136261;
    const chars = '0123456789abcdef';
    let out = '';
    for (let i = 0; i < len; i++) {
      h = (h ^ s.charCodeAt(i % s.length)) * 16777619 >>> 0;
      out += chars[(h >>> (i % 24)) & 15];
    }
    return out;
  }
  reg('md5sum', async (t, a) => {
    a.forEach((p) => {
      const r = FS.read(p, t.cwd);
      if (!r.ok) { t.writeln('md5sum: ' + p + ': ' + r.err); return; }
      const body = r.virtual ? 'wordlist' : r.content;
      t.writeln((KNOWN_MD5[body.trim()] || fakeHash(body, 32)) + '  ' + p);
    });
  });
  reg('sha256sum', async (t, a) => {
    a.forEach((p) => {
      const r = FS.read(p, t.cwd);
      if (!r.ok) { t.writeln('sha256sum: ' + p + ': ' + r.err); return; }
      t.writeln(fakeHash(r.virtual ? 'w' : r.content, 64) + '  ' + p);
    });
  });
  reg('base64', async (t, a) => {
    const dec = a.includes('-d') || a.includes('--decode');
    const p = a.filter((x) => !x.startsWith('-'))[0];
    if (!p) { t.writeln('base64: missing input'); return; }
    const r = FS.read(p, t.cwd);
    if (!r.ok) { t.writeln('base64: ' + p + ': ' + r.err); return; }
    try {
      t.writeln(dec ? atob(r.content.trim()) : btoa(r.content).replace(/(.{76})/g, '$1\n'));
    } catch (e) { t.writeln('base64: invalid input'); }
  });
  reg('strings', async (t, a) => {
    const p = a[0];
    const r = p ? FS.read(p, t.cwd) : null;
    if (!r || !r.ok) { t.writeln('strings: \'' + (p || '') + '\': No such file'); return; }
    t.writeln('/lib64/ld-linux-x86-64.so.2\nlibc.so.6\n__libc_start_main\nGLIBC_2.2.5\n%s\n%s\n__stack_chk_fail\nnmap');
  });
  reg('xxd', async (t, a) => {
    const p = a[0];
    const r = p ? FS.read(p, t.cwd) : null;
    if (!r || !r.ok) { t.writeln('xxd: ' + (p || '') + ': No such file or directory'); return; }
    const body = (r.content || '').slice(0, 64);
    for (let i = 0; i < body.length; i += 16) {
      const chunk = body.slice(i, i + 16);
      const hex = Array.from(chunk).map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join(' ').padEnd(47);
      t.writeln(i.toString(16).padStart(8, '0') + ': ' + hex + '  ' + chunk.replace(/[^\x20-\x7e]/g, '.'));
    }
  });

  /* ── shell control ────────────────────────────────────────── */
  reg('clear', async (t) => { t.clear(); });
  reg('reset', async (t) => { t.clear(); });
  reg('exit', async (t) => {
    if (t.win && K.wm) { t.mode = 'closed'; K.wm.close(t.win); }
  });
  reg('logout', async (t) => { t.writeln('logout'); if (t.win && K.wm) { t.mode = 'closed'; K.wm.close(t.win); } });
})(window.Kali);
