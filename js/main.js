/* ═══════════════════════════════════════════════════════════════
   main.js — boot sequence, login, lock screen, session startup
   ═══════════════════════════════════════════════════════════════ */
(function (K) {
  'use strict';
  const $ = (s) => document.querySelector(s);

  const BOOT = [
    '<span class="dim">[    0.000000]</span> Linux version 6.8.11-amd64 (kali@kali) <span class="dim">(gcc 13.2.0) #1 SMP PREEMPT_DYNAMIC Kali 6.8.11-1kali2</span>',
    '<span class="dim">[    0.000000]</span> Command line: <span class="dim">BOOT_IMAGE=/boot/vmlinuz-6.8.11-amd64 root=UUID=0f8a1c3e ro quiet splash</span>',
    '<span class="dim">[    0.412211]</span> ACPI: Core revision 20230628',
    '<span class="dim">[    0.855102]</span> x86/fpu: Supporting XSAVE feature 0x001: \'x87 floating point registers\'',
    '<span class="dim">[    1.102311]</span> pci 0000:00:03.0: [8086:100e] type 00 class 0x020000',
    '<span class="dim">[    1.408772]</span> usb 1-1: new high-speed USB device number 2 using ehci-pci',
    '<span class="dim">[    1.884011]</span> EXT4-fs (sda1): mounted filesystem with ordered data mode. Opts: (null)',
    '<span class="dim">[    2.140552]</span> systemd[1]: systemd 255.4-1 running in system mode (+PAM +AUDIT +SELINUX)',
    '<span class="ok">[  OK  ]</span> Reached target Local File Systems.',
    '<span class="ok">[  OK  ]</span> Started Journal Service.',
    '<span class="ok">[  OK  ]</span> Started udev Kernel Device Manager.',
    '<span class="ok">[  OK  ]</span> Started Network Manager.',
    '<span class="ok">[  OK  ]</span> Reached target Network is Online.',
    '<span class="dim">[    3.221904]</span> e1000 0000:00:03.0 lab0: NIC Link is Up 1000 Mbps Full Duplex',
    '<span class="dim">[    3.224118]</span> IPv6: ADDRCONF(NETDEV_CHANGE): lab0: link becomes ready',
    '<span class="ok">[  OK  ]</span> Started OpenBSD Secure Shell server.',
    '<span class="ok">[  OK  ]</span> Started WPA supplicant.',
    '<span class="wr">[ WARN ]</span> <span class="dim">(lab session) hardware port scan capability is emulated</span>',
    '<span class="ok">[  OK  ]</span> Finished Permit User Sessions.',
    '<span class="ok">[  OK  ]</span> Started Authorization Manager.',
    '<span class="ok">[  OK  ]</span> Started Light Display Manager.',
    '<span class="ok">[  OK  ]</span> Reached target Graphical Interface.',
    '<span class="dim">[    4.550119]</span> kali login: <span class="ac">kali</span> (automatic login)',
    '<span class="dim">[    4.612004]</span> Last login: Thu Dec  4 09:12:41 2026 from 10.10.10.1'
  ];

  let bootIdx = 0, bootTimer = null, bootDone = false;

  function boot() {
    const log = $('#boot-log');
    const bar = $('#boot-progress');
    const step = () => {
      if (bootIdx >= BOOT.length) {
        if (bar) bar.style.width = '100%';
        setTimeout(showLogin, 420);
        return;
      }
      const line = document.createElement('div');
      line.innerHTML = BOOT[bootIdx];
      log.appendChild(line);
      log.scrollTop = log.scrollHeight;
      bootIdx++;
      if (bar) bar.style.width = Math.round((bootIdx / BOOT.length) * 100) + '%';
      bootTimer = setTimeout(step, 45 + Math.random() * 85);
    };
    step();
  }
  function finishBoot() {
    if (bootDone) return;
    clearTimeout(bootTimer);
    bootIdx = BOOT.length;
    showLogin();
  }
  function showLogin() {
    if (bootDone) return;
    bootDone = true;
    const bs = $('#boot-screen');
    bs.style.transition = 'opacity .45s';
    bs.style.opacity = '0';
    setTimeout(() => bs.classList.add('hidden'), 460);
    $('#login-screen').classList.remove('hidden');
    setTimeout(() => { const p = $('#login-pass'); if (p) p.focus(); }, 500);
    tickLoginClock();
    setInterval(tickLoginClock, 10000);
  }
  function tickLoginClock() {
    const d = new Date();
    const t = $('#login-time'), dt = $('#login-date');
    if (!t) return;
    t.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    dt.textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /* ── session ──────────────────────────────────────────────── */
  let sessionStarted = false;
  function startSession() {
    $('#login-screen').classList.add('hidden');
    $('#desktop').classList.remove('hidden');
    applyAppearance();
    if (!sessionStarted) {
      sessionStarted = true;
      K.bindChrome();
      const first = !K.store.get('kali.seen.v1');
      K.store.set('kali.seen.v1', '1');
      K.openApp('terminal', { w: 900, h: 520 });
      setTimeout(() => {
        K.notify(first ? 'Welcome to the Kali practice lab' : 'Session started',
          first ? '9 guided missions in Lab Guide · type "help" in the terminal' : 'lab0 · 10.10.10.42/24', 'ok');
      }, 900);
    }
    const t = K.Term.active;
    if (t) setTimeout(() => t.focus(), 120);
  }

  function applyAppearance() {
    const wall = K.store.get('kali.wallpaper', 'dragon');
    const w = $('#wallpaper');
    if (w) {
      w.className = 'wallpaper' + (wall === 'dragon' ? '' : ' plain');
      w.style.background = wall === 'blue' ? 'radial-gradient(circle at 30% 20%,#1d3b6b,#0a1018 70%)'
        : wall === 'dark' ? 'linear-gradient(160deg,#12161c,#0a0d11 60%,#0d1219)' : '';
    }
    const fs = K.store.get('kali.termfont', '');
    if (fs) document.documentElement.style.setProperty('--term-size', fs + 'px');
  }

  /* ── login form ───────────────────────────────────────────── */
  function bindLogin() {
    const form = $('#login-form');
    const pass = $('#login-pass');
    const err = $('#login-err');
    const attempt = () => {
      const v = pass.value.trim();
      if (v === 'kali' || v === 'toor' || v === '') {
        err.textContent = '';
        startSession();
      } else {
        err.textContent = 'Incorrect password — try "kali"';
        pass.value = '';
        const panel = $('.login-panel');
        panel.style.animation = 'none';
        panel.offsetHeight;
        panel.style.animation = 'shake .32s';
        setTimeout(() => { panel.style.animation = ''; }, 340);
      }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); attempt(); });
    $('#login-power').addEventListener('click', () => {
      $('#login-screen').classList.add('hidden');
      document.body.style.background = '#050607';
      document.body.innerHTML = '<div style="height:100vh;display:grid;place-items:center;font-family:ui-monospace,monospace;color:#4b525c;font-size:13px;text-align:center;line-height:1.9">System halted.<br>Press <b style="color:#9aa3ae">F5</b> to power on.</div>';
    });
  }

  /* ── lock ─────────────────────────────────────────────────── */
  K.lock = function () {
    const ls = $('#lock-screen');
    ls.classList.remove('hidden');
    setTimeout(() => $('#lock-pass').focus(), 80);
  };
  K.logout = function () {
    K.wm.windows.slice().forEach((w) => K.wm.close(w));
    $('#desktop').classList.add('hidden');
    $('#lock-screen').classList.add('hidden');
    $('#login-screen').classList.remove('hidden');
    sessionStarted = false;
    const p = $('#login-pass');
    if (p) { p.value = ''; p.focus(); }
  };
  K.shutdown = function () {
    $('#desktop').classList.add('hidden');
    document.body.style.background = '#050607';
    const div = document.createElement('div');
    div.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;font-family:ui-monospace,monospace;color:#4b525c;font-size:13px;text-align:center;line-height:1.9';
    div.innerHTML = 'System halted.<br>Press <b style="color:#9aa3ae">F5</b> to power on.';
    document.body.appendChild(div);
  };

  function bindLock() {
    const form = $('#lock-form');
    const pass = $('#lock-pass');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pass.value === 'kali' || pass.value === 'toor' || pass.value === '') {
        pass.value = '';
        $('#lock-screen').classList.add('hidden');
        const t = K.Term.active;
        if (t) t.focus();
      } else {
        $('#lock-hint').textContent = 'Incorrect password — hint: kali';
        pass.value = '';
      }
    });
  }

  /* ── start ────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    bindLogin();
    bindLock();
    boot();
    document.addEventListener('keydown', (e) => {
      if (!bootDone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); finishBoot(); }
    });
    document.addEventListener('click', () => {
      if (!bootDone) finishBoot();
    }, { once: true });
  });

  /* shake animation */
  const style = document.createElement('style');
  style.textContent = '@keyframes shake{0%,100%{transform:translateY(-50%) translateX(0)}25%{transform:translateY(-50%) translateX(-7px)}75%{transform:translateY(-50%) translateX(7px)}}';
  document.head.appendChild(style);

  window.addEventListener('beforeunload', () => { try { K.FS.save(); } catch (e) {} });
})(window.Kali);
