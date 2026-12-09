/* ═══════════════════════════════════════════════════════════════
   cmd-msf.js — msfconsole simulation with modules & sessions
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const C = K.Term.C, reg = K.Term.register, LAB = K.LAB;

  function banner(t) {
    t.writeln('');
    t.writeln(C.bold + '       =[ metasploit v6.4.23-dev                          ]' + C.reset);
    t.writeln('+ -- --=[ 2456 exploits - 1237 auxiliary - 423 post       ]');
    t.writeln('+ -- --=[ 1466 payloads - 47 encoders - 11 nops           ]');
    t.writeln('+ -- --=[ 9 evasion                                       ]');
    t.writeln('');
    t.writeln('Metasploit Documentation: https://docs.metasploit.com/');
    t.writeln('');
    t.writeln(C.dim + 'tip: use exploit/unix/ftp/vsftpd_234_backdoor against 10.10.10.5' + C.reset);
    t.writeln('');
  }

  function defaultOpts(mod) {
    const o = { RHOSTS: '', LHOST: LAB.LOCAL_IP, LPORT: '4444', VERBOSE: 'false' };
    if (mod && mod.defaults) Object.assign(o, mod.defaults);
    if (mod && mod.name.includes('vsftpd')) o.RPORT = '21';
    if (mod && mod.name.includes('unreal')) o.RPORT = '6667';
    if (mod && mod.name.includes('samba')) o.RPORT = '445';
    if (mod && mod.name.includes('mod_cgi')) o.RPORT = '80';
    if (mod && mod.name.includes('eternalblue')) { o.RPORT = '445'; o.LHOST = LAB.LOCAL_IP; o.LPORT = '4444'; }
    if (mod && mod.name.includes('tomcat')) {
      o.RPORT = '8080'; o.HttpUsername = 'tomcat'; o.HttpPassword = 'tomcat'; o.PATH = '/manager/text';
    }
    return o;
  }

  function printTable(t, headers, rows, widths) {
    t.writeln(C.bold + '   ' + headers.map((h, i) => h.padEnd(widths[i])).join('') + C.reset);
    t.writeln('   ' + headers.map((h, i) => '-'.repeat(Math.min(widths[i] - 2, h.length)).padEnd(widths[i])).join(''));
    rows.forEach((r) => t.writeln('   ' + r.map((c, i) => String(c).padEnd(widths[i])).join('')));
  }

  function sessionList(t) {
    const ss = t.msf.sessions;
    t.writeln('');
    t.writeln('Active sessions');
    t.writeln('===============');
    t.writeln('');
    if (!ss.length) { t.writeln(C.dim + 'No active sessions.' + C.reset); return; }
    t.writeln('  Id  Name  Type                     Information              Connection');
    t.writeln('  --  ----  ----                     -----------              ----------');
    ss.forEach((s) => t.writeln('  ' + String(s.id).padEnd(4) + String(s.name || '').padEnd(6) +
      s.type.padEnd(25) + (s.user + ' @ ' + s.hostname).padEnd(25) + s.conn));
  }

  async function executeModule(t) {
    const st = t.msf;
    const mod = LAB.MODULES.find((m) => m.name === st.module);
    const target = (st.opts.RHOSTS || st.opts.RHOST || '').split(',')[0].trim();
    t.writeln('[*] ' + (mod ? mod.name.split('/').slice(-1)[0] : 'exploit') + ' started');
    if (!target) {
      t.writeln(C.red + '[-] Msf::OptionValidateError One or more options failed to validate: RHOSTS.' + C.reset);
      return;
    }
    const host = LAB.hostByIp(target) || LAB.HOSTS.find((h) => h.name === target || h.name.split('.')[0] === target);
    await t.sleep(420);
    if (t.aborted) return;
    if (!host) {
      t.writeln('[*] ' + target + ' - Connecting to target...');
      await t.sleep(500);
      t.writeln(C.red + '[-] Exploit aborted due to failure: unreachable - Unable to connect to ' + target + C.reset);
      return;
    }
    const port = Number(st.opts.RPORT || (mod && mod.defaults && mod.defaults.RPORT) || 0);
    const openPort = host.ports.find((p) => p.n === port && p.state === 'open');

    if (mod && mod.aux) {
      t.writeln('[*] ' + target + ':' + (port || 22) + ' - Scanned 1 of 1 hosts (100% complete)');
      if (mod.name.includes('ssh_login')) {
        const u = st.opts.USERNAME, p = st.opts.PASSWORD;
        const c = host.creds && host.creds.ssh;
        if (c && (!u || u === c.user) && (!p || p === c.pass)) {
          t.writeln(C.green + '[+] ' + target + ':' + (port || 22) + ' - Login Successful: ' + c.user + ':' + c.pass + C.reset);
          t.writeln('[*] Auxiliary module execution completed');
          LAB.record('creds', host.ip + ':ssh', c.user + ':' + c.pass);
        } else {
          t.writeln('[-] ' + target + ':' + (port || 22) + ' - Login failed: \'' + (u || 'root') + '\':\'' + (p || '') + '\'');
          t.writeln('[*] Auxiliary module execution completed');
        }
        return;
      }
      if (mod.name.includes('smb_version')) {
        t.writeln(C.green + '[+] ' + target + ':445 - Host is running ' + (host.kind === 'windows' ? 'Windows Server 2019 x64' : 'Samba 3.0.20-Debian') + C.reset);
        t.writeln('[*] Auxiliary module execution completed');
        return;
      }
      t.writeln(C.green + '[+] ' + target + ' - Enumerated successfully' + C.reset);
      t.writeln('[*] Auxiliary module execution completed');
      return;
    }

    if (!openPort) {
      t.writeln('[-] ' + target + ':' + (port || '?') + ' - Exploit aborted due to failure: unreachable - The target service is not running');
      return;
    }
    if (mod && mod.name.includes('eternalblue') && host.vulns && host.vulns.some((v) => v.id === 'MS17-010' && v.patched)) {
      await t.sleep(420);
      t.writeln('[*] ' + target + ':445 - Connecting to target for exploitation.');
      await t.sleep(380);
      t.writeln('[-] ' + target + ':445 - The target is not vulnerable to MS17-010 (patched).');
      return;
    }
    if (mod && mod.name.includes('vsftpd')) {
      const v = host.ports.find((p) => p.n === 21).ver;
      if (!String(v).includes('2.3.4')) { t.writeln('[-] Exploit failed: The target does not appear to be vulnerable'); return; }
      t.writeln('[*] ' + target + ':21 - Banner: 220 (vsFTPd 2.3.4)');
      await t.sleep(360);
      t.writeln('[*] ' + target + ':21 - USER: 330 Please specify the password.');
      await t.sleep(320);
      t.writeln(C.green + '[+] ' + target + ':21 - Backdoor service has been spawned, handling...' + C.reset);
      t.writeln(C.green + '[+] ' + target + ':21 - UID: root' + C.reset);
      t.writeln('[*] Found shell.');
    } else if (mod && mod.name.includes('unreal')) {
      t.writeln('[*] ' + target + ':6667 - Connecting to the backdoor...');
      await t.sleep(420);
      t.writeln(C.green + '[+] ' + target + ':6667 - Backdoor packet sent, awaiting shell' + C.reset);
    } else if (mod && mod.name.includes('tomcat')) {
      if (st.opts.HttpUsername !== 'tomcat' || st.opts.HttpPassword !== 'tomcat') {
        t.writeln('[-] ' + target + ':8080 - Login failed: tomcat manager rejected credentials');
        return;
      }
      t.writeln('[*] ' + target + ':8080 - Uploading payload...');
      await t.sleep(420);
      t.writeln(C.green + '[+] ' + target + ':8080 - Deployed application at /lab' + C.reset);
    } else if (mod && mod.name.includes('samba')) {
      t.writeln('[*] ' + target + ':445 - Connecting to ' + target + ':445');
      await t.sleep(400);
      t.writeln(C.green + '[+] ' + target + ':445 - Sending usermap_script payload' + C.reset);
    } else {
      await t.sleep(460);
      t.writeln(C.green + '[+] ' + target + ' - Session created' + C.reset);
    }
    if (t.aborted) return;
    await t.sleep(400);
    const id = t.msf.nextId++;
    const shellUser = (mod && mod.shellAs) || 'root';
    const session = {
      id, type: mod && mod.session ? 'shell ' + (host.kind === 'windows' ? 'x64/windows' : 'cmd/unix') + ' (' + shellUser + ')' : 'shell',
      user: shellUser, hostname: host.name.split('.')[0], ip: host.ip,
      conn: LAB.LOCAL_IP + ':4444 -> ' + host.ip + ':' + (port === 445 ? '4444' : '6200') + ' (' + host.ip + ')',
      module: mod ? mod.name : '', payload: mod && mod.payload ? mod.payload : 'cmd/unix/interact'
    };
    t.msf.sessions.push(session);
    t.writeln(C.green + '[*] Command shell session ' + id + ' opened (' + LAB.LOCAL_IP + ':4444 -> ' + host.ip + ':' +
      (port === 445 ? '4444' : '6200') + ') at ' + new Date().toUTCString() + C.reset);
    LAB.record('sessions', host.ip, true);
    if (K.notify) K.notify('Metasploit session ' + id + ' opened', host.name + ' as ' + shellUser, 'ok');
  }

  K.MSF = {
    async run(t, line) {
      const argv = K.Term.tokenize(line);
      const cmd = (argv[0] || '').toLowerCase();
      const a = argv.slice(1);
      const st = t.msf;
      const mod = () => LAB.MODULES.find((m) => m.name === st.module);

      if (cmd === 'help' || cmd === '?') {
        t.writeln('');
        t.writeln('Core Commands\n=============');
        t.writeln('    Command       Description');
        t.writeln('    -------       -----------');
        t.writeln('    back          Move back from the current context');
        t.writeln('    check         Check if the target is vulnerable');
        t.writeln('    db_nmap       Run nmap and store results');
        t.writeln('    exit          Exit the console');
        t.writeln('    info          Display information about a module');
        t.writeln('    run           Run the current module');
        t.writeln('    search        Search module names and descriptions');
        t.writeln('    sessions      Dump session listings and display information');
        t.writeln('    set           Set a variable');
        t.writeln('    show          Display modules and options');
        t.writeln('    use           Select a module');
        t.writeln('');
        return;
      }
      if (cmd === 'exit' || cmd === 'quit') {
        t.writeln(C.dim + '[*] You have exited the Metasploit Framework console' + C.reset);
        t.mode = 'local'; t.msf = null;
        return;
      }
      if (cmd === 'banner') { banner(t); return; }
      if (cmd === 'clear') { t.clear(); return; }
      if (cmd === 'search') {
        const term = a.join(' ').toLowerCase();
        t._lastSearch = term;
        const hits = LAB.MODULES.filter((m) => (m.name + ' ' + m.desc).toLowerCase().includes(term));
        t.writeln('');
        t.writeln('Matching Modules');
        t.writeln('================');
        t.writeln('');
        if (!hits.length) { t.writeln('No results for "' + term + '"'); return; }
        printTable(t, ['#', 'Name', 'Disclosure Date', 'Rank', 'Check', 'Description'],
          hits.map((m, i) => [i, m.name, '2011-07-03', m.rank, m.aux ? 'No' : 'Yes', m.desc]),
          [4, 50, 17, 11, 7, 50]);
        t.writeln('');
        return;
      }
      if (cmd === 'use') {
        const arg = a[0];
        if (!arg) { t.writeln('usage: use <module name>'); return; }
        let m = LAB.MODULES.find((x) => x.name === arg);
        if (!m && /^\d+$/.test(arg)) {
          const term = t._lastSearch || '';
          const hits = LAB.MODULES.filter((x) => (x.name + ' ' + x.desc).toLowerCase().includes(term));
          m = hits[Number(arg)];
        }
        if (!m && arg.includes('/')) {
          m = LAB.MODULES.find((x) => x.name.endsWith('/' + arg.split('/').pop()));
        }
        if (!m) { t.writeln(C.red + '[-] Failed to load module: ' + arg + C.reset); return; }
        st.module = m.name;
        st.opts = defaultOpts(m);
        t.writeln('[*] Using configured payload ' + (m.payload || 'cmd/unix/interact'));
        return;
      }
      if (cmd === 'back') {
        if (!st.module) { t.writeln('[-] You are already at the top level'); return; }
        st.module = null; st.opts = {};
        t.writeln('[*] Disconnecting from the module');
        return;
      }
      if (cmd === 'show' || cmd === 'options') {
        const what = (a[0] || 'options').toLowerCase();
        if (what === 'options' || what === 'advanced') {
          if (!st.module) { t.writeln('[-] You must `use` a module first'); return; }
          const m = mod();
          t.writeln('');
          t.writeln('Module options (' + st.module + '):');
          t.writeln('');
          printTable(t, ['Name', 'Current Setting', 'Required', 'Description'],
            Object.keys(st.opts).filter((k) => ['RHOSTS', 'RHOST', 'RPORT', 'LHOST', 'LPORT', 'HttpUsername', 'HttpPassword', 'PATH', 'USERNAME', 'PASSWORD', 'URI'].includes(k) || st.opts[k] !== '')
              .map((k) => [k, st.opts[k], ['RHOSTS', 'RHOST', 'RPORT'].includes(k) ? 'yes' : 'no', k === 'RHOSTS' ? 'The target host(s), see https://docs.metasploit.com/docs/using-metasploit/basics/using-metasploit.html' : '']),
            [15, 30, 10, 70]);
          t.writeln('');
          t.writeln('Payload options (' + (m && m.payload || 'generic/shell') + '):');
          t.writeln('');
          printTable(t, ['Name', 'Current Setting', 'Required', 'Description'],
            [['LHOST', st.opts.LHOST, 'yes', 'The listen address (an interface may be specified)'],
              ['LPORT', st.opts.LPORT, 'yes', 'The listen port']], [10, 20, 10, 60]);
          t.writeln('');
          t.writeln('Exploit target:');
          t.writeln('');
          printTable(t, ['Id', 'Name'], [['0', 'Automatic']], [4, 40]);
          t.writeln('');
          return;
        }
        if (what === 'payloads') {
          t.writeln('');
          t.writeln('Compatible Payloads');
          t.writeln('===================');
          ['cmd/unix/interact', 'cmd/unix/reverse', 'cmd/unix/bind_netcat', 'linux/x86/meterpreter/reverse_tcp'].forEach((p) => t.writeln('   ' + p));
          t.writeln('');
          return;
        }
        if (what === 'exploits') {
          t.writeln('');
          t.writeln('Exploits');
          t.writeln('========');
          LAB.MODULES.filter((m) => m.type === 'exploit').forEach((m, i) => t.writeln('   ' + String(i).padEnd(4) + m.name.padEnd(52) + m.rank));
          t.writeln('');
          return;
        }
        if (what === 'auxiliary') {
          LAB.MODULES.filter((m) => m.aux).forEach((m, i) => t.writeln('   ' + String(i).padEnd(4) + m.name));
          return;
        }
        t.writeln('[-] Invalid parameter "show ' + what + '"');
        return;
      }
      if (cmd === 'info') {
        if (!st.module) { t.writeln('[-] You must `use` a module first'); return; }
        const m = mod();
        t.writeln('');
        t.writeln('       Name: ' + st.module);
        t.writeln('     Module: ' + (m ? m.type : 'exploit'));
        t.writeln('   Platform: ' + (st.module.includes('windows') ? 'Windows' : 'Unix'));
        t.writeln('       Rank: ' + (m ? m.rank : 'normal'));
        t.writeln('  Disclosed: 2011-07-03');
        t.writeln('');
        t.writeln('Description:');
        t.writeln('  ' + (m ? m.desc : 'No description available.'));
        t.writeln('');
        t.writeln('References:');
        t.writeln('  https://www.exploit-db.com/exploits/17491');
        t.writeln('');
        return;
      }
      if (cmd === 'set' || cmd === 'setg' || cmd === 'unset') {
        if (cmd === 'unset') { delete st.opts[a[0]]; t.writeln('Unsetting ' + a[0]); return; }
        if (a.length < 2) { t.writeln('usage: set <option> <value>'); return; }
        if (!st.module && cmd === 'set') { t.writeln('[-] You must `use` a module first (or use setg)'); return; }
        const key = a[0].toUpperCase() === 'RHOST' ? 'RHOSTS' : a[0];
        st.opts[key] = a.slice(1).join(' ');
        t.writeln(key + ' => ' + st.opts[key]);
        return;
      }
      if (cmd === 'run' || cmd === 'exploit' || cmd === 'check') {
        if (!st.module) { t.writeln('[-] No module selected — use <module>'); return; }
        if (cmd === 'check') {
          const m = mod();
          const target = (st.opts.RHOSTS || st.opts.RHOST || '').split(',')[0];
          const host = LAB.hostByIp(target);
          await t.sleep(500);
          if (host && m && m.requires && m.requires(host, Number(st.opts.RPORT))) {
            t.writeln(C.green + '[+] ' + target + ':' + (st.opts.RPORT || '?') + ' - The target is vulnerable.' + C.reset);
          } else if (m && m.patched) {
            t.writeln('[-] ' + (target || 'target') + ' - The target is not exploitable.');
          } else {
            t.writeln(C.yellow + '[*] ' + (target || 'target') + ' - The state of the target is unknown.' + C.reset);
          }
          return;
        }
        await executeModule(t);
        return;
      }
      if (cmd === 'sessions') {
        if (a[0] === '-i' || a[0] === '-k') {
          const id = Number(a[1]);
          const s = t.msf.sessions.find((x) => x.id === id);
          if (!s) { t.writeln('[-] Invalid session identifier: ' + a[1]); return; }
          if (a[0] === '-k') { t.writeln('[*] Killing session ' + id); t.msf.sessions = t.msf.sessions.filter((x) => x.id !== id); return; }
          t.writeln('[*] Starting interaction with ' + id + '...');
          const host = LAB.hostByIp(s.ip);
          if (s.module.includes('eternalblue')) {
            K.Shell.enter(t, host, 'NT AUTHORITY\\SYSTEM', { backMode: 'msf', meterpreter: true, id });
          } else {
            K.Shell.enter(t, host, s.user, { backMode: 'msf', id });
          }
          return;
        }
        sessionList(t);
        return;
      }
      if (cmd === 'db_nmap') {
        await K.Term.commands.nmap(t, a);
        return;
      }
      if (cmd === 'hosts') {
        t.writeln('');
        t.writeln('Hosts\n=====');
        t.writeln('');
        t.writeln('address        mac                name             os_name                    os_flavor  state');
        LAB.HOSTS.forEach((h) => t.writeln(h.ip.padEnd(15) + (h.mac || '').padEnd(19) + h.name.padEnd(17) + (h.os || '').padEnd(27) + (h.kind === 'windows' ? 'Windows' : 'Linux').padEnd(11) + 'alive'));
        t.writeln('');
        return;
      }
      if (cmd === 'services') {
        t.writeln('');
        t.writeln('Services\n========');
        t.writeln('');
        t.writeln('host           port   proto  name         state  info');
        LAB.HOSTS.forEach((h) => h.ports.slice(0, 4).forEach((p) => t.writeln(h.ip.padEnd(15) + String(p.n).padEnd(7) + 'tcp'.padEnd(7) + (p.svc || '').padEnd(13) + 'open   ' + (p.prod || '') + ' ' + (p.ver || ''))));
        t.writeln('');
        return;
      }
      if (cmd === 'workspace') {
        t.writeln(st.workspace ? '[*] Workspace: ' + st.workspace : '[*] No workspace selected');
        return;
      }
      if (cmd === 'version') { t.writeln('Framework Version: 6.4.23-dev'); return; }
      if (cmd === '') return;
      t.writeln(C.red + '[-] Unknown command: ' + cmd + C.reset);
    }
  };

  reg('msfconsole', async (t, argv) => {
    if (argv.includes('-q')) { t.mode = 'msf'; t.msf = { module: null, opts: {}, sessions: [], nextId: 1, workspace: 'default' }; return; }
    banner(t);
    t.mode = 'msf';
    t.msf = { module: null, opts: {}, sessions: [], nextId: 1, workspace: 'default' };
  });
})(window.Kali);
