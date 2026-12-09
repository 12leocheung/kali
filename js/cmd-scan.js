/* ═══════════════════════════════════════════════════════════════
   cmd-scan.js — nmap, masscan, nikto
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const C = K.Term.C, reg = K.Term.register, FS = K.FS, LAB = K.LAB;
  const pad = (s, n) => String(s).length >= n ? String(s) : String(s) + ' '.repeat(n - String(s).length);

  function utcStamp(d) {
    d = d || new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' +
      p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' UTC';
  }
  function clockNow() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /* ── nmap argument parser ─────────────────────────────────── */
  function parseNmap(argv) {
    const o = {
      targets: [], ports: '', sv: false, sc: false, os: false, aggressive: false,
      noPing: false, pingOnly: false, udp: false, verbose: false, outN: null, outX: null,
      scripts: false, fast: false, allPorts: false, stealth: false, topPorts: null, minRate: null
    };
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === '-p') { o.ports = argv[++i] || ''; }
      else if (a.startsWith('-p') && a.length > 2) { o.ports = a.slice(2); }
      else if (a === '-oN') { o.outN = argv[++i]; }
      else if (a.startsWith('-oN') && a.length > 3) { o.outN = a.slice(3); }
      else if (a === '-oX' || a === '-oG' || a === '-oA') { o.outX = argv[++i]; }
      else if (a.startsWith('-oX') && a.length > 3) { o.outX = a.slice(3); }
      else if (a === '--script') { o.scripts = true; i++; }
      else if (a.startsWith('--script=')) { o.scripts = true; }
      else if (a === '--top-ports') { o.topPorts = Number(argv[++i]); }
      else if (a === '-sV' || a === '--version-light') { o.sv = true; }
      else if (a === '-sC' || a === '--script=default') { o.sc = true; }
      else if (a === '-A') { o.sv = true; o.sc = true; o.os = true; o.aggressive = true; }
      else if (a === '-O' || a === '--osscan-guess') { o.os = true; }
      else if (a === '-sn' || a === '-sP') { o.pingOnly = true; }
      else if (a === '-Pn' || a === '-P0') { o.noPing = true; }
      else if (a === '-sU') { o.udp = true; }
      else if (a === '-sS') { o.stealth = true; }
      else if (a === '-sT' || a === '-sA' || a === '-sW' || a === '-sM') { /* accept */ }
      else if (a === '-F') { o.fast = true; }
      else if (a === '-v' || a === '-vv') { o.verbose = true; }
      else if (a === '-n' || a === '-R' || a === '-6' || a === '-4') { /* accept */ }
      else if (/^-T[0-5]$/.test(a)) { /* accept */ }
      else if (a === '-p-') { o.allPorts = true; o.ports = '1-65535'; }
      else if (a.startsWith('--min-rate')) { o.minRate = argv[++i]; }
      else if (a.startsWith('-')) { /* ignore unknown flag */ }
      else o.targets.push(a);
    }
    if (o.allPorts) o.ports = '1-65535';
    return o;
  }

  /* ── nmap ─────────────────────────────────────────────────── */
  reg('nmap', async (t, argv) => {
    const o = parseNmap(argv);
    if (!o.targets.length) {
      t.writeln('Nmap 7.94SVN ( https://nmap.org )\nUsage: nmap [Scan Type(s)] [Options] {target specification}');
      t.writeln(C.dim + '  Try: nmap -sV -sC 10.10.10.5      nmap -sn 10.10.10.0/24      nmap -p- 10.10.10.66' + C.reset);
      return;
    }
    if (o.stealth && !t.rootMode) {
      t.writeln(C.red + 'You requested a scan type which requires root privileges.' + C.reset);
      t.writeln('QUITTING!');
      t.writeln(C.dim + 'hint: sudo nmap -sS ' + o.targets.join(' ') + C.reset);
      return;
    }
    const started = Date.now();
    const lines = [];
    const emit = (s) => { lines.push(s); t.writeln(s); };
    const plain = [];
    const log = (s) => { lines.push(s); plain.push(K.Term.stripAnsi(s)); t.writeln(s); };

    log('Starting Nmap 7.94SVN ( https://nmap.org ) at ' + utcStamp());
    if (o.verbose) {
      log(C.dim + 'Initiating ' + (o.pingOnly ? 'Ping Scan' : 'SYN Stealth Scan') + ' at ' + clockNow() + C.reset);
    }
    await t.sleep(520);
    if (t.aborted) return;

    const results = LAB.scan({ targets: o.targets.join(' '), ports: o.ports, sv: o.sv, sc: o.sc,
      os: o.os, aggressive: o.aggressive, udp: o.udp, pingOnly: o.pingOnly, fast: o.fast,
      topPorts: o.topPorts, firewall: false });

    if (!results.length) { log('WARNING: No targets were specified, so 0 hosts scanned.'); return; }

    let upCount = 0;
    const totalPorts = o.allPorts ? 65535 : (o.fast ? 100 : 1000);

    for (const r of results) {
      if (t.aborted) return;
      await t.sleep(o.pingOnly ? 180 : 620);
      if (t.aborted) return;
      if (!r.up) {
        if (o.pingOnly) continue;
        log('');
        log('Nmap scan report for ' + r.ip);
        log('Host is up.');
        log(C.dim + 'Host is up but responding ambiguously; no TCP ports discovered (try -Pn).' + C.reset);
        continue;
      }
      upCount++;
      const label = r.name && r.name !== 'unknown' ? r.name + ' (' + r.ip + ')' : r.ip;
      if (o.pingOnly) { log('Nmap scan report for ' + label); log('Host is up (0.000' + (30 + (upCount * 7) % 60) + 's latency).'); continue; }

      log('');
      log('Nmap scan report for ' + label);
      log('Host is up (0.000' + (40 + upCount * 13) + 's latency).');
      const open = r.ports.filter((p) => p.state === 'open' || p.state === 'open|filtered');
      if (o.verbose) open.forEach((p) => log(C.dim + 'Discovered open port ' + p.n + '/' + (o.udp ? 'udp' : 'tcp') + ' on ' + r.ip + C.reset));
      const notShown = Math.max(0, totalPorts - open.length);
      if (notShown > 0) log('Not shown: ' + notShown + ' closed ' + (o.udp ? 'udp' : 'tcp') + ' ports (reset)');
      if (!open.length) {
        log(C.dim + 'All ' + totalPorts + ' scanned ports on ' + r.ip + ' are in ignored states.' + C.reset);
      } else {
        log(C.bold + 'PORT     STATE SERVICE     VERSION' + C.reset);
        open.forEach((p) => {
          const portStr = (p.n + '/' + (o.udp ? 'udp' : 'tcp'));
          const ver = [p.prod, p.ver].filter(Boolean).join(' ');
          const svcName = p.svc || 'unknown';
          log(pad(portStr, 9) + C.green + pad(p.state, 6) + C.reset + pad(svcName, 12) + (o.sv ? ver : ''));
        });
      }
      if (r.mac) log('MAC Address: ' + r.mac.toUpperCase() + ' (' + (r.vendor || 'Unknown') + ')');
      if (o.os || o.aggressive) {
        log('Device type: ' + (r.kind === 'windows' ? 'general purpose' : r.kind === 'embedded' ? 'specialized' : 'general purpose'));
        log('Running: ' + (r.kind === 'windows' ? 'Microsoft Windows' : 'Linux'));
        log('OS CPE: ' + (r.kind === 'windows' ? 'cpe:/o:microsoft:windows_server_2019' : 'cpe:/o:linux:linux_kernel:2.6'));
        log('OS details: ' + r.os + (r.osAcc ? ' (accuracy ' + r.osAcc + '%)' : ''));
        log('Network Distance: 1 hop');
      }
      if (o.sv && r.kind) log('Service Info: ' + (r.kind === 'windows' ? 'OSs: Windows, Windows Server 2019; CPE: cpe:/o:microsoft:windows' : 'OS: Unix'));
      if (o.sc && r.scripts && Object.keys(r.scripts).length) {
        log('');
        log('Host script results:');
        Object.keys(r.scripts).forEach((port) => {
          const parts = r.scripts[port];
          const name = parts[0].split(':')[0];
          log('| ' + C.bcyan + name + C.reset + ':');
          const body = parts.join(' | ').slice(name.length + 2).split(' | ');
          body.forEach((b, i) => log((i === body.length - 1 ? '|_' : '| ') + '  ' + b));
        });
      }
      LAB.record('scan', r.ip, open.map((p) => p.n));
      if (o.pingOnly) LAB.record('sweeps', o.targets.join(' '), true);
    }

    if (o.pingOnly) LAB.record('sweeps', o.targets.join(' '), true);
    if (o.allPorts && upCount) LAB.record('allports', true);

    const el = ((Date.now() - started) / 1000 + (upCount * 0.7)).toFixed(2);
    log('');
    log('Nmap done: ' + results.length + ' IP address' + (results.length === 1 ? '' : 'es') + ' (' +
      upCount + ' host' + (upCount === 1 ? '' : 's') + ' up) scanned in ' + el + ' seconds');

    if (o.outN) {
      FS.write(o.outN, plain.join('\n') + '\n', t.cwd);
      t.writeln(C.dim + 'Nmap output saved to ' + o.outN + C.reset);
    }
    if (o.outX) {
      const xml = '<?xml version="1.0"?>\n<nmaprun scanner="nmap" args="nmap ' + argv.join(' ') + '" start="' +
        Math.floor(started / 1000) + '" version="7.94SVN">\n' +
        results.filter((r) => r.up).map((r) => '  <host><address addr="' + r.ip + '" addrtype="ipv4"/></host>').join('\n') +
        '\n</nmaprun>\n';
      FS.write(o.outX, xml, t.cwd);
      t.writeln(C.dim + 'XML output saved to ' + o.outX + C.reset);
    }
  });

  /* ── masscan ──────────────────────────────────────────────── */
  reg('masscan', async (t, argv) => {
    const targets = argv.filter((x) => !x.startsWith('-'))[0] || LAB.SUBNET;
    const rateIdx = argv.indexOf('--rate');
    const rate = rateIdx >= 0 ? argv[rateIdx + 1] : '1000';
    const portsIdx = argv.indexOf('-p');
    const ports = portsIdx >= 0 ? argv[portsIdx + 1] : '1-1000';
    t.writeln('Starting masscan 1.3.2 (http://bit.ly/14GZzcT) at ' + utcStamp().replace(' UTC', ' GMT'));
    t.writeln('Initiating SYN Stealth Scan');
    t.writeln('Scanning ' + LAB.expandTargets(targets).length + ' hosts [65535 ports/host]');
    t.writeln(C.dim + 'rate: ' + rate + ' packets/sec, 3 retries' + C.reset);
    const res = LAB.scan({ targets, ports, sv: false });
    for (const r of res) {
      if (!r.up) continue;
      for (const p of r.ports.filter((x) => x.state === 'open')) {
        await t.sleep(90);
        if (t.aborted) return;
        t.writeln('Discovered open port ' + p.n + '/tcp on ' + r.ip);
        LAB.record('scan', r.ip, r.ports.filter((x) => x.state === 'open').map((x) => x.n));
      }
    }
    t.writeln('');
    t.writeln('scan complete in ' + (1 + res.length).toFixed(2) + 's');
  });

  /* ── nikto ────────────────────────────────────────────────── */
  reg('nikto', async (t, argv) => {
    const url = argv.filter((x) => !x.startsWith('-'))[0];
    if (!url) { t.writeln('nikto: no target specified\n   -h <host>  target host or URL'); return; }
    const u = url.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
    const host = LAB.hostByIp(u) || LAB.HOSTS.find((h) => h.name === u || h.name.split('.')[0] === u);
    t.writeln(C.bold + '- Nikto v2.5.0' + C.reset);
    t.writeln('-'.repeat(74));
    t.writeln('+ Target IP:          ' + (host ? host.ip : u));
    t.writeln('+ Target Hostname:    ' + (host ? host.name : u));
    t.writeln('+ Target Port:        80');
    t.writeln('+ Start Time:         ' + new Date().toISOString().slice(0, 19).replace('T', ' '));
    t.writeln('-'.repeat(74));
    if (!host || !host.ports.some((p) => p.n === 80 || p.n === 443)) {
      t.writeln(C.red + '+ ERROR: Unable to connect to the target: Connection refused' + C.reset);
      return;
    }
    t.writeln('+ Server: ' + (host.ports.find((p) => p.n === 80).prod || 'Apache') + ' ' + (host.ports.find((p) => p.n === 80).ver || ''));
    const findings = [
      '+ /: The anti-clickjacking X-Frame-Options header is not present.',
      '+ /: The X-Content-Type-Options header is not set. This could allow the user agent to render the content of the site in a different fashion.',
      '+ No CGI Directories found (use \'-C all\' to force check all possible dirs)',
      '+ /login.php: Admin login page/section found.',
      '+ /phpmyadmin/: phpMyAdmin directory found.',
      '+ /server-status: Apache server-status is enabled and accessible without authentication.',
      '+ /icons/README: Apache default file found.',
      '+ /: Web server returns a 500 for malformed requests (potential information leak).'
    ];
    if (host.kind === 'linux') findings.push('+ /cgi-bin/test.cgi: CGI test script accessible — may disclose server environment.');
    if (host.ip === '10.10.10.66') findings.push('+ /dvwa/: DVWA — Damn Vulnerable Web Application detected. Deliberately insecure.', '+ /dvwa/vulnerabilities/sqli/: SQL injection in id parameter.');
    for (const f of findings) {
      await t.sleep(260);
      if (t.aborted) return;
      t.writeln(f);
    }
    t.writeln('-'.repeat(74));
    t.writeln('+ ' + findings.length + ' item(s) reported on remote host');
    t.writeln('+ End Time:           ' + new Date().toISOString().slice(0, 19).replace('T', ' ') + ' (' + (4 + findings.length) + ' seconds)');
    t.writeln('-'.repeat(74));
    t.writeln('+ 1 host(s) tested');
  });

  K.Nmap = { parse: parseNmap, utcStamp };
})(window.Kali);
