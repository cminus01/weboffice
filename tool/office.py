#!/usr/bin/env python3
"""网页办公室的「装编辑功能」工具。

装上去的样子：
  1. <head> 里紧跟 <meta charset> 之后放「换行 + <script data-oe-editor>office.js</script>」。
     必须靠前：首页后台存文件时只在前 4000 字节里找 data-oe-editor，找不到就不让存。
     页面里已经有一段旧的，就整段换成现在这版（等于升级）。
  2. 页面里写着 <script data-oe-lib="名字"></script> 的空程序块，把 lib/名字.js 填进去；
     已经填过的也换成现在这版。lib 里没有这个名字的就原样留着。

用法：
  python3 office.py install 源文件 [目标文件]   装上编辑功能；不给目标就改源文件本身
  python3 office.py strip   源文件 目标文件     去掉编辑功能和库的内容，得到干净原文
  python3 office.py upgrade 目录               把目录下所有已装过的网页换成现在这版编辑功能和库
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
EDITOR_JS = os.path.join(HERE, 'office.js')
LIB_DIR = os.path.join(HERE, 'lib')

# 编辑功能那一整段（连同后面那个换行），首页后台拿它把编辑器从原文里剔掉再找标题。
# 在浏览器里存过的页面开头会变成 data-oe-editor=""，两种都要认，不然升级时会再塞一份编辑功能
BLOCK_RE = re.compile(r'\n?<script data-oe-editor(?:="")?>.*?</script>', re.S)
# 页面自带的库：标签留着，只认中间的内容
LIB_RE = re.compile(r'(<script data-oe-lib="([\w-]+)">)(.*?)(</script>)', re.S)
_ONE_BLOCK_RE = re.compile(r'<script data-oe-editor(?:="")?>.*?</script>', re.S)
_CHARSET_RE = re.compile(r'<meta\s+charset[^>]*>', re.I)
_HEAD_RE = re.compile(r'<head\b[^>]*>', re.I)


def _read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def editor_block():
    """装进网页的那一段。office.js 里本身不会出现 </script>，否则这样拼会把页面截断。"""
    js = _read(EDITOR_JS)
    if '</script' in js.lower():
        raise ValueError('office.js 里有 </script>，直接嵌进网页会截断')
    return '<script data-oe-editor>' + js + '</script>'


def _fill_libs(src):
    def rep(m):
        p = os.path.join(LIB_DIR, m.group(2) + '.js')
        if not os.path.isfile(p):
            return m.group(0)  # 不认识的库：不动，免得把别人的程序清空
        return m.group(1) + _read(p) + m.group(4)
    return LIB_RE.sub(rep, src)


def install(src):
    """给一段网页原文装上（或换新）编辑功能，返回装好的原文。
    已经装过的：原地换成现在这版，前后一个字都不多加（网页存回来时浏览器会把换行吃掉，这里不补）。
    没装过的：紧跟 <meta charset> 后面放「换行 + 编辑功能」，原来的换行留在它后面。"""
    src = src or ''
    if not src.strip():
        src = '<!DOCTYPE html>\n<html lang="zh">\n<head>\n<meta charset="utf-8">\n<title>未命名</title>\n</head>\n<body>\n</body>\n</html>\n'
    block = editor_block()
    if _ONE_BLOCK_RE.search(src):
        src = _ONE_BLOCK_RE.sub(lambda m: block, src, count=1)
    else:
        m = _CHARSET_RE.search(src)
        if m:  # 正常情况：放在 <meta charset> 后面
            src = src[:m.end()] + '\n' + block + src[m.end():]
        else:
            m = _HEAD_RE.search(src)
            if m:  # 没写编码：补一个，不然中文会乱码
                src = src[:m.end()] + '\n<meta charset="utf-8">\n' + block + src[m.end():]
            else:  # 连 <head> 都没有的片段：包成一整页
                src = ('<!DOCTYPE html>\n<html lang="zh">\n<head>\n<meta charset="utf-8">\n' + block +
                       '\n</head>\n<body>\n' + src + '\n</body>\n</html>\n')
    return _fill_libs(src)


def strip(src):
    """去掉编辑功能、清空库内容：得到可以给模型看、也可以当模板的干净原文。"""
    return LIB_RE.sub(lambda m: m.group(1) + m.group(4), BLOCK_RE.sub('', src))


def _write(p, s):
    os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
    tmp = p + '.installing'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(s)
    os.replace(tmp, p)


def main(argv):
    if len(argv) < 2 or argv[0] not in ('install', 'strip', 'upgrade'):
        print(__doc__)
        return 2
    cmd = argv[0]
    if cmd == 'install':
        dst = argv[2] if len(argv) > 2 else argv[1]
        _write(dst, install(_read(argv[1])))
        print('已装好：' + dst)
    elif cmd == 'strip':
        if len(argv) < 3:
            print('strip 要给目标文件，免得把原文件的编辑功能去掉')
            return 2
        _write(argv[2], strip(_read(argv[1])))
        print('已去掉编辑功能：' + argv[2])
    else:  # upgrade：只换已经装过的；点开头的目录（回收站、历史、小图）不碰
        n = 0
        for root, dirs, names in os.walk(argv[1]):
            dirs[:] = [d for d in dirs if not d.startswith('.')]
            for name in names:
                p = os.path.join(root, name)
                if not name.lower().endswith(('.html', '.htm')):
                    continue
                s = _read(p)
                if 'data-oe-editor' not in s[:4000]:
                    continue
                t = install(s)
                if t != s:
                    _write(p, t)
                    n += 1
                    print('换新：' + p)
        print('共换新 %d 个网页' % n)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
