#!/bin/bash
# 重启首页的后台程序（兼容 macOS 和 Linux，只停当前仓库对应的 server.py）
set -euo pipefail
cd "$(dirname "$0")"
PORT="${1:-4180}"

python3 - "$PORT" <<'PY'
import json, os, re, shutil, signal, socket, subprocess, sys, time, urllib.error, urllib.request

port = sys.argv[1]
try:
    port_num = int(port)
    if not (1 <= port_num <= 65535):
        raise ValueError
except ValueError:
    print('无效端口 / Invalid port: %s' % port, file=sys.stderr)
    sys.exit(2)

here = os.path.realpath(os.getcwd())
script = os.path.join(here, 'server.py')
my_pid = os.getpid()


def cwd_of(pid):
    if os.path.isdir('/proc'):
        try:
            return os.path.realpath('/proc/%d/cwd' % pid)
        except OSError:
            return ''
    if not shutil.which('lsof'):
        return ''
    try:
        out = subprocess.check_output(
            ['lsof', '-a', '-p', str(pid), '-d', 'cwd', '-Fn'],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=2,
        )
    except Exception:
        return ''
    for line in out.splitlines():
        if line.startswith('n') and len(line) > 1:
            return os.path.realpath(line[1:])
    return ''


def list_procs():
    if os.path.isdir('/proc'):
        for p in os.listdir('/proc'):
            if not p.isdigit():
                continue
            try:
                argv = [x.decode('utf-8', 'replace') for x in open('/proc/%s/cmdline' % p, 'rb').read().split(b'\0') if x]
                yield int(p), argv, ''
            except Exception:
                pass
        return
    try:
        out = subprocess.check_output(['ps', '-eo', 'pid=,args='], text=True)
    except Exception:
        return
    for line in out.splitlines():
        line = line.strip()
        if not line:
            continue
        parts = line.split(None, 1)
        if len(parts) < 2 or not parts[0].isdigit():
            continue
        yield int(parts[0]), None, parts[1]


def _is_python_exe(exe):
    base = os.path.basename(exe).lower()
    if not re.fullmatch(r'python(?:\d+(?:\.\d+)*)?', base):
        return False
    if os.path.isabs(exe):
        return os.path.isfile(exe)
    return not re.search(r'\s', exe)


def _target_matches(pid, target):
    if os.path.basename(target) != 'server.py':
        return False
    if os.path.isabs(target):
        return os.path.realpath(target) == script
    cwd = cwd_of(pid)
    if not cwd:
        return False
    return os.path.realpath(os.path.join(cwd, target)) == script


def pid_listens_on(pid, num, default=True):
    if not shutil.which('lsof'):
        return default
    try:
        r = subprocess.run(
            ['lsof', '-nP', '-a', '-p', str(pid), '-iTCP:%d' % num, '-sTCP:LISTEN'],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=2,
        )
        return r.returncode == 0 and str(pid) in r.stdout
    except Exception:
        return default


def matches(pid, argv, raw=''):
    if argv is not None:
        if len(argv) < 2:
            return False
        if not _is_python_exe(argv[0]):
            return False
        p = argv[2] if len(argv) >= 3 else '4180'
        if p != port:
            return False
        return _target_matches(pid, argv[1])
    s = raw.strip()
    m = re.match(r'^(.+?)\s+(\d+)$', s)
    if m and m.group(1).endswith('server.py'):
        head, p = m.group(1), m.group(2)
    else:
        head, p = s, '4180'
    if p != port or not head.endswith('server.py'):
        return False
    for m2 in re.finditer(r'\s+', head):
        exe = head[:m2.start()]
        target = head[m2.end():]
        if not exe or not target:
            continue
        if not _is_python_exe(exe):
            continue
        if _target_matches(pid, target) and pid_listens_on(pid, port_num, default=False):
            return True
    return False


def port_in_use(num):
    try:
        with socket.create_connection(('127.0.0.1', num), timeout=0.3):
            return True
    except OSError:
        return False


def log_tail():
    try:
        lines = open('server.log', encoding='utf-8', errors='replace').read().strip().splitlines()
        return '\n'.join(lines[-8:])
    except OSError:
        return ''


killed = []
for pid, argv, raw in list_procs():
    if pid != my_pid and matches(pid, argv, raw):
        try:
            os.kill(pid, signal.SIGTERM)
            killed.append(pid)
        except OSError:
            pass

for _ in range(30):
    alive = []
    for pid in killed:
        try:
            os.kill(pid, 0)
            alive.append(pid)
        except OSError:
            pass
    if not alive:
        break
    time.sleep(0.1)

if port_in_use(port_num):
    print('端口 %s 已被其他进程占用，未终止未知进程 / Port %s is already in use by another process' % (port, port), file=sys.stderr)
    sys.exit(1)

with open('server.log', 'wb') as log:
    proc = subprocess.Popen(
        [sys.executable, script, port],
        stdin=subprocess.DEVNULL,
        stdout=log,
        stderr=subprocess.STDOUT,
        start_new_session=True,
        close_fds=True,
    )

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
url = 'http://127.0.0.1:%d/api/tree' % port_num
code = '000'
for _ in range(25):
    if proc.poll() is not None:
        tail = log_tail()
        print('首页后台启动失败 / Home server failed to start (:%s, exit %s)' % (port, proc.returncode), file=sys.stderr)
        if tail:
            print(tail, file=sys.stderr)
        sys.exit(1)
    if pid_listens_on(proc.pid, port_num):
        try:
            with opener.open(url, timeout=2) as resp:
                code = str(resp.status)
                if resp.status == 200:
                    data = json.loads(resp.read().decode('utf-8'))
                    if isinstance(data, dict) and 'templates' in data and 'files' in data:
                        time.sleep(0.1)
                        if proc.poll() is None:
                            print('首页后台 / Home server (:%s, pid %d): %s' % (port, proc.pid, code))
                            sys.exit(0)
        except urllib.error.HTTPError as e:
            code = str(e.code)
        except Exception:
            pass
    time.sleep(0.2)

if proc.poll() is None:
    try:
        proc.terminate()
    except OSError:
        pass
tail = log_tail()
print('首页后台 / Home server (:%s): %s' % (port, code), file=sys.stderr)
if tail:
    print(tail, file=sys.stderr)
sys.exit(1)
PY
