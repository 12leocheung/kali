/* ═══════════════════════════════════════════════════════════════
   browser.js — Firefox ESR: tabs, history and the lab intranet
   Every page here is part of the same simulated network that nmap,
   curl and sqlmap read from (js/lab.js).
   ═══════════════════════════════════════════════════════════════ */
window.Kali = window.Kali || {};
(function (K) {
  'use strict';
  const esc = K.Term.esc;
  const LAB = K.LAB;
  const START = 'about:start';
  const SEARCH = 'http://search.lab/';

  const $ = (sel, root) => {
    if (!root) return document.querySelector(sel);
    if (sel[0] === '#') {
      const id = sel.slice(1);
      return Array.from(root.querySelectorAll('[id]')).find((n) => n.id === id) || null;
    }
    return root.querySelector(sel);
  };
  const A = (href, text, cls) => '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-go="' + esc(href) + '">' + text + '</a>';

  const BOOKMARKS = [
    ['Lab portal', 'http://lab.local/'],
    ['DVWA', 'http://10.10.10.66/dvwa/'],
    ['Wiki', 'http://wiki.lab.local/'],
    ['phpMyAdmin', 'http://10.10.10.66/phpmyadmin/'],
    ['web01', 'http://10.10.10.10/'],
    ['metasploitable', 'http://10.10.10.5/'],
    ['printer', 'http://10.10.10.99/']
  ];

  /* ── intranet search index ────────────────────────────────── */
  const INDEX = [
    { url: 'http://lab.local/', title: 'Lab Portal — practice range inventory',
      desc: 'Scope, host list and rules of engagement for 10.10.10.0/24.',
      tags: 'portal intranet lab inventory hosts scope targets engagement' },
    { url: 'http://wiki.lab.local/', title: 'Penetration test methodology — Lab Wiki',
      desc: 'Reconnaissance, enumeration, exploitation, reporting checklist.',
      tags: 'wiki methodology recon enumeration exploit report checklist notes' },
    { url: 'http://10.10.10.66/dvwa/', title: 'DVWA — Damn Vulnerable Web Application',
      desc: 'Deliberately insecure PHP app. SQL injection, XSS, command execution.',
      tags: 'dvwa web app sqli sql injection xss vulnerable upload login vulnerabilities' },
    { url: 'http://10.10.10.66/phpmyadmin/', title: 'phpMyAdmin — MySQL administration',
      desc: 'Database front end on the DVWA host.',
      tags: 'phpmyadmin mysql database sql admin dvwa' },
    { url: 'http://10.10.10.5/', title: 'Metasploitable2 — Linux',
      desc: 'Legacy Ubuntu 8.04 target with vsftpd, Samba, IRC and Tomcat.',
      tags: 'metasploitable legacy linux vsftpd samba irc tomcat target vulnerable' },
    { url: 'http://10.10.10.10/', title: 'web01 — Internal Portal',
      desc: 'nginx staff portal, Tomcat manager on 8080, backup directory.',
      tags: 'web01 nginx tomcat portal staff internal backup admin' },
    { url: 'http://10.10.10.1/', title: 'Lab Gateway — login',
      desc: 'Gateway administration for the 10.10.10.0/24 range.',
      tags: 'gateway router login network range dhcp dns' },
    { url: 'http://10.10.10.99/', title: 'Brother MFC — Status',
      desc: 'Network printer status and toner levels.',
      tags: 'printer brother status toner ipp jetdirect' },
    { url: 'http://10.10.10.10:8080/manager/html', title: 'Tomcat Manager Application',
      desc: 'Apache Tomcat 9.0.30 manager — deploy and inspect web applications.',
      tags: 'tomcat manager java servlet deploy 8080 ghostcat' }
  ];

  /* ── mirrored public sites ────────────────────────────────── */
  const YT_VIDEOS = [
    { id: 'k4L9xT2mQeA', title: 'Ethical Hacking: Where to Start in 2026', chan: 'LabSec Academy', views: '3.4M views', age: '3 weeks ago', len: '11:06', bg: 'linear-gradient(135deg,#12354f,#1f6f8b 55%,#0b1220)', tags: 'ethical hacking start beginner career kali roadmap' },
    { id: 'q7Zb3nW8aVc', title: 'Nmap Full Course — Network Scanning from Zero', chan: 'LabSec Academy', views: '1.2M views', age: '6 months ago', len: '27:14', bg: 'linear-gradient(135deg,#3b1b1b,#8b2f2f 55%,#160909)', tags: 'nmap scanning network ports recon course' },
    { id: 'v2Hc8mR4pLs', title: 'DVWA SQL Injection Walkthrough (Beginner to UNION)', chan: 'HackLab', views: '384K views', age: '1 year ago', len: '18:02', bg: 'linear-gradient(135deg,#25123f,#5b2a86 55%,#0c0518)', tags: 'dvwa sql injection sqli web app union database' },
    { id: 'm9Td5xK1sQo', title: 'Metasploitable2 — Full Walkthrough', chan: 'Practical Pentest', views: '902K views', age: '2 years ago', len: '41:37', bg: 'linear-gradient(135deg,#103a2b,#1f7a55 55%,#04120c)', tags: 'metasploitable walkthrough exploit vsftpd samba root' },
    { id: 'w3Fq7nB2dYg', title: 'Wireshark Tutorial for Beginners', chan: 'PacketPeople', views: '2.1M views', age: '3 years ago', len: '22:09', bg: 'linear-gradient(135deg,#0e2f4a,#2f7fb5 55%,#06121c)', tags: 'wireshark packets capture analysis sniffing pcap' },
    { id: 'h6Jp2vL9eRw', title: 'How to Build a Home Pentest Lab (Kali + VirtualBox)', chan: 'LabSec Academy', views: '640K views', age: '8 months ago', len: '14:51', bg: 'linear-gradient(135deg,#2b1a3d,#7a3f9e 55%,#100816)', tags: 'lab setup virtualbox kali vm home range practice' },
    { id: 'c1Xb8nQ5tZm', title: 'Hydra Brute Force — Practical Demo', chan: 'ReconOps', views: '210K views', age: '5 months ago', len: '9:44', bg: 'linear-gradient(135deg,#3a2a0d,#9c7a1e 55%,#120d03)', tags: 'hydra brute force passwords ssh wordlist login' },
    { id: 'r8Wy4kD3pNv', title: 'Linux Privilege Escalation — 10 Techniques', chan: 'PrivEsc Lab', views: '1.1M views', age: '2 years ago', len: '28:33', bg: 'linear-gradient(135deg,#1d1f2b,#4a5170 55%,#08090e)', tags: 'linux privesc privilege escalation sudo suid cron root' },
    { id: 'b5Nq9sT7cXm', title: 'SMB Enumeration with enum4linux & smbclient', chan: 'AD Attack Lab', views: '156K views', age: '7 months ago', len: '12:58', bg: 'linear-gradient(135deg,#12303a,#2f7f8f 55%,#041014)', tags: 'smb enum4linux smbclient shares active directory windows' },
    { id: 'p4Gv6hM1zKd', title: 'Burp Suite Crash Course for Web Testing', chan: 'WebSec Weekly', views: '1.7M views', age: '1 year ago', len: '31:20', bg: 'linear-gradient(135deg,#3a1f12,#a3541f 55%,#140a04)', tags: 'burp suite web proxy intercept request testing' }
  ];
  const ytUri = (v) => 'https://www.youtube.com/watch?v=' + v.id;

  function ytThumb(v, small) {
    return '<div class="yt-thumb" style="background:' + v.bg + '">' +
      (small ? '' : '<span class="tri">\u25B6</span>') +
      '<span class="dur">' + v.len + '</span></div>';
  }
  function ytCard(v) {
    return '<a class="yt-card" data-go="' + ytUri(v) + '">' + ytThumb(v, false) +
      '<div class="yt-meta"><span class="yt-chan"></span><div>' +
      '<div class="yt-title">' + esc(v.title) + '</div>' +
      '<div class="yt-sub">' + esc(v.chan) + '</div>' +
      '<div class="yt-sub">' + v.views + ' &middot; ' + v.age + '</div></div></div></a>';
  }
  function ytRow(v) {
    return '<a class="yt-card sm" data-go="' + ytUri(v) + '">' + ytThumb(v, true) +
      '<div><div class="yt-title">' + esc(v.title) + '</div>' +
      '<div class="yt-sub">' + esc(v.chan) + ' &middot; ' + v.views + '</div></div></a>';
  }
  function ytSearch(q) {
    const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!w.length) return [];
    const hay = (v) => (v.title + ' ' + v.chan + ' ' + v.tags).toLowerCase();
    const all = YT_VIDEOS.filter((v) => w.every((x) => hay(v).includes(x)));
    return all.length ? all : YT_VIDEOS.filter((v) => w.some((x) => x.length > 2 && hay(v).includes(x)));
  }

  /* ── url helpers ──────────────────────────────────────────── */
  function resolveInput(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (!s) return START;
    if (/^about:/i.test(s)) return s.toLowerCase();
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return s;
    if (/^(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/|$)/.test(s) ||
      /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/|$)/i.test(s)) return 'http://' + s;
    return SEARCH + '?q=' + encodeURIComponent(s);
  }

  function split(href) {
    try {
      const u = new URL(href);
      return {
        href: u.href,
        host: u.hostname.toLowerCase(),
        port: u.port,
        path: (u.pathname || '/').replace(/\/{2,}/g, '/'),
        q: u.searchParams,
        hash: u.hash
      };
    } catch (e) { return null; }
  }

  function runSearch(q) {
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const hay = (r) => (r.title + ' ' + r.desc + ' ' + r.url + ' ' + r.tags).toLowerCase();
    const all = INDEX.filter((r) => words.every((w) => hay(r).includes(w)));
    return all.length ? all : INDEX.filter((r) => words.some((w) => w.length > 2 && hay(r).includes(w)));
  }

  /* ── real pages through a public reader (no backend) ─────── */
  const READER = 'https://r.jina.ai/';

  function readerInline(s) {
    let t = esc(s);
    t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
    t = t.replace(/\[\]\([^)]*\)/g, '');
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)(?:\s+[^)]*)?\)/g, (m, label, url) => '<a data-go="' + url + '">' + label + '</a>');
    t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    t = t.replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
    t = t.replace(/(^|[\s(])_([^_\s][^_]*)_/g, '$1<i>$2</i>');
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    return t;
  }

  function readerMarkdown(raw) {
    let body = String(raw || '');
    const marker = body.indexOf('Markdown Content:');
    if (marker >= 0) body = body.slice(marker + 17);
    const lines = body.split(/\r?\n/);
    const out = [];
    let para = [];
    let list = null;
    let code = null;
    const flushPara = () => {
      if (para.length) { out.push('<p>' + readerInline(para.join(' ')) + '</p>'); para = []; }
    };
    const closeList = () => { if (list) { out.push('</' + list + '>'); list = null; } };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (code !== null) {
        if (trimmed.startsWith('```')) { out.push('<pre>' + esc(code.join('\n')) + '</pre>'); code = null; }
        else code.push(line);
        continue;
      }
      if (trimmed.startsWith('```')) { flushPara(); closeList(); code = []; continue; }
      if (!trimmed) { flushPara(); closeList(); continue; }
      const h = trimmed.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        flushPara(); closeList();
        const lvl = Math.min(4, h[1].length + 1);
        out.push('<h' + lvl + '>' + readerInline(h[2]) + '</h' + lvl + '>');
        continue;
      }
      const li = trimmed.match(/^([-*+]|\d+[.)])\s+(.*)$/);
      if (li) {
        flushPara();
        const tag = /^\d/.test(li[1]) ? 'ol' : 'ul';
        if (list !== tag) { closeList(); out.push('<' + tag + '>'); list = tag; }
        out.push('<li>' + readerInline(li[2]) + '</li>');
        continue;
      }
      if (trimmed.startsWith('|')) {
        flushPara(); closeList();
        if (!/^\|[\s:|-]+\|?$/.test(trimmed)) {
          out.push('<p class="reader-row">' + readerInline(trimmed.replace(/\|/g, ' · ').replace(/^ · | · $/g, '')) + '</p>');
        }
        continue;
      }
      if (trimmed.startsWith('>')) {
        flushPara(); closeList();
        out.push('<blockquote>' + readerInline(trimmed.replace(/^>\s?/, '')) + '</blockquote>');
        continue;
      }
      para.push(trimmed);
    }
    if (code !== null) out.push('<pre>' + esc(code.join('\n')) + '</pre>');
    flushPara(); closeList();
    return out.join('\n');
  }

  function readerTitle(raw, href) {
    const m = String(raw || '').match(/^Title:\s*(.+)$/m);
    return m ? m[1].trim() : href.replace(/^https?:\/\//, '');
  }

  function readerBody(raw, href) {
    return '<div class="reader">' +
      '<div class="reader-banner"><span class="reader-tag">Reader</span>' +
      '<span class="reader-src">' + esc(href.replace(/^https?:\/\//, '')) + '</span>' +
      '<a class="reader-orig" href="' + esc(href) + '" target="_blank" rel="noopener">Open original</a></div>' +
      '<div class="reader-body">' + readerMarkdown(raw) + '</div>' +
      '<p class="reader-note">Text version fetched through the public r.jina.ai reader &mdash; scripts, media, cookies and logins are not loaded.</p></div>';
  }

  function readerPrompt(href) {
    return '<div class="reader-card"><b>Load a text version of this page?</b>' +
      '<p>The real site refuses to be embedded in another page. This fetches a readable copy through the public <code>r.jina.ai</code> reader &mdash; text and links only, no scripts, media, cookies or logins. The free reader allows about 20 pages a minute.</p>' +
      '<button class="btn-like" data-reader="load">Load text version</button>' +
      '<a class="reader-alt" href="' + esc(href) + '" target="_blank" rel="noopener">Open the real site in a new tab</a></div>';
  }

  function loadReader(app, root, href) {
    const slot = $('.reader-slot', root);
    if (!slot) return;
    const started = Date.now();
    slot.innerHTML = '<div class="reader-load">Fetching a text version&hellip; <span class="reader-time">0.0s</span></div>';
    const tick = setInterval(() => {
      const t = slot.querySelector('.reader-time');
      if (t) t.textContent = ((Date.now() - started) / 1000).toFixed(1) + 's';
    }, 200);
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 25000);
    fetch(READER + href, { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: 'text/plain' } })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then((text) => {
        app.reader[href] = text;
        slot.innerHTML = readerBody(text, href);
        if (app.setTitle) app.setTitle(readerTitle(text, href));
      })
      .catch((err) => {
        const msg = err && err.name === 'AbortError' ? 'the request timed out after 25s' : (err && err.message ? err.message : 'the request failed');
        slot.innerHTML = '<div class="reader-error"><b>Could not load the text version</b>' +
          '<p>' + esc(msg) + '. The public reader may be rate-limited (about 20 pages a minute) or the site may block it &mdash; try again in a minute.</p>' +
          '<button class="btn-like" data-reader="retry">Try again</button></div>';
        const btn = slot.querySelector('[data-reader=retry]');
        if (btn) btn.addEventListener('click', () => loadReader(app, root, href));
      })
      .then(() => { clearInterval(tick); clearTimeout(timer); });
  }

  /* ═══════════════════════ pages ═══════════════════════ */

  function pageStart(app) {
    const quick = [
      ['Lab Portal', 'http://lab.local/'],
      ['DVWA', 'http://10.10.10.66/dvwa/'],
      ['Wiki', 'http://wiki.lab.local/'],
      ['phpMyAdmin', 'http://10.10.10.66/phpmyadmin/'],
      ['web01', 'http://10.10.10.10/'],
      ['Metasploitable', 'http://10.10.10.5/']
    ];
    const recent = app.recent.length
      ? '<div class="br-start-recent"><h3>Recently visited</h3>' + app.recent.slice(0, 5).map((u) =>
        '<a class="br-recent" data-go="' + esc(u) + '"><span class="dot"></span>' + esc(u.replace(/^https?:\/\//, '')) + '</a>').join('') + '</div>'
      : '';
    return {
      title: 'New Tab',
      cls: 'br-startpage',
      html:
        '<div class="br-start">' +
        '<div class="br-wordmark">lab<span>fox</span></div>' +
        '<form class="br-start-form" data-role="search">' +
        '<svg viewBox="0 0 16 16" class="br-mag"><circle cx="7" cy="7" r="4.4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.4 10.4L14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>' +
        '<input name="q" placeholder="Search the lab intranet or enter an address" spellcheck="false" autocomplete="off">' +
        '</form>' +
        '<div class="br-quick">' + quick.map(([t, u]) => '<a class="br-tile" data-go="' + u + '"><span class="fav"></span>' + t + '</a>').join('') + '</div>' +
        recent +
        '<p class="br-start-note">Simulated intranet &middot; 10.10.10.0/24 only</p>' +
        '</div>',
      on(root) {
        const f = $('[data-role=search]', root);
        const inp = f.querySelector('input');
        inp.focus();
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          app.visit(resolveInput(inp.value), true);
        });
      }
    };
  }

  function pageSearch(s, app) {
    const q = (s.q.get('q') || '').trim();
    const hits = runSearch(q);
    const body = hits.length
      ? hits.map((r) => '<a class="br-result" data-go="' + esc(r.url) + '">' +
        '<span class="br-result-url">' + esc(r.url.replace(/^https?:\/\//, '')) + '</span>' +
        '<span class="br-result-title">' + esc(r.title) + '</span>' +
        '<span class="br-result-desc">' + esc(r.desc) + '</span></a>').join('')
      : (q ? '<p class="br-none">No results for <b>' + esc(q) + '</b>. The index only covers the simulated 10.10.10.0/24 range.</p>' : '');
    return {
      title: q ? q + ' — lab search' : 'Lab search',
      cls: 'br-light',
      html:
        '<div class="br-search">' +
        '<form class="br-search-form" data-role="search"><input name="q" value="' + esc(q) + '" spellcheck="false" autocomplete="off"><button>Search</button></form>' +
        (q
          ? '<p class="br-count">' + hits.length + ' result' + (hits.length === 1 ? '' : 's') + ' &middot; intranet index</p>'
          : '<p class="br-count">Search the simulated intranet. Try <b>dvwa</b>, <b>sql injection</b> or <b>portal</b>.</p>') +
        body +
        '</div>',
      on(root) {
        const f = $('[data-role=search]', root);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          app.visit(SEARCH + '?q=' + encodeURIComponent(f.querySelector('input').value), true);
        });
      }
    };
  }

  function pagePortal() {
    const rows = [
      ['DVWA', 'http://10.10.10.66/dvwa/', '10.10.10.66', 'Web app practice &middot; SQLi, XSS, upload'],
      ['metasploitable', 'http://10.10.10.5/', '10.10.10.5', 'Legacy services &middot; vsftpd, samba, IRC'],
      ['web01', 'http://10.10.10.10/', '10.10.10.10', 'nginx + tomcat manager'],
      ['phpMyAdmin', 'http://10.10.10.66/phpmyadmin/', '10.10.10.66', 'MySQL administration'],
      ['Methodology wiki', 'http://wiki.lab.local/', 'wiki.lab.local', 'Checklist, note-taking template'],
      ['printer', 'http://10.10.10.99/', '10.10.10.99', 'Network printer status page']
    ];
    return {
      title: 'Lab Portal — target inventory',
      cls: 'br-dark',
      html:
        '<div class="site-portal">' +
        '<div class="portal-head"><span class="portal-logo">L</span><b>Lab Portal</b><span class="tagline">intranet &middot; 10.10.10.1</span></div>' +
        '<div class="portal-body">' +
        '<h1>Practice range &mdash; target inventory</h1>' +
        '<p class="lead">These hosts are intentionally vulnerable and reachable from your workstation on 10.10.10.42. Written authorisation covers 10.10.10.0/24 only.</p>' +
        '<table class="portal-table"><tbody>' +
        '<tr><th>Host</th><th>Address</th><th>Notes</th></tr>' +
        rows.map(([t, u, ip, note]) => '<tr><td>' + A(u, t) + '</td><td class="addr">' + esc(ip) + '</td><td class="note">' + note + '</td></tr>').join('') +
        '</tbody></table>' +
        '<p class="portal-foot">Reminder: never scan infrastructure outside the range, even if you can reach it.</p>' +
        '</div></div>'
    };
  }

  function pageWiki() {
    return {
      title: 'Methodology — Lab Wiki',
      cls: 'br-light',
      html:
        '<div class="site-wiki">' +
        '<div class="wiki-head">wiki.lab.local / methodology</div>' +
        '<div class="br-wrap">' +
        '<h1>Penetration test methodology</h1>' +
        '<h2>1. Reconnaissance</h2>' +
        '<p>Discover live hosts, then fingerprint services. Save raw output &mdash; you will reference it in the report. <code>nmap -sn 10.10.10.0/24</code> then <code>nmap -sV -sC -p- &lt;host&gt;</code>.</p>' +
        '<h2>2. Enumeration</h2>' +
        '<p>Directories, shares, users, versions. Everything you learn here shortens exploitation. Browse each web service by hand as well as with gobuster &mdash; the <a data-go="http://lab.local/">portal</a> lists what is published.</p>' +
        '<h2>3. Exploitation</h2>' +
        '<p>Prefer the least disruptive path. Record the exact command, timestamp and result for every action.</p>' +
        '<h2>4. Post-exploitation</h2>' +
        '<p>Local enumeration, privilege escalation, persistence (lab only), then clean up.</p>' +
        '<h2>5. Reporting</h2>' +
        '<p>Finding, severity, evidence, remediation. A finding nobody can reproduce is not a finding.</p>' +
        '<hr style="border:0;border-top:1px solid #e6e2d9;margin:26px 0">' +
        '<p style="color:#6a737d;font-size:12.5px">Rules of engagement: stay in scope, no destructive actions, no data exfiltration beyond proof.</p>' +
        '</div></div>'
    };
  }

  /* ── DVWA ─────────────────────────────────────────────────── */
  const DVWA_USERS = [
    { id: 1, fn: 'admin', ln: 'admin', user: 'admin', pass: '5f4dcc3b5aa765d61d8327deb882cf99' },
    { id: 2, fn: 'Gordon', ln: 'Brown', user: 'gordonb', pass: 'e99a18c428cb38d5f260853678922e03' },
    { id: 3, fn: 'Hack', ln: 'Me', user: '1337', pass: '8d788385431273d11e8b43bb78f3aa41' },
    { id: 4, fn: 'Pablo', ln: 'Picasso', user: 'pablo', pass: '0d107d09f5bbe40cade3de5c71e9e9b7' },
    { id: 5, fn: 'Bob', ln: 'Smith', user: 'smithy', pass: '5f4dcc3b5aa765d61d8327deb882cf99' }
  ];

  function dvwaBar(app, active) {
    const links = [
      ['Home', '/dvwa/'],
      ['SQL Injection', '/dvwa/vulnerabilities/sqli/'],
      ['XSS (reflected)', '/dvwa/vulnerabilities/xss_r/'],
      ['Command Execution', '/dvwa/vulnerabilities/exec/'],
      ['phpMyAdmin', '/phpmyadmin/']
    ];
    return '<div class="dvwa-bar">' +
      links.map(([t, p]) => '<a data-go="http://10.10.10.66' + p + '"' + (p === active ? ' class="on"' : '') + '>' + t + '</a>').join('') +
      (app.dvwa.user ? '<span class="dvwa-user">' + esc(app.dvwa.user) + '</span>' : '') +
      '</div>';
  }

  function pageDvwaLogin(s, app) {
    const err = app.dvwa.err;
    app.dvwa.err = '';
    return {
      title: 'DVWA - Login',
      cls: 'br-dvwa',
      html:
        '<div class="site-dvwa">' +
        '<div class="dvwa-head"><b>Damn Vulnerable Web Application</b><span>v1.9 &middot; deliberately insecure</span></div>' +
        '<div class="dvwa-body" style="max-width:430px">' +
        (err ? '<div class="dvwa-error">' + esc(err) + '</div>' : '') +
        '<form class="dvwa-form" data-role="login">' +
        '<label>Username</label><input name="username" value="admin" autocomplete="off">' +
        '<label>Password</label><input name="password" type="password" value="" autocomplete="off">' +
        '<button>Login</button></form>' +
        '<p class="dvwa-hint">Default credentials: admin / password</p>' +
        '<p class="dvwa-hint">Located under <code>/dvwa/</code> on 10.10.10.66.</p>' +
        '</div></div>',
      on(root) {
        const f = $('[data-role=login]', root);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const u = f.querySelector('[name=username]').value.trim();
          const pw = f.querySelector('[name=password]').value;
          if (u === 'admin' && pw === 'password') {
            app.dvwa.user = 'admin';
            app.dvwa.err = '';
            app.visit('http://10.10.10.66/dvwa/', true);
          } else {
            app.dvwa.err = 'Login failed';
            app.replace('http://10.10.10.66/dvwa/login.php');
          }
        });
      }
    };
  }

  function pageDvwaHome(s, app) {
    const items = [
      ['/dvwa/vulnerabilities/sqli/', 'SQL Injection', 'The ID parameter is concatenated into the query.'],
      ['/dvwa/vulnerabilities/xss_r/', 'XSS (reflected)', 'User input is echoed without encoding.'],
      ['/dvwa/vulnerabilities/exec/', 'Command Execution', 'A ping wrapper that trusts the address field.'],
      ['/phpmyadmin/', 'phpMyAdmin', 'Database front end on the same host.']
    ];
    return {
      title: 'DVWA - Home',
      cls: 'br-dvwa',
      html:
        '<div class="site-dvwa">' +
        '<div class="dvwa-head"><b>Damn Vulnerable Web Application</b><span>v1.9 &middot; deliberately insecure</span></div>' +
        dvwaBar(app, '/dvwa/') +
        '<div class="dvwa-body">' +
        '<h1>Welcome to Damn Vulnerable Web Application</h1>' +
        '<p>You are logged in as <b>' + esc(app.dvwa.user) + '</b>. Security level: <b>low</b>.</p>' +
        '<ul class="dvwa-list">' +
        items.map(([p, t, d]) => '<li>' + A('http://10.10.10.66' + p, t + '<small>' + d + '</small>') + '</li>').join('') +
        '</ul>' +
        '<p class="dvwa-hint">Deliberately insecure. Practise injections here, never on systems you do not own.</p>' +
        '</div></div>'
    };
  }

  function sqliQuery(raw) {
    const v = String(raw == null ? '' : raw);
    const lower = v.toLowerCase();
    if (!v.trim()) return { kind: 'none' };
    const sql = "SELECT first_name, last_name FROM users WHERE user_id = '" + v + "'";
    if (/union\s+select/.test(lower)) {
      return { kind: 'union', sql, rows: [{ id: 1, fn: '5.0.51a-3ubuntu5', ln: 'root@localhost' }] };
    }
    if (/\bor\s+1\s*=\s*1\b/.test(lower) || /'\s*or\s*'?1'?\s*=\s*'?1/.test(lower) || /\bor\s+'?[a-z]'?\s*=\s*'?[a-z]'?/.test(lower)) {
      return { kind: 'dump', sql, rows: DVWA_USERS };
    }
    if (/'/.test(v)) {
      return {
        kind: 'error',
        sql,
        err: "You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near '" + v + "' at line 1"
      };
    }
    const id = parseInt(v, 10);
    const row = DVWA_USERS.find((r) => r.id === id);
    return { kind: row ? 'row' : 'empty', sql, rows: row ? [row] : [] };
  }

  function pageSqli(s, app) {
    const raw = s.q.get('id');
    const res = raw === null ? null : sqliQuery(raw);
    let out = '';
    if (res && res.kind === 'error') {
      out = '<div class="dvwa-error" style="margin-top:16px">' + esc(res.err) + '</div>';
    } else if (res && res.rows.length) {
      if (res.kind === 'dump') {
        LAB.record('sqli', '10.10.10.66', true);
        LAB.record('sqli_dump', '10.10.10.66', true);
      } else if (res.kind === 'union') {
        LAB.record('sqli', '10.10.10.66', true);
      }
      const lines = res.rows.map((r) => 'ID: ' + r.id + '  First name: ' + r.fn + '  Surname: ' + r.ln +
        (res.kind === 'dump' ? '\n    user: ' + r.user + '  password: ' + r.pass : '')).join('\n\n');
      out = '<div class="dvwa-out"><pre class="dvwa-pre">' + esc(lines) + '</pre></div>';
    } else if (res && res.kind === 'empty') {
      out = '<div class="dvwa-out"><pre class="dvwa-pre">(no rows returned)</pre></div>';
    }
    return {
      title: 'DVWA - SQL Injection',
      cls: 'br-dvwa',
      html:
        '<div class="site-dvwa">' +
        '<div class="dvwa-head"><b>Damn Vulnerable Web Application</b><span>v1.9 &middot; deliberately insecure</span></div>' +
        dvwaBar(app, '/dvwa/vulnerabilities/sqli/') +
        '<div class="dvwa-body">' +
        '<h1>SQL Injection</h1>' +
        '<p>Submit a user ID. The application builds the query with string concatenation.</p>' +
        '<form class="dvwa-form" data-role="sqli"><label>User ID</label>' +
        '<input name="id" value="' + esc(raw === null ? '1' : raw) + '" autocomplete="off" spellcheck="false">' +
        '<button>Submit</button></form>' +
        (res ? '<div class="dvwa-sql">' + esc(res.sql) + '</div>' : '') +
        out +
        '<p class="dvwa-hint">Low security level: input is not escaped or filtered.</p>' +
        '</div></div>',
      on(root) {
        const f = $('[data-role=sqli]', root);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          app.visit('http://10.10.10.66/dvwa/vulnerabilities/sqli/?id=' + encodeURIComponent(f.querySelector('[name=id]').value), true);
        });
      }
    };
  }

  function pageXss(s, app) {
    const name = s.q.get('name');
    const injected = name !== null && /<|alert\s*\(|onerror|onload|javascript:/i.test(name);
    const out = name === null ? '' :
      '<div class="dvwa-out"><div class="dvwa-echo">Hello ' + esc(name) + '</div>' +
      (injected
        ? '<div class="dvwa-alertbox"><b>alert() would fire here</b>The payload is reflected unescaped. Scripts are disabled inside this simulator, so nothing executed.</div>'
        : '') + '</div>';
    return {
      title: 'DVWA - XSS (reflected)',
      cls: 'br-dvwa',
      html:
        '<div class="site-dvwa">' +
        '<div class="dvwa-head"><b>Damn Vulnerable Web Application</b><span>v1.9 &middot; deliberately insecure</span></div>' +
        dvwaBar(app, '/dvwa/vulnerabilities/xss_r/') +
        '<div class="dvwa-body">' +
        '<h1>XSS &mdash; Reflected</h1>' +
        '<p>Your name is written into the page without encoding.</p>' +
        '<form class="dvwa-form" data-role="xss"><label>Name</label>' +
        '<input name="name" value="' + esc(name === null ? '' : name) + '" autocomplete="off" spellcheck="false">' +
        '<button>Submit</button></form>' +
        out +
        '</div></div>',
      on(root) {
        const f = $('[data-role=xss]', root);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          app.visit('http://10.10.10.66/dvwa/vulnerabilities/xss_r/?name=' + encodeURIComponent(f.querySelector('[name=name]').value), true);
        });
      }
    };
  }

  function pageExec(s, app) {
    const ip = s.q.get('ip');
    let out = '';
    if (ip !== null && ip.trim()) {
      const inject = /[;&|`]/.test(ip);
      if (inject) {
        out = 'PING 10.10.10.1 (10.10.10.1) 56(84) bytes of data.\n' +
          '64 bytes from 10.10.10.1: icmp_seq=1 ttl=64 time=0.412 ms\n' +
          '64 bytes from 10.10.10.1: icmp_seq=2 ttl=64 time=0.388 ms\n\n--- 10.10.10.1 ping statistics ---\n' +
          '2 packets transmitted, 2 received, 0% packet loss, time 1001ms\n\n' +
          'uid=33(www-data) gid=33(www-data) groups=33(www-data)\n' +
          'Linux dvwa 5.4.0-42-generic #46-Ubuntu SMP x86_64 GNU/Linux';
      } else if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip.trim())) {
        out = 'PING ' + ip.trim() + ' (' + ip.trim() + ') 56(84) bytes of data.\n' +
          '64 bytes from ' + ip.trim() + ': icmp_seq=1 ttl=64 time=0.43 ms\n' +
          '64 bytes from ' + ip.trim() + ': icmp_seq=2 ttl=64 time=0.39 ms\n\n' +
          '--- ' + ip.trim() + ' ping statistics ---\n2 packets transmitted, 2 received, 0% packet loss, time 1001ms';
      } else {
        out = 'ping: ' + ip.trim() + ': Name or service not known';
      }
    }
    return {
      title: 'DVWA - Command Execution',
      cls: 'br-dvwa',
      html:
        '<div class="site-dvwa">' +
        '<div class="dvwa-head"><b>Damn Vulnerable Web Application</b><span>v1.9 &middot; deliberately insecure</span></div>' +
        dvwaBar(app, '/dvwa/vulnerabilities/exec/') +
        '<div class="dvwa-body">' +
        '<h1>Command Execution</h1>' +
        '<p>Enter an IP address to ping. The value is passed straight to the shell.</p>' +
        '<form class="dvwa-form" data-role="exec"><label>IP address</label>' +
        '<input name="ip" value="' + esc(ip === null ? '127.0.0.1' : ip) + '" autocomplete="off" spellcheck="false">' +
        '<button>Submit</button></form>' +
        (out ? '<div class="dvwa-out"><pre class="dvwa-pre">' + esc(out) + '</pre></div>' : '') +
        '</div></div>',
      on(root) {
        const f = $('[data-role=exec]', root);
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          app.visit('http://10.10.10.66/dvwa/vulnerabilities/exec/?ip=' + encodeURIComponent(f.querySelector('[name=ip]').value), true);
        });
      }
    };
  }

  function pagePma(s, app) {
    const err = app.pma.err;
    app.pma.err = '';
    if (!app.pma.user) {
      return {
        title: 'phpMyAdmin',
        cls: 'br-light',
        html:
          '<div class="site-web"><div class="web-head" style="background:#3b5a7a"><b>phpMyAdmin</b><span style="color:#bcd2e8">4.9.7 &middot; 10.10.10.66</span></div>' +
          '<div class="br-wrap" style="max-width:430px">' +
          '<h1 style="font-size:20px">Welcome to phpMyAdmin</h1>' +
          (err ? '<div class="dvwa-error" style="background:#fdecec;border-color:#c0392b;color:#a12b1f">' + esc(err) + '</div>' : '') +
          '<form class="pma-form" data-role="pma">' +
          '<label>Username</label><input name="user" value="root" autocomplete="off">' +
          '<label>Password</label><input name="pass" type="password" autocomplete="off">' +
          '<button>Log in</button></form>' +
          '<p style="color:#7a8493;font-size:12px">MySQL 8.0.21 on localhost.</p>' +
          '</div></div>',
        on(root) {
          const f = $('[data-role=pma]', root);
          f.addEventListener('submit', (e) => {
            e.preventDefault();
            const u = f.querySelector('[name=user]').value.trim();
            const p = f.querySelector('[name=pass]').value;
            if (u === 'root' && p === 'toor') {
              app.pma.user = 'root';
              app.pma.err = '';
              app.visit('http://10.10.10.66/phpmyadmin/index.php', true);
            } else {
              app.pma.err = 'Cannot log in to the MySQL server';
              app.replace('http://10.10.10.66/phpmyadmin/');
            }
          });
        }
      };
    }
    const dbs = [
      ['dvwa', 5, 'utf8_general_ci', '1.2 MiB'],
      ['information_schema', 79, 'utf8_general_ci', '4.0 MiB'],
      ['mysql', 31, 'utf8mb4_general_ci', '3.1 MiB'],
      ['performance_schema', 87, 'utf8mb4_0900_ai_ci', '0 B'],
      ['phpmyadmin', 8, 'utf8mb4_general_ci', '96 KiB']
    ];
    return {
      title: 'phpMyAdmin — 10.10.10.66',
      cls: 'br-light',
      html:
        '<div class="site-web"><div class="web-head" style="background:#3b5a7a"><b>phpMyAdmin</b><span style="color:#bcd2e8">root@localhost</span>' +
        '<nav>' + A('http://10.10.10.66/phpmyadmin/', 'Server: Localhost') + '</nav></div>' +
        '<div class="br-wrap">' +
        '<h1 style="font-size:20px">Databases</h1>' +
        '<table class="pma-table"><thead><tr><th>Database</th><th>Tables</th><th>Collation</th><th>Size</th></tr></thead><tbody>' +
        dbs.map(([n, t, c, sz]) => '<tr><td><b>' + esc(n) + '</b></td><td>' + t + '</td><td>' + esc(c) + '</td><td>' + sz + '</td></tr>').join('') +
        '</tbody></table>' +
        '<p style="color:#7a8493;font-size:12px;margin-top:16px">Server version: 8.0.21-0ubuntu0.20.04.6 &mdash; Ubuntu 20.04.</p>' +
        '<p style="margin-top:14px;font-size:12.4px">Tables inside <b>dvwa</b>: <code>users</code>, <code>guestbook</code>, <code>login_attempts</code>.</p>' +
        '</div></div>',
      on(root) {
        const nav = $('nav', root);
        if (!nav) return;
        const out = document.createElement('a');
        out.textContent = 'Log out';
        out.setAttribute('data-role', 'logout');
        out.style.cursor = 'pointer';
        nav.insertBefore(out, nav.firstChild);
        out.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          app.pma.user = null;
          app.replace('http://10.10.10.66/phpmyadmin/');
        });
      }
    };
  }

  function pageDvwa(s, app) {
    const p = s.path;
    if (!/^\/dvwa/.test(p) && p !== '/') {
      if (p.startsWith('/phpmyadmin')) return pagePma(s, app);
      return page404(s);
    }
    if (/^\/dvwa/.test(p)) LAB.record('found', 'http://10.10.10.66/dvwa', 200);
    if (p.startsWith('/dvwa/vulnerabilities/sqli')) return pageSqli(s, app);
    if (p.startsWith('/dvwa/vulnerabilities/xss_r')) return pageXss(s, app);
    if (p.startsWith('/dvwa/vulnerabilities/exec')) return pageExec(s, app);
    if (!app.dvwa.user) return pageDvwaLogin(s, app);
    if (p === '/dvwa' || p === '/dvwa/' || p === '/dvwa/index.php') return pageDvwaHome(s, app);
    return page404(s);
  }

  /* ── other lab web servers ───────────────────────────────── */
  function siteHead(name, links, style) {
    return '<div class="web-head"' + (style ? ' style="' + style + '"' : '') + '><b>' + esc(name) + '</b><nav>' +
      links.map(([t, u]) => A(u, t)).join('') + '</nav></div>';
  }

  function pageMeta(s) {
    const p = s.path;
    if (p === '/' || p === '/index.html') {
      return {
        title: 'Metasploitable2 - Linux',
        cls: 'br-light',
        html:
          '<div class="site-web">' +
          siteHead('Metasploitable2', [['/mutillidae', 'http://10.10.10.5/mutillidae'], ['/twiki', 'http://10.10.10.5/twiki'], ['/phpMyAdmin', 'http://10.10.10.5/phpMyAdmin']]) +
          '<div class="br-wrap">' +
          '<h1 style="font-size:23px">Metasploitable2 &ndash; Linux</h1>' +
          '<p>There are no web applications installed here yet.</p>' +
          '<p style="color:#66707d;font-size:12.8px">Apache/2.2.8 (Ubuntu) DAV/2 &middot; PHP/5.2.4-2ubuntu5.10 &middot; port 80</p>' +
          '<h2>Mounted applications</h2>' +
          '<ul class="dir-list">' +
          '<li><a data-go="http://10.10.10.5/mutillidae">/mutillidae</a><span class="sz">Mutillidae II</span></li>' +
          '<li><a data-go="http://10.10.10.5/twiki">/twiki</a><span class="sz">TWiki</span></li>' +
          '<li><a data-go="http://10.10.10.5/phpMyAdmin">/phpMyAdmin</a><span class="sz">MySQL front end</span></li>' +
          '<li><a data-go="http://10.10.10.5/robots.txt">/robots.txt</a><span class="sz">text/plain</span></li>' +
          '</ul></div></div>'
      };
    }
    if (p.startsWith('/mutillidae')) {
      return {
        title: 'Mutillidae II',
        cls: 'br-light',
        html:
          '<div class="site-web">' +
          siteHead('Mutillidae II', [['Home', 'http://10.10.10.5/mutillidae'], ['Login', 'http://10.10.10.5/mutillidae/index.php?page=login.php']], 'background:#4a3b2a') +
          '<div class="br-wrap">' +
          '<h1 style="font-size:23px">Mutillidae II</h1>' +
          '<p>Now you can keep hacking while learning how not to.</p>' +
          '<p style="color:#66707d;font-size:12.8px">A deliberately vulnerable set of PHP exercises &mdash; SQL injection, XSS, file inclusion, CSRF.</p>' +
          '<ul class="dir-list">' +
          '<li><a data-go="http://10.10.10.5/mutillidae/index.php?page=login.php">Login</a><span class="sz">admin / admin</span></li>' +
          '<li><a data-go="http://10.10.10.5/mutillidae/index.php?page=user-info.php">User info</a><span class="sz">SQLi</span></li>' +
          '</ul></div></div>'
      };
    }
    if (p === '/robots.txt') {
      return {
        title: '10.10.10.5/robots.txt',
        cls: 'br-light',
        html: '<pre class="plain-page">User-agent: *\nDisallow: /\n</pre>'
      };
    }
    return page404(s);
  }

  function pageWeb01(s) {
    const p = s.path;
    const nav = [['Home', 'http://10.10.10.10/'], ['Admin', 'http://10.10.10.10/admin/'], ['Backup', 'http://10.10.10.10/backup/'], ['Tomcat', 'http://10.10.10.10:8080/manager/html']];
    if (p === '/' || p === '/index.html') {
      return {
        title: 'web01 — Internal Portal',
        cls: 'br-light',
        html:
          '<div class="site-web">' + siteHead('web01 internal portal', nav) +
          '<div class="br-wrap">' +
          '<h1 style="font-size:23px">Staff services</h1>' +
          '<p>Authorised users only. Single sign-on is provided by the domain controller at <code>10.10.10.15</code>.</p>' +
          '<p style="color:#66707d;font-size:12.8px">nginx/1.14.2 &middot; PHP-FPM 7.4 &middot; 10.10.10.10</p>' +
          '<h2>Quick links</h2>' +
          '<ul class="dir-list">' +
          '<li><a data-go="http://10.10.10.10/admin/">/admin/</a><span class="sz">restricted</span></li>' +
          '<li><a data-go="http://10.10.10.10/backup/">/backup/</a><span class="sz">directory</span></li>' +
          '<li><a data-go="http://10.10.10.10:8080/manager/html">:8080/manager/html</a><span class="sz">Tomcat</span></li>' +
          '</ul></div></div>'
      };
    }
    if (p.startsWith('/admin')) {
      return {
        title: '403 Forbidden',
        cls: 'br-light',
        html: '<div class="site-web">' + siteHead('web01 internal portal', nav) +
          '<div class="error-page"><h1>403 Forbidden</h1><p><b>/admin/</b> is restricted to the <code>LAB\\Domain Admins</code> group. The request was logged.</p>' +
          A('http://10.10.10.10/', 'Back to the portal', 'btn-like') + '</div></div>'
      };
    }
    if (p.startsWith('/backup')) {
      return {
        title: 'Index of /backup',
        cls: 'br-light',
        html:
          '<div class="site-web">' + siteHead('web01 internal portal', nav) +
          '<div class="br-wrap"><h1 style="font-size:22px">Index of /backup</h1>' +
          '<ul class="dir-list">' +
          [['..', ''], ['config.php.bak', '4.1K'], ['db-2024-11.sql.gz', '18M'], ['notes.txt', '612']].map(([n, sz]) =>
            '<li><a data-go="http://10.10.10.10/backup/' + n + '">' + esc(n) + '</a><span class="sz">' + sz + '</span></li>').join('') +
          '</ul></div></div>'
      };
    }
    if (p === '/robots.txt') {
      return { title: '10.10.10.10/robots.txt', cls: 'br-light', html: '<pre class="plain-page">User-agent: *\nDisallow: /admin/\nDisallow: /backup/\n</pre>' };
    }
    return page404(s);
  }

  function pageTomcat(s, app, key, user, pass) {
    const err = app.tomcat.err[key] || '';
    const authed = app.tomcat[key] === true;
    const href = s.href;
    return {
      title: 'Tomcat Manager Application',
      cls: 'br-light',
      html:
        '<div class="site-web">' +
        '<div class="web-head" style="background:#c9a227"><b style="color:#211c00">Apache Tomcat/9.0.30</b><span style="color:#5a4a00">' + esc(s.host) + ':' + esc(s.port || '80') + '</span></div>' +
        '<div class="br-wrap">' +
        (authed
          ? '<h1 style="font-size:21px">Tomcat Web Application Manager</h1>' +
            '<p>Logged in as <b>manager-gui</b>.</p>' +
            '<table class="pma-table"><thead><tr><th>Path</th><th>Status</th><th>Sessions</th></tr></thead><tbody>' +
            [['/', 'running', 3], ['/manager', 'running', 1], ['/docs', 'running', 0], ['/examples', 'stopped', 0]]
              .map(([p, st, se]) => '<tr><td><b>' + p + '</b></td><td>' + st + '</td><td>' + se + '</td></tr>').join('') +
            '</tbody></table>' +
            '<p style="margin-top:16px;font-size:12.4px">Server information: Tomcat 9.0.30, JVM 11.0.11, OS Linux 5.4.0-42.</p>'
          : '<h1 style="font-size:21px">Tomcat Web Application Manager</h1>' +
            (err ? '<div class="dvwa-error" style="background:#fdecec;border-color:#c0392b;color:#a12b1f">' + esc(err) + '</div>' : '') +
            '<form class="pma-form" data-role="tomcat"><label>Username</label><input name="user" value="" autocomplete="off">' +
            '<label>Password</label><input name="pass" type="password" autocomplete="off">' +
            '<button>Login</button></form>' +
            '<p style="color:#7a8493;font-size:12px">401 Unauthorized without valid manager credentials.</p>') +
        '</div></div>',
      on(root) {
        const f = $('[data-role=tomcat]', root);
        if (!f) return;
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const u = f.querySelector('[name=user]').value.trim();
          const p = f.querySelector('[name=pass]').value;
          if (u === user && p === pass) {
            app.tomcat[key] = true;
            app.tomcat.err[key] = '';
            app.replace(href);
          } else {
            app.tomcat.err[key] = '401 Unauthorized — check the manager credentials from the scan.';
            app.replace(href);
          }
        });
      }
    };
  }

  function pageGateway(s, app) {
    const ok = app.gw === true;
    return {
      title: 'Lab Gateway — login',
      cls: 'br-light',
      html:
        '<div class="site-web">' +
        siteHead('Lab Gateway', [['Status', 'http://10.10.10.1/'], ['DHCP leases', 'http://10.10.10.1/leases']], 'background:#243a2e') +
        '<div class="br-wrap" style="max-width:430px">' +
        (ok
          ? '<h1 style="font-size:21px">Gateway administration</h1><p>Signed in as <b>admin</b>.</p>' +
            '<table class="pma-table"><thead><tr><th>Lease</th><th>Host</th><th>Expires</th></tr></thead><tbody>' +
            [['10.10.10.42', 'kali', '23h'], ['10.10.10.66', 'dvwa.lab', '21h'], ['10.10.10.5', 'metasploitable.lab', '22h']]
              .map(([a, h, e]) => '<tr><td>' + a + '</td><td>' + h + '</td><td>' + e + '</td></tr>').join('') +
            '</tbody></table>'
          : '<h1 style="font-size:21px">Lab Gateway &mdash; login</h1>' +
            '<p style="color:#66707d;font-size:12.8px">lighttpd/1.4.59 &middot; dnsmasq 2.86 &middot; 10.10.10.1</p>' +
            '<form class="pma-form" data-role="gw"><label>Username</label><input name="user" value="" autocomplete="off">' +
            '<label>Password</label><input name="pass" type="password" autocomplete="off">' +
            '<button>Sign in</button></form>') +
        '</div></div>',
      on(root) {
        const f = $('[data-role=gw]', root);
        if (!f) return;
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          if (f.querySelector('[name=user]').value.trim() === 'admin' && f.querySelector('[name=pass]').value === 'labgateway') {
            app.gw = true;
            app.replace(s.href);
          } else {
            const old = $('.dvwa-error', root);
            if (old) old.remove();
            f.insertAdjacentHTML('beforebegin', '<div class="dvwa-error" style="background:#fdecec;border-color:#c0392b;color:#a12b1f">Invalid username or password</div>');
          }
        });
      }
    };
  }

  function pagePrinter(s) {
    if (s.path !== '/' && s.path !== '/index.html') return page404(s);
    const levels = [['Black', 72], ['Cyan', 41], ['Magenta', 28], ['Yellow', 63]];
    return {
      title: 'Brother MFC — Status',
      cls: 'br-light',
      html:
        '<div class="site-web">' +
        siteHead('Brother MFC-L2750DW', [['Status', 'http://10.10.10.99/'], ['Settings', 'http://10.10.10.99/settings']], 'background:#2b3a4a') +
        '<div class="br-wrap">' +
        '<h1 style="font-size:22px">Status: Ready</h1>' +
        '<p>Firmware 1.42 &middot; serial U63891F2 &middot; IP 10.10.10.99</p>' +
        '<h2>Toner</h2>' +
        levels.map(([n, v]) => '<div class="meter-row"><span>' + n + '</span><div class="meter"><i style="width:' + v + '%"></i></div><b>' + v + '%</b></div>').join('') +
        '<h2>Queues</h2>' +
        '<p>0 jobs pending &middot; 148 pages printed &middot; last job 09:12 from <code>ws-analyst</code></p>' +
        '<p style="color:#7a8493;font-size:12px;margin-top:18px">This device still accepts unauthenticated PJL on port 9100.</p>' +
        '</div></div>'
    };
  }

  /* ── YouTube (mirrored) ──────────────────────────────────── */
  function ytHead(q) {
    return '<div class="yt-head"><span class="yt-logo"><span class="play">\u25B6</span>YouTube</span>' +
      '<form class="yt-search" data-role="ytsearch"><input name="q" value="' + esc(q || '') + '" placeholder="Search" spellcheck="false" autocomplete="off"><button>Search</button></form>' +
      '<span class="yt-avatar"></span></div>';
  }
  function bindYt(root, app) {
    const f = $('[data-role=ytsearch]', root);
    if (!f) return;
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      app.visit('https://www.youtube.com/results?search_query=' + encodeURIComponent(f.querySelector('input').value), true);
    });
  }
  function pageYtHome(s, app) {
    const chips = ['All', 'Hacking', 'Linux', 'Networking', 'Web security', 'Wireshark', 'Metasploit'];
    return {
      title: 'YouTube',
      cls: 'br-yt',
      html:
        '<div class="site-yt">' + ytHead('') +
        '<div class="yt-chips">' + chips.map((c) => '<a class="yt-chip" data-go="' + (c === 'All'
          ? 'https://www.youtube.com/'
          : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(c)) + '">' + c + '</a>').join('') + '</div>' +
        '<div class="yt-grid">' + YT_VIDEOS.map(ytCard).join('') + '</div></div>',
      on(root) { bindYt(root, app); }
    };
  }
  function pageYtResults(s, app) {
    const q = (s.q.get('search_query') || '').trim();
    const hits = ytSearch(q);
    return {
      title: q ? q + ' - YouTube' : 'YouTube',
      cls: 'br-yt',
      html:
        '<div class="site-yt">' + ytHead(q) +
        '<div class="yt-chips">' + ['All', 'Hacking', 'Linux', 'Web security'].map((c) => '<a class="yt-chip" data-go="https://www.youtube.com/results?search_query=' +
          encodeURIComponent(c) + '">' + c + '</a>').join('') + '</div>' +
        (hits.length
          ? '<div class="yt-grid">' + hits.map(ytCard).join('') + '</div>'
          : '<p class="yt-empty">No results found for &ldquo;' + esc(q) + '&rdquo;. Try <b>nmap</b>, <b>sql injection</b> or <b>wireshark</b>.</p>') +
        '</div>',
      on(root) { bindYt(root, app); }
    };
  }
  function pageYtWatch(s, app) {
    const v = YT_VIDEOS.find((x) => x.id === s.q.get('v'));
    if (!v) return pageYtMissing(app);
    const next = YT_VIDEOS.filter((x) => x !== v).slice(0, 6);
    return {
      title: v.title + ' - YouTube',
      cls: 'br-yt',
      html:
        '<div class="site-yt">' + ytHead('') +
        '<div class="yt-watch"><div class="yt-player">' +
        '<div class="yt-screen" style="background:' + v.bg + '"><span class="big">\u25B6</span><span class="yt-sim">Simulated player &mdash; playback is not available</span></div>' +
        '<h1 class="yt-h1">' + esc(v.title) + '</h1>' +
        '<div class="yt-line">' + v.views + ' &middot; ' + v.age + '</div>' +
        '<div class="yt-actions"><span class="yt-btn">Like 18K</span><span class="yt-btn">Dislike</span><span class="yt-btn">Share</span><span class="yt-btn">Save</span></div>' +
        '<div class="yt-desc"><b>' + esc(v.chan) + '</b><br>Recorded in an isolated lab on 10.10.10.0/24. Nothing here targets production systems &mdash; practise on your own equipment or a range you are authorised to test.</div>' +
        '</div><div class="yt-next"><h2 class="yt-next-h">Up next</h2>' + next.map(ytRow).join('') + '</div></div></div>',
      on(root) { bindYt(root, app); }
    };
  }
  function pageYtMissing(app) {
    return {
      title: 'YouTube',
      cls: 'br-yt',
      html: '<div class="site-yt">' + ytHead('') +
        '<p class="yt-empty">This video isn&rsquo;t available in this mirror. <a data-go="https://www.youtube.com/">Back to the home page</a>.</p></div>',
      on(root) { bindYt(root, app); }
    };
  }

  /* ── Google (mirrored) ───────────────────────────────────── */
  const G_LOGO = '<span class="g-big"><b>G</b><span class="r">o</span><span class="y">o</span><b>g</b><span class="g">l</span><span class="r">e</span></span>';
  function gHead(q) {
    return '<div class="g-head"><a class="g-logo" data-go="https://www.google.com/"><b>G</b><span class="r">o</span><span class="y">o</span><b>g</b><span class="g">l</span><span class="r">e</span></a>' +
      '<form class="g-search" data-role="gsearch"><input name="q" value="' + esc(q || '') + '" spellcheck="false" autocomplete="off"><button>Search</button></form></div>';
  }
  function bindGoogle(root, app) {
    const f = $('[data-role=gsearch]', root);
    if (!f) return;
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      app.visit('https://www.google.com/search?q=' + encodeURIComponent(f.querySelector('input').value), true);
    });
  }
  function pageGoogle(s, app) {
    const q = (s.q.get('q') || '').trim();
    if (s.path === '/search') {
      const lab = runSearch(q);
      const vids = ytSearch(q).slice(0, 3);
      const total = lab.length * 127 + vids.length * 58 + 41;
      return {
        title: q + ' - Google Search',
        cls: 'br-light',
        html:
          '<div class="site-google">' + gHead(q) +
          '<div class="g-results">' +
          '<p class="g-count">About ' + total.toLocaleString() + ' results (0.31 seconds) &mdash; simulated index</p>' +
          (vids.length ? '<div class="g-videos"><h2 class="g-sub">Videos</h2>' + vids.map((v) =>
            '<a class="g-video" data-go="' + ytUri(v) + '">' + ytThumb(v, true) +
            '<div><span class="g-title" style="font-size:14.5px">' + esc(v.title) + '</span>' +
            '<span class="g-snip">YouTube &middot; ' + esc(v.chan) + ' &middot; ' + v.views + '</span></div></a>').join('') + '</div>' : '') +
          (lab.length ? lab.map((r) => '<div class="g-item"><span class="g-url">' + esc(r.url.replace(/^https?:\/\//, '')) + '</span>' +
            '<a class="g-title" data-go="' + esc(r.url) + '">' + esc(r.title) + '</a>' +
            '<span class="g-snip">' + esc(r.desc) + '</span></div>').join('')
            : (vids.length ? '' : '<p class="g-snip">Your search &mdash; <b>' + esc(q) + '</b> &mdash; did not match any documents in this mirror. Try <b>dvwa</b>, <b>nmap</b> or <b>youtube</b>.</p>')) +
          '</div></div>',
        on(root) { bindGoogle(root, app); }
      };
    }
    return {
      title: 'Google',
      cls: 'br-light',
      html:
        '<div class="site-google"><div class="g-home">' + G_LOGO +
        '<form class="g-search" data-role="gsearch"><input name="q" spellcheck="false" autocomplete="off"><button>Google Search</button></form>' +
        '<p class="g-snip" style="margin-top:26px">Mirrored search &mdash; indexes the lab intranet and YouTube.</p>' +
        '</div></div>',
      on(root) { bindGoogle(root, app); }
    };
  }

  /* ── error pages ─────────────────────────────────────────── */
  function pageNetError(s, app) {
    const href = s.href || ('http://' + (s.host || ''));
    const readable = /^https?:\/\//i.test(href) && app && app.reader;
    const cached = readable ? app.reader[href] : null;
    return {
      title: s.host || 'Server not found',
      cls: 'br-light',
      html:
        '<div class="error-page"><h1>Hmm. We can&rsquo;t show this site here.</h1>' +
        '<p>We can&rsquo;t open <b>' + esc(s.host || s.href) + '</b> inside the replica &mdash; live sites block being framed by another page, and a static site has no server to proxy them.</p>' +
        (readable ? '<div class="reader-slot">' + (cached ? readerBody(cached, href) : readerPrompt(href)) + '</div>' : '') +
        '<p style="font-size:12.4px;margin-top:22px">Mirrored inside this simulation: <b>10.10.10.0/24</b>, <code>*.lab.local</code>, <b>youtube.com</b> and <b>google.com</b>. ' +
        A('http://lab.local/', 'Lab portal') + ' &middot; ' + A('https://www.youtube.com/', 'YouTube') + ' &middot; ' + A('https://www.google.com/', 'Google') + '</p></div>',
      on(root) {
        if (!readable) return;
        if (app.autoRead && !cached) {
          app.autoRead = false;
          loadReader(app, root, href);
          return;
        }
        const btn = $('[data-reader=load]', root);
        if (btn) btn.addEventListener('click', () => loadReader(app, root, href));
      }
    };
  }

  function pageRefused(s) {
    return {
      title: 'Unable to connect',
      cls: 'br-light',
      html:
        '<div class="error-page"><h1>Unable to connect</h1>' +
        '<p>Firefox can&rsquo;t establish a connection to the server at <b>' + esc(s.host) + ':' + esc(s.port) + '</b>.</p>' +
        '<p style="font-size:12.4px">The service may be down, or the port may be filtered by the lab firewall.</p>' +
        A('http://lab.local/', 'Open the lab portal', 'btn-like') + '</div>'
    };
  }

  function pageReset(s) {
    const h = LAB.hostByIp(s.host);
    return {
      title: 'The connection was reset',
      cls: 'br-light',
      html:
        '<div class="error-page"><h1>The connection was reset</h1>' +
        '<p>The connection to the server at <b>' + esc(s.host) + '</b> was reset while the page was loading.</p>' +
        '<p style="font-size:12.4px">' + esc(h ? h.name : s.host) + ' has no HTTP service in the lab inventory &mdash; scan it to see what it does expose.</p>' +
        A('http://lab.local/', 'Open the lab portal', 'btn-like') + '</div>'
    };
  }

  function page404(s) {
    return {
      title: '404 Not Found',
      cls: 'br-light',
      html:
        '<div class="site-web"><div class="web-head"><b>404 Not Found</b><span>Apache/2.4.41 (Ubuntu)</span></div>' +
        '<div class="br-wrap"><h1 style="font-size:22px">Not Found</h1>' +
        '<p>The requested URL <code>' + esc(s.path) + '</code> was not found on this server.</p>' +
        '<p style="color:#7a8493;font-size:12.4px">Check the path or go back to ' + A('http://lab.local/', 'the lab portal') + '.</p>' +
        '</div></div>'
    };
  }

  /* ── router ──────────────────────────────────────────────── */
  function screen(href, app) {
    const s = split(href);
    if (!s) return pageNetError({ host: String(href), href: String(href) }, app);
    if (s.href === START) return pageStart(app);
    if (s.port && s.port !== '80' && s.port !== '443') {
      if (s.host === '10.10.10.10' && s.port === '8080') return pageTomcat(s, app, 'web01', 'tomcat', 's3cret');
      if (s.host === '10.10.10.5' && s.port === '8180') return pageTomcat(s, app, 'meta', 'tomcat', 'tomcat');
      return pageRefused(s);
    }
    switch (s.host) {
      case 'lab.local':
      case 'www.lab.local':
        return s.path === '/' || s.path === '/index.html' ? pagePortal() : page404(s);
      case 'wiki.lab.local':
        return pageWiki();
      case 'search.lab':
        return pageSearch(s, app);
      case '10.10.10.66':
      case 'dvwa.lab':
        return pageDvwa(s, app);
      case '10.10.10.5':
      case 'metasploitable.lab':
        return pageMeta(s);
      case '10.10.10.10':
      case 'web01.lab':
        return pageWeb01(s);
      case '10.10.10.1':
      case 'gateway.lab':
        return pageGateway(s, app);
      case '10.10.10.99':
      case 'printer.lab':
        return pagePrinter(s);
      case 'youtube.com':
      case 'www.youtube.com':
      case 'm.youtube.com':
        if (s.path === '/watch') return pageYtWatch(s, app);
        if (s.path.startsWith('/results')) return pageYtResults(s, app);
        if (s.path === '/' || s.path === '/index.html' || s.path.startsWith('/feed')) return pageYtHome(s, app);
        return pageYtMissing(app);
      case 'google.com':
      case 'www.google.com':
        return pageGoogle(s, app);
      default: {
        const h = LAB.hostByIp(s.host);
        if (h) return pageReset(s);
        return pageNetError(s, app);
      }
    }
  }

  /* ═══════════════════════ browser window ═══════════════════════ */
  function mount(body, opts, win) {
    const svg = (d) => '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    body.innerHTML =
      '<div class="br">' +
      '<div class="br-tabs" id="tabs"></div>' +
      '<div class="br-bar">' +
      '<button class="br-btn" id="b" title="Back">' + svg('<path d="M10 3L5 8l5 5"/>') + '</button>' +
      '<button class="br-btn" id="f" title="Forward">' + svg('<path d="M6 3l5 5-5 5"/>') + '</button>' +
      '<button class="br-btn" id="reload" title="Reload">' + svg('<path d="M13 8a5 5 0 11-1.6-3.7"/><path d="M13 3v3h-3"/>') + '</button>' +
      '<button class="br-btn" id="home" title="Home">' + svg('<path d="M3 7l5-4 5 4v6H3z"/><path d="M7 13V9h2v4"/>') + '</button>' +
      '<div class="br-url"><svg class="lock" id="lock" viewBox="0 0 16 16"></svg>' +
      '<input id="url" spellcheck="false" autocomplete="off" placeholder="Search the lab intranet or enter an address"></div>' +
      '</div>' +
      '<div class="br-marks" id="marks">' +
      BOOKMARKS.map(([t, u]) => '<a class="br-mark" data-go="' + u + '"><span class="dot"></span>' + t + '</a>').join('') +
      '</div>' +
      '<div class="br-page" id="page"></div>' +
      '</div>';

    const pageEl = $('#page', body);
    const tabsEl = $('#tabs', body);
    const urlEl = $('#url', body);
    const backBtn = $('#b', body);
    const fwdBtn = $('#f', body);
    const lockEl = $('#lock', body);

    const app = {
      tabs: [], active: null, seq: 0, recent: [], gw: false, reader: {}, autoRead: false,
      dvwa: { user: null, err: '' },
      pma: { user: null, err: '' },
      tomcat: { err: {} },
      activeTab() { return app.tabs.find((t) => t.id === app.active) || null; },
      visit(href, push) { const t = app.activeTab(); if (t) navigate(t, href, push !== false); },
      replace(href) {
        const t = app.activeTab();
        if (!t) return;
        const s = split(resolveInput(href));
        t.stack[t.idx] = s ? s.href : href;
        t.scroll = 0;
        load(t, t.stack[t.idx]);
      },
      refresh() { const t = app.activeTab(); if (t) load(t, t.stack[t.idx]); },
      open(href) {
        const t = app.activeTab();
        if (href) { if (t) navigate(t, href, true); else newTab(href); return; }
        newTab(START);
      },
      setTitle(title) {
        const t = app.activeTab();
        if (!t || !title) return;
        t.title = title;
        t.page.title = title;
        const label = tabsEl.querySelector('.br-tab.on .t');
        if (label) label.textContent = title;
        if (win && win.setTitle) win.setTitle(title + ' — Firefox ESR');
      }
    };

    function displayUrl(tab) {
      const u = tab.stack[tab.idx] || '';
      return u === START ? '' : u.replace(/^https?:\/\//, '');
    }

    function load(tab, href) {
      tab.page = screen(href, app);
      tab.title = tab.page.title;
      render();
    }

    function navigate(tab, raw, push) {
      const s = split(resolveInput(raw));
      const href = s ? s.href : START;
      if (push) {
        tab.stack = tab.stack.slice(0, tab.idx + 1);
        tab.stack.push(href);
        tab.idx = tab.stack.length - 1;
      }
      tab.scroll = 0;
      load(tab, href);
      if (href !== START) app.recent = [href].concat(app.recent.filter((u) => u !== href)).slice(0, 6);
    }

    function newTab(href) {
      const tab = { id: 'tb' + (++app.seq), stack: [], idx: -1, title: 'New Tab', scroll: 0, page: null };
      app.tabs.push(tab);
      app.active = tab.id;
      navigate(tab, href || START, true);
      return tab;
    }

    function closeTab(id) {
      const i = app.tabs.findIndex((t) => t.id === id);
      if (i < 0) return;
      app.tabs.splice(i, 1);
      if (!app.tabs.length) { newTab(START); return; }
      if (app.active === id) app.active = app.tabs[Math.max(0, i - 1)].id;
      render();
    }

    function switchTab(id) {
      if (!app.tabs.some((t) => t.id === id)) return;
      app.active = id;
      render();
    }

    function render() {
      const tab = app.activeTab();
      if (!tab) return;
      tabsEl.innerHTML = app.tabs.map((t) =>
        '<div class="br-tab' + (t.id === app.active ? ' on' : '') + '" data-tab="' + t.id + '">' +
        '<span class="fav"></span><span class="t">' + esc(t.title || 'New Tab') + '</span>' +
        '<button class="x" data-close="' + t.id + '" title="Close tab">&times;</button></div>').join('') +
        '<button class="br-newtab" id="newtab" title="New tab">+</button>';

      backBtn.disabled = tab.idx <= 0;
      fwdBtn.disabled = tab.idx >= tab.stack.length - 1;
      if (document.activeElement !== urlEl) urlEl.value = displayUrl(tab);
      const secure = /^https:/i.test(tab.stack[tab.idx] || '');
      lockEl.classList.toggle('open', !secure);
      lockEl.innerHTML = secure
        ? '<rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" stroke-width="1.3"/>'
        : '<rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7V5a2.5 2.5 0 014.6-1.3" fill="none" stroke="currentColor" stroke-width="1.3"/>';

      pageEl.innerHTML = '<div class="br-doc ' + (tab.page.cls || '') + '">' + tab.page.html + '</div>';
      pageEl.scrollTop = tab.scroll || 0;
      if (tab.page.on) tab.page.on(pageEl, app);
      if (win && win.setTitle) win.setTitle((tab.title || 'New Tab') + ' — Firefox ESR');
    }

    /* chrome wiring */
    tabsEl.addEventListener('click', (e) => {
      const close = e.target.closest('[data-close]');
      if (close) { closeTab(close.getAttribute('data-close')); return; }
      const nt = e.target.closest('#newtab');
      if (nt) { newTab(START); return; }
      const t = e.target.closest('[data-tab]');
      if (t) switchTab(t.getAttribute('data-tab'));
    });

    const go = (href) => {
      const t = app.activeTab();
      if (t) navigate(t, href, true);
    };
    $('#marks', body).addEventListener('click', (e) => {
      const a = e.target.closest('[data-go]');
      if (a) { e.preventDefault(); go(a.getAttribute('data-go')); }
    });
    pageEl.addEventListener('click', (e) => {
      const a = e.target.closest('[data-go]');
      if (!a) return;
      e.preventDefault();
      app.autoRead = !!a.closest('.reader');
      go(a.getAttribute('data-go'));
      app.autoRead = false;
    });
    pageEl.addEventListener('scroll', () => {
      const t = app.activeTab();
      if (t) t.scroll = pageEl.scrollTop;
    });

    backBtn.addEventListener('click', () => {
      const t = app.activeTab();
      if (t && t.idx > 0) { t.idx--; t.scroll = 0; load(t, t.stack[t.idx]); }
    });
    fwdBtn.addEventListener('click', () => {
      const t = app.activeTab();
      if (t && t.idx < t.stack.length - 1) { t.idx++; t.scroll = 0; load(t, t.stack[t.idx]); }
    });
    $('#reload', body).addEventListener('click', () => app.refresh());
    $('#home', body).addEventListener('click', () => go(START));

    urlEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const t = app.activeTab();
        navigate(t, urlEl.value, true);
        urlEl.blur();
      } else if (e.key === 'Escape') {
        urlEl.value = displayUrl(app.activeTab());
        urlEl.blur();
      }
    });
    urlEl.addEventListener('focus', () => urlEl.select());
    urlEl.addEventListener('mousedown', (e) => { if (document.activeElement !== urlEl) { e.preventDefault(); urlEl.focus(); urlEl.select(); } });

    newTab(opts && opts.url ? opts.url : START);
    return { app, open(href) { app.open(href); } };
  }

  K.APPS.push({
    id: 'browser', name: 'Firefox ESR', cat: 'System', icon: 'i-browser',
    desc: 'web browser', w: 1000, h: 660,
    mount
  });
})(window.Kali);
