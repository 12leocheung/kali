# Kali Linux — browser replica (practice lab)

A self-contained, no-build web replica of a Kali Linux/XFCE desktop, built for practising ethical-hacking
workflows. Every tool result is generated locally against a simulated network — no real packets leave the tab.

## Run it

```bash
# any static server works
python3 -m http.server 8000
# → http://localhost:8000
```

Opening `index.html` directly also works (scripts are classic, not ES modules).

Login: user **kali**, password **kali**, or just press Enter.

## What's inside

**Desktop shell**
- boot sequence, LightDM-style login, lock screen, 4 workspaces
- draggable/resizable/minimisable windows, snapping-free but maximisable
- XFCE-style top panel (app menu, workspaces, taskbar, tray, clock) and a bottom dock
- desktop right-click menu, notifications, wallpaper + font-size settings

**Shell** (`Ctrl+Alt+T`, dock, or app menu)
- Kali zsh prompt, history (`↑`/`↓`), tab completion for commands and paths, ANSI colour, `Ctrl+C` abort
- ~70 commands: files (`ls`/`cat`/`grep`/`find`/`chmod`…), system (`ps`/`top`/`df`/`apt`/`systemctl`/`sudo`),
  network (`ping`/`dig`/`whois`/`curl`/`nc`/`tcpdump`/`ssh`), and the security toolchain below
- interactive sessions: `ssh` password prompt → remote shell, `smbclient` shell, `msfconsole`, meterpreter

**Tools**
| Area | Commands |
|---|---|
| Recon | `nmap` (all the usual flags, NSE output, `-oN`), `masscan`, `whois`, `dig`, `whatweb`, `traceroute` |
| Web | `gobuster`, `dirb`, `ffuf`, `nikto`, `sqlmap` (`--dbs`, `--tables`, `--dump`), `wpscan` |
| Exploitation | `msfconsole` (search/use/set/show/check/run/sessions), `searchsploit` |
| Passwords | `hydra`, `john`, `hashcat` |
| SMB/AD | `enum4linux`, `smbclient`, `responder` |
| Wireless | `airmon-ng`, `airodump-ng`, `aireplay-ng`, `aircrack-ng` |
| Sniffing | `tcpdump`, Wireshark app |

**GUI apps**: Terminal, Files, Text Editor, Zenmap, Wireshark, Firefox (tabbed browser: lab intranet with portal, wiki, DVWA login/SQLi/XSS/command-exec, phpMyAdmin, Tomcat, web01, gateway and printer, plus mirrored youtube.com and google.com), Lab Guide, Settings. Open any URL from the terminal with `firefox <url>`.

Real sites can't be embedded (they send `X-Frame-Options`/CSP), so the browser offers a **text version** for external addresses: it fetches the page through the public [r.jina.ai](https://r.jina.ai) reader (CORS-enabled, no backend of your own, roughly 20 pages/minute) and renders it as a readable document with working links. Scripts, media, cookies and logins are not loaded. The mirrored `youtube.com` and `google.com` pages need no network at all.

## The simulated network

`10.10.10.0/24` on interface `lab0` (you are `10.10.10.42`):

| Host | Address | Notes |
|---|---|---|
| gateway | 10.10.10.1 | dnsmasq, lighttpd |
| metasploitable | 10.10.10.5 | vsftpd 2.3.4 backdoor, samba, UnrealIRCd, 23 ports |
| web01 | 10.10.10.10 | nginx, Tomcat manager |
| dc01 | 10.10.10.15 | AD/SMB, signing required, MS17-010 patched |
| files01 | 10.10.10.20 | signing disabled, Finance/Backups shares |
| db01 | 10.10.10.31 | MySQL 8, PostgreSQL 14 |
| dvwa | 10.10.10.66 | SQLi, exposed `.git`, admin/password |
| printer | 10.10.10.99 | embedded, CUPS/PJL |

`scanme.nmap.org` is also simulated, with its real-world port list.

## Missions

The **Lab Guide** app tracks 9 missions (27 objectives) automatically as you scan, crack, explode and enumerate.
Progress lives in `localStorage`; Settings can reset it.

## Notes

- Everything is a simulation. `sudo` password is `kali`; the local root password is `toor`.
- Only practise against systems you are authorised to test — this range is fictional, so the only lawful target is itself.
