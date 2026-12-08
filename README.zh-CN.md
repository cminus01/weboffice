<h1 align="center">网页办公室</h1>

<p align="center">
  <b>把网页当成 Office 文档来用：打开就能改，Ctrl+S 存回原文件。</b><br>
  普通网页、幻灯片、文档、长报告、电子表格、Markdown，每一份都是一个单独的 HTML 文件。
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT 许可证" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="只要浏览器" src="https://img.shields.io/badge/运行-只要浏览器-orange.svg">
  <img alt="不用装任何依赖" src="https://img.shields.io/badge/依赖-无-brightgreen.svg">
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <img src="docs/images/demo.gif" alt="直接打开一个普通网页就能改字、换颜色；也能从幻灯片模板开始" width="900">
</p>

<p align="center">
  <a href="https://cminus01.github.io/weboffice/docs/demo.mp4">▶ 看完整演示视频（1 分钟）</a> · <a href="https://cminus01.github.io/weboffice/examples/cases/tech-doc.html">✎ 在线试改一个网页</a>
</p>

<p align="center">
  或者一条命令把你自己的 HTML 变成可编辑网页：<code>python3 tool/office.py install page.html editable.html</code>
</p>

## 安装

网页办公室是一个 skill：装好以后，agent 做网页时会自动照着它来，做出来的网页打开就能改。

把下面这句话发给你的 agent（Claude Code、Codex 等都行）：

```text
把 https://github.com/cminus01/weboffice 装成 skill，名字叫 web-office。
```

然后直接让它干活，比如：

- 「做一份三季度经营汇报的幻灯片，要能改。」
- 「把这份材料整理成一个长报告网页。」
- 「把我这个 HTML 变成能直接改的。」

<details>
<summary>自己动手装</summary>

Claude Code（对所有项目生效）：

```bash
git clone https://github.com/cminus01/weboffice ~/.claude/skills/web-office
```

别的 agent：把仓库下载到它放 skill 的文件夹里，让它读一遍 `SKILL.md`。
</details>

## 为什么用它

让大模型写网页很快：汇报、报告、看板几分钟就出来。可生成以后想改一个字、挪一个框、换一个颜色，要么让模型重写，要么自己去翻 HTML。网页办公室让这些网页**直接在浏览器里改**。

- **轻量**：编辑功能就嵌在网页文件里，是一段纯 JavaScript。不依赖任何框架、渲染引擎和数据库，也不联网。
- **发给别人也能改**：把 HTML 文件发出去，对方双击用浏览器打开就能改。在 Chrome / Edge 里按 Ctrl+S，第一次会问存到哪（选原文件就是存回去），之后就直接存；在别的浏览器里会下载一份改好的。
- **只要有浏览器**：不装软件、不注册、不登录，电脑和手机都能用。内置中英双语界面（优先识别 `<html lang>` 与浏览器语言，支持一键手动切换并记住偏好）。
- **任何 HTML 都能用**：模型写的、手写的、网上存下来的网页，装上编辑功能就能改，原来的写法不用改。
- **存出来还是干净的 HTML**：页面里程序画出来的东西不会被写进文件，模型下次可以接着改同一个文件。

## 原理

网页打开时，编辑功能先把网页的原文读进来，留一份干净的副本。你在页面上做的每个改动（改字、拖动、换颜色、加删表格行）都同步到这份副本上。按 Ctrl+S 时存的是这份副本，不是浏览器当前画出来的页面。所以页面上的动画、图表这些程序临时生成的东西不会混进文件，存出来的还是原来那份 HTML，只多了你的改动。

**按 Ctrl+S 存到哪里：**

- **在线演示 / 静态站点**：不会把你的 HTML 发回网站，直接写入你选择的本地文件（Chrome / Edge）或下载副本。
- **双击打开的本地 `.html`**：写入你选择的文件（Chrome / Edge 选原文件即可覆盖）或下载副本；重新打开保存后的文件就能接着改。
- **本地管理服务（`server.py`）**：直接存回 `files/` 原文件，并自动保留历史版本与改动记录。

## 三层架构

<p align="center"><img src="docs/images/architecture.zh-CN.png" alt="三层架构：编辑层必需，模板与组件层、管理层可选" width="900"></p>

- 只用**编辑层**：一个 HTML 文件就能改、能存、能发给别人。
- 加上**模板与组件层**：从现成的模板开始，图表和表格是连着的，`/` 能插入模板里定义好的块。
- 再加上**管理层**：一个首页管所有网页，每次保存都留历史，看得到每次改了什么。

## 两种用法

**用模板**：在首页点「新建」，选幻灯片、文档、报告、表格、Markdown 或空白画布。模板里已经排好版、配好图表，照着改字就行。

**不用模板**：让模型从零写一个网页，或者拿一个现成的网页，装上编辑功能就能改：

```bash
python3 tool/office.py install 写好的.html 能改的.html
```

下面这个产品页就不是用模板做的，只是一个普通网页，装上编辑功能以后直接在浏览器里打开改：

<p align="center"><img src="docs/images/plain.png" alt="普通网页：改标题、换颜色、给卡片刷底色" width="900"></p>

## 模板和示例

下面每个都是一个单独的 HTML 文件，已经装好编辑功能。**点开就能在浏览器里直接改**：点一下选中、按住拖动、双击改字，按 Ctrl+S 存一份到你的电脑。

### 模板

<table>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/slides.html"><img src="docs/images/examples/slides.jpg" width="280" alt="幻灯片"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/slides.html">幻灯片</a></b><br>汇报、路演、课件：放映、分步出现，拖柱子改数</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/doc.html"><img src="docs/images/examples/doc.jpg" width="280" alt="文档"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/doc.html">文档</a></b><br>报告、方案、周报，点字就改，表和图连着</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/report.html"><img src="docs/images/examples/report.jpg" width="280" alt="报告"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/report.html">报告</a></b><br>长报告：左边目录、大数字、长表能折起来、打印成 PDF</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/spreadsheet.html"><img src="docs/images/examples/spreadsheet.jpg" width="280" alt="电子表格"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/spreadsheet.html">电子表格</a></b><br>公式、多张表、排序筛选，和 Excel 互相粘贴</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/markdown.html"><img src="docs/images/examples/markdown.jpg" width="280" alt="Markdown"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/markdown.html">Markdown</a></b><br>像 GitHub 说明页：标题、列表、代码块、表格</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/templates/blank.html"><img src="docs/images/examples/blank.jpg" width="280" alt="空白画布"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/templates/blank.html">空白画布</a></b><br>什么都没有的一页，每样东西都能随便拖</td></tr>
</table>

### 示例

<table>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/thread.html"><img src="docs/images/examples/thread.jpg" width="280" alt="Claude · 一条线索"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/thread.html">Claude · 一条线索</a></b><br>一条线串起整页，往下滚线跟着走；把东西拖开，线会自己绕过去</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/tech-doc.html"><img src="docs/images/examples/tech-doc.jpg" width="280" alt="网页办公室 · 技术方案"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/tech-doc.html">网页办公室 · 技术方案</a></b><br>讲这套做法的技术方案，这一页本身就能拖、能改</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/intro.html"><img src="docs/images/examples/intro.jpg" width="280" alt="网页办公室 · 看和改，是同一件事"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/intro.html">网页办公室 · 看和改，是同一件事</a></b><br>介绍页：好看的网页也能像 PPT 一样改</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/hello-claude.html"><img src="docs/images/examples/hello-claude.jpg" width="280" alt="你好，我是 Claude"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/hello-claude.html">你好，我是 Claude</a></b><br>一万个光点跟着滚动变换队形</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/this-year.html"><img src="docs/images/examples/this-year.jpg" width="280" alt="这一年"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/this-year.html">这一年</a></b><br>光点聚成全年走势、再按地区分开；改表里的数，点会搬家</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/live.html"><img src="docs/images/examples/live.jpg" width="280" alt="网页自己画的汇报"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/live.html">网页自己画的汇报</a></b><br>图是网页自己画的，会动、能摸；改表里的数，线跟着变</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/paper.html"><img src="docs/images/examples/paper.jpg" width="280" alt="一页纸，一根线"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/paper.html">一页纸，一根线</a></b><br>从一页 PPT 原稿出发，改一个数，线跟着走</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/alive.html"><img src="docs/images/examples/alive.jpg" width="280" alt="活过来的一页"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/alive.html">活过来的一页</a></b><br>3D 镜头在一页纸里飞，卡片照样能点、能改</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/paper-plane.html"><img src="docs/images/examples/paper-plane.jpg" width="280" alt="纸会飞"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/paper-plane.html">纸会飞</a></b><br>海、太阳和会飞的纸；改表里一个数，海里的塔就长高</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/transformer.html"><img src="docs/images/examples/transformer.jpg" width="280" alt="Transformer：注意力就是一切"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/transformer.html">Transformer：注意力就是一切</a></b><br>Transformer 架构导读</td></tr>
<tr><td width="300"><a href="https://cminus01.github.io/weboffice/examples/cases/plain-page.html"><img src="docs/images/examples/plain-page.jpg" width="280" alt="Lumen 台灯"></a></td><td><b><a href="https://cminus01.github.io/weboffice/examples/cases/plain-page.html">Lumen 台灯</a></b><br>普通网页，不是模板做的，装上编辑功能就能改</td></tr>
</table>

## 功能

### 所有网页一个首页管

文件夹、搜索、最近改过、模板、回收站。网页能改名、复制、拖进文件夹，也能导入别处的网页。

<p align="center"><img src="docs/images/home.png" alt="首页" width="900"></p>

### 幻灯片：选中、拖动、改字

点一下选中，按住就能拖，拖动时自动对齐；拖角改大小；双击改字。工具条上调字号、粗细、颜色、对齐。左边是缩略图，F5 放映，还有演讲者视图和分步出现。

<p align="center"><img src="docs/images/slides.png" alt="幻灯片编辑" width="900"></p>

### 文档和报告：表格、图表、目录

改字时认 Markdown 写法（`## `、`- `、`> `、`**粗体**`）。表格能加删行列、合并格子、刷底色。表和图是连着的，改表里的数，图马上跟着变。左边的目录自动更新。

<p align="center"><img src="docs/images/table.png" alt="给表格整行刷底色" width="900"></p>

### 电子表格：公式、多张表、和 Excel 互相粘贴

`=SUM`、`=AVERAGE`、`=COUNTIF` 这些公式都能用，还支持排序、筛选、条件格式、冻结首行、导出 Excel。

<p align="center"><img src="docs/images/excel.png" alt="电子表格" width="900"></p>

### 历史：每次保存改了哪几行

每次保存前，旧的那份会留下来（每个网页最多 30 份）。点「历史」能看每次保存改了什么：加的标绿，删的标红。也能打开存之前的样子，或者在首页换回旧版。两个人同时改一个网页，后存的那个人会先收到提醒。

<p align="center"><img src="docs/images/history.png" alt="历史面板" width="900"></p>

还有：撤销 / 重做、查找替换、换主题（颜色和字体）、插入文本框 / 形状 / 图片 / 表格。

## 不用 agent，自己用

**只用一个文件**（不要后台）：

```bash
git clone https://github.com/cminus01/weboffice.git
cd weboffice
python3 tool/office.py install 你的网页.html 能改的网页.html
# 用浏览器打开 能改的网页.html，改完按 Ctrl+S
```

**带首页**（管理所有网页、保留历史）：只要 Python 3，不用装任何依赖：

```bash
python3 server.py 4180
```

浏览器打开 <http://127.0.0.1:4180/>，点「新建」选一个模板就能开始。后台只听本机，并对所有 `POST` 写请求校验同源 `Origin`（协议、主机与端口）及 `X-OE: 1` 请求头防本地 CSRF；要从别的机器访问，请在前面加一层带登录验证的反向代理，并在启动时设置 `OE_TRUST_PROXY=1`（或指定 `OE_ALLOWED_ORIGINS`）。

> **信任边界**：导入或存放的网页会保留原有脚本，并在首页同源 iframe 中打开。**请只在本地管理服务中导入或打开你信任的 HTML**。

如果此前已有 `files/` 目录下的旧网页，升级后请运行 `python3 tool/office.py upgrade files` 并重新打开页面，使旧文档内嵌最新编辑器（从回收站还原或回退历史版本时会自动升级）。

<details>
<summary>首页的网页小图（可选）</summary>

小图是用无界面浏览器拍的，不装也能用，只是显示占位图：

```bash
npm install playwright-core   # 再装好 chromium
export CHROME_PATH=/path/to/chrome   # 浏览器不在 playwright 默认位置时才要设
```
</details>

## 和模型一起用

每次保存，新旧两份的差别都会追加到 `files/.history/<网页>/改动.diff`。模型改网页之前读一下这个文件，就知道人在网页上改了什么。

## 目录

| 路径 | 是什么 |
|---|---|
| `SKILL.md` | skill 的入口：agent 做网页时照着它走 |
| `references/` | 写法规矩：编辑功能认哪些写法（幻灯片、图表、电子表格、后台各一份） |
| `tool/office.js` | 编辑层：装进每个网页的编辑功能 |
| `tool/office.py` | 给网页装上编辑功能，或换成新版 |
| `tool/templates/` | 模板 |
| `tool/lib/` | 组件：图表 `charts.js`、电子表格 `sheet.js` |
| `server.py` | 管理层后台：列文件、保存、历史、回收站、拍小图 |
| `home.html` | 首页 |
| `examples/` | 装好编辑功能的模板和示例，直接用浏览器打开 |
| `files/` | 你的网页（第一次运行时自动建，不进仓库） |

## 致谢

`tool/office.js` 中部分交互设计参考了以下优秀开源项目：

- **[Excalidraw](https://github.com/excalidraw/excalidraw)**（MIT 许可证）— 拖动吸附对齐与等间距参考线
- **[Milkdown](https://github.com/Milkdown/milkdown)**（MIT 许可证，Copyright (c) 2020-present Mirone）— 表格行列拖拽把手与边线 `+` 增删交互
- **[BlockNote](https://github.com/TypeCellOS/BlockNote)** — `/` 斜杠菜单与块级插入交互

## 许可证

[MIT](LICENSE)
