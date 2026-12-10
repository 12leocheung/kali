/* ═══════════════════════════════════════════════════════════════
   apps-tools.js — Zenmap and Wireshark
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
})(window.Kali);
