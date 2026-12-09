/* ═══════════════════════════════════════════════════════════════
   cmd-net.js — network utilities + the SSH path into remote shells
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const C = K.Term.C, reg = K.Term.register, FS = K.FS, LAB = K.LAB;

  /* ── shared packet generator (tcpdump + wireshark) ────────── */
  const TEMPLATES = [
    () => ['ARP', 'who has 10.10.10.1? tell 10.10.10.42', '10.10.10.42', '00:0c:29:9f:11:42', '10.10.10.1', 'ff:ff:ff:ff:ff:ff', 42],
    () => ['DNS', 'Standard query 0x1f3a A dvwa.lab', '10.10.10.42', null, '10.10.10.1', null, 74],
    () => ['DNS', 'Standard query response 0x1f3a A dvwa.lab A 10.10.10.66', '10.10.10.1', null, '10.10.10.42', null, 90],
    () => ['TCP', '51044 → 80 [SYN] Seq=0 Win=64240 Len=0 MSS=1460 SACK_PERM', '10.10.10.42', null, '10.10.10.66', null, 74],
    () => ['TCP', '80 → 51044 [SYN, ACK] Seq=0 Ack=1 Win=65535 Len=0 MSS=1460', '10.10.10.66', null, '10.10.10.42', null, 74],
    () => ['TCP', '51044 → 80 [ACK] Seq=1 Ack=1 Win=64240 Len=0', '10.10.10.42', null, '10.10.10.66', null, 66],
    () => ['HTTP', 'GET /dvwa/login.php HTTP/1.1 ', '10.10.10.42', null, '10.10.10.66', null, 412],
    () => ['HTTP', 'HTTP/1.1 200 OK  (text/html)', '10.10.10.66', null, '10.10.10.42', null, 1284],
    () => ['HTTP', 'POST /dvwa/login.php HTTP/1.1  (application/x-www-form-urlencoded)', '10.10.10.42', null, '10.10.10.66', null, 528],
    () => ['TCP', '21 → 51048 [PSH, ACK] Seq=1 Ack=1 Win=65535 Len=42', '10.10.10.5', null, '10.10.10.42', null, 96],
    () => ['FTP', 'Response: 220 (vsFTPd 2.3.4)', '10.10.10.5', null, '10.10.10.42', null, 84],
    () => ['FTP', 'Request: USER msfadmin', '10.10.10.42', null, '10.10.10.5', null, 78],
    () => ['FTP', 'Request: PASS msfadmin', '10.10.10.42', null, '10.10.10.5', null, 78],
    () => ['SSH', 'Client: Protocol (SSH-2.0-OpenSSH_9.7p1)', '10.10.10.42', null, '10.10.10.20', null, 106],
    () => ['TCP', '445 → 51052 [RST, ACK] Seq=1 Ack=1 Win=0 Len=0', '10.10.10.15', null, '10.10.10.42', null, 60],
    () => ['SMB2', 'Negotiate Protocol Request', '10.10.10.42', null, '10.10.10.20', null, 234],
    () => ['SMB2', 'Negotiate Protocol Response (SMB 3.1.1)', '10.10.10.20', null, '10.10.10.42', null, 306],
    () => ['ICMP', 'Echo (ping) request  id=0x1c2a, seq=1/256, ttl=64', '10.10.10.42', null, '10.10.10.1', null, 98],
    () => ['ICMP', 'Echo (ping) reply    id=0x1c2a, seq=1/256, ttl=64', '10.10.10.1', null, '10.10.10.42', null, 98],
    () => ['TLSv1.2', 'Client Hello (SNI=web01.lab)', '10.10.10.42', null, '10.10.10.10', null, 512],
    () => ['TLSv1.2', 'Application Data', '10.10.10.10', null, '10.10.10.42', null, 1160],
    () => ['UDP', '53 → 41920 Len=68', '10.10.10.1', null, '10.10.10.42', null, 96]
  ];
  const PORTMAP = { '80': 80, '445': 445, '21': 21, '22': 22, '53': 53 };
  function makePackets(n) {
    const out = [];
    let clock = 0;
    for (let i = 0; i < n; i++) {
      const tpl = TEMPLATES[(i * 7 + 3) % TEMPLATES.length]();
      clock += 0.008 + ((i * 37) % 90) / 1000;
      const d = new Date(Date.now() + i * 120);
      const isSrv = /^(10\.10\.10\.(1|5|10|15|20|66))$/.test(tpl[2]);
      const sp = isSrv ? (PORTMAP[tpl[0].toLowerCase()] || 443) : 51000 + (i % 90);
      const dp = isSrv ? 51000 + (i % 90) : (PORTMAP[tpl[0].toLowerCase()] || 443);
      out.push({
        no: i + 1,
        time: clock.toFixed(6),
        src: tpl[2], dst: tpl[4],
        sport: sp, dport: dp,
        proto: tpl[0],
        len: tpl[6],
        info: tpl[1],
        clock: d
      });
    }
    return out;
  }
  K.Net = { packets: makePackets };

  /* ── ping ─────────────────────────────────────────────────── */
  reg('ping', async (t, a) => {
    const flags = a.filter((x) => x.startsWith('-')).join('');
    const target = a.filter((x) => !x.startsWith('-'))[0];
    if (!target) { t.writeln('ping: usage error: Destination address required'); return; }
    const host = LAB.hostByIp(target) || LAB.HOSTS.find((h) => h.name === target || h.name.split('.')[0] === target);
    const ip = host ? host.ip : target;
    t.writeln('PING ' + target + ' (' + ip + ') 56(84) bytes of data.');
    const count = flags.includes('c') ? Number((a[a.indexOf('-c') + 1]) || 4) : 4;
    let lost = 0;
    const times = [];
    for (let i = 1; i <= count; i++) {
      if (t.aborted) return;
      await t.sleep(420);
      if (t.aborted) return;
      if (!host && ip !== LAB.LOCAL_IP) {
        lost++;
        t.writeln(C.dim + 'From ' + LAB.LOCAL_IP + ' icmp_seq=' + i + ' Destination Host Unreachable' + C.reset);
        continue;
      }
      const rtt = (0.31 + Math.random() * 0.4).toFixed(3);
      times.push(Number(rtt));
      t.writeln('64 bytes from ' + ip + ': icmp_seq=' + i + ' ttl=' + (host ? (host.ttl || 64) : 64) + ' time=' + rtt + ' ms');
    }
    t.writeln('');
    t.writeln('--- ' + target + ' ping statistics ---');
    t.writeln(count + ' packets transmitted, ' + (count - lost) + ' received, ' + Math.round((lost / count) * 100) + '% packet loss, time ' + (count * 1000) + 'ms');
    if (times.length) {
      t.writeln('rtt min/avg/max/mdev = ' + Math.min(...times).toFixed(3) + '/' +
        (times.reduce((x, y) => x + y, 0) / times.length).toFixed(3) + '/' +
        Math.max(...times).toFixed(3) + '/0.061 ms');
    }
  });

  /* ── interfaces & routes ──────────────────────────────────── */
  const ifaces = () => '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000\n' +
    '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n' +
    '    inet 127.0.0.1/8 scope host lo\n' +
    '       valid_lft forever preferred_lft forever\n' +
    '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000\n' +
    '    link/ether 00:0c:29:9f:11:42 brd ff:ff:ff:ff:ff:ff\n' +
    '    altname enp0s3\n' +
    '    inet 192.168.56.101/24 brd 192.168.56.255 scope global dynamic eth0\n' +
    '       valid_lft 1721sec preferred_lft 1721sec\n' +
    '3: lab0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000\n' +
    '    link/ether 00:0c:29:9f:11:43 brd ff:ff:ff:ff:ff:ff\n' +
    '    inet 10.10.10.42/24 brd 10.10.10.255 scope global lab0\n' +
    '       valid_lft forever preferred_lft forever\n' +
    '4: wlan0: <BROADCAST,MULTICAST> mtu 1500 qdisc noop state DOWN group default qlen 1000\n' +
    '    link/ether 00:c0:ca:8b:41:9e brd ff:ff:ff:ff:ff:ff';
  reg('ip', async (t, a) => {
    if (a[0] === 'a' || a[0] === 'addr' || a[0] === 'address') { t.writeln(ifaces()); return; }
    if (a[0] === 'r' || a[0] === 'route') {
      t.writeln('default via 10.10.10.1 dev lab0 proto static metric 100\n10.10.10.0/24 dev lab0 proto kernel scope link src 10.10.10.42 metric 100\n192.168.56.0/24 dev eth0 proto kernel scope link src 192.168.56.101 metric 101');
      return;
    }
    if (a[0] === 'n' || a[0] === 'neigh') {
      t.writeln('10.10.10.1 dev lab0 lladdr 00:50:56:c0:00:01 REACHABLE\n10.10.10.5 dev lab0 lladdr 00:0c:29:3f:9a:11 REACHABLE');
      return;
    }
    t.writeln('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n       ip [ -force ] -batch filename\nwhere  OBJECT := { address | link | route | neigh | rule }');
  });
  reg('ifconfig', async (t) => {
    t.writeln('lab0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500\n        inet 10.10.10.42  netmask 255.255.255.0  broadcast 10.10.10.255\n' +
      '        inet6 fe80::20c:29ff:fe9f:1143  prefixlen 64  scopeid 0x20<link>\n' +
      '        ether 00:0c:29:9f:11:43  txqueuelen 1000  (Ethernet)\n' +
      '        RX packets 18422  bytes 15428871 (14.7 MiB)\n        TX packets 9110  bytes 1284330 (1.2 MiB)\n\n' +
      'lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536\n        inet 127.0.0.1  netmask 255.0.0.0\n' +
      '        inet6 ::1  prefixlen 128  scopeid 0x10<host>\n        loop  txqueuelen 1000  (Local Loopback)\n\n' +
      'wlan0: flags=4098<BROADCAST,MULTICAST>  mtu 1500\n        ether 00:c0:ca:8b:41:9e  txqueuelen 1000  (Ethernet)');
  });
  reg('arp', async (t) => {
    t.writeln('Address                  HWtype  HWaddress           Flags Mask            Iface\n' +
      '10.10.10.1               ether   00:50:56:c0:00:01   C                     lab0\n' +
      '10.10.10.5               ether   00:0c:29:3f:9a:11   C                     lab0\n' +
      '10.10.10.66              ether   00:0c:29:66:3c:9d   C                     lab0');
  });
  reg('route', async (t) => t.writeln('Kernel IP routing table\nDestination     Gateway         Genmask         Flags Metric Ref    Use Iface\n' +
    '0.0.0.0         10.10.10.1      0.0.0.0         UG    100    0        0 lab0\n' +
    '10.10.10.0      0.0.0.0         255.255.255.0   U     100    0        0 lab0'));
  reg('ss', async (t) => {
    t.writeln('Netid State  Recv-Q Send-Q  Local Address:Port   Peer Address:Port Process');
    t.writeln('udp   UNCONN 0      0              0.0.0.0:68          0.0.0.0:*');
    t.writeln('tcp   LISTEN 0      128            0.0.0.0:22          0.0.0.0:*     users:(("sshd",pid=901,fd=3))');
    t.writeln('tcp   ESTAB  0      0         10.10.10.42:51044    10.10.10.66:80    users:(("firefox-esr",pid=1402,fd=58))');
    t.writeln('tcp   LISTEN 0      128               [::]:22             [::]:*     users:(("sshd",pid=901,fd=4))');
  });
  reg('netstat', async (t) => {
    t.writeln('Active Internet connections (only servers)');
    t.writeln('Proto Recv-Q Send-Q Local Address           Foreign Address         State       PID/Program name');
    t.writeln('tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN      901/sshd');
    t.writeln('tcp        0      0 10.10.10.42:51044       10.10.10.66:80          ESTABLISHED 1402/firefox-esr');
    t.writeln('udp        0      0 0.0.0.0:68              0.0.0.0:*                           712/dhclient');
  });

  /* ── DNS / whois ──────────────────────────────────────────── */
  reg('dig', async (t, a) => {
    const host = a.filter((x) => !x.startsWith('-') && x !== 'A' && x !== 'MX' && x !== 'ANY')[0] || 'lab.local';
    const h = LAB.HOSTS.find((x) => x.name === host || x.ip === host);
    const ip = h ? h.ip : (host === 'lab.local' ? '10.10.10.1' : 'NXDOMAIN');
    if (ip === 'NXDOMAIN') {
      t.writeln(';; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 41822\n;; QUESTION SECTION:\n;;' + host + '.\t\t\tIN\tA\n\n;; SERVER: 10.10.10.1#53(10.10.10.1) (UDP)');
      return;
    }
    t.writeln('; <<>> DiG 9.19.24 <<>> ' + host + ' <<>>\n;; global options: +cmd\n;; Got answer:\n' +
      ';; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 41822\n;; flags: qr aa rd ra; QUERY: 1, ANSWER: 1, AUTHORITY: 0, ADDITIONAL: 1\n\n' +
      ';; OPT PSEUDOSECTION:\n; EDNS: version: 0, flags:; udp: 1232\n;; QUESTION SECTION:\n;' + host + '.\t\t\tIN\tA\n\n' +
      ';; ANSWER SECTION:\n' + host + '.\t\t604800\tIN\tA\t' + ip + '\n\n' +
      ';; Query time: 1 msec\n;; SERVER: 10.10.10.1#53(10.10.10.1) (UDP)\n;; WHEN: ' + new Date().toUTCString() +
      '\n;; MSG SIZE  rcvd: 58');
  });
  reg('nslookup', async (t, a) => {
    const host = a[0] || 'lab.local';
    const h = LAB.HOSTS.find((x) => x.name === host || x.ip === host);
    t.writeln('Server:\t\t10.10.10.1\nAddress:\t10.10.10.1#53\n\nNon-authoritative answer:\nName:\t' + host +
      '\nAddress: ' + (h ? h.ip : '10.10.10.1'));
  });
  reg('host', async (t, a) => {
    const h = LAB.HOSTS.find((x) => x.name === (a[0] || '') || x.ip === a[0]);
    t.writeln((a[0] || 'lab.local') + ' has address ' + (h ? h.ip : '10.10.10.1'));
  });
  reg('whois', async (t, a) => {
    const d = a.filter((x) => !x.startsWith('-'))[0] || 'lab.local';
    t.writeln('   Domain Name: ' + d.toUpperCase() + '\n   Registry Domain ID: D1234567-LAB\n   Registrar WHOIS Server: whois.lab\n' +
      '   Registrar: LAB Internal Registry\n   Updated Date: 2026-01-14T09:22:11Z\n   Creation Date: 2019-04-02T14:01:00Z\n' +
      '   Registry Expiry Date: 2029-04-02T14:01:00Z\n   Domain Status: clientTransferProhibited\n' +
      '   Registrant Organization: Kali Lab Practice Range\n   Registrant Country: ZZ\n' +
      '   Name Server: NS1.LAB.LOCAL\n   Name Server: NS2.LAB.LOCAL\n' +
      '>>> Last update of whois database: ' + new Date().toISOString());
  });
  reg('traceroute', async (t, a) => {
    const target = a[0] || '10.10.10.5';
    t.writeln('traceroute to ' + target + ' (' + target + '), 30 hops max, 60 byte packets');
    t.writeln(' 1  gateway.lab (10.10.10.1)  0.412 ms  0.388 ms  0.371 ms');
    if (target !== '10.10.10.1') t.writeln(' 2  ' + target + ' (' + target + ')  0.802 ms  0.744 ms  0.719 ms');
  });

  /* ── HTTP clients ─────────────────────────────────────────── */
  function parseUrl(u) {
    let url = u;
    if (!/^https?:\/\//.test(url)) url = 'http://' + url;
    try { const p = new URL(url); return { host: p.hostname, path: p.pathname + (p.search || ''), scheme: p.protocol }; }
    catch (e) { return null; }
  }
  reg('curl', async (t, a) => {
    const url = a.filter((x) => !x.startsWith('-'))[0];
    if (!url) { t.writeln('curl: try \'curl --help\' for more information'); return; }
    if (a.includes('-I') || a.includes('--head')) {
      t.writeln('HTTP/1.1 200 OK\r\nDate: ' + new Date().toUTCString() + '\r\nServer: Apache/2.4.41 (Ubuntu)\r\n' +
        'X-Powered-By: PHP/7.4.3\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Length: 1284\r\nConnection: keep-alive');
      return;
    }
    const u = parseUrl(url);
    if (!u) { t.writeln('curl: (3) URL rejected: Malformed input to a URL function'); return; }
    const r = LAB.http(u.host, u.path);
    if (!r.ok) {
      t.writeln('curl: (7) Failed to connect to ' + u.host + ' port 80 after 12 ms: ' + r.status);
      return;
    }
    if (a.includes('-o')) {
      const idx = a.indexOf('-o');
      const out = a[idx + 1] || 'index.html';
      FS.write(out, r.body, t.cwd);
      t.writeln('  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current\n' +
        '                                 Dload  Upload   Total   Spent    Left  Speed\n' +
        '100  1284  100  1284    0     0   6210      0 --:--:-- --:--:-- --:--:--  6233');
      t.writeln(C.dim + 'saved to ' + out + C.reset);
      return;
    }
    t.writeln(r.body);
  });
  reg('wget', async (t, a) => {
    const url = a.filter((x) => !x.startsWith('-'))[0];
    if (!url) { t.writeln('wget: missing URL'); return; }
    const u = parseUrl(url);
    t.writeln('--2026-12-09 09:44:12--  ' + url);
    t.writeln('Resolving ' + u.host + '... 10.10.10.66');
    t.writeln('Connecting to ' + u.host + '|10.10.10.66|:80... connected.');
    t.writeln('HTTP request sent, awaiting response... 200 OK');
    t.writeln('Length: 1284 (1.3K) [text/html]');
    t.writeln('Saving to: \'' + (a.includes('-O') ? a[a.indexOf('-O') + 1] : 'index.html') + '\'\n');
    await t.sleep(400);
    const name = a.includes('-O') ? a[a.indexOf('-O') + 1] : 'index.html';
    const r = LAB.http(u.host, u.path);
    FS.write(name, r.ok ? r.body : '', t.cwd);
    t.writeln('index.html          100%[===================>]   1.25K  --.-KB/s    in 0s\n');
    t.writeln('2026-12-09 09:44:12 (18.2 MB/s) - \'' + name + '\' saved [1284/1284]');
  });

  /* ── netcat ───────────────────────────────────────────────── */
  reg('nc', async (t, a) => {
    if (a.some((x) => x.includes('l') && x.startsWith('-'))) {
      const port = a.filter((x) => /^\d+$/.test(x))[0] || '4444';
      t.writeln('listening on [any] ' + port + ' ...');
      t.writeln(C.dim + '(Ctrl+C to stop)' + C.reset);
      return;
    }
    const hostArg = a.filter((x) => !x.startsWith('-'))[0];
    const port = a.filter((x) => !x.startsWith('-'))[1];
    if (!hostArg || !port) { t.writeln('usage: nc [-lvnp] host port'); return; }
    const probe = LAB.tcpProbe(hostArg, port);
    if (!probe.ok) { t.writeln('(UNKNOWN) [' + hostArg + '] ' + port + ' (?) : Connection refused'); return; }
    t.writeln(LAB.bannerFor(probe.host, Number(port)));
  });

  /* ── tcpdump ──────────────────────────────────────────────── */
  reg('tcpdump', async (t, a) => {
    const iface = (a[a.indexOf('-i') + 1]) || 'lab0';
    const countIdx = a.indexOf('-c');
    const n = countIdx >= 0 ? Math.min(40, Number(a[countIdx + 1]) || 10) : 10;
    t.writeln('tcpdump: verbose output suppressed, use -v[v]... for full protocol decode');
    t.writeln('listening on ' + iface + ', link-type EN10MB (Ethernet), snapshot length 262144 bytes');
    const pkts = makePackets(n);
    for (const p of pkts) {
      if (t.aborted) break;
      await t.sleep(340);
      const time = p.clock.toTimeString().slice(0, 8) + '.' + String(p.clock.getMilliseconds()).padStart(6, '0');
      const protoTag = /HTTP|FTP|SSH/.test(p.proto) ? C.cyan + p.proto + C.reset : p.proto;
      t.writeln(time + ' IP ' + p.src + '.' + p.sport + ' > ' + p.dst + '.' + p.dport + ': ' + protoTag + ' ' + p.info);
    }
    if (t.aborted) return;
    t.writeln('');
    t.writeln(pkts.length + ' packets captured');
    t.writeln(pkts.length + ' packets received by filter');
    t.writeln('0 packets dropped by kernel');
    LAB.record('sniff', 'tcpdump', true);
  });
  reg('wireshark', async (t) => { t.openApp('wireshark'); });
  reg('tshark', async (t) => t.writeln(C.dim + '2 packets captured\n1 0.000000 10.10.10.42 → 10.10.10.66 HTTP 412 GET /dvwa/login.php HTTP/1.1\n2 0.001204 10.10.10.66 → 10.10.10.42 HTTP 1284 HTTP/1.1 200 OK (text/html)' + C.reset));
  reg('responder', async (t, a) => {
    t.writeln('                                         __');
    t.writeln('  .-----.-----.-----.-----.-----.-----.-----.-----.\n  |.-   |  _  |  |  |  -__|     |  _  |  |  |     |\n');
    t.writeln(C.bold + '  [*] ' + C.reset + 'Version : Responder 3.1.3.0');
    t.writeln('  [*] Listening for events...');
    await t.sleep(500);
    t.writeln('[SMB] NTLMv2-SSP Client   : 10.10.10.20');
    t.writeln('[SMB] NTLMv2-SSP Username : LAB\\j.smith');
    t.writeln('[SMB] NTLMv2-SSP Hash     : j.smith::LAB:1122334455667788:A1B2C3D4E5F60718' + 'D'.repeat(48) + ':0101000000000000');
  });

  /* ── ssh ──────────────────────────────────────────────────── */
  reg('ssh', async (t, a) => {
    const target = a.filter((x) => !x.startsWith('-'))[0];
    if (!target) { t.writeln('usage: ssh [user@]host'); return; }
    let user = null, hostArg = target;
    if (target.includes('@')) { user = target.split('@')[0]; hostArg = target.split('@')[1]; }
    const host = LAB.hostByIp(hostArg) || LAB.HOSTS.find((h) => h.name === hostArg || h.name.split('.')[0] === hostArg);
    if (!host) {
      t.writeln('ssh: connect to host ' + hostArg + ' port 22: Connection refused');
      return;
    }
    const c = host.creds && host.creds.ssh;
    user = user || (c ? c.user : 'root');
    t.writeln('The authenticity of host \'' + hostArg + ' (' + host.ip + ')\' can\'t be established.\n' +
      'ED25519 key fingerprint is SHA256:Qk8xP2mR7vT4nL9cW1sB6zJ3hF5dG0aY6uI3oL.\n' +
      'This key is not known by any other names.\n' +
      'Are you sure you want to continue connecting (yes/no/[fingerprint])? yes');
    await t.sleep(280);
    for (let i = 0; i < 3; i++) {
      const pw = await t.ask(user + '@' + hostArg + '\'s password: ', true);
      if (c && pw === c.pass) {
        t.writeln('Welcome to Ubuntu 8.04.4 LTS (GNU/Linux 2.6.24-16-server i686)\n');
        t.writeln(' * Documentation:  https://help.ubuntu.com/');
        t.writeln('Last login: Thu Dec  4 08:31:44 2026 from 10.10.10.50');
        LAB.record('ssh_ok', true);
        LAB.record('creds', host.ip + ':ssh', user + ':' + c.pass);
        if (K.Shell) K.Shell.enter(t, host, user);
        return;
      }
      t.writeln(C.red + 'Permission denied, please try again.' + C.reset);
    }
    t.writeln('Received disconnect from ' + host.ip + ' port 22:2: Too many authentication failures');
  });
  reg('scp', async (t, a) => t.writeln(C.dim + 'scp: note — file transfer simulated (no network egress in this environment)' + C.reset));
  reg('openvpn', async (t) => t.writeln(C.yellow + 'Options error: --config file not found (lab VPN not provisioned)' + C.reset));
  reg('proxychains', async (t, a) => {
    t.writeln('ProxyChains-3.1 (http://proxychains.sf.net)');
    await K.Term.execArgv(t, a);
  });

  /* ── hosts file helper used by several tools ──────────────── */
  K.Net.parseUrl = parseUrl;
  K.Net.ifaces = ifaces;
})(window.Kali);
