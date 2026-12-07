#!/bin/bash
# 重启首页的后台程序（只杀自己这一个，别用 pkill -f）
cd "$(dirname "$0")"
python3 - <<'PY'
import os, signal
for p in os.listdir('/proc'):
    if p.isdigit():
        try:
            a = open('/proc/%s/cmdline' % p, 'rb').read().split(b'\0')
            if len(a) >= 3 and a[0].endswith(b'python3') and a[1] == b'server.py' and a[2] == b'4180':
                os.kill(int(p), signal.SIGTERM)
        except Exception:
            pass
PY
sleep 0.5
nohup setsid python3 server.py 4180 > server.log 2>&1 < /dev/null &
sleep 1
curl -s --noproxy '*' -o /dev/null -w '首页后台：%{http_code}\n' http://127.0.0.1:4180/
