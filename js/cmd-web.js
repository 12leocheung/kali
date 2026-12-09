/* ═══════════════════════════════════════════════════════════════
   cmd-web.js — directory brute force, sqlmap, SMB, wireless
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const C = K.Term.C, reg = K.Term.register, FS = K.FS, LAB = K.LAB;

  function targetHost(arg) {
    if (!arg) return null;
    const cleaned = arg.replace(/^https?:\/\//, '').replace(/\/.*$/, '').split(':')[0];
    return LAB.hostByIp(cleaned) || LAB.HOSTS.find((h) => h.name === cleaned || h.name.split('.')[0] === cleaned);
  }
  function baseUrl(arg) {
    const withProto = /^https?:\/\//.test(arg) ? arg : 'http://' + arg;
    return withProto.replace(/\/$/, '');
  }
  function webUp(host) { return host && host.ports.some((p) => [80, 443, 8080].includes(p.n)); }
  function wordlistOk(path) {
    if (!path) return { ok: true, name: '(default)' };
    const node = FS.resolve(path, FS.HOME);
    if (!node) return { ok: false, err: 'wordlist file not found: ' + path };
    return { ok: true, name: path, virtual: !!node.virtual, count: FS.virtualCount(node) || 4614 };
  }

  /* ── gobuster ─────────────────────────────────────────────── */
  reg('gobuster', async (t, argv) => {
    const get = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null; };
    const mode = argv[0] && !argv[0].startsWith('-') ? argv[0] : 'dir';
    const url = get('-u');
    const wl = get('-w');
    if (!url) { t.writeln('Incorrect Usage: flag needs an argument: -u\n\nUsage:\n  gobuster ' + mode + ' [flags]'); return; }
    const w = wordlistOk(wl);
    if (!w.ok) { t.writeln(C.red + 'Error: ' + w.err + C.reset); return; }
    const host = targetHost(url);
    const base = baseUrl(url);
    t.writeln('===============================================================');
    t.writeln('Gobuster v3.6');
    t.writeln('by OJ Reeves (@TheColonial) & Christian Mehlmauer (@firefart)');
    t.writeln('===============================================================');
    t.writeln('[+] Url:                     ' + base);
    t.writeln('[+] Method:                  GET');
    t.writeln('[+] Threads:                 ' + (get('-t') || '10'));
    t.writeln('[+] Wordlist:                ' + (wl || '(built-in)'));
    t.writeln('[+] Negative Status codes:   404');
    t.writeln('[+] User Agent:              gobuster/3.6');
    t.writeln('[+] Timeout:                 10s');
    t.writeln('===============================================================');
    t.writeln('Starting gobuster in directory enumeration mode');
    t.writeln('===============================================================');
    if (!webUp(host)) {
      await t.sleep(300);
      t.writeln(C.red + 'Error: the server returns a status code that matches the provided options for non existing urls. ' + base + ' => connection refused' + C.reset);
      return;
    }
    const dirs = host.dirs || ['admin', 'login.php', 'index.php', 'uploads', 'config', 'robots.txt'];
    for (const d of dirs) {
      if (t.aborted) return;
      await t.sleep(180);
      const isFile = /\.[a-z0-9]{2,5}$/.test(d);
      const code = d === '.git' ? 403 : (isFile ? 200 : 301);
      const size = 300 + (d.length * 37) % 900;
      const suffix = code === 301 ? ' [--> ' + base + '/' + d + '/]' : '';
      t.writeln(C.green + '/' + d + C.reset + ' '.repeat(Math.max(1, 20 - d.length)) +
        '(Status: ' + code + ') [Size: ' + size + ']' + suffix);
      LAB.record('found', base + '/' + d, code);
    }
    t.writeln('===============================================================');
    t.writeln('Finished');
    t.writeln('===============================================================');
  });

  /* ── dirb ─────────────────────────────────────────────────── */
  reg('dirb', async (t, argv) => {
    const url = argv.filter((x) => !x.startsWith('-'))[0];
    const wl = argv.filter((x) => !x.startsWith('-'))[1] || '/usr/share/wordlists/dirb/common.txt';
    if (!url) { t.writeln('DIRB v2.22\nBy The Dark Raver\n\nUsage: dirb <url> [wordlist]'); return; }
    const host = targetHost(url);
    const base = baseUrl(url) + '/';
    t.writeln('-----------------');
    t.writeln('DIRB v2.22');
    t.writeln('By The Dark Raver');
    t.writeln('-----------------');
    t.writeln('START_TIME: ' + new Date().toUTCString());
    t.writeln('URL_BASE: ' + base);
    t.writeln('WORDLIST_FILES: ' + wl);
    t.writeln('-----------------');
    t.writeln('GENERATED WORDS: ' + (FS.virtualCount(FS.resolve(wl, '/')) || 4614));
    t.writeln('');
    if (!webUp(host)) { t.writeln(C.red + '!!! CONNECTING FAILED !!!' + C.reset); return; }
    t.writeln('---- Scanning URL: ' + base + ' ----');
    for (const d of (host.dirs || ['admin', 'index.php'])) {
      if (t.aborted) return;
      await t.sleep(200);
      t.writeln('+ ' + base + d + ' (CODE:' + (/\.[a-z]+$/.test(d) ? 200 : 301) + '|SIZE:' + (312 + d.length * 12) + ')');
    }
    t.writeln('');
    t.writeln('-----------------');
    t.writeln('END_TIME: ' + new Date().toUTCString());
    t.writeln('DOWNLOADED: 4614 - FOUND: ' + (host.dirs ? host.dirs.length : 2));
    t.writeln('-----------------');
  });

  /* ── ffuf ─────────────────────────────────────────────────── */
  reg('ffuf', async (t, argv) => {
    const get = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
    const url = get('-u'), wl = get('-w');
    if (!url) { t.writeln('Fuzz Faster U Fool - v2.1.0-dev\n\nUsage: ffuf -u URL -w WORDLIST'); return; }
    const host = targetHost(url);
    const w = wordlistOk(wl);
    if (!w.ok) { t.writeln('Encountered error(s): wordlist file not found'); return; }
    t.writeln('');
    t.writeln(C.bold + '        /\\__\\' + C.reset);
    t.writeln('       /:/  /');
    t.writeln('      /:/__/');
    t.writeln('   __/:/  /__');
    t.writeln('  /\\ /:/\\/\\  /\\        Fuzz Faster U Fool - v2.1.0-dev');
    t.writeln('  \\/ \\::\\ \\/\\ \\');
    t.writeln('     \\:\\ \\:\\ \\:\\        - INPUT OPTIONS -');
    t.writeln('      \\:\\ \\:\\ \\:\\       :: URL    : ' + url);
    t.writeln('       \\:\\__\\:\\__\\      :: Method : GET');
    t.writeln('        \\/__/\\/__/      :: Wordlist : ' + (wl || 'builtin'));
    t.writeln('');
    t.writeln(':: Progress: [' + (w.count || 4614) + '/' + (w.count || 4614) + '] :: Job [1/1] :: 0 req/sec :: Duration: [0:00:03] :: Errors: 0 ::');
    if (!webUp(host)) { t.writeln('\n' + C.red + ':: Connection refused — no web service on target' + C.reset); return; }
    t.writeln('');
    for (const d of (host.dirs || ['admin', 'index.php'])) {
      if (t.aborted) return;
      await t.sleep(160);
      const code = /\.[a-z]+$/.test(d) ? 200 : 301;
      t.writeln(C.green + d.padEnd(24) + C.reset + '[Status: ' + code + ', Size: ' + (200 + d.length * 31) + ', Words: ' + (5 + d.length) + ', Lines: ' + (3 + d.length % 7) + ']');
      LAB.record('found', baseUrl(url) + '/' + d, code);
    }
  });

  /* ── whatweb ──────────────────────────────────────────────── */
  reg('whatweb', async (t, argv) => {
    const url = argv.filter((x) => !x.startsWith('-'))[0];
    if (!url) { t.writeln('WhatWeb 0.5.5 — Usage: whatweb <url>'); return; }
    const host = targetHost(url);
    if (!webUp(host)) { t.writeln(C.red + 'ERROR Opening: ' + url + ' - connection refused' + C.reset); return; }
    const srv = host.ports.find((p) => p.n === 80);
    const title = host.ip === '10.10.10.66' ? 'DVWA - Damn Vulnerable Web Application'
      : host.ip === '10.10.10.10' ? 'web01 — Internal Portal' : 'Lab Gateway — login';
    t.writeln(baseUrl(url) + ' [200 OK] ' + srv.prod + '[' + srv.ver + '], Country[RESERVED][ZZ], ' +
      'HTML5, IP[' + host.ip + '], PHP[7.4.3], Title[' + title + '], X-Powered-By[PHP/7.4.3], X-UA-Compatible[IE=edge]');
  });

  /* ── sqlmap ───────────────────────────────────────────────── */
  reg('sqlmap', async (t, argv) => {
    const get = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
    const url = get('-u');
    if (!url) {
      t.writeln('       ___\n       __H__\n' +
        ' ___ ___[\']_____ ___ ___  {1.7.2#stable}\n|_ -| . [(]     | .\'| . |\n|___|_  ["]_|_|_|__,|  _|\n      |_|V...       |_|   https://sqlmap.org\n');
      t.writeln(C.yellow + '[!] you provided no target. Try:' + C.reset);
      t.writeln('    sqlmap -u "http://10.10.10.66/dvwa/vulnerabilities/sqli/?id=1" --batch --dbs');
      return;
    }
    const host = targetHost(url);
    t.writeln('       ___');
    t.writeln('       __H__');
    t.writeln(' ___ ___[\']_____ ___ ___  {1.7.2#stable}');
    t.writeln('|_ -| . [(]     | .\'| . |');
    t.writeln('|___|_  ["]_|_|_|__,|  _|');
    t.writeln('      |_|V...       |_|   https://sqlmap.org');
    t.writeln('');
    t.writeln('[!] legal disclaimer: Usage of sqlmap for attacking targets without prior mutual consent is illegal.');
    t.writeln('');
    t.writeln('[INFO] testing connection to the target URL');
    await t.sleep(350);
    if (!t.aborted) t.writeln('[INFO] checking if the target is protected by some kind of WAF/IPS');
    await t.sleep(220);
    if (!t.aborted) t.writeln('[INFO] testing if the target URL content is stable');
    const injectable = host && host.ip === '10.10.10.66';
    if (!injectable) {
      await t.sleep(400);
      t.writeln(C.yellow + "[WARNING] GET parameter 'id' does not seem to be injectable" + C.reset);
      t.writeln('[CRITICAL] all tested parameters do not appear to be injectable.');
      t.writeln(C.dim + 'Try increasing --level/--risk values (1-5), or check the target host.' + C.reset);
      return;
    }
    await t.sleep(320);
    t.writeln("[INFO] GET parameter 'id' appears to be 'MySQL >= 5.0 AND error-based' injectable");
    t.writeln('[INFO] testing MySQL');
    t.writeln('[INFO] confirming MySQL');
    t.writeln('[INFO] the back-end DBMS is MySQL');
    t.writeln('back-end DBMS: MySQL >= 5.0 (MariaDB fork)');
    LAB.record('sqli', host.ip, true);
    if (argv.includes('--dbs') || argv.includes('--dump-all')) {
      await t.sleep(400);
      t.writeln('[INFO] fetching database names');
      t.writeln('available databases [5]:');
      ['dvwa', 'information_schema', 'mysql', 'performance_schema', 'sys'].forEach((d) => t.writeln('[*] ' + d));
    }
    if (argv.includes('--tables')) {
      await t.sleep(320);
      t.writeln('[INFO] fetching tables for database: \'dvwa\'');
      t.writeln('Database: dvwa\n[2 tables]\n+----------+\n| guestbook |\n| users     |\n+----------+');
    }
    if (argv.includes('--dump')) {
      await t.sleep(450);
      t.writeln("[INFO] fetching columns for table 'users' in database 'dvwa'");
      t.writeln("[INFO] fetching entries for table 'users' in database 'dvwa'");
      t.writeln(C.bold + 'Database: dvwa' + C.reset);
      t.writeln('Table: users');
      t.writeln('[5 entries]');
      t.writeln('+---------+------------+--------------------------------------------------+');
      t.writeln('| user_id | user       | password                                         |');
      t.writeln('+---------+------------+--------------------------------------------------+');
      t.writeln('| 1       | admin      | 5f4dcc3b5aa765d61d8327deb882cf99 (password)      |');
      t.writeln('| 2       | gordonb    | e99a18c428cb38d5f260853678922e03 (abc123)        |');
      t.writeln('| 3       | 1337       | 8d788385431273d11e8b43bb78f3aa41 (charley)       |');
      t.writeln('| 4       | pablo      | 0d107d09f5bbe40cade3de5c71e9e9b7 (letmein)       |');
      t.writeln('| 5       | smithy     | 5f4dcc3b5aa765d61d8327deb882cf99 (password)      |');
      t.writeln('+---------+------------+--------------------------------------------------+');
      LAB.record('sqli_dump', true);
      LAB.record('cracked', 'admin', 'password');
    }
    if (argv.includes('--os-shell')) {
      await t.sleep(300);
      t.writeln('[INFO] the back-end DBMS is MySQL — file privileges required for OS shell');
      t.writeln(C.yellow + '[WARNING] --os-shell is intended for MySQL, MSSQL, PostgreSQL on *nix' + C.reset);
    }
    t.writeln('');
    t.writeln(C.dim + '[*] ending @ ' + new Date().toUTCString() + C.reset);
  });

  /* ── enum4linux ───────────────────────────────────────────── */
  reg('enum4linux', async (t, argv) => {
    const ip = argv.filter((x) => !x.startsWith('-'))[0];
    if (!ip) { t.writeln('enum4linux v0.9.1\nUsage: enum4linux [options] ip'); return; }
    const host = LAB.hostByIp(ip) || LAB.HOSTS.find((h) => h.name === ip);
    t.writeln('Starting enum4linux v0.9.1 ( http://labs.portcullis.co.uk/application/enum4linux/ ) on ' + new Date().toDateString());
    t.writeln('');
    t.writeln(C.bold + ' ========================== ( Target Information ) ==========================' + C.reset);
    t.writeln('Target ........... ' + ip);
    t.writeln('RID Cycling ........ ' + (argv.includes('-a') ? 'Enabled' : 'Disabled'));
    t.writeln('User Listing ....... ' + (argv.includes('-a') ? 'Enabled' : 'Disabled'));
    t.writeln('Share Enumeration .. ' + (argv.includes('-a') ? 'Enabled' : 'Disabled'));
    if (!host || !host.ports.some((p) => p.n === 445 || p.n === 139)) {
      await t.sleep(400);
      t.writeln(C.red + 'Can\'t load netbios name list: SMB not available on ' + ip + C.reset);
      return;
    }
    t.writeln('');
    t.writeln(C.bold + ' ==================== ( Session Check on ' + ip + ' ) ====================' + C.reset);
    await t.sleep(260);
    t.writeln('[+] Server ' + ip + ' allows sessions using username \'\', password \'\'');
    if (host.kind === 'windows') {
      t.writeln('');
      t.writeln(C.bold + ' ================ ( Users on ' + ip + ' ) ================' + C.reset);
      (host.users || []).forEach((u, i) => t.writeln('index: ' + i + ' RID: 0x' + (1000 + i * 4).toString(16) +
        ' acb: 0x00000210 Account: ' + u.padEnd(18) + ' Name: (null)    Desc: (null)'));
      t.writeln('');
      t.writeln(C.bold + ' ================ ( Share Enumeration on ' + ip + ' ) ================' + C.reset);
      (host.shares || []).forEach((s) => t.writeln('\t' + s.padEnd(12) + ' Disk'));
      LAB.record('shares', ip, host.shares || []);
    } else {
      t.writeln('[+] Workgroup/domain name is \'' + (host.ip === '10.10.10.5' ? 'WORKGROUP' : 'LAB') + '\'');
      t.writeln('');
      t.writeln(C.bold + ' ================ ( Share Enumeration on ' + ip + ' ) ================' + C.reset);
      (host.shares || ['print$', 'tmp', 'opt', 'IPC$']).forEach((s) => t.writeln('\t' + s.padEnd(12) + ' Disk'));
      LAB.record('shares', ip, host.shares || []);
    }
    t.writeln('');
    t.writeln('enum4linux complete on ' + new Date().toDateString());
    LAB.record('enum4linux', ip, true);
  });

  /* ── smbclient ────────────────────────────────────────────── */
  const SHARE_FILES = {
    Finance: ['budget_2026.xlsx', 'payroll_dec.xlsx', 'Q4_forecast.xlsx', 'invoices/', 'notes.txt'],
    Backups: ['db_backup_2026-11-30.sql.gz', 'db_backup_2026-12-07.sql.gz', 'config.tar.gz'],
    Users: ['j.smith/', 'a.williams/', 'helpdesk/'],
    NETLOGON: ['login.bat'],
    SYSVOL: ['Policies/', 'scripts/'],
    tmp: ['test.txt'],
    opt: ['backup.sh']
  };
  K.SMB = {
    enter(t, host, share) {
      t.smbSess = { host, share: share || '', path: '\\' + (share || ''), ip: host.ip };
      t.mode = 'smb';
      t.writeln('Domain=[WORKGROUP] OS=[Windows 6.1] Server=[Samba 3.0.20]');
      t.writeln('Try "help" to get a list of possible commands.');
      LAB.record('smb_connected', host.ip + '/' + (share || ''), true);
    },
    run(t, line) {
      const argv = K.Term.tokenize(line);
      const cmd = argv[0];
      const s = t.smbSess;
      if (cmd === 'exit' || cmd === 'quit' || cmd === 'q') { t.mode = 'local'; t.smbSess = null; return; }
      if (cmd === 'help') {
        t.writeln('ls          dir         cd          get         put\npwd         exit        help        mask        recurse'); return;
      }
      if (cmd === 'pwd') { t.writeln('Current directory is ' + (s.path || '\\')); return; }
      if (cmd === 'ls' || cmd === 'dir') {
        const files = SHARE_FILES[(s.share || '').split('/').pop()] || ['readme.txt', 'notes.txt'];
        t.writeln('  .                                   D        0  Thu Dec  4 08:14:02 2026');
        t.writeln('  ..                                  D        0  Thu Dec  4 08:14:02 2026');
        files.forEach((f) => {
          const isDir = f.endsWith('/');
          t.writeln('  ' + f.replace(/\/$/, '').padEnd(35) + (isDir ? 'D' : 'N') + '      ' + (isDir ? '0' : String(1024 * (f.length + 3))) +
            '  Thu Dec  4 08:1' + (f.length % 8) + ':0' + (f.length % 9) + ' 2026');
        });
        t.writeln('');
        t.writeln('                ' + Math.floor((files.length * 17000) / 1024) + ' blocks of size 1024. ' + Math.floor((files.length * 9000) / 1024) + ' blocks available');
        return;
      }
      if (cmd === 'cd') {
        if (argv[1]) { t.writeln('cd \\' + argv[1] + '\\: NT_STATUS_OBJECT_NAME_NOT_FOUND'); return; }
        s.path = '\\';
        return;
      }
      if (cmd === 'get') {
        if (!argv[1]) { t.writeln('get <filename>'); return; }
        FS.write(argv[1], 'retrieved from smb://' + s.ip + '/' + (s.share || '') + '/' + argv[1] + '\nlab data\n', FS.HOME + '/Downloads');
        t.writeln('getting file \\' + argv[1] + ' as ' + argv[1] + ' (' + (12 + argv[1].length) + ' KiloBytes/sec)');
        t.writeln(C.dim + 'saved to ~/Downloads/' + argv[1] + C.reset);
        return;
      }
      if (cmd === 'put') { t.writeln('putting file ' + (argv[1] || '<file>') + ' as \\' + (argv[1] || 'file') + '\n(3.1 kb/s) (average 3.1 kb/s)'); return; }
      if (!cmd) return;
      t.writeln(cmd + ': command not found');
    }
  };
  reg('smbclient', async (t, argv) => {
    const flags = argv.filter((x) => x.startsWith('-'));
    const positional = argv.filter((x) => !x.startsWith('-'));
    const target = positional[0];
    if (!target) { t.writeln('Usage: smbclient //host/share [options]\n  -L        list shares\n  -N        no password'); return; }
    const ipMatch = target.match(/^\/\/([^/]+)(?:\/(.*))?$/);
    const ip = ipMatch ? ipMatch[1] : target;
    const share = ipMatch && ipMatch[2] ? ipMatch[2].replace(/\/$/, '') : '';
    const host = LAB.hostByIp(ip) || LAB.HOSTS.find((h) => h.name === ip);
    if (!host) { t.writeln('Connection to ' + ip + ' failed (Error NT_STATUS_HOST_UNREACHABLE)'); return; }
    if (!host.ports.some((p) => p.n === 445 || p.n === 139)) {
      t.writeln('Connection to ' + ip + ' failed (Error NT_STATUS_CONNECTION_REFUSED)'); return;
    }
    if (flags.includes('-L') || flags.includes('--list') || flags.includes('-L//')) {
      t.writeln('Domain=[WORKGROUP] OS=[Windows 6.1] Server=[' + (host.kind === 'windows' ? 'Windows Server 2019' : 'Samba 3.0.20') + ']');
      t.writeln('');
      t.writeln('\tSharename       Type      Comment');
      t.writeln('\t---------       ----      -------');
      (host.shares || ['IPC$']).forEach((s) => t.writeln('\t' + s.padEnd(16) + 'Disk      ' + (s === 'IPC$' ? 'IPC Service' : 'Default share')));
      t.writeln('\tIPC$            IPC       IPC Service (Samba 3.0.20)');
      t.writeln('');
      t.writeln('\tServer               Comment');
      t.writeln('\t---------            -------');
      t.writeln('\t' + host.name.split('.')[0].toUpperCase().padEnd(21) + (host.kind === 'windows' ? 'Windows Server 2019' : 'Samba 3.0.20'));
      LAB.record('shares', ip, host.shares || []);
      return;
    }
    if (!share) { t.writeln('Usage: smbclient //host/share -N'); return; }
    const known = (host.shares || []).concat(['tmp', 'opt', 'print$']);
    if (!known.includes(share)) {
      t.writeln('tree connect failed: NT_STATUS_BAD_NETWORK_NAME');
      return;
    }
    t.writeln('Domain=[WORKGROUP] OS=[Windows 6.1] Server=[' + (host.kind === 'windows' ? 'Windows Server 2019' : 'Samba 3.0.20') + ']');
    K.SMB.enter(t, host, share);
  });

  /* ── wpscan ───────────────────────────────────────────────── */
  reg('wpscan', async (t, argv) => {
    const url = argv.filter((x) => !x.startsWith('-'))[0];
    if (!url) { t.writeln('_______________________________________________________________\n        __          _______   _____\n        \\ \\        / /  __ \\ / ____|\n         \\ \\  /\\  / /| |__) | (___   ___  __ _ _ __ ®\n          \\ \\/  \\/ / |  ___/ \\___ \\ / __|/ _` | \'_ \\\n           \\  /\\  /  | |     ____) | (__| (_| | | | |\n            \\/  \\/   |_|    |_____/ \\___|\\__,_|_| |_|\n\n       WordPress Security Scanner by the WPScan Team\n'); return; }
    t.writeln('_______________________________________________________________');
    t.writeln('        __          _______   _____');
    t.writeln('        \\ \\        / /  __ \\ / ____|');
    t.writeln('         \\ \\  /\\  / /| |__) | (___   ___  __ _ _ __ ®');
    t.writeln('          \\ \\/  \\/ / |  ___/ \\___ \\ / __|/ _` | \'_ \\');
    t.writeln('           \\  /\\  /  | |     ____) | (__| (_| | | | |');
    t.writeln('            \\/  \\/   |_|    |_____/ \\___|\\__,_|_| |_|');
    t.writeln('');
    t.writeln('       WordPress Security Scanner by the WPScan Team');
    t.writeln('');
    await t.sleep(500);
    t.writeln(C.yellow + '[!] No WordPress found on the target — the site is not running wp-login.php' + C.reset);
    t.writeln('[+] Finished');
  });

  /* ── searchsploit ─────────────────────────────────────────── */
  reg('searchsploit', async (t, argv) => {
    const terms = argv.filter((x) => !x.startsWith('-')).join(' ').toLowerCase();
    if (!terms) {
      t.writeln('  Usage: searchsploit [options] term1 [term2] ... [termN]');
      t.writeln(C.dim + '  Example: searchsploit vsftpd 2.3.4' + C.reset);
      return;
    }
    const hits = LAB.EXPLOITS.filter((e) => (e[0] + ' ' + e[2]).toLowerCase().includes(terms) ||
      terms.split(' ').every((w) => (e[0] + ' ' + e[2]).toLowerCase().includes(w)));
    t.writeln(C.bold + '---------------------------------------------- ---------------------------------' + C.reset);
    t.writeln(C.bold + ' Exploit Title                                |  Path' + C.reset);
    t.writeln('---------------------------------------------- ---------------------------------');
    if (!hits.length) {
      t.writeln(' No results found.');
    } else {
      hits.forEach((e) => t.writeln(' ' + e[2].slice(0, 44).padEnd(44) + ' | ' + e[1]));
    }
    t.writeln('---------------------------------------------- ---------------------------------');
    t.writeln('Shellcodes: No Results');
  });

  /* ── wireless ─────────────────────────────────────────────── */
  const W = LAB.WIFI;
  reg('iwconfig', async (t) => {
    t.writeln('lo        no wireless extensions.\n\neth0      no wireless extensions.\n\n' +
      'wlan0     IEEE 802.11  ESSID:off/any\n          Mode:Managed  Access Point: Not-Associated   Tx-Power=20 dBm\n' +
      '          Retry short limit:7   RTS thr:off   Fragment thr:off\n          Power Management:off\n');
  });
  reg('iw', async (t, argv) => {
    t.writeln('phy#0\n\tInterface wlan0\n\t\tifindex 4\n\t\twdev 0x1\n\t\taddr 00:c0:ca:8b:41:9e\n\t\ttype managed\n\t\tchannel 6 (2437 MHz), width: 20 MHz, center1: 2437 MHz');
  });
  reg('airmon-ng', async (t, argv) => {
    if (argv[0] === 'start') {
      t.writeln('PHY\tInterface\tDriver\t\tChipset');
      t.writeln('phy0\twlan0\t\trtl8187\t\tRealtek RTL8187B');
      t.writeln('');
      t.writeln('                (monitor mode enabled)');
      t.writeln('');
      t.writeln('Interface ' + (argv[1] || 'wlan0') + 'mon created');
      W.mon = true;
      LAB.record('wifi', 'monitor', true);
      return;
    }
    if (argv[0] === 'stop') {
      W.mon = false;
      t.writeln('Interface wlan0mon stopped');
      t.writeln('                (monitor mode disabled)');
      return;
    }
    t.writeln('PHY\tInterface\tDriver\t\tChipset');
    t.writeln('phy0\twlan0\t\trtl8187\t\tRealtek RTL8187B');
    t.writeln('phy1\teth0\t\te1000e\t\tIntel Corporation 82574L');
  });
  reg('airodump-ng', async (t, argv) => {
    const iface = argv.filter((x) => !x.startsWith('-'))[0] || 'wlan0mon';
    t.writeln(C.bold + ' CH 12 ][ Elapsed: 0 s ][ ' + new Date().toISOString().slice(0, 19).replace('T', ' ') + ' ]' + C.reset);
    t.writeln('');
    t.writeln(C.bold + ' BSSID              PWR  Beacons    #Data, #/s  CH   MB   ENC  CIPHER AUTH ESSID' + C.reset);
    for (const ap of W.aps) {
      await t.sleep(220);
      if (t.aborted) return;
      t.writeln(' ' + ap.bssid + '  ' + String(ap.power).padStart(3) + '       ' + String(10 + ap.channel).padStart(4) +
        '      ' + String(ap.clients.length * 12).padStart(4) + '    0  ' + String(ap.channel).padStart(2) + '  ' +
        '54e  ' + ap.enc.padEnd(4) + ' ' + (ap.cipher || '').padEnd(6) + ' ' + (ap.auth || '').padEnd(4) + ' ' + ap.essid);
      LAB.record('wifi', 'ap', ap.essid);
    }
    t.writeln('');
    t.writeln(C.bold + ' BSSID              STATION            PWR   Rate    Lost    Frames  Notes  Probes' + C.reset);
    t.writeln(' C4:41:1E:88:2A:51  00:11:22:33:44:55  -45    54e- 1e    0       124');
    t.writeln('');
    t.writeln(C.dim + '(Ctrl+C to stop — airodump writes lab-handshake-01.cap when a client rejoins)' + C.reset);
    W.haveCapture = true;
  });
  reg('aireplay-ng', async (t, argv) => {
    if (!W.mon) { t.writeln(C.red + 'Please enable monitor mode first: sudo airmon-ng start wlan0' + C.reset); return; }
    t.writeln('09:44:12  Waiting for beacon frame (BSSID: C4:41:1E:88:2A:51) on channel 6');
    await t.sleep(320);
    t.writeln('09:44:13  Sending 64 directed DeAuth (code 7). STMAC: [00:11:22:33:44:55] [12|62 ACKs]');
    await t.sleep(320);
    t.writeln('09:44:14  Sending 64 directed DeAuth (code 7). STMAC: [00:11:22:33:44:55] [ 9|58 ACKs]');
    t.writeln(C.dim + 'handshake captured to lab-handshake-01.cap' + C.reset);
    W.haveCapture = true;
  });
  reg('aircrack-ng', async (t, argv) => {
    const wi = argv.indexOf('-w');
    const wl = wi >= 0 ? argv[wi + 1] : null;
    const cap = argv.filter((x) => /\.(cap|pcap)$/.test(x))[0];
    if (!cap) { t.writeln('Aircrack-ng 1.7\n\nUsage: aircrack-ng [options] <.cap file>\n  -w <wordlist>'); return; }
    if (!W.haveCapture) {
      t.writeln(C.red + 'No handshake found in ' + cap + '. Capture one with airodump-ng first.' + C.reset);
      return;
    }
    t.writeln('');
    t.writeln(C.bold + '                               Aircrack-ng 1.7' + C.reset);
    t.writeln('');
    t.writeln('      [00:00:00] 1/1 keys tested (231.42 k/s)');
    t.writeln('');
    await t.sleep(700);
    t.writeln('      Time left: 0 seconds                                      100.00%');
    t.writeln('');
    t.writeln('                              KEY FOUND! [ CorpWifi2024! ]');
    t.writeln('');
    t.writeln('      Master Key     : 1D 5A 8C 2B 44 9E 71 0F 3A C6 55 12 88 2D E1 4B');
    t.writeln('      Transient Key  : 9C 00 4A E1 33 7B 2D 88 56 1F A2 44 0E 91 3D 77');
    t.writeln('      EAPOL HMAC     : 4B 1C 88 A2 7E 33 90 DD 12 55 6F 81 2A 9E 44 C0');
    t.writeln('');
    t.writeln(C.green + 'WPA2 handshake decrypted — record the key in your findings.' + C.reset);
    LAB.record('wifi', 'key', 'CorpWifi2024!');
  });
  reg('wash', async (t) => {
    t.writeln('Wash v1.6.6 WiFi Protected Setup Scan Tool');
    t.writeln('BSSID              Ch  RSSI  WPS Version  WPS Locked  ESSID');
    t.writeln('9A:8B:5C:12:00:0E  11  -71   1.0          No          NETGEAR-5F');
  });

  K.Web = { targetHost: () => 0 };
})(window.Kali);
