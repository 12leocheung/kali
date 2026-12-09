/* ═══════════════════════════════════════════════════════════════
   apps-tools.js — Zenmap, Wireshark and the browser
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const el = K.Term.el, ap = K.Term.ansiFragment, esc = K.Term.esc;
  const LAB = K.LAB;
  /* ids repeat per window, so scoped #id lookups must stay inside the window */
  const $ = (s, r) => {
    if (!r) return document.querySelector(s);
    if (s[0] === '#') {
      const id = s.slice(1);
      return Array.from(r.querySelectorAll('[id]')).find((n) => n.id === id) || null;
    }
    return r.querySelector(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ═══════════════════════ Zenmap ═══════════════════════ */
  const PROFILES = [
    { name: 'Intense scan', args: '-T4 -A -v', sv: true, sc: true, os: true, aggressive: true, ports: '' },
    { name: 'Quick scan', args: '-T4 -F', sv: false, sc: false, os: false, ports: '' },
    { name: 'Service detection', args: '-sV -sC -T4', sv: true, sc: true, os: false, ports: '' },
    { name: 'Full TCP scan', args: '-p- -sV -T4', sv: true, sc: false, os: false, ports: '1-65535', all: true },
    { name: 'Ping sweep', args: '-sn', sv: false, sc: false, os: false, ping: true },
    { name: 'OS detection', args: '-O --osscan-guess', sv: false, sc: false, os: true }
  ];

  K.APPS.push({
    id: 'zenmap', name: 'Zenmap', cat: 'Information Gathering', icon: 'i-radar',
    desc: 'nmap GUI', w: 980, h: 600, singleton: true,
    mount(body) {
      body.innerHTML =
        '<div class="app">' +
        '<div class="app-toolbar">' +
        '<span class="muted">Profile</span>' +
        '<select class="inp" id="profile">' + PROFILES.map((p, i) => '<option>' + esc(p.name) + '</option>').join('') + '</select>' +
        '<span class="muted">Target</span>' +
        '<input class="inp zenmap-target" id="target" value="10.10.10.5" spellcheck="false">' +
        '<button class="btn primary" id="go">Scan</button>' +
        '<button class="btn" id="clear">Clear</button>' +
        '<span class="grow"></span><span class="muted mono" id="cmdline"></span>' +
        '</div>' +
        '<div class="zenmap-body">' +
        '<div class="zenmap-left">' +
        '<div style="flex:1;overflow:auto;min-height:0"><table class="data"><thead><tr>' +
        '<th>Port</th><th>Protocol</th><th>State</th><th>Service</th><th>Version</th></tr></thead>' +
        '<tbody id="ports"></tbody></table></div>' +
        '<div class="zenmap-log" id="log"></div></div>' +
        '<div class="zenmap-right" id="hosts"><div class="zm-host isEmpty" style="padding:10px;color:#7c838e;font-size:12px">No hosts scanned yet.</div></div>' +
        '</div></div>';
      const log = $('#log', body), portsTb = $('#ports', body), hosts = $('#hosts', body), cmdline = $('#cmdline', body);
      let busy = false;

      const write = (s) => { log.appendChild(ap(s + '\n')); log.scrollTop = log.scrollHeight; };
      const stamp = () => {
        const d = new Date();
        return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0') +
          ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' UTC';
      };
      const updateCmd = () => {
        const p = PROFILES[$('#profile', body).selectedIndex];
        cmdline.textContent = 'nmap ' + p.args + ' ' + ($('#target', body).value || '');
      };
      $('#profile', body).addEventListener('change', updateCmd);
      $('#target', body).addEventListener('input', updateCmd);
      updateCmd();

      const run = async () => {
        if (busy) return;
        busy = true;
        log.innerHTML = '';
        portsTb.innerHTML = '';
        hosts.innerHTML = '';
        const p = PROFILES[$('#profile', body).selectedIndex];
        const target = $('#target', body).value.trim() || '10.10.10.5';
        const btn = $('#go', body);
        btn.disabled = true;
        btn.textContent = 'Scanning…';
        write('Starting Nmap 7.94SVN ( https://nmap.org ) at ' + stamp());
        write('# profile: ' + p.name + ' — ' + 'nmap ' + p.args + ' ' + target);
        await sleep(420);
        const res = LAB.scan({ targets: target, ports: p.ports, sv: p.sv, sc: p.sc, os: p.os, aggressive: p.aggressive });
        for (const r of res) {
          await sleep(340);
          if (!r.up) { write(C_DIM + 'Nmap scan report for ' + r.ip + '\nHost seems down. Skipping.' + C_END); continue; }
          write('');
          write('Nmap scan report for ' + (r.name || r.ip) + (r.name && r.name !== r.ip ? ' (' + r.ip + ')' : ''));
          write('Host is up (0.000' + (37 + res.indexOf(r) * 11) + 's latency).');
          if (!p.ping) {
            const open = r.ports.filter((x) => x.state === 'open');
            write('Not shown: ' + Math.max(0, (p.all ? 65535 : 1000) - open.length) + ' closed tcp ports (reset)');
            open.forEach((x) => {
              portsTb.insertAdjacentHTML('beforeend',
                '<tr><td>' + x.n + '</td><td>tcp</td><td><span class="tag open">open</span></td><td>' + (x.svc || '') + '</td><td>' +
                esc([x.prod, x.ver].filter(Boolean).join(' ') || '—') + '</td></tr>');
              write((String(x.n) + '/tcp').padEnd(9) + C_GRN + 'open'.padEnd(6) + C_END + (x.svc || '').padEnd(12) + [x.prod, x.ver].filter(Boolean).join(' '));
            });
            LAB.record('scan', r.ip, open.map((x) => x.n));
          }
          if (r.mac) write('MAC Address: ' + r.mac.toUpperCase() + ' (' + (r.vendor || '') + ')');
          if (r.os && p.os) write('OS details: ' + r.os);
          const card = el('div', 'zm-host');
          card.innerHTML = '<button class="zm-host-head"><svg style="width:14px;height:14px;color:#4f9cf9"><use href="#i-radar"/></svg><span></span></button>' +
            '<div class="zm-host-body"></div>';
          card.querySelector('span').textContent = (r.name || r.ip) + (r.ports ? ' · ' + r.ports.filter((x) => x.state === 'open').length + ' open' : '');
          const det = card.querySelector('.zm-host-body');
          [['IP', r.ip], ['Host', r.name || '—'], ['OS', r.os || '—'], ['Ports', p.ping ? '—' : r.ports.filter((x) => x.state === 'open').length]]
            .forEach(([k, v]) => det.insertAdjacentHTML('beforeend', '<div><span>' + k + '</span><span>' + esc(String(v)) + '</span></div>'));
          hosts.appendChild(card);
        }
        const up = res.filter((r) => r.up).length;
        write('');
        write('Nmap done: ' + res.length + ' IP address' + (res.length === 1 ? '' : 'es') + ' (' + up + ' host' + (up === 1 ? '' : 's') + ' up) scanned in ' + (1.2 + res.length * 0.7).toFixed(2) + ' seconds');
        btn.disabled = false;
        btn.textContent = 'Scan';
        busy = false;
        if (up) K.notify('Scan complete', target + ' — ' + up + ' host(s) up', 'ok');
      };
      $('#go', body).addEventListener('click', run);
      $('#clear', body).addEventListener('click', () => {
        log.innerHTML = ''; portsTb.innerHTML = '';
        hosts.innerHTML = '<div class="zm-host isEmpty" style="padding:10px;color:#7c838e;font-size:12px">No hosts scanned yet.</div>';
      });
      write('Zenmap 7.94SVN — network mapper GUI');
      write('Pick a profile, enter a target and press Scan.');
      write('# lab hosts: 10.10.10.5  10.10.10.10  10.10.10.15  10.10.10.20  10.10.10.66');
      return {};
    }
  });

  const C_DIM = '\x1b[2m', C_END = '\x1b[0m', C_GRN = '\x1b[32m';

  /* ═══════════════════════ Wireshark ═══════════════════════ */
  K.APPS.push({
    id: 'wireshark', name: 'Wireshark', cat: 'Sniffing', icon: 'i-packet',
    desc: 'packet analyser', w: 1000, h: 620, singleton: true,
    mount(body) {
      body.innerHTML =
        '<div class="app wsapp">' +
        '<div class="ws-toolbar">' +
        '<button class="btn primary" id="cap">Start capture</button>' +
        '<span class="muted">lab0</span>' +
        '<input class="inp grow" id="filter" placeholder="Apply a display filter … <http || ftp || tcp.port == 445>" spellcheck="false">' +
        '<span class="muted mono" id="count">0 packets</span>' +
        '</div>' +
        '<div class="ws-list" id="list"></div>' +
        '<div class="ws-detail" id="detail">Select a packet to inspect its layers.</div>' +
        '</div>';
      const list = $('#list', body), detail = $('#detail', body), filterEl = $('#filter', body), countEl = $('#count', body);
      let packets = [], timer = null, capturing = false, filter = '';

      const head = '<div class="ws-row head"><span>No.</span><span>Time</span><span>Source</span><span>Destination</span><span>Proto</span><span>Info</span></div>';
      const paint = () => {
        const shown = packets.filter(match);
        list.innerHTML = head;
        shown.forEach((p) => {
          const cls = /^TCP$/.test(p.proto) ? 'tcp' : /^UDP|^DNS$/.test(p.proto) ? 'udp' : /^ARP$/.test(p.proto) ? 'arp' : /^ICMP/.test(p.proto) ? 'icmp' : '';
          const row = el('div', 'ws-row ' + cls);
          row.innerHTML = '<span>' + p.no + '</span><span>' + p.time + '</span><span>' + p.src + '</span><span>' +
            p.dst + '</span><span>' + p.proto + '</span><span>' + esc(p.info) + '</span>';
          row.addEventListener('click', () => showDetail(p));
          list.appendChild(row);
        });
        countEl.textContent = shown.length + ' / ' + packets.length + ' packets';
      };
      const match = (p) => {
        if (!filter) return true;
        const f = filter.toLowerCase();
        return (p.proto + ' ' + p.info + ' ' + p.src + ' ' + p.dst).toLowerCase().includes(f) ||
          (f.includes('port') && (p.info + p.sport + p.dport).includes(f.replace(/[^0-9]/g, '')));
      };
      const showDetail = (p) => {
        const layers = [
          ['Frame ' + p.no + ': ' + p.len + ' bytes on wire (' + (p.len * 8) + ' bits), ' + p.len + ' bytes captured'],
          ['Ethernet II, Src: ' + (p.src.split('.').join(':') + ':00'), 'Dst: Broadcast (ff:ff:ff:ff:ff:ff)'],
          ['Internet Protocol Version 4, Src: ' + p.src + ', Dst: ' + p.dst],
          [p.proto + ' header, Src Port: ' + p.sport + ', Dst Port: ' + p.dport, ''],
          [p.proto + ' payload', p.info]
        ];
        detail.innerHTML = '<div style="color:#7d8794;margin-bottom:6px">Packet ' + p.no + ' — ' + p.proto + '</div>' +
          layers.map((l) => '<div>▸ ' + esc(l[0]) + (l[1] ? '<div style="padding-left:20px;color:#7f97b0">' + esc(l[1]) + '</div>' : '') + '</div>').join('');
      };
      const start = () => {
        if (capturing) { stop(); return; }
        const btn = $('#cap', body);
        btn.textContent = 'Stop capture';
        capturing = true;
        packets = [];
        paint();
        LAB.record('sniff', 'capture', true);
        let batch = K.Net.packets(4);
        packets = batch.slice();
        paint();
        timer = setInterval(() => {
          if (!document.body.contains(list)) { stop(); return; }
          const next = K.Net.packets(packets.length + 3).slice(packets.length);
          packets = packets.concat(next);
          paint();
          list.scrollTop = list.scrollHeight;
        }, 900);
      };
      const stop = () => {
        capturing = false;
        clearInterval(timer);
        timer = null;
        const btn = $('#cap', body);
        if (btn) btn.textContent = 'Start capture';
        if (packets.length) K.notify('Capture stopped', packets.length + ' packets captured on lab0', 'ok');
      };
      $('#cap', body).addEventListener('click', start);
      filterEl.addEventListener('input', (e) => {
        filter = e.target.value.trim();
        paint();
        if (filter) LAB.record('sniff', 'filter', filter);
      });
      win_api_close_guard(body, stop);
      packets = K.Net.packets(14);
      paint();
      return { stop };
    },
    onClose(win) { if (win.api && win.api.stop) win.api.stop(); }
  });

  function win_api_close_guard(body, stop) {
    const mo = new MutationObserver(() => {
      if (!document.body.contains(body)) { stop(); mo.disconnect(); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  /* ═══════════════════════ Browser ═══════════════════════ */
  const PAGES = {
    'http://lab.local': { title: 'Kali Lab Portal', html: `
      <div style="font-family:system-ui;background:#0d1117;color:#c9d1d9;min-height:100%;padding:0">
        <div style="border-bottom:1px solid #21262d;padding:16px 28px;display:flex;align-items:center;gap:12px">
          <div style="width:26px;height:26px;border-radius:6px;background:#161b22;border:1px solid #30363d;display:grid;place-items:center;color:#58a6ff;font-weight:700">L</div>
          <b style="color:#e6edf3">Lab Portal</b><span style="color:#484f58;margin-left:auto;font-size:12px">intranet · 10.10.10.1</span>
        </div>
        <div style="max-width:760px;margin:0 auto;padding:36px 28px">
          <h1 style="font-size:26px;margin:0 0 8px;color:#e6edf3">Practice range — target inventory</h1>
          <p style="color:#8b949e;line-height:1.6;margin:0 0 22px">These hosts are intentionally vulnerable and reachable from your workstation on 10.10.10.42. Written authorisation covers 10.10.10.0/24 only.</p>
          <table style="width:100%;border-collapse:collapse;font-size:13.5px">
            <tr style="color:#8b949e;text-align:left"><th style="padding:8px 0;border-bottom:1px solid #21262d">Host</th><th style="border-bottom:1px solid #21262d">Address</th><th style="border-bottom:1px solid #21262d">Notes</th></tr>
            <tr><td style="padding:9px 0;border-bottom:1px solid #161b22"><a href="#dvwa" style="color:#58a6ff;text-decoration:none">DVWA</a></td><td style="font-family:ui-monospace">10.10.10.66</td><td style="color:#8b949e">Web app practice · SQLi, XSS, upload</td></tr>
            <tr><td style="padding:9px 0;border-bottom:1px solid #161b22">metasploitable</td><td style="font-family:ui-monospace">10.10.10.5</td><td style="color:#8b949e">Legacy services · vsftpd, samba, IRC</td></tr>
            <tr><td style="padding:9px 0;border-bottom:1px solid #161b22">web01</td><td style="font-family:ui-monospace">10.10.10.10</td><td style="color:#8b949e">nginx + tomcat manager</td></tr>
            <tr><td style="padding:9px 0;border-bottom:1px solid #161b22">dc01</td><td style="font-family:ui-monospace">10.10.10.15</td><td style="color:#8b949e">Domain controller · SMB signing required</td></tr>
            <tr><td style="padding:9px 0"><a href="#wiki" style="color:#58a6ff;text-decoration:none">Methodology wiki</a></td><td style="font-family:ui-monospace">wiki.lab.local</td><td style="color:#8b949e">Checklist, note-taking template</td></tr>
          </table>
          <p style="color:#484f58;font-size:12px;margin-top:28px">Reminder: never scan infrastructure outside the range, even if you can reach it.</p>
        </div>
      </div>` },
    'http://wiki.lab.local': { title: 'Methodology — Lab Wiki', html: `
      <div style="font-family:system-ui;background:#fbfaf7;color:#22272e;min-height:100%;padding:0">
        <div style="border-bottom:1px solid #e3e0d8;padding:14px 28px;font-size:13px;color:#6a737d">wiki.lab.local / methodology</div>
        <div style="max-width:720px;margin:0 auto;padding:34px 28px">
          <h1 style="font-size:25px;margin:0 0 18px">Penetration test methodology</h1>
          <h2 style="font-size:16px;margin:22px 0 6px">1. Reconnaissance</h2>
          <p style="line-height:1.65;color:#3d4450">Discover live hosts, then fingerprint services. Save raw output — you will reference it in the report. <code>nmap -sn 10.10.10.0/24</code> then <code>nmap -sV -sC -p- &lt;host&gt;</code>.</p>
          <h2 style="font-size:16px;margin:22px 0 6px">2. Enumeration</h2>
          <p style="line-height:1.65;color:#3d4450">Directories, shares, users, versions. Everything you learn here shortens exploitation.</p>
          <h2 style="font-size:16px;margin:22px 0 6px">3. Exploitation</h2>
          <p style="line-height:1.65;color:#3d4450">Prefer the least disruptive path. Record the exact command, timestamp and result for every action.</p>
          <h2 style="font-size:16px;margin:22px 0 6px">4. Post-exploitation</h2>
          <p style="line-height:1.65;color:#3d4450">Local enumeration, privilege escalation, persistence (lab only), then clean up.</p>
          <h2 style="font-size:16px;margin:22px 0 6px">5. Reporting</h2>
          <p style="line-height:1.65;color:#3d4450">Finding, severity, evidence, remediation. A finding nobody can reproduce is not a finding.</p>
          <hr style="border:0;border-top:1px solid #e3e0d8;margin:26px 0">
          <p style="color:#6a737d;font-size:12.5px">Rules of engagement: stay in scope, no destructive actions, no data exfiltration beyond proof.</p>
        </div>
      </div>` },
    'http://10.10.10.66/dvwa/': { title: 'DVWA - Damn Vulnerable Web Application', html: `
      <div style="font-family:system-ui;background:#2b2b2b;color:#ddd;min-height:100%;padding:0">
        <div style="background:#1f1f1f;border-bottom:2px solid #8b1d1d;padding:16px 26px">
          <b style="color:#e8e8e8;font-size:18px">Damn Vulnerable Web Application</b>
          <span style="color:#888;margin-left:10px;font-size:12px">v1.9 · deliberately insecure</span>
        </div>
        <div style="max-width:420px;margin:52px auto;background:#333;border:1px solid #444;border-radius:6px;padding:24px">
          <h2 style="margin:0 0 16px;font-size:17px;color:#e8e8e8">Login</h2>
          <label style="font-size:12px;color:#aaa">Username</label>
          <input style="display:block;width:100%;box-sizing:border-box;margin:5px 0 13px;padding:8px;background:#222;border:1px solid #555;border-radius:4px;color:#ddd" value="admin">
          <label style="font-size:12px;color:#aaa">Password</label>
          <input type="password" style="display:block;width:100%;box-sizing:border-box;margin:5px 0 18px;padding:8px;background:#222;border:1px solid #555;border-radius:4px;color:#ddd" value="password">
          <button style="width:100%;padding:9px;background:#8b1d1d;border:0;border-radius:4px;color:#fff;font-weight:600">Login</button>
          <p style="color:#777;font-size:11.5px;margin:14px 0 0">Default credentials: admin / password</p>
        </div>
      </div>` }
  };

  K.APPS.push({
    id: 'browser', name: 'Firefox ESR', cat: 'System', icon: 'i-browser',
    desc: 'web browser', w: 980, h: 640,
    mount(body) {
      body.innerHTML =
        '<div class="br"><div class="br-bar">' +
        '<button class="fm-nav back" id="b"><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '<button class="fm-nav fwd" id="f"><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '<div class="br-url"><svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>' +
        '<input id="url" value="http://lab.local" spellcheck="false"></div>' +
        '<button class="btn" id="go">Go</button></div>' +
        '<div class="br-page" id="page"></div></div>';
      const page = $('#page', body), urlEl = $('#url', body);
      const history = ['http://lab.local'];
      let idx = 0;
      const go = (url, push) => {
        url = url.trim();
        if (!/^https?:\/\//.test(url)) url = 'http://' + url;
        const key = Object.keys(PAGES).find((k) => k === url || (PAGES[k].title && url.endsWith(k.split('/').pop())));
        const entry = PAGES[url] || PAGES[key];
        page.classList.toggle('dark', url.includes('lab.local') && !url.includes('dvwa'));
        if (entry) {
          page.innerHTML = entry.html;
          page.classList.remove('dark');
        } else {
          page.innerHTML = '<div style="padding:60px 30px;font-family:system-ui;color:#3d4450;text-align:center">' +
            '<h2 style="font-weight:400;margin:0 0 8px">Hmm. We’re having trouble finding that site.</h2>' +
            '<p style="color:#6a737d">We can’t connect to the server at <b>' + esc(url.replace(/^https?:\/\//, '')) + '</b>.</p>' +
            '<p style="color:#8b949e;font-size:13px">Only hosts inside 10.10.10.0/24 are reachable from this simulated workstation.</p></div>';
        }
        page.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
          e.preventDefault();
          const h = a.getAttribute('href').slice(1);
          const target = h === 'dvwa' ? 'http://10.10.10.66/dvwa/' : 'http://wiki.lab.local';
          urlEl.value = target;
          navigate(target, true);
        }));
        urlEl.value = url;
        if (push) { history.splice(idx + 1); history.push(url); idx = history.length - 1; }
        page.scrollTop = 0;
      };
      const navigate = (u, push) => go(u, push);
      $('#go', body).addEventListener('click', () => navigate(urlEl.value, true));
      urlEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') navigate(urlEl.value, true); });
      $('#b', body).addEventListener('click', () => { if (idx > 0) { idx--; go(history[idx], false); } });
      $('#f', body).addEventListener('click', () => { if (idx < history.length - 1) { idx++; go(history[idx], false); } });
      go('http://lab.local', false);
      return {};
    }
  });
})(window.Kali);
