/* ═══════════════════════════════════════════════════════════════
   fs.js — virtual filesystem backed by localStorage
   Shared by the terminal, file manager, text editor and tools.
   ═══════════════════════════════════════════════════════════════ */
window.Kali = window.Kali || {};
(function (K) {
  'use strict';

  const LS_KEY = 'kali.fs.v1';

  /* storage helpers — localStorage throws on some file:// origins */
  function storeGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  const HOME = '/home/kali';
  const T = (s) => new Date(s + 'Z');

  /* ── virtual (generated) file bodies ──────────────────────── */
  const VIRTUAL = {
    rockyou: {
      label: 'rockyou.txt',
      size: 133915971,
      count: 14344392,
      line(i) {
        const head = ['123456','12345','123456789','password','iloveyou','princess','1234567',
          '12345678','abc123','nicole','daniel','babygirl','monkey','lovely','jessica','654321',
          'michael','ashley','qwerty','111111','iloveu','000000','rockyou','michelle','tigger',
          'sunshine','chocolate','password1','soccer','anthony','friends','butterfly','purple',
          'angel','justin','orange','banana','liverpool','blink182','1234567890','superman',
          'qazwsx','rabbit','trustno1','jordan','jennifer','zxcvbnm','asdfgh','hunter','buster'];
        if (i < head.length) return head[i];
        const a = ['dragon','shadow','phoenix','matrix','nemesis','raven','falcon','cyber','ghost',
          'winter','summer','silver','golden','crimson','steel','dark','light','nova','storm','tiger',
          'wolf','viper','cobra','eagle','panther','thunder','blade','frost','ember','onyx'];
        const b = ['2019','2020','2021','2022','2023','2024','2025','!','123','@','#','1','01',
          '99','.','_','07','13','666','777','2026'];
        const c = ['','','','','!','!!','1','12','123','$','1234'];
        const x = i * 2654435761 % 4294967296;
        return a[x % a.length] + b[(i >> 3) % b.length] + c[(i >> 7) % c.length];
      }
    },
    dirlist: {
      label: 'common.txt',
      size: 4614 * 9,
      count: 4614,
      line(i) {
        const base = ['admin','login','images','uploads','backup','config','db','test','dev','api',
          'robots.txt','sitemap.xml','server-status','phpinfo.php','wp-admin','wp-login.php','cgi-bin',
          'index.php','index.html','css','js','assets','includes','vendor','tmp','old','new','private',
          'secret','hidden','console','dashboard','panel','admin.php','login.php','setup','install',
          'phpmyadmin','mysql','sql','data','files','download','upload','docs','documentation','README',
          'LICENSE','CHANGELOG','.git','.env','.htaccess','web.config','xmlrpc.php','feed','rss',
          'search','user','users','account','profile','register','logout','signin','signup','graphql',
          'swagger','api/v1','api/v2','status','health','metrics','debug','trace','logs','error'];
        const ext = ['', '/', '.php', '.html', '.txt', '.bak', '.zip', '.old', '.git'];
        const path = base[i % base.length];
        const depth = Math.floor(i / base.length);
        if (depth === 0) return path;
        return path.split('/')[0] + '/' + base[(i * 7 + depth) % base.length] +
          (i % 5 === 0 ? ext[i % ext.length] : '');
      }
    }
  };

  /* ── node helpers ─────────────────────────────────────────── */
  let clock = 0;
  function ts(base) { return new Date(T(base).getTime() + (clock++ * 61000)); }
  function file(content, opts) {
    return Object.assign({
      type: 'file', content: String(content == null ? '' : content),
      mode: 0o644, owner: 'kali', group: 'kali', mtime: ts('2026-11-28T10:14:00')
    }, opts || {});
  }
  function dir(children, opts) {
    return Object.assign({
      type: 'dir', mode: 0o755, owner: 'kali', group: 'kali',
      mtime: ts('2026-11-26T08:02:00'), children: children || {}
    }, opts || {});
  }
  function vfile(id, mode) {
    const v = VIRTUAL[id];
    return { type: 'file', content: null, virtual: id, mode: mode || 0o644, owner: 'root',
      group: 'root', mtime: ts('2026-10-02T11:00:00'), size: v.size };
  }

  /* ── default tree ─────────────────────────────────────────── */
  function buildTree() {
    clock = 0;
    const passwd = [
      'root:x:0:0:root:/root:/usr/bin/zsh',
      'daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin',
      'bin:x:2:2:bin:/bin:/usr/sbin/nologin',
      'sys:x:3:3:sys:/dev:/usr/sbin/nologin',
      'sync:x:4:65534:sync:/bin:/bin/sync',
      'man:x:6:12:man:/var/cache/man:/usr/sbin/nologin',
      'www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin',
      'backup:x:34:34:backup:/var/backups:/usr/sbin/nologin',
      'list:x:38:38:Mailing List Manager:/var/list:/usr/sbin/nologin',
      'irc:x:39:39:ircd:/run/ircd:/usr/sbin/nologin',
      'nobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin',
      '_apt:x:100:65534::/nonexistent:/usr/sbin/nologin',
      'systemd-network:x:998:998:systemd Network Management:/:/usr/sbin/nologin',
      'mysql:x:113:121:MySQL Server,,,:/nonexistent:/bin/false',
      'postgres:x:114:123:PostgreSQL administrator,,,:/var/lib/postgresql:/bin/bash',
      'kali:x:1000:1000:Kali,,,:/home/kali:/usr/bin/zsh',
      'vboxadd:x:999:1::/var/run/vboxadd:/bin/false'
    ].join('\n') + '\n';

    const shadow = [
      'root:$6$k4l1L1nux$Fq2sV9mX1pR8nT4yU6wZ3aB7cD5eG0hJ2kL4mN6oP8qR0sT2uV4wX6yZ8aB0cD2eF4gH6iJ8kL0mN2oP4qR6sT8uV0wX2yZ4aB6cD8eF0gH2:/19512:0:99999:7:::',
      'daemon:*:19512:0:99999:7:::',
      'bin:*:19512:0:99999:7:::',
      'sys:*:19512:0:99999:7:::',
      'sync:*:19512:0:99999:7:::',
      'man:*:19512:0:99999:7:::',
      'www-data:*:19512:0:99999:7:::',
      'backup:*:19512:0:99999:7:::',
      'list:*:19512:0:99999:7:::',
      'irc:*:19512:0:99999:7:::',
      'nobody:*:19512:0:99999:7:::',
      '_apt:*:19512:0:99999:7:::',
      'mysql:!:19512:0:99999:7:::',
      'postgres:!:19512:0:99999:7:::',
      'kali:$6$rounds=656000$Xz9cQ2vB$6oH1yR4tK8pM3nV7bD5fG9jL2sW6xZ0cE4hJ8mP1qT5uY9aB3dF7kL0nR2vX6zC8eG4iM1oQ5sU9wA3:/19512:0:99999:7:::'
    ].join('\n') + '\n';

    const hosts = [
      '127.0.0.1\tlocalhost',
      '127.0.1.1\tkali',
      '',
      '# lab network (virtual, simulated)',
      '10.10.10.1\tgateway.lab',
      '10.10.10.5\tmetasploitable.lab',
      '10.10.10.10\tweb01.lab',
      '10.10.10.15\tdc01.lab',
      '10.10.10.20\tfiles01.lab',
      '10.10.10.31\tdb01.lab',
      '10.10.10.66\tdvwa.lab',
      '',
      '# The following lines are desirable for IPv6 capable hosts',
      '::1     localhost ip6-localhost ip6-loopback',
      'ff02::1 ip6-allnodes',
      'ff02::2 ip6-allrouters'
    ].join('\n') + '\n';

    const authlog = [
      'Dec  4 08:12:01 kali sshd[1421]: Server listening on 0.0.0.0 port 22.',
      'Dec  4 08:12:01 kali sshd[1421]: Server listening on :: port 22.',
      'Dec  4 08:31:44 kali sshd[2033]: Accepted password for kali from 10.10.10.50 port 51514 ssh2',
      'Dec  4 08:31:44 kali sshd[2033]: pam_unix(sshd:session): session opened for user kali(uid=1000) by (uid=0)',
      'Dec  4 09:04:12 kali sudo:     kali : TTY=pts/0 ; PWD=/home/kali ; USER=root ; COMMAND=/usr/bin/nmap -sS 10.10.10.0/24',
      'Dec  4 10:22:37 kali sshd[3180]: Failed password for invalid user admin from 10.10.10.66 port 40881 ssh2',
      'Dec  4 10:22:39 kali sshd[3180]: Failed password for invalid user admin from 10.10.10.66 port 40881 ssh2',
      'Dec  4 10:22:41 kali sshd[3180]: Failed password for invalid user admin from 10.10.10.66 port 40881 ssh2',
      'Dec  4 10:22:41 kali sshd[3180]: error: maximum authentication attempts exceeded for invalid user admin from 10.10.10.66 port 40881 ssh2 [preauth]',
      'Dec  4 11:03:15 kali sshd[3901]: Accepted publickey for kali from 10.10.10.50 port 51822 ssh2: ED25519 SHA256:Qk8xP2mR7vT4nL9cW1sB6zJ3hF5dG0aY'
    ].join('\n') + '\n';

    const accesslog = [
      '10.10.10.42 - - [04/Dec/2026:09:14:22 +0000] "GET /dvwa/login.php HTTP/1.1" 200 1284 "-" "Mozilla/5.0 (X11; Linux x86_64)"',
      '10.10.10.42 - - [04/Dec/2026:09:14:23 +0000] "GET /dvwa/dvwa/css/main.css HTTP/1.1" 304 0 "http://10.10.10.66/dvwa/login.php" "Mozilla/5.0"',
      '10.10.10.42 - - [04/Dec/2026:09:14:41 +0000] "POST /dvwa/login.php HTTP/1.1" 302 0 "http://10.10.10.66/dvwa/login.php" "Mozilla/5.0"',
      '10.10.10.77 - - [04/Dec/2026:09:51:02 +0000] "GET /admin/ HTTP/1.1" 404 495 "-" "sqlmap/1.7.2#stable"',
      '10.10.10.77 - - [04/Dec/2026:09:51:05 +0000] "GET /admin.php?id=1 HTTP/1.1" 500 740 "-" "sqlmap/1.7.2#stable"',
      '10.10.10.77 - - [04/Dec/2026:09:52:19 +0000] "GET /.git/config HTTP/1.1" 403 300 "-" "gobuster/3.6"',
      '10.10.10.42 - - [04/Dec/2026:10:02:11 +0000] "GET /dvwa/vulnerabilities/sqli/?id=1&Submit=Submit HTTP/1.1" 200 1342 "-" "Mozilla/5.0"',
      '10.10.10.42 - - [04/Dec/2026:10:02:38 +0000] "GET /dvwa/hackable/uploads/ HTTP/1.1" 200 942 "-" "Mozilla/5.0"'
    ].join('\n') + '\n';

    return dir({
      bin: dir({}, { owner: 'root', group: 'root' }),
      boot: dir({}, { owner: 'root', group: 'root' }),
      dev: dir({}, { owner: 'root', group: 'root' }),
      etc: dir({
        passwd: file(passwd, { owner: 'root', group: 'root' }),
        shadow: file(shadow, { owner: 'root', group: 'shadow', mode: 0o640, rootOnly: true }),
        group: file('root:x:0:\nkali:x:1000:\nsudo:x:27:kali\nwww-data:x:33:\nmysql:x:121:\n', { owner: 'root', group: 'root' }),
        hostname: file('kali\n', { owner: 'root', group: 'root' }),
        hosts: file(hosts, { owner: 'root', group: 'root' }),
        'resolv.conf': file('nameserver 10.10.10.1\nsearch lab\n', { owner: 'root', group: 'root' }),
        'os-release': file(['PRETTY_NAME="Kali GNU/Linux Rolling"',
          'NAME="Kali GNU/Linux"', 'ID=kali', 'VERSION="2024.4"', 'VERSION_ID="2024.4"',
          'VERSION_CODENAME=kali-rolling', 'ID_LIKE=debian', 'HOME_URL="https://www.kali.org/"',
          'SUPPORT_URL="https://forums.kali.org/"', 'DEBIAN_VERSION="13.1"'].join('\n') + '\n',
          { owner: 'root', group: 'root' }),
        issue: file('Kali GNU/Linux Rolling \\n \\l\n\n', { owner: 'root', group: 'root' }),
        apt: dir({
          'sources.list': file('deb https://http.kali.org/kali kali-rolling main contrib non-free non-free-firmware\n',
            { owner: 'root', group: 'root' })
        }, { owner: 'root', group: 'root' }),
        ssh: dir({
          sshd_config: file(['#\t$OpenBSD: sshd_config,v 1.103 2018/04/09 20:41:22 tj Exp $',
            'Port 22', 'PermitRootLogin prohibit-password', 'PasswordAuthentication yes',
            'X11Forwarding yes', 'PrintMotd yes', 'UsePAM yes', 'Subsystem sftp /usr/lib/openssh/sftp-server'].join('\n') + '\n',
            { owner: 'root', group: 'root' })
        }, { owner: 'root', group: 'root' }),
        samba: dir({
          'smb.conf': file(['[global]', '   workgroup = WORKGROUP', '   server string = %h server',
            '   log file = /var/log/samba/log.%m', '   map to guest = bad user', '   usershare allow guests = yes',
            '', '[homes]', '   comment = Home Directories', '   browseable = no', '   read only = yes',
            '', '[printers]', '   comment = All Printers', '   browseable = no', '   path = /var/spool/samba'].join('\n') + '\n',
            { owner: 'root', group: 'root' })
        }, { owner: 'root', group: 'root' }),
        crontab: file('# /etc/crontab: system-wide crontab\nSHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin\n\n'
          + '17 *\t* * *\troot\tcd / && run-parts --report /etc/cron.hourly\n'
          + '25 6\t* * *\troot\ttest -x /usr/sbin/anacron || run-parts --report /etc/cron.daily\n'
          + '*/5 *\t* * *\troot\t/opt/backup/run-backup.sh\n', { owner: 'root', group: 'root' })
      }, { owner: 'root', group: 'root' }),
      home: dir({
        kali: dir({
          Desktop: dir({
            'kali-tools.txt': file('# Quick reference — installed tooling\n\n'
              + 'information gathering   nmap, masscan, whois, dig, enum4linux, dnsrecon\n'
              + 'web                     gobuster, ffuf, nikto, sqlmap, wpscan, burpsuite\n'
              + 'exploitation           msfconsole, searchsploit\n'
              + 'passwords              hydra, john, hashcat\n'
              + 'wireless               airmon-ng, airodump-ng, aireplay-ng, aircrack-ng\n'
              + 'sniffing               wireshark, tcpdump, responder\n'
              + 'post-exploitation      linpeas.sh, pspy64, netcat, socat\n'),
            'lab-scope.txt': file(['ENGAGEMENT SCOPE — home lab', '============================',
              'In scope:  10.10.10.0/24 (virtual, simulated)', '',
              '10.10.10.5    metasploitable  (deliberately vulnerable VM)',
              '10.10.10.10   web01           (nginx + tomcat)',
              '10.10.10.15   dc01            (AD / SMB lab)',
              '10.10.10.20   files01         (RDP / WinRM)',
              '10.10.10.31   db01            (mysql / postgres)',
              '10.10.10.66   dvwa            (web app practice)', '',
              'Out of scope: everything else. Do not scan public hosts.'].join('\n') + '\n')
          }),
          Documents: dir({
            'targets.txt': file(['# discovered during recon', '10.10.10.1', '10.10.10.5',
              '10.10.10.10', '10.10.10.15', '10.10.10.20', '10.10.10.31', '10.10.10.66'].join('\n') + '\n'),
            'hash.txt': file('admin:5f4dcc3b5aa765d61d8327deb882cf99\nroot:63a9f0ea7bb98050796b649e85481845\n'),
            'engagement-notes.md': file([
              '# Engagement notes — internal lab', '',
              '## 2026-12-04', '- Started full TCP sweep of 10.10.10.0/24',
              '- 10.10.10.5 looks like a Metasploitable build (vsftpd 2.3.4 on 21)', '',
              '## TODO', '- [ ] verify vsftpd backdoor with msfconsole',
              '- [ ] enumerate SMB on dc01', '- [ ] crack the MD5 in hash.txt', '',
              '## Reminder', 'Only attack hosts in lab-scope.txt. Written authorisation is on file.'].join('\n') + '\n'),
            'findings.md': file(['# Findings', '', '| host | port | finding | severity |',
              '|------|------|---------|----------|',
              '| 10.10.10.5 | 21/tcp | vsftpd 2.3.4 — CVE-2011-2523 backdoor | critical |',
              '| 10.10.10.5 | 23/tcp | telnet open, cleartext credentials | high |',
              '| 10.10.10.5 | 6667/tcp | UnrealIRCd 3.2.8.1 — backdoor | critical |',
              '| 10.10.10.66 | 80/tcp | DVWA, SQLi in /vulnerabilities/sqli | high |', ''].join('\n'))
          }),
          Downloads: dir({
            'README.txt': file('Files downloaded from the lab portal land here.\n'),
            'linpeas-readme.txt': file('linPEAS: Linux privilege escalation awesome script.\nRun with: ./linpeas.sh -a\n')
          }),
          tools: dir({
            'linpeas.sh': file('#!/bin/sh\n# linPEAS - Linux Privilege Escalation Awesome Script\n# (trimmed lab copy)\necho "linpeas: starting enumeration"\n', { mode: 0o755 }),
            'pspy64': file('\x7fELF binary — process snooping utility\n', { mode: 0o755 }),
            'notes': dir({})
          }),
          '.zshrc': file(['# If you come from bash you might have to change your $PATH.',
            'export PATH=$HOME/bin:/usr/local/bin:$PATH', '',
            '# Path to your oh-my-zsh installation.', 'export ZSH="$HOME/.oh-my-zsh"',
            'ZSH_THEME="kali"', 'plugins=(git sudo)', 'source $ZSH/oh-my-zsh.sh', ''].join('\n') + '\n'),
          '.zsh_history': file(['ls -la', 'sudo nmap -sS -Pn 10.10.10.0/24',
            'nmap -sV -sC -p- 10.10.10.5 -oN scan-metasploitable.txt', 'cat /etc/hosts',
            'msfconsole -q', 'hydra -l msfadmin -P /usr/share/wordlists/rockyou.txt ssh://10.10.10.5',
            'john --format=raw-md5 hash.txt', 'clear'].join('\n') + '\n'),
          '.bashrc': file('# ~/.bashrc: executed by bash(1) for non-login shells.\nalias ll="ls -alF"\n')
        })
      }, { owner: 'root', group: 'root' }),
      opt: dir({}),
      root: dir({
        'flag.txt': file('flag{root_on_the_lab_box}\n'),
        '.bash_history': file('nmap -sS 10.10.10.0/24\ncat /var/log/auth.log\n')
      }, { owner: 'root', group: 'root', mode: 0o700, rootOnly: true }),
      srv: dir({}),
      tmp: dir({}, { mode: 0o1777, owner: 'root', group: 'root' }),
      var: dir({
        log: dir({
          'auth.log': file(authlog, { owner: 'root', group: 'adm', mode: 0o640 }),
          'syslog': file('Dec  4 08:12:01 kali systemd[1]: Started OpenBSD Secure Shell server.\n'
            + 'Dec  4 08:12:04 kali systemd[1]: Reached target Multi-User System.\n'
            + 'Dec  4 08:31:44 kali systemd-logind[712]: New session 3 of user kali.\n',
            { owner: 'root', group: 'adm', mode: 0o640 }),
          apache2: dir({ 'access.log': file(accesslog, { owner: 'root', group: 'adm' }), 'error.log': file('') },
            { owner: 'root', group: 'root' })
        }, { owner: 'root', group: 'root' }),
        www: dir({ html: dir({ 'index.html': file('<h1>It works!</h1>\n') }) })
      }, { owner: 'root', group: 'root' }),
      usr: dir({
        share: dir({
          wordlists: dir({
            dirb: dir({
              'common.txt': vfile('dirlist'),
              'big.txt': vfile('dirlist'),
              'small.txt': file(['admin', 'login', 'images', 'uploads', 'backup', 'config', 'db',
                'test', 'dev', 'api', 'robots.txt', 'phpinfo.php', 'cgi-bin', 'index.php'].join('\n') + '\n',
                { owner: 'root', group: 'root' })
            }, { owner: 'root', group: 'root' }),
            'rockyou.txt': vfile('rockyou'),
            'rockyou.txt.gz': file('\x1f\x8b\x08\x00binary gzip data', { size: 5119870 }),
            'usernames.txt': file(['admin', 'administrator', 'root', 'user', 'test', 'guest', 'info',
              'support', 'msfadmin', 'postgres', 'mysql', 'oracle', 'tomcat', 'manager', 'webadmin',
              'jsmith', 'awilliams', 'mchen', 'rkumar', 'svc_backup', 'dvwa', 'administrator', 'www-data',
              'ftp', 'ubuntu', 'vagrant', 'jenkins', 'git', 'deploy'].join('\n') + '\n'),
            'top-passwords.txt': file(['123456', 'password', '12345678', 'qwerty', '123456789',
              '12345', '1234', '111111', '1234567', 'dragon', '123123', 'baseball', 'abc123',
              'football', 'monkey', 'letmein', 'shadow', 'master', '666666', 'qwertyuiop',
              '123321', 'mustang', '1234567890', 'michael', '654321', 'superman', '1qaz2wsx',
              '7777777', '121212', '000000', 'qazwsx', '123qwe', 'killer', 'trustno1', 'jordan',
              'jennifer', 'zxcvbnm', 'asdfgh', 'hunter', 'buster', 'soccer', 'harley', 'batman',
              'andrew', 'tigger', 'sunshine', 'iloveyou', '2000', 'charlie', 'robert', 'thomas',
              'hockey', 'ranger', 'daniel', 'starwars', 'klaster', '112233', 'george', 'computer',
              'michelle', 'jessica', 'pepper', '1111', 'zxcvbn', '555555', '11111111', '131313',
              'freedom', '777777', 'pass', 'maggie', '159753', 'aaaaaa', 'ginger', 'princess',
              'joshua', 'cheese', 'amanda', 'summer', 'love', 'ashley', 'nicole', 'chelsea',
              'biteme', 'matthew', 'access', 'yankees', '987654321', 'dallas', 'austin', 'thunder',
              'taylor', 'matrix', 'toor', 'kali', 'msfadmin'].join('\n') + '\n')
          }, { owner: 'root', group: 'root' }),
          seclists: dir({
            Discovery: dir({
              'Web-Content': dir({
                'common.txt': vfile('dirlist', 0o644)
              })
            })
          }, { owner: 'root', group: 'root' }),
          nmap: dir({
            scripts: dir({
              'http-title.nse': file('-- http-title.nse\n-- grabs the <title> of a web page\n')
            })
          }, { owner: 'root', group: 'root' }),
          'metasploit-framework': dir({
            modules: dir({})
          }, { owner: 'root', group: 'root' })
        }, { owner: 'root', group: 'root' }),
        bin: dir({}, { owner: 'root', group: 'root' }),
        local: dir({})
      }, { owner: 'root', group: 'root' }),
      proc: dir({}, { owner: 'root', group: 'root' }),
      sys: dir({}, { owner: 'root', group: 'root' }),
      run: dir({}, { owner: 'root', group: 'root' }),
      media: dir({}), mnt: dir({})
    }, { owner: 'root', group: 'root', mtime: ts('2026-11-01T00:00:00') });
  }

  /* ── state ────────────────────────────────────────────────── */
  const S = { tree: null, listeners: [] };
  let saveTimer = null;

  function serialize(node) {
    if (node.type === 'file') {
      if (node.virtual) return { t: 'f', v: node.virtual, m: node.mode, o: node.owner, mt: +node.mtime };
      return { t: 'f', c: node.content, m: node.mode, o: node.owner, mt: +node.mtime };
    }
    const ch = {};
    for (const k in node.children) ch[k] = serialize(node.children[k]);
    return { t: 'd', m: node.mode, o: node.owner, mt: +node.mtime, c: ch };
  }
  function deserialize(o) {
    if (o.t === 'f') {
      const base = o.v
        ? { type: 'file', content: null, virtual: o.v, size: VIRTUAL[o.v] ? VIRTUAL[o.v].size : 0 }
        : { type: 'file', content: o.c, size: o.c.length };
      return Object.assign(base, { mode: o.m, owner: o.o, group: 'kali', mtime: new Date(o.mt) });
    }
    const ch = {};
    for (const k in (o.c || {})) ch[k] = deserialize(o.c[k]);
    return { type: 'dir', mode: o.m, owner: o.o, group: 'kali', mtime: new Date(o.mt), children: ch };
  }
  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.v === 1 && parsed.tree) return deserialize(parsed.tree);
      }
    } catch (e) { /* corrupt store → rebuild */ }
    return buildTree();
  }
  S.tree = load();

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, tree: serialize(S.tree) })); }
      catch (e) { /* quota — keep working in memory */ }
    }, 300);
  }
  function emit(path) {
    S.listeners.forEach((fn) => { try { fn(path); } catch (e) {} });
  }

  /* ── path utils ───────────────────────────────────────────── */
  function normalize(p) {
    if (!p) return '';
    const abs = p.startsWith('~') ? HOME + p.slice(1) : p;
    const startAbs = abs.startsWith('/');
    const out = [];
    abs.split('/').forEach((seg) => {
      if (!seg || seg === '.') return;
      if (seg === '..') { out.pop(); return; }
      out.push(seg);
    });
    return (startAbs || abs.startsWith('~') ? '/' : '') + out.join('/');
  }
  function abspath(p, cwd) {
    if (!p) return cwd || HOME;
    if (p === '~' || p.startsWith('~/')) return normalize(HOME + p.slice(1));
    if (p.startsWith('/')) return normalize(p);
    return normalize((cwd || HOME) + '/' + p);
  }
  function resolve(p, cwd) {
    const full = abspath(p, cwd);
    if (full === '/') return S.tree;
    let node = S.tree;
    for (const seg of full.split('/').filter(Boolean)) {
      if (!node || node.type !== 'dir') return null;
      node = node.children[seg];
      if (!node) return null;
    }
    return node || null;
  }
  function parentPath(p) {
    const parts = p.split('/').filter(Boolean);
    parts.pop();
    return '/' + parts.join('/');
  }
  function basename(p) {
    const parts = p.split('/').filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '/';
  }

  /* ── mutations ────────────────────────────────────────────── */
  function writeFile(path, content, cwd) {
    const full = abspath(path, cwd);
    const par = resolve(parentPath(full), '/');
    const name = basename(full);
    if (!par || par.type !== 'dir') return { ok: false, err: 'No such file or directory' };
    const existing = par.children[name];
    if (existing && existing.type === 'dir') return { ok: false, err: 'Is a directory' };
    if (existing) { existing.content = content; existing.mtime = new Date(); existing.virtual = null; }
    else par.children[name] = file(content, { mtime: new Date() });
    par.mtime = new Date();
    save(); emit(full);
    return { ok: true, path: full };
  }
  function mkdir(path, cwd) {
    const full = abspath(path, cwd);
    const par = resolve(parentPath(full), '/');
    const name = basename(full);
    if (!par || par.type !== 'dir') return { ok: false, err: 'No such file or directory' };
    if (par.children[name]) return { ok: false, err: 'File exists' };
    par.children[name] = dir({}, { mtime: new Date() });
    save(); emit(full);
    return { ok: true, path: full };
  }
  function mkdirp(path, cwd) {
    const full = abspath(path, cwd);
    const parts = full.split('/').filter(Boolean);
    let node = S.tree;
    for (const seg of parts) {
      if (!node.children[seg]) node.children[seg] = dir({}, { mtime: new Date() });
      node = node.children[seg];
      if (node.type !== 'dir') return { ok: false, err: 'Not a directory' };
    }
    save(); emit(full);
    return { ok: true, path: full };
  }
  function remove(path, cwd, recursive) {
    const full = abspath(path, cwd);
    if (full === '/') return { ok: false, err: 'cannot remove root' };
    const par = resolve(parentPath(full), '/');
    const name = basename(full);
    if (!par || !par.children[name]) return { ok: false, err: 'No such file or directory' };
    if (par.children[name].type === 'dir') {
      if (!recursive && Object.keys(par.children[name].children).length) return { ok: false, err: 'Directory not empty' };
      if (!recursive) return { ok: false, err: 'Is a directory' };
    }
    delete par.children[name];
    save(); emit(full);
    return { ok: true, path: full };
  }
  function copy(from, to, cwd) {
    const src = resolve(from, cwd);
    if (!src) return { ok: false, err: 'No such file or directory' };
    let target = abspath(to, cwd);
    const tNode = resolve(target, '/');
    if (tNode && tNode.type === 'dir') target = normalize(target + '/' + basename(abspath(from, cwd)));
    if (src.type === 'dir') return { ok: false, err: 'omitting directory' };
    return writeFile(target, src.content || '');
  }
  function rename(from, to, cwd) {
    const src = resolve(from, cwd);
    if (!src) return { ok: false, err: 'No such file or directory' };
    const fromFull = abspath(from, cwd), toFull = abspath(to, cwd);
    const par = resolve(parentPath(fromFull), '/');
    const name = basename(fromFull);
    const newPar = resolve(parentPath(toFull), '/');
    const newName = basename(toFull);
    if (!newPar) return { ok: false, err: 'No such file or directory' };
    if (newPar.children[newName]) return { ok: false, err: 'File exists' };
    newPar.children[newName] = src;
    delete par.children[name];
    save(); emit(toFull);
    return { ok: true };
  }

  /* ── reads ────────────────────────────────────────────────── */
  function list(path, cwd) {
    const node = resolve(path, cwd);
    if (!node) return null;
    if (node.type === 'file') {
      return [{ name: basename(abspath(path, cwd)), node }];
    }
    return Object.keys(node.children).sort((a, b) => {
      const A = node.children[a], B = node.children[b];
      if (A.type !== B.type) return A.type === 'dir' ? -1 : 1;
      return a.localeCompare(b);
    }).map((name) => ({ name, node: node.children[name] }));
  }

  function virtualCount(node) {
    const v = node && node.virtual && VIRTUAL[node.virtual];
    return v ? v.count : 0;
  }
  function virtualLine(node, i) {
    const v = node && node.virtual && VIRTUAL[node.virtual];
    return v ? v.line(i) : '';
  }

  function read(path, cwd) {
    const node = resolve(path, cwd);
    if (!node) return { ok: false, err: 'No such file or directory' };
    if (node.type === 'dir') return { ok: false, err: 'Is a directory', node };
    if (node.rootOnly && !S.userIsRoot) return { ok: false, err: 'Permission denied', node };
    if (node.virtual) return { ok: true, node, virtual: true, content: '' };
    return { ok: true, node, content: node.content };
  }

  function size(node) {
    if (!node) return 0;
    if (node.type === 'dir') return 4096;
    if (node.virtual) return node.size || 0;
    return (node.content || '').length;
  }

  function home() { return HOME; }

  K.store = { get: storeGet, set: storeSet, del: storeDel };
  K.FS = {
    HOME, VIRTUAL,
    get tree() { return S.tree; },
    get root() { return S.userIsRoot === true; },
    setRoot(v) { S.userIsRoot = !!v; },
    resolve, abspath, normalize, parentPath, basename,
    read, write: writeFile, mkdir, mkdirp, rm: remove, cp: copy, mv: rename,
    list, size, virtualCount, virtualLine, home,
    exists(p, cwd) { return !!resolve(p, cwd); },
    isDir(p, cwd) { const n = resolve(p, cwd); return !!n && n.type === 'dir'; },
    onChange(fn) { S.listeners.push(fn); return () => { S.listeners = S.listeners.filter((x) => x !== fn); }; },
    save, reset() { storeDel(LS_KEY); S.tree = buildTree(); emit('/'); }
  };
})(window.Kali);
