/* ═══════════════════════════════════════════════════════════════
   lab.js — the simulated target network
   Every tool in this environment (nmap, hydra, msfconsole, sqlmap,
   gobuster, smbclient, john …) reads its "reality" from here.
   ═══════════════════════════════════════════════════════════════ */
window.Kali = window.Kali || {};
(function (K) {
  'use strict';

  const LOCAL_IP = '10.10.10.42';
  const GW = '10.10.10.1';
  const SUBNET = '10.10.10.0/24';

  /* ── port shorthand ───────────────────────────────────────── */
  let pseq = 0;
  function P(n, svc, prod, ver, extra) {
    return Object.assign({
      n, state: 'open', svc, prod: prod || '', ver: ver || '',
      top: true, reason: 'syn-ack', ttl: 64, order: pseq++
    }, extra || {});
  }

  /* ── hosts ────────────────────────────────────────────────── */
  const HOSTS = [
    {
      ip: '10.10.10.1', name: 'gateway.lab', mac: '00:50:56:c0:00:01', vendor: 'VMware',
      os: 'Linux 5.4 - 5.15', osAcc: 96, ttl: 64, kind: 'linux',
      ports: [
        P(22, 'ssh', 'OpenSSH', '8.9p1 Ubuntu 3ubuntu0.4'),
        P(53, 'domain', 'dnsmasq', '2.86'),
        P(80, 'http', 'lighttpd', '1.4.59'),
        P(443, 'ssl/http', 'lighttpd', '1.4.59')
      ],
      scripts: { 80: ['http-title: Lab Gateway — login'] },
      creds: { ssh: { user: 'admin', pass: 'labgateway' } }
    },
    {
      ip: '10.10.10.5', name: 'metasploitable.lab', mac: '00:0c:29:3f:9a:11', vendor: 'VMware',
      os: 'Linux 2.6.9 - 2.6.33', osAcc: 100, ttl: 64, kind: 'linux',
      ports: [
        P(21, 'ftp', 'vsftpd', '2.3.4'),
        P(22, 'ssh', 'OpenSSH', '4.7p1 Debian 8ubuntu1'),
        P(23, 'telnet', 'Linux telnetd', ''),
        P(25, 'smtp', 'Postfix smtpd', ''),
        P(53, 'domain', 'ISC BIND', '9.4.2'),
        P(80, 'http', 'Apache httpd', '2.2.8 (Ubuntu) DAV/2'),
        P(111, 'rpcbind', '2-4 (RPC #100000)', ''),
        P(139, 'netbios-ssn', 'Samba smbd', '3.X - 4.X'),
        P(445, 'netbios-ssn', 'Samba smbd', '3.0.20-Debian'),
        P(512, 'exec', 'netkit-rsh rexecd', '', { top: false }),
        P(513, 'login', 'rlogind', '', { top: false }),
        P(514, 'shell', 'Netkit rshd', '', { top: false }),
        P(1099, 'java-rmi', 'GNU Classpath grmiregistry', ''),
        P(1524, 'bindshell', 'Metasploitable root shell', '', { top: false }),
        P(2049, 'nfs', '2-4 (RPC #100003)', '', { top: false }),
        P(2121, 'ftp', 'ProFTPD', '1.3.1', { top: false }),
        P(3306, 'mysql', 'MySQL', '5.0.51a-3ubuntu5'),
        P(3632, 'distccd', 'distccd v1 ((GNU) 4.2.4)', '', { top: false }),
        P(5432, 'postgresql', 'PostgreSQL DB', '8.3.0 - 8.3.7'),
        P(5900, 'vnc', 'VNC (protocol 3.3)', '', { top: false }),
        P(6000, 'X11', '', '', { top: false }),
        P(6667, 'irc', 'UnrealIRCd', '', { top: false }),
        P(8009, 'ajp13', 'Apache Jserv (Protocol v1.3)', '', { top: false }),
        P(8180, 'http', 'Apache Tomcat/Coyote JSP engine', '1.1', { top: false })
      ],
      scripts: {
        21: ['ftp-anon: Anonymous FTP login allowed (FTP code 230)',
          '| ftp-syst: STAT: FTP server status ...'],
        22: ['ssh-hostkey: 2048 5a:1f:9c:0e:2f:4b:6a:11:8d:7a:3c:e9:5b:22:0f:1d (RSA)'],
        80: ['http-title: Metasploitable2 - Linux',
          'http-robots.txt: 1 disallowed entry |/'],
        139: ['smb-os-discovery: OS: Unix (Samba 3.0.20-Debian) | NetBIOS computer name: METASPLOITABLE'],
        445: ['smb-security-mode: message_signing: disabled (dangerous, but default)',
          'smb-os-discovery: OS: Unix (Samba 3.0.20-Debian)'],
        3306: ['mysql-info: Protocol: 10 | Version: 5.0.51a-3ubuntu5 | Auth Plugin Name: mysql_native_password'],
        6667: ['irc-info: UnrealIRCd 3.2.8.1 | server has backdoor (CVE-2010-2075)'],
        8180: ['http-title: Apache Tomcat/5.5']
      },
      creds: {
        ftp: { user: 'anonymous', pass: 'anonymous' },
        ssh: { user: 'msfadmin', pass: 'msfadmin' },
        telnet: { user: 'msfadmin', pass: 'msfadmin' },
        mysql: { user: 'root', pass: '' },
        web: { user: 'tomcat', pass: 'tomcat' }
      },
      vulns: [
        { id: 'CVE-2011-2523', title: 'vsftpd 2.3.4 smiley backdoor', port: 21,
          module: 'exploit/unix/ftp/vsftpd_234_backdoor', payload: 'cmd/unix/interact', root: true },
        { id: 'CVE-2010-2075', title: 'UnrealIRCd 3.2.8.1 backdoor', port: 6667,
          module: 'exploit/unix/irc/unreal_ircd_3281_backdoor', payload: 'cmd/unix/reverse', root: true },
        { id: 'EDB-8572', title: 'Samba 3.0.20 symlink command execution', port: 445,
          module: 'exploit/multi/samba/usermap_script', payload: 'cmd/unix/reverse', root: true },
        { id: 'MS17-010', title: 'SMBv1 remote code execution (EternalBlue)', port: 445,
          module: 'exploit/windows/smb/ms17_010_eternalblue', payload: 'windows/x64/meterpreter/reverse_tcp', patched: true }
      ],
      users: ['root', 'msfadmin', 'user', 'postgres', 'service']
    },
    {
      ip: '10.10.10.10', name: 'web01.lab', mac: '00:0c:29:8b:42:7e', vendor: 'VMware',
      os: 'Linux 4.15 - 5.19', osAcc: 98, ttl: 63, kind: 'linux',
      ports: [
        P(22, 'ssh', 'OpenSSH', '7.4 (protocol 2.0)'),
        P(80, 'http', 'nginx', '1.14.2'),
        P(443, 'ssl/http', 'nginx', '1.14.2'),
        P(8080, 'http', 'Apache Tomcat/Coyote JSP engine', '9.0.30'),
        P(8443, 'ssl/http', 'nginx', '1.14.2', { top: false })
      ],
      scripts: {
        80: ['http-title: web01 — Internal Portal',
          'http-robots.txt: 2 disallowed entries | /admin/ | /backup/'],
        443: ['ssl-cert: Subject: commonName=web01.lab'],
        8080: ['http-title: Tomcat Manager Application']
      },
      creds: { ssh: { user: 'deploy', pass: 'Summer2024!' }, web: { user: 'tomcat', pass: 's3cret' } },
      vulns: [{ id: 'CVE-2020-1938', title: 'Ghostcat — Tomcat AJP file read/inclusion', port: 8009,
        module: 'auxiliary/admin/http/tomcat_ghostcat', root: false }],
      users: ['deploy', 'jenkins', 'www-data']
    },
    {
      ip: '10.10.10.15', name: 'dc01.lab', mac: '00:0c:29:aa:15:31', vendor: 'VMware',
      os: 'Windows Server 2019', osAcc: 98, ttl: 128, kind: 'windows',
      domain: 'LAB.LOCAL',
      ports: [
        P(53, 'domain', 'Microsoft DNS', '6.1.7601'),
        P(88, 'kerberos-sec', 'Microsoft Windows Kerberos', ''),
        P(135, 'msrpc', 'Microsoft Windows RPC', ''),
        P(139, 'netbios-ssn', 'Microsoft Windows netbios-ssn', ''),
        P(389, 'ldap', 'Microsoft Windows AD LDAP (Domain: LAB, Site: Default-First-Site-Name)', ''),
        P(445, 'microsoft-ds', 'Windows Server 2019 microsoft-ds', ''),
        P(464, 'kpasswd5', '', '', { top: false }),
        P(636, 'ssl/ldap', 'Microsoft Windows AD LDAP (Domain: LAB)', '', { top: false }),
        P(3268, 'ldap', 'Microsoft Windows AD LDAP (Domain: LAB)', '', { top: false }),
        P(5985, 'http', 'Microsoft HTTPAPI httpd', '2.0 (SSDP/UPnP)', { top: false })
      ],
      scripts: {
        389: ['ldap-rootdse: defaultNamingContext: DC=LAB,DC=LOCAL | forestFunctionality: Windows2016Forest'],
        445: ['smb-os-discovery: Computer name: DC01 | Domain name: LAB.LOCAL | FQDN: dc01.lab.local',
          'smb-security-mode: message_signing: required',
          'smb2-security-mode: 3.1.1: Message signing enabled and required']
      },
      shares: ['ADMIN$', 'C$', 'IPC$', 'NETLOGON', 'SYSVOL'],
      creds: { smb: { user: 'LAB\\j.smith', pass: 'Password123' } },
      users: ['Administrator', 'j.smith', 'a.williams', 'm.chen', 'svc_backup', 'krbtgt'],
      vulns: [{ id: 'MS17-010', title: 'SMBv1 — EternalBlue', port: 445,
        module: 'exploit/windows/smb/ms17_010_eternalblue', patched: true }]
    },
    {
      ip: '10.10.10.20', name: 'files01.lab', mac: '00:0c:29:6d:20:4a', vendor: 'VMware',
      os: 'Windows 10 1909 - 22H2', osAcc: 97, ttl: 128, kind: 'windows',
      ports: [
        P(135, 'msrpc', 'Microsoft Windows RPC', ''),
        P(139, 'netbios-ssn', 'Microsoft Windows netbios-ssn', ''),
        P(445, 'microsoft-ds', 'Windows 10 microsoft-ds', ''),
        P(3389, 'ms-wbt-server', 'Microsoft Terminal Services', '', { top: false }),
        P(5985, 'http', 'Microsoft HTTPAPI httpd', '2.0 (WinRM)', { top: false })
      ],
      scripts: {
        445: ['smb-os-discovery: Computer name: FILES01 | Domain name: LAB.LOCAL',
          'smb-security-mode: message_signing: disabled (dangerous, but default)',
          'smb-enum-shares: \\\\10.10.10.20\\Finance, \\\\10.10.10.20\\Backups']
      },
      shares: ['ADMIN$', 'Backups', 'C$', 'Finance', 'IPC$', 'Users'],
      creds: { smb: { user: 'LAB\\j.smith', pass: 'Password123' }, rdp: { user: 'LAB\\a.williams', pass: 'Winter2025!' } },
      users: ['Administrator', 'j.smith', 'a.williams', 'helpdesk']
    },
    {
      ip: '10.10.10.31', name: 'db01.lab', mac: '00:0c:29:19:31:bb', vendor: 'VMware',
      os: 'Linux 5.10 - 5.15', osAcc: 99, ttl: 64, kind: 'linux',
      ports: [
        P(22, 'ssh', 'OpenSSH', '8.2p1 Ubuntu 4ubuntu0.9'),
        P(3306, 'mysql', 'MySQL', '8.0.32-0ubuntu0.20.04.2'),
        P(5432, 'postgresql', 'PostgreSQL DB', '14.5'),
        P(6379, 'redis', 'Redis key-value store', '6.0.16', { top: false })
      ],
      scripts: {
        22: ['ssh-hostkey: 3072 8c:2d:f1:4a:9e:77:b3:51:0c:6a:d9:2f:8e:15:44:7b (RSA)'],
        3306: ['mysql-info: Version: 8.0.32 | Auth Plugin Name: caching_sha2_password'],
        5432: ['pgsql-brute: Login failed for user postgres']
      },
      creds: { mysql: { user: 'app', pass: 'app_db_2023' }, ssh: { user: 'dba', pass: 'dba' } },
      users: ['root', 'app', 'dba', 'postgres']
    },
    {
      ip: '10.10.10.50', name: 'ws-analyst.lab', mac: '00:0c:29:50:0e:1c', vendor: 'VMware',
      os: 'Windows 11 21H2 - 23H2', osAcc: 95, ttl: 128, kind: 'windows',
      ports: [
        P(135, 'msrpc', 'Microsoft Windows RPC', ''),
        P(139, 'netbios-ssn', 'Microsoft Windows netbios-ssn', ''),
        P(445, 'microsoft-ds', 'Windows 11 microsoft-ds', ''),
        P(3389, 'ms-wbt-server', 'Microsoft Terminal Services', '', { top: false })
      ],
      scripts: { 445: ['smb-os-discovery: Computer name: WS-ANALYST | Domain name: LAB.LOCAL'] },
      shares: ['ADMIN$', 'C$', 'IPC$'],
      creds: {}, users: ['analyst']
    },
    {
      ip: '10.10.10.66', name: 'dvwa.lab', mac: '00:0c:29:66:3c:9d', vendor: 'VMware',
      os: 'Linux 5.4', osAcc: 100, ttl: 64, kind: 'linux',
      ports: [
        P(22, 'ssh', 'OpenSSH', '8.2p1 Ubuntu 4ubuntu0.5'),
        P(80, 'http', 'Apache httpd', '2.4.41 ((Ubuntu))'),
        P(3306, 'mysql', 'MySQL', '8.0.21-0ubuntu0.20.04.6', { top: false })
      ],
      scripts: {
        80: ['http-title: DVWA - Damn Vulnerable Web Application',
          'http-git: .git/HEAD found (exposed repository)'],
        3306: ['mysql-info: Version: 8.0.21']
      },
      creds: { ssh: { user: 'ubuntu', pass: 'ubuntu' }, web: { user: 'admin', pass: 'password' } },
      dirs: ['dvwa', 'dvwa/login.php', 'dvwa/vulnerabilities/sqli/', 'dvwa/vulnerabilities/exec/',
        'phpmyadmin', 'server-status', 'uploads', '.git', 'config', 'backup.zip', 'admin'],
      users: ['admin', 'gordonb', '1337', 'pablo', 'smithy'],
      vulns: [
        { id: 'SQLi', title: 'SQL injection in /dvwa/vulnerabilities/sqli/', port: 80, module: 'auxiliary/gather/dvwa_sqli' }
      ]
    },
    {
      ip: '10.10.10.99', name: 'printer.lab', mac: '00:1b:a9:99:21:44', vendor: 'Brother',
      os: 'embedded Linux 2.6.24', osAcc: 87, ttl: 255, kind: 'embedded',
      ports: [
        P(80, 'http', 'lighttpd', '1.4.35'),
        P(515, 'printer', 'LPD', '', { top: false }),
        P(631, 'ipp', 'CUPS', '2.3.1', { top: false }),
        P(9100, 'jetdirect', 'PJL printer', '', { top: false })
      ],
      scripts: { 80: ['http-title: Brother MFC — Status'] },
      creds: { web: { user: 'admin', pass: 'admin' } }, users: ['admin']
    }
  ];

  /* ── HTTP resources (for curl / browser / sqlmap) ─────────── */
  const HTTP = {
    '10.10.10.5|/': ['200 OK', 'text/html', '<!DOCTYPE html><html><head><title>Metasploitable2 - Linux</title></head>'
      + '<body><h1>Metasploitable2</h1><p>There are no web applications installed here yet.</p></body></html>'],
    '10.10.10.5|/mutillidae': ['200 OK', 'text/html', '<html><head><title>Mutillidae</title></head><body><h1>Mutillidae</h1></body></html>'],
    '10.10.10.66|/dvwa': ['302 Found', 'text/html', '<html><head><title>Redirecting...</title></head><body>Redirecting to <a href="login.php">login.php</a></body></html>'],
    '10.10.10.66|/dvwa/': ['302 Found', 'text/html', '<html><body>Redirecting to login.php</body></html>'],
    '10.10.10.66|/dvwa/login.php': ['200 OK', 'text/html',
      '<!DOCTYPE html><html><head><title>DVWA - Login</title></head><body>'
      + '<div class="body_padded"><h1>Damn Vulnerable Web Application</h1>'
      + '<form action="login.php" method="POST"><input name="username"><input type="password" name="password">'
      + '<input type="submit" value="Login"></form></div></body></html>'],
    '10.10.10.66|/dvwa/vulnerabilities/sqli/': ['200 OK', 'text/html',
      '<html><head><title>Vulnerability: SQL Injection</title></head><body><h1>SQL Injection</h1>'
      + '<div class="vulnerable_code_area"><form action="#" method="GET">User ID:<input name="id" value="1">'
      + '<input type="submit" name="Submit" value="Submit"></form><pre>ID: 1<br>First name: admin<br>Surname: admin</pre></div></body></html>'],
    '10.10.10.66|/phpmyadmin': ['200 OK', 'text/html', '<html><head><title>phpMyAdmin</title></head><body><h1>Welcome to phpMyAdmin</h1></body></html>'],
    '10.10.10.10|/': ['200 OK', 'text/html', '<html><head><title>web01 — Internal Portal</title></head>'
      + '<body><h1>web01 internal portal</h1><p>Staff services. Authorised users only.</p></body></html>'],
    '10.10.10.1|/': ['200 OK', 'text/html', '<html><head><title>Lab Gateway — login</title></head><body><h1>Lab Gateway</h1></body></html>'],
    '10.10.10.99|/': ['200 OK', 'text/html', '<html><head><title>Brother MFC — Status</title></head><body><h1>Status OK</h1></body></html>']
  };

  /* ── scan engine ──────────────────────────────────────────── */
  function hostByIp(ip) { return HOSTS.find((h) => h.ip === ip) || null; }

  function expandTargets(spec) {
    const out = [];
    const bounce = (s) => {
      s = s.trim();
      if (!s) return;
      if (s.includes('/')) {
        const [base, bits] = s.split('/');
        const b = base.split('.').map(Number);
        const size = Math.pow(2, 32 - Number(bits));
        const start = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
        for (let i = 0; i < size && i < 4096; i++) {
          const n = start + i;
          out.push([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'));
        }
        return;
      }
      if (s.includes('-')) {
        const m = s.match(/^(\d+\.\d+\.\d+)\.(\d+)-(\d+)$/);
        if (m) {
          for (let i = Number(m[2]); i <= Number(m[3]); i++) out.push(m[1] + '.' + i);
          return;
        }
      }
      const byName = HOSTS.find((h) => h.name === s || h.name.split('.')[0] === s);
      out.push(byName ? byName.ip : s);
    };
    String(spec || '').split(/[\s,]+/).forEach(bounce);
    return out;
  }

  function portSpec(spec, host) {
    if (!spec) return host.ports.filter((p) => p.top);
    const all = host.ports;
    const wanted = [];
    spec.split(',').forEach((chunk) => {
      chunk = chunk.trim();
      const proto = chunk.startsWith('U:') ? 'udp' : 'tcp';
      chunk = chunk.replace(/^[TU]:/, '');
      if (/^-?$/.test(chunk)) return;
      if (chunk.includes('-')) {
        const [a, b] = chunk.split('-').map(Number);
        all.forEach((p) => { if (p.n >= a && p.n <= b) wanted.push(p); });
      } else {
        const n = Number(chunk);
        if (!isNaN(n)) {
          const hit = all.find((p) => p.n === n);
          if (hit) wanted.push(hit);
          else wanted.push({ n, state: 'closed', svc: 'unknown', prod: '', ver: '', reason: 'reset', ttl: host.ttl });
        }
      }
    });
    return wanted.filter((p) => !p.proto || p.proto === 'tcp');
  }

  function osGuess(host, aggressive) {
    if (!aggressive) return null;
    return { name: host.os, accuracy: host.osAcc, family: host.kind === 'windows' ? 'Windows' : 'Linux' };
  }

  function scan(opts) {
    const targets = expandTargets(opts.targets || SUBNET);
    const results = [];
    targets.forEach((ip) => {
      const host = hostByIp(ip);
      if (!host) {
        if (ip === LOCAL_IP) {
          results.push({
            ip, up: true, name: 'kali', mac: '00:0c:29:9f:11:42', vendor: 'VMware',
            os: 'Linux 6.8 (self)', osAcc: 100, kind: 'linux', self: true,
            ports: [{ n: 22, state: 'open', svc: 'ssh', prod: 'OpenSSH', ver: '9.7p1 Debian-7', reason: 'syn-ack', ttl: 64 }],
            scripts: {}, creds: {}
          });
        } else if (ip === 'scanme.nmap.org') {
          results.push({
            ip: '45.33.32.156', hostname: 'scanme.nmap.org', up: true, name: 'scanme.nmap.org',
            mac: null, vendor: '', os: 'Linux 4.15 - 5.19', osAcc: 94, kind: 'linux',
            ports: [
              { n: 22, state: 'open', svc: 'ssh', prod: 'OpenSSH', ver: '6.6.1p1 Ubuntu 2ubuntu2.13', reason: 'syn-ack', ttl: 51 },
              { n: 80, state: 'open', svc: 'http', prod: 'Apache httpd', ver: '2.4.7 (Ubuntu)', reason: 'syn-ack', ttl: 51 },
              { n: 9929, state: 'open', svc: 'nping-echo', prod: 'Nping echo', ver: '', reason: 'syn-ack', ttl: 51 }
            ],
            scripts: { 80: ['http-title: Go ahead and scanMe!'] }, creds: {}, public: true
          });
        } else {
          results.push({ ip, up: false, reason: 'no-response', name: 'unknown' });
        }
        return;
      }
      const ports = portSpec(opts.ports, host).map((p) => {
        const out = Object.assign({}, p);
        if (opts.udp) {
          out.state = out.n === 53 || out.n === 111 ? 'open' : 'open|filtered';
          out.reason = out.state === 'open' ? 'udp-response' : 'no-response';
        }
        if (!opts.sv && out.state === 'open') { out.prod = ''; out.ver = ''; out.svc = out.svc === 'ssl/http' ? 'http' : out.svc; }
        return out;
      });
      const scripts = {};
      if (opts.sc || opts.scripts) {
        Object.keys(host.scripts || {}).forEach((k) => {
          if (ports.some((p) => String(p.n) === k && p.state === 'open')) scripts[k] = host.scripts[k];
        });
      }
      results.push({
        ip, up: true, name: host.name, hostname: host.name, mac: host.mac, vendor: host.vendor,
        os: opts.os || opts.aggressive ? host.os : null,
        osAcc: host.osAcc, kind: host.kind, ports, scripts,
        creds: host.creds, vulns: host.vulns, users: host.users, domain: host.domain,
        filtered: opts.firewall
      });
    });
    return results;
  }

  function tcpProbe(ip, port) {
    const h = hostByIp(ip);
    if (!h) return { ok: false, err: 'Connection refused' };
    const p = h.ports.find((x) => x.n === Number(port) && x.state === 'open');
    if (!p) return { ok: false, err: 'Connection refused' };
    return { ok: true, host: h, port: p };
  }

  function http(ip, path) {
    const clean = (path || '/').split('?')[0];
    const key = ip + '|' + (clean.length > 1 ? clean.replace(/\/$/, '') : clean);
    const hit = HTTP[key] || HTTP[ip + '|/'];
    if (!hit) return { ok: false, status: 'Connection refused' };
    return { ok: true, status: hit[0], ctype: hit[1], body: hit[2] };
  }

  function bannerFor(host, port) {
    const map = {
      ssh: 'SSH-2.0-' + (host.ports.find((p) => p.n === port).prod || 'OpenSSH') + '_5.9',
      ftp: '220 (vsFTPd 2.3.4)',
      smtp: '220 ' + host.name + ' ESMTP Postfix (Ubuntu)',
      telnet: 'Ubuntu 8.04 (metasploitable.lab) (pts/0)',
      mysql: 'J\x05\x00\x00\x00\n5.0.51a-3ubuntu5',
      vnc: 'RFB 003.003',
      irc: ':metasploitable.lab NOTICE AUTH :*** Looking up your hostname...',
      'microsoft-ds': '\x00\x00\x00\x85\xffSMBr',
      http: 'HTTP/1.1 200 OK'
    };
    return map[host.ports.find((p) => p.n === Number(port)).svc] || 'Connection closed by foreign host.';
  }

  /* ── wifi simulation ──────────────────────────────────────── */
  const WIFI = {
    iface: 'wlan0',
    aps: [
      { bssid: 'C4:41:1E:88:2A:51', channel: 6, power: -42, essid: 'LAB-CORP', enc: 'WPA2', cipher: 'CCMP', auth: 'PSK', clients: ['00:11:22:33:44:55'] },
      { bssid: 'C4:41:1E:88:2A:52', channel: 6, power: -58, essid: 'LAB-CORP-GUEST', enc: 'OPN', cipher: '', auth: '', clients: [] },
      { bssid: '9A:8B:5C:12:00:0E', channel: 11, power: -71, essid: 'NETGEAR-5F', enc: 'WPA2', cipher: 'CCMP', auth: 'PSK', clients: [] },
      { bssid: '00:25:9C:7F:19:3A', channel: 1, power: -83, essid: 'printer-setup', enc: 'WEP', cipher: 'WEP', auth: '', clients: [] }
    ],
    handshake(bssid) {
      const ap = this.aps.find((a) => a.bssid === bssid);
      if (!ap || ap.enc === 'OPN') return { ok: false, err: 'No handshake needed — open network' };
      return { ok: true, file: 'lab-handshake-01.cap', key: ap.essid === 'LAB-CORP' ? 'CorpWifi2024!' : 'n3tgear5f' };
    }
  };

  /* ── vulnerability catalogue (searchsploit) ───────────────── */
  const EXPLOITS = [
    ['vsftpd 2.3.4', 'linux/remote/49757.py', 'vsFTPd 2.3.4 - Backdoor Command Execution (Metasploit)'],
    ['vsftpd 2.3.4', 'unix/remote/17491.rb', 'vsftpd 2.3.4 - Backdoor Command Execution'],
    ['samba 3.0.20', 'unix/remote/16320.rb', 'Samba 3.0.20 < 3.5.0 - Remote Code Execution'],
    ['unrealircd 3.2.8.1', 'linux/remote/16922.rb', 'UnrealIRCd 3.2.8.1 - Backdoor Command Execution'],
    ['apache 2.2.8', 'multiple/dos/42762.txt', 'Apache httpd 2.2.8 - Denial of Service'],
    ['openssh 4.7', 'linux/remote/2431.txt', 'OpenSSH 4.7 - Blocking Read Denial of Service'],
    ['tomcat 9.0.30', 'java/remote/48131.py', 'Apache Tomcat 9.0.30 - Remote Code Execution (Ghostcat)'],
    ['mysql 5.0.51', 'linux/remote/16950.txt', 'MySQL 5.0.51 - Privilege Escalation'],
    ['distccd 1.3.1', 'unix/remote/15546.rb', 'DistCC Daemon - Command Execution'],
    ['postgresql 8.3', 'linux/remote/16984.rb', 'PostgreSQL 8.3 / 8.4 - Privilege Escalation'],
    ['dvwa', 'php/webapps/48204.txt', 'Damn Vulnerable Web Application 1.9 - SQL Injection'],
    ['wordpress 5.0', 'php/webapps/46517.php', 'WordPress 5.0 - Authenticated RCE'],
    ['smb ms17-010', 'windows/remote/42315.py', 'Microsoft Windows SMB - EternalBlue Remote Code Execution'],
    ['linux kernel 4.4', 'linux/local/39772.txt', 'Linux Kernel 4.4 - Double Free Privilege Escalation']
  ];

  /* ── metasploit module catalogue ──────────────────────────── */
  const MODULES = [
    { name: 'exploit/unix/ftp/vsftpd_234_backdoor', rank: 'excellent', type: 'exploit',
      desc: 'VSFTPd 2.3.4 - Malicious Backdoor Command Execution',
      opts: ['RHOSTS', 'RPORT'], defaults: { RPORT: '21' },
      requires: (h, pn) => pn === 21 && String(((h.ports || []).find((x) => x.n === 21) || {}).ver || '').includes('2.3.4'),
      session: true, shellAs: 'root' },
    { name: 'exploit/unix/irc/unreal_ircd_3281_backdoor', rank: 'excellent', type: 'exploit',
      desc: 'UnrealIRCd 3.2.8.1 - Backdoor Command Execution',
      opts: ['RHOSTS', 'RPORT'], requires: (h, pn) => pn === 6667, session: true, shellAs: 'root' },
    { name: 'exploit/multi/samba/usermap_script', rank: 'excellent', type: 'exploit',
      desc: 'Samba "username map script" Command Execution',
      opts: ['RHOSTS', 'RPORT'], requires: (h, pn) => pn === 445, session: true, shellAs: 'root' },
    { name: 'exploit/windows/smb/ms17_010_eternalblue', rank: 'average', type: 'exploit',
      desc: 'MS17-010 EternalBlue SMB Remote Windows Kernel Pool Corruption',
      opts: ['RHOSTS', 'LHOST', 'LPORT'], requires: (h, pn) => pn === 445 && h.kind === 'windows',
      patched: true, session: true, shellAs: 'NT AUTHORITY\\SYSTEM' },
    { name: 'exploit/windows/smb/ms17_010_eternalblue', rank: 'average', type: 'exploit',
      desc: 'MS17-010 EternalBlue SMB Remote Windows Kernel Pool Corruption',
      opts: ['RHOSTS'], requires: () => false, patched: true },
    { name: 'exploit/linux/http/apache_mod_cgi_bash_env_exec', rank: 'excellent', type: 'exploit',
      desc: 'Apache mod_cgi Bash Environment Variable Code Injection (Shellshock)',
      opts: ['RHOSTS', 'TARGETURI', 'LHOST'], requires: (h, pn) => pn === 80 && h.ip === '10.10.10.5',
      session: true, shellAs: 'www-data' },
    { name: 'exploit/windows/http/tomcat_mgr_deploy', rank: 'average', type: 'exploit',
      desc: 'Apache Tomcat Manager Application Deployer Authenticated Code Execution',
      opts: ['RHOSTS', 'RPORT', 'HttpUsername', 'HttpPassword', 'PATH'], defaults: { RPORT: '8080', HttpUsername: 'tomcat', HttpPassword: 'tomcat', PATH: '/manager/text' },
      requires: (h, pn) => pn === 8080, session: true, shellAs: 'tomcat' },
    { name: 'auxiliary/scanner/ssh/ssh_login', rank: 'normal', type: 'auxiliary',
      desc: 'SSH Login Check Scanner', opts: ['RHOSTS', 'USERNAME', 'PASSWORD'], aux: true },
    { name: 'auxiliary/scanner/smb/smb_version', rank: 'normal', type: 'auxiliary',
      desc: 'SMB Version Detection', opts: ['RHOSTS'], aux: true },
    { name: 'auxiliary/gather/dvwa_sqli', rank: 'normal', type: 'auxiliary',
      desc: 'DVWA SQL Injection Data Extraction', opts: ['RHOST', 'URI'], aux: true },
    { name: 'auxiliary/scanner/telnet/telnet_login', rank: 'normal', type: 'auxiliary',
      desc: 'Telnet Login Check Scanner', opts: ['RHOSTS'], aux: true }
  ];

  /* ── progress tracking (shared with the guide) ────────────── */
  const LS = 'kali.lab.v1';
  const PROG = (() => {
    try { return Object.assign({ scan: {}, creds: {}, sessions: {}, found: {}, cracked: {}, shares: {}, wifi: {}, sqli: {}, sniff: {} }, JSON.parse(localStorage.getItem(LS) || '{}')); }
    catch (e) { return { scan: {}, creds: {}, sessions: {}, found: {}, cracked: {}, shares: {}, wifi: {}, sqli: {}, sniff: {} }; }
  })();
  let listeners = [];
  function record(kind, key, value) {
    if (!PROG[kind]) PROG[kind] = {};
    PROG[kind][key] = value;
    try { localStorage.setItem(LS, JSON.stringify(PROG)); } catch (e) {}
    listeners.forEach((f) => { try { f(kind, key, value); } catch (e) {} });
    if (K.Guide && K.Guide.refresh) K.Guide.refresh();
  }
  function onProgress(fn) { listeners.push(fn); }

  /* ── scenarios ────────────────────────────────────────────── */
  const SCENARIOS = [
    {
      id: 'recon', title: 'Reconnaissance', sub: 'mission 01',
      brief: 'Before touching a single exploit, map the target. The engagement scope is 10.10.10.0/24. A full ping sweep and a service scan give you the attack surface.',
      hint: 'Start with <code>nmap -sn 10.10.10.0/24</code>, then <code>sudo nmap -sV -sC 10.10.10.5</code> (sudo is needed for -sS but works for both). Save output with <code>-oN scan.txt</code>.',
      objectives: [
        { id: 'sweep', text: 'Discover live hosts on 10.10.10.0/24', cmd: 'nmap -sn 10.10.10.0/24',
          check: (p) => p.scan['10.10.10.0/24'] || p.sweeps },
        { id: 'metasploitable', text: 'Run a service scan against 10.10.10.5', cmd: 'nmap -sV 10.10.10.5',
          check: (p) => !!(p.scan['10.10.10.5'] || p.scan.hosts) && (p.scan['10.10.10.5'] || p.scan.hosts || []).length > 3 },
        { id: 'threescans', text: 'Scan three or more distinct hosts', cmd: 'nmap 10.10.10.10 10.10.10.15 10.10.10.66',
          check: (p) => Object.keys(p.scan).filter((k) => k.includes('.') && k !== 'hosts').length >= 3 }
      ]
    },
    {
      id: 'services', title: 'Service Enumeration', sub: 'mission 02',
      brief: 'Fingerprint each listening service. Version strings are the difference between "a web server" and "Apache 2.2.8, vulnerable to 14 public exploits".',
      hint: 'Try <code>sudo nmap -sV -sC -p- 10.10.10.5</code> for every port, then <code>searchsploit vsftpd</code>.',
      objectives: [
        { id: 'ftp', text: 'Identify the FTP service on 10.10.10.5:21', cmd: 'nmap -sV -p21 10.10.10.5',
          check: (p) => !!(p.scan['10.10.10.5'] && p.scan['10.10.10.5'].some((n) => Number(n) === 21)) },
        { id: 'smb', text: 'Find the SMB service on 445/tcp', cmd: 'nmap -sV -p445 10.10.10.5',
          check: (p) => !!(p.scan['10.10.10.5'] && p.scan['10.10.10.5'].some((n) => Number(n) === 445)) },
        { id: 'allports', text: 'Scan all 65535 TCP ports on one host', cmd: 'nmap -p- 10.10.10.66',
          check: (p) => !!p.allports }
      ]
    },
    {
      id: 'exploit', title: 'Metasploit Exploitation', sub: 'mission 03',
      brief: 'vsftpd 2.3.4 shipped a backdoor — a smiley emoticon in the username opens a root shell on port 6200. Metasploit wraps it in one module.',
      hint: 'In <code>msfconsole</code>: <code>use exploit/unix/ftp/vsftpd_234_backdoor</code>, <code>set RHOSTS 10.10.10.5</code>, <code>run</code>, then <code>sessions -i 1</code>.',
      objectives: [
        { id: 'session', text: 'Open a shell session on 10.10.10.5', cmd: 'msfconsole → use vsftpd_234_backdoor → run',
          check: (p) => !!p.sessions['10.10.10.5'] },
        { id: 'whoami', text: 'Confirm your privilege level on the target', cmd: 'whoami  (inside the session)',
          check: (p) => !!p.shell_whoami },
        { id: 'root', text: 'Read /root/flag.txt on the compromised host', cmd: 'cat /root/flag.txt',
          check: (p) => !!p.flags && Object.keys(p.flags).length > 0 }
      ]
    },
    {
      id: 'creds', title: 'Password Attacks', sub: 'mission 04',
      brief: 'Weak credentials are still the most common way in. Hydra sprays SSH; John the Ripper cracks offline hashes.',
      hint: '<code>hydra -l msfadmin -P /usr/share/wordlists/top-passwords.txt ssh://10.10.10.5</code> and <code>john --format=raw-md5 ~/Documents/hash.txt</code>.',
      objectives: [
        { id: 'hydra', text: 'Recover SSH credentials for 10.10.10.5 with hydra', cmd: 'hydra -l msfadmin -P <wordlist> ssh://10.10.10.5',
          check: (p) => !!(p.creds['10.10.10.5:ssh'] || p.creds['10.10.10.5:telnet']) },
        { id: 'john', text: 'Crack the MD5 hash in ~/Documents/hash.txt', cmd: 'john --format=raw-md5 ~/Documents/hash.txt',
          check: (p) => !!p.cracked.admin },
        { id: 'sshlogin', text: 'Log in to the target over SSH with the recovered password', cmd: 'ssh msfadmin@10.10.10.5',
          check: (p) => !!p.ssh_ok }
      ]
    },
    {
      id: 'web', title: 'Web Enumeration & SQLi', sub: 'mission 05',
      brief: 'The DVWA box at 10.10.10.66 hides an application under /dvwa. Brute-force directories, then attack the ID parameter.',
      hint: '<code>gobuster dir -u http://10.10.10.66 -w /usr/share/wordlists/dirb/common.txt</code>, then <code>sqlmap -u "http://10.10.10.66/dvwa/vulnerabilities/sqli/?id=1" --dbs</code>.',
      objectives: [
        { id: 'dirs', text: 'Discover the /dvwa path with gobuster or ffuf', cmd: 'gobuster dir -u http://10.10.10.66 -w <list>',
          check: (p) => Object.keys(p.found).some((u) => u.includes('/dvwa')) },
        { id: 'sqli', text: 'Confirm a SQL injection with sqlmap', cmd: 'sqlmap -u "…/sqli/?id=1" --batch',
          check: (p) => !!p.sqli['10.10.10.66'] },
        { id: 'dump', text: 'Dump the users table', cmd: 'sqlmap -u "…/sqli/?id=1" --dump',
          check: (p) => !!p.sqli_dump }
      ]
    },
    {
      id: 'smb', title: 'SMB & Active Directory', sub: 'mission 06',
      brief: 'dc01.lab is a domain controller with SMB signing required; files01.lab signs nothing and exposes Finance and Backups shares. Null sessions are your friend.',
      hint: '<code>enum4linux -a 10.10.10.15</code>, then <code>smbclient -L //10.10.10.20 -N</code> and <code>smbclient //10.10.10.20/Finance -N</code>.',
      objectives: [
        { id: 'enum', text: 'Enumerate users and shares on 10.10.10.15', cmd: 'enum4linux -a 10.10.10.15',
          check: (p) => !!p.enum4linux },
        { id: 'shares', text: 'List the shares on 10.10.10.20', cmd: 'smbclient -L //10.10.10.20 -N',
          check: (p) => Object.keys(p.shares).length > 0 },
        { id: 'browse', text: 'Connect to an SMB share', cmd: 'smbclient //10.10.10.20/Backups -N',
          check: (p) => !!p.smb_connected }
      ]
    },
    {
      id: 'wireless', title: 'Wireless Assessment', sub: 'mission 07',
      brief: 'The lab includes a simulated wireless adapter (wlan0). Put it in monitor mode, survey the airwaves, then crack a captured handshake.',
      hint: '<code>sudo airmon-ng start wlan0</code>, <code>sudo airodump-ng wlan0mon</code>, <code>sudo aircrack-ng -w <list> lab-handshake-01.cap</code>.',
      objectives: [
        { id: 'monitor', text: 'Enable monitor mode on wlan0', cmd: 'sudo airmon-ng start wlan0',
          check: (p) => !!p.wifi.monitor },
        { id: 'survey', text: 'Survey nearby access points', cmd: 'sudo airodump-ng wlan0mon',
          check: (p) => !!p.wifi.ap },
        { id: 'crack', text: 'Crack a WPA2 handshake with aircrack-ng', cmd: 'aircrack-ng -w top-passwords.txt capture.cap',
          check: (p) => !!p.wifi.key }
      ]
    },
    {
      id: 'sniff', title: 'Traffic Analysis', sub: 'mission 08',
      brief: 'Sniffing cleartext protocol traffic is how credentials leak. Start a capture on the lab interface and inspect it in Wireshark.',
      hint: '<code>sudo tcpdump -i lab0 -n</code> or open Wireshark and start a capture. Filter with <code>http</code> or <code>ftp</code>.',
      objectives: [
        { id: 'capture', text: 'Open Wireshark and start a live capture', cmd: 'wireshark',
          check: (p) => !!p.sniff.capture },
        { id: 'filter', text: 'Apply a display filter (http, ftp, tcp…)', cmd: 'wireshark → filter bar',
          check: (p) => !!p.sniff.filter },
        { id: 'tcpdump', text: 'Capture traffic from the terminal with tcpdump', cmd: 'sudo tcpdump -i lab0 -n -c 20',
          check: (p) => !!p.sniff.tcpdump }
      ]
    },
    {
      id: 'privesc', title: 'Post-Exploitation', sub: 'mission 09',
      brief: 'A shell is not the end. Enumerate the host for privilege escalation paths: sudo rights, SUID binaries, cron jobs and writable service scripts.',
      hint: 'Inside a session run <code>id</code>, <code>sudo -l</code>, <code>find / -perm -4000 -type f 2>/dev/null</code>, <code>cat /etc/crontab</code>. Or drop <code>tools/linpeas.sh</code> on the box.',
      objectives: [
        { id: 'linpeas', text: 'Run a privilege enumeration script', cmd: './linpeas.sh',
          check: (p) => !!p.linpeas },
        { id: 'sudol', text: 'Check sudo rights on the target', cmd: 'sudo -l',
          check: (p) => !!p.sudo_l },
        { id: 'privesc', text: 'Escalate to root on the compromised host', cmd: 'exploit a sudo/cron/SUID finding',
          check: (p) => !!p.privesc }
      ]
    }
  ];

  K.LAB = {
    LOCAL_IP, GW, SUBNET, HOSTS, WIFI, EXPLOITS, MODULES, SCENARIOS, HTTP,
    hostByIp, expandTargets, scan, http, bannerFor, tcpProbe, portSpec,
    progress: PROG, record, onProgress,
    allDirs(host) { return host && host.dirs ? host.dirs : []; }
  };
})(window.Kali);
