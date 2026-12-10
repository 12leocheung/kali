/* ═══════════════════════════════════════════════════════════════
   terminal.js — command dispatch, aliases, help and man pages
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const C = K.Term.C, reg = K.Term.register;

  const ALIASES = {
    ll: 'ls -la', la: 'ls -A', l: 'ls -CF', dir: 'ls', cls: 'clear',
    md: 'mkdir', '..': 'cd ..', grep: 'grep'
  };

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return d[m][n];
  }
  function suggest(cmd) {
    let best = null, score = 99;
    Object.keys(K.Term.commands).forEach((n) => {
      const s = levenshtein(cmd, n);
      if (s < score) { score = s; best = n; }
    });
    return score <= 2 ? best : null;
  }

  /* ── central dispatch ─────────────────────────────────────── */
  K.Term.dispatch = async function (t, line) {
    const trimmed = String(line).trim();
    if (!trimmed) return;
    if (t.mode === 'msf') return K.MSF.run(t, trimmed);
    if (t.mode === 'remote') return K.Shell.run(t, trimmed);
    if (t.mode === 'meterpreter') return K.Meterpreter.run(t, trimmed);
    if (t.mode === 'smb') return K.SMB.run(t, trimmed);
    let argv = K.Term.tokenize(trimmed);
    if (ALIASES[argv[0]] && argv[0] !== 'grep') {
      argv = K.Term.tokenize(ALIASES[argv[0]]).concat(argv.slice(1));
    }
    await K.Term.execArgv(t, argv);
  };

  K.Term.execArgv = async function (t, argv) {
    if (!argv.length) return;
    const cmd = argv[0];
    const fn = K.Term.commands[cmd];
    if (!fn) {
      t.writeln('zsh: command not found: ' + cmd);
      const s = suggest(cmd);
      if (s) t.writeln(C.dim + 'did you mean: ' + s + '?' + C.reset);
      return;
    }
    await fn(t, argv.slice(1));
  };

  /* ── help ─────────────────────────────────────────────────── */
  reg('help', async (t) => {
    const row = (k, v) => '  ' + C.bcyan + k.padEnd(20) + C.reset + v;
    t.writeln('');
    t.writeln(C.bold + 'Kali GNU/Linux 2024.4 — virtual training shell' + C.reset);
    t.writeln('');
    t.writeln(row('help', 'this overview') + '\n' + row('man <tool>', 'manual page for a tool'));
    t.writeln(row('ls ~/Desktop', 'engagement scope and tool cheat-sheet'));
    t.writeln(row('cat ~/Documents/hash.txt', 'a hash to practise cracking'));
    t.writeln('');
    t.writeln(C.bold + '  Reconnaissance' + C.reset);
    t.writeln('  nmap · masscan · whois · dig · host · traceroute · whatweb');
    t.writeln(C.bold + '  Web' + C.reset);
    t.writeln('  gobuster · dirb · ffuf · nikto · sqlmap · wpscan');
    t.writeln(C.bold + '  Exploitation' + C.reset);
    t.writeln('  msfconsole · searchsploit · nc');
    t.writeln(C.bold + '  Credentials' + C.reset);
    t.writeln('  hydra · john · hashcat');
    t.writeln(C.bold + '  SMB / Active Directory' + C.reset);
    t.writeln('  enum4linux · smbclient · responder');
    t.writeln(C.bold + '  Wireless' + C.reset);
    t.writeln('  airmon-ng · airodump-ng · aireplay-ng · aircrack-ng');
    t.writeln(C.bold + '  Sniffing' + C.reset);
    t.writeln('  tcpdump · wireshark');
    t.writeln(C.bold + '  System' + C.reset);
    t.writeln('  ps · top · df · free · ip · ss · apt · sudo · systemctl · firefox');
    t.writeln('');
    t.writeln(C.yellow + '  Lab network 10.10.10.0/24 is fully simulated — no real packets leave' + C.reset);
    t.writeln(C.yellow + '  this browser tab. Only ever test systems you are authorised to test.' + C.reset);
    t.writeln('');
    t.writeln(C.dim + '  9 guided missions live in the "Lab Guide" app on the dock.' + C.reset);
    t.writeln('');
  });

  /* ── man pages ────────────────────────────────────────────── */
  const MAN = {
    nmap: {
      name: 'nmap - Network exploration tool and security / port scanner',
      syn: 'nmap [Scan Type...] [Options] {target specification}',
      desc: 'Nmap ("Network Mapper") is an open source utility for network exploration or security auditing. It supports ping scanning, port scanning, version detection and OS fingerprinting.',
      opts: [
        ['-sn', 'Ping scan — host discovery only, no port scan'],
        ['-sS', 'TCP SYN scan (stealth, requires root)'],
        ['-sT', 'TCP connect scan (no root needed)'],
        ['-sU', 'UDP scan'],
        ['-sV', 'Probe open ports for service and version info'],
        ['-sC', 'Run the default NSE script set'],
        ['-O', 'Enable OS detection'],
        ['-A', 'Aggressive: -sV -sC -O combined'],
        ['-p <spec>', 'Ports to scan (22,80 or 1-1000 or -)'],
        ['-Pn', 'Skip host discovery, treat host as up'],
        ['-oN <file>', 'Save normal output to a file'],
        ['-T<0-5>', 'Timing template (T4 = aggressive)']
      ]
    },
    firefox: {
      name: 'firefox - Mozilla Firefox web browser',
      syn: 'firefox [options] [url]',
      desc: 'Firefox ESR, the browser shipped with Kali. In this lab it opens the tabbed browser window: URLs resolve against the simulated 10.10.10.0/24 network, the *.lab.local intranet and a couple of mirrored public sites.',
      opts: [
        ['<url>', 'Open an address, or search the simulated web'],
        ['-new-tab <url>', 'Open the URL in a new tab'],
        ['--version', 'Print the version and exit']
      ]
    },
    msfconsole: {
      name: 'msfconsole - the Metasploit Framework console',
      syn: 'msfconsole [-q]',
      desc: 'Interactive console for the Metasploit Framework: search modules, set options, exploit targets and manage sessions.',
      opts: [
        ['search <term>', 'Search exploit and auxiliary modules'],
        ['use <module>', 'Select a module'],
        ['show options', 'Display the module options'],
        ['set RHOSTS <ip>', 'Set the target address'],
        ['check', 'Test whether the target looks vulnerable'],
        ['run', 'Launch the module'],
        ['sessions -l', 'List opened sessions'],
        ['sessions -i <id>', 'Interact with a session']
      ]
    },
    hydra: {
      name: 'hydra - network login cracker',
      syn: 'hydra [-l LOGIN|-L FILE] [-p PASS|-P FILE] [-t TASKS] protocol://target',
      desc: 'Hydra is a parallelised login cracker supporting SSH, FTP, Telnet, HTTP, SMB and more.',
      opts: [
        ['-l <user>', 'Single login name'], ['-L <file>', 'Login list'],
        ['-p <pass>', 'Single password'], ['-P <file>', 'Password list'],
        ['-t <n>', 'Tasks to run in parallel (default 16)'],
        ['-s <port>', 'Non-default port'], ['-V', 'Show every attempt']
      ]
    },
    john: {
      name: 'john - John the Ripper password cracker',
      syn: 'john [options] <password file>',
      desc: 'Fast password cracker supporting hundreds of hash formats, wordlist and incremental modes.',
      opts: [
        ['--wordlist=<f>', 'Use a wordlist'], ['--format=<f>', 'Hash format, e.g. raw-md5'],
        ['--show', 'Show cracked passwords'], ['--rules', 'Apply mangling rules'],
        ['--incremental', 'Brute-force mode']
      ]
    },
    hashcat: {
      name: 'hashcat - advanced GPU password recovery',
      syn: 'hashcat -m <mode> -a <attack> <hashfile> <wordlist>',
      desc: 'World\'s fastest password cracker, GPU accelerated. Mode 0 is raw MD5, mode 1000 NTLM.',
      opts: [
        ['-m 0', 'Raw MD5'], ['-m 1000', 'NTLM'],
        ['-a 0', 'Straight dictionary attack'],
        ['-a 3', 'Brute-force / mask attack']
      ]
    },
    sqlmap: {
      name: 'sqlmap - automatic SQL injection and database takeover tool',
      syn: 'sqlmap -u <url> [options]',
      desc: 'Detects and exploits SQL injection flaws, then enumerates and dumps database contents.',
      opts: [
        ['-u <url>', 'Target URL including parameters'],
        ['--batch', 'Never ask, use defaults'],
        ['--dbs', 'Enumerate databases'],
        ['--tables', 'Enumerate tables'],
        ['--dump', 'Dump table entries'],
        ['--level=5 --risk=3', 'Maximum test coverage']
      ]
    },
    gobuster: {
      name: 'gobuster - URI/DNS brute-force tool',
      syn: 'gobuster dir -u <url> -w <wordlist>',
      desc: 'Enumerates directories, files, virtual hosts and DNS subdomains using a wordlist.',
      opts: [
        ['dir', 'Directory/file enumeration mode'],
        ['-u <url>', 'Target URL'], ['-w <list>', 'Wordlist path'],
        ['-x <ext>', 'Extensions to search (php,html)'],
        ['-t <n>', 'Threads']
      ]
    },
    ssh: {
      name: 'ssh - OpenSSH remote login client',
      syn: 'ssh [user@]hostname',
      desc: 'Logs into a remote machine and executes commands. In this lab use the credentials from your scans.',
      opts: [['-p <port>', 'Port'], ['-i <key>', 'Identity file'], ['-v', 'Verbose output']]
    },
    tcpdump: {
      name: 'tcpdump - dump traffic on a network',
      syn: 'tcpdump [-i interface] [-c count] [expression]',
      desc: 'Captures and prints packets seen on an interface. Requires root.',
      opts: [['-i <if>', 'Interface (lab0)'], ['-c <n>', 'Stop after n packets'], ['-n', 'No DNS resolution'], ['-w <file>', 'Write a pcap file']]
    },
    nc: {
      name: 'nc - arbitrary TCP and UDP connections and listens',
      syn: 'nc [-lvnp] host port',
      desc: 'The "netcat" swiss-army knife: banner grabbing, file transfer, bind/reverse shells.',
      opts: [['-l', 'Listen mode'], ['-v', 'Verbose'], ['-n', 'No DNS'], ['-p <port>', 'Local port'], ['-e <cmd>', 'Execute a program (no longer supported by default)']]
    },
    aircrack: {
      name: 'aircrack-ng - 802.11 WEP/WPA-PSK key cracking',
      syn: 'aircrack-ng -w <wordlist> <capture.cap>',
      desc: 'Cracks WEP and WPA/WPA2-PSK keys from captured packets.',
      opts: [['-w <list>', 'Wordlist for WPA-PSK'], ['-b <bssid>', 'Target access point'], ['-e <essid>', 'Target network name']]
    },
    enum4linux: {
      name: 'enum4linux - Windows/Samba enumeration',
      syn: 'enum4linux [options] <ip>',
      desc: 'Enumerates users, shares, groups and password policy from SMB/RPC services.',
      opts: [['-a', 'Do all simple enumeration'], ['-U', 'Users'], ['-S', 'Shares'], ['-G', 'Groups']]
    },
    nikto: {
      name: 'nikto - web server scanner',
      syn: 'nikto -h <host>',
      desc: 'Scans web servers for dangerous files, outdated software and configuration problems.',
      opts: [['-h <host>', 'Target host or URL'], ['-p <port>', 'Port'], ['-C all', 'Check all CGI directories']]
    },
    sudo: {
      name: 'sudo - execute a command as another user',
      syn: 'sudo [-l] command',
      desc: 'Runs a command with the privileges of root. In this lab the kali password is "kali".',
      opts: [['-l', 'List the commands you may run'], ['-i', 'Start a login shell as root'], ['-u <user>', 'Run as a specific user']]
    }
  };

  reg('man', async (t, argv) => {
    const name = (argv[0] || '').toLowerCase();
    if (!name) { t.writeln('What manual page do you want?\nFor example, try \'man nmap\'.'); return; }
    const m = MAN[name] || MAN[name.replace(/[-/].*$/, '')];
    if (!m) {
      const exists = !!K.Term.commands[name];
      t.writeln(exists ? 'No manual entry for ' + name : 'No manual entry for ' + name + '\nSee \'man 7 undocumented\' for help when manual pages are not available.');
      return;
    }
    t.writeln('');
    t.writeln(C.bold + 'NAME' + C.reset);
    t.writeln('       ' + m.name);
    t.writeln('');
    t.writeln(C.bold + 'SYNOPSIS' + C.reset);
    t.writeln('       ' + m.syn);
    t.writeln('');
    t.writeln(C.bold + 'DESCRIPTION' + C.reset);
    t.writeln('       ' + m.desc);
    t.writeln('');
    t.writeln(C.bold + 'OPTIONS' + C.reset);
    m.opts.forEach((o) => t.writeln('       ' + C.byellow + o[0].padEnd(22) + C.reset + o[1]));
    t.writeln('');
    t.writeln(C.bold + 'SEE ALSO' + C.reset);
    t.writeln('       help(1), ' + Object.keys(MAN).slice(0, 6).join('(1), ') + '(1)');
    t.writeln('');
  });
  reg('apropos', async (t) => t.writeln('nmap (1)             - Network exploration tool and security / port scanner\nhydra (1)            - network login cracker\nsqlmap (1)           - automatic SQL injection tool'));
})(window.Kali);
