<div align="center">

<img src="renderer/icon.png" width="120" alt="FolderTree logo" />
<br />
<img src="renderer/name.png" width="300" alt="FolderTree logo" />

**Make file management as clear as a tree** — Turn any folder into a zoomable, searchable, draggable mind map.

**让文件管理像树一样清晰** — 把任意文件夹变成一张可缩放、可搜索、可拖动的思维导图。

[![License: Apache--2.0](https://img.shields.io/badge/License-Apache--2.0-a882ff.svg)](LICENSE)
![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-888)

</div>

---

## 🗣️ Author's Note 作者独白

At work, I often receive deeply nested folders from clients; in daily life, I sometimes want to tweak a Steam game file, only to get lost in a maze of folders. Windows' built-in file search can also be slow enough to break my patience. I wanted a clearer and faster way to understand folder structures and find files, so I built **FolderTree**.

工作中，我经常会收到客户与同事发来的多层嵌套文件夹；生活中，我也会想改动某个 Steam 游戏文件，却总是被眼花缭乱的目录结构绕晕，也常常因为 Windows 自带文件搜索太慢而失去耐心。于是我想做一个更直观、更高效的工具来解决这些痛点，**FolderTree** 就这样诞生了。

## ✨ Features 特性

- 🌐 **English / Chinese switching** — The first launch follows your system language for Chinese or English. Choose a different language in Settings.
  **中英文切换** — 首次启动时，中文系统使用简体中文，其他系统使用英文。可随时在设置中切换。
- 🗺️ **Mind-map layout** — The brown trunk branches into deep green leaves. Folders and files grow lighter at each depth in horizontal, bottom-up vertical and radial layouts.
  **思维导图式布局** — 棕色的根目录连接深绿色的第一层节点，文件和文件夹随层级加深逐渐变浅。支持横向树、自下而上生长的纵向树和放射图。
- 🔍 **Real-time search and positioning** — Press `Ctrl+F` to search, then press Enter to smoothly fly between matches; after locking a folder, you can search within its subtree.
  **实时搜索定位** — `Ctrl+F` 搜索，回车在匹配间平滑“飞行”定位；锁定文件夹后可在其子树内范围搜索。
- 🛣️ **Ancestry highlighting** — Hover over a node to see its path to the root. Lock a path to dim unrelated items.
  **血缘高亮** — 悬停节点即可查看它到根目录的路径。锁定路径后，其他分支会变淡。
- 🖱️ **Free dragging and resizing** — Drag cards to reposition them, and drag the right handle to widen cards for long names.
  **自由拖动与调宽** — 拖动卡片改位置，拖右侧手柄加宽卡片看全名。
- 🖼️ **Hover preview** — Hover for 1.2 seconds to preview an image or play a muted video. PDF, Word, Excel, plain text and formatted Markdown open in a larger local panel.
  **悬停预览** — 鼠标停留 1.2 秒后，图片显示缩略图，视频静音自动播放。PDF、Word、Excel、纯文本和排版后的 Markdown 使用较大的本地预览框。
- 📑 **Multiple tabs** — Open multiple folders like a browser, with right-click actions such as “close others” and “close tabs to the right”.
  **多标签页** — 像浏览器一样多开文件夹，右键支持“关闭其他 / 关闭右侧”等。
- 🎬 **Large folders** — FolderTree loads large trees in batches and draws only the visible area. Each scan allows 500,000 files and subfolders by default. Choose **Adjust scan limit** to raise it up to 1,000,000 and rescan in the same tab. Larger trees need more time and memory.
  **大目录浏览** — 大目录分批加载，画布只绘制可见区域。每次扫描默认最多读取 500,000 项，包括文件和子文件夹。超限后点击「调整扫描上限」，最高可设为 1,000,000 项。应用后会在原标签页重新扫描。目录越大，需要的时间和内存越多。
- 🌗 **Appearance** — Light is the default. In Settings, Auto switches to light at 07:00 local time and dark at 19:00. The toolbar sun or moon selects a manual theme.
  **外观** — 默认使用白天模式。选择「设置 → 常规 → 自动」后，按本机时间在 07:00 切换到白天、19:00 切换到夜间。点击工具栏的太阳或月亮可改回手动模式。
- **Settings** — Under General, choose the language, launch at login, hardware acceleration or reduced motion. Hardware acceleration is on by default and changes take effect on restart. Files and scanning groups hover previews, hidden files, auto-refresh and the scan limit.
  **设置** — 点击右上角的齿轮，在「常规」中调整语言、开机自启、硬件加速和减少动态效果。开机自启默认关闭，硬件加速默认开启，修改硬件加速后需重启软件。「文件与扫描」集中管理悬浮预览、隐藏文件、自动刷新和扫描上限。
- **Shortcuts** — Select an action in Settings → Shortcuts and press the new combination. Backspace removes the binding and Esc cancels recording.
  **快捷键** — 进入「设置 → 快捷键」，点击操作后按下新的组合键。退格键清除绑定，Esc 取消录入。修改自动保存，可恢复默认值。
- **Logo animation** — The animation plays once on startup. Click the upper-left logo or press Ctrl+Shift+L (⌘⇧L on macOS) to replay it. Press Esc to skip it. Change the binding in Settings → Shortcuts.
  **启动动画** — 每次打开软件时自动播放一次。点击左上角标志或按 Ctrl+Shift+L（macOS 用 ⌘⇧L）重播，按 Esc 跳过。可在「设置 → 快捷键 → 播放 FolderTree 动画」中改键或取消绑定。
- 📤 **Export and share** — Export as a text tree, Markdown, styled webpage, or JSON, or copy to the clipboard.
  **导出分享** — 文本树 / Markdown / 自带样式网页 / JSON，或复制到剪贴板。

## 🚀 Getting Started 快速开始

### Windows

```powershell
# Check Node.js; install Node.js LTS automatically if missing
# 检查 Node.js；如果没有则自动安装 Node.js LTS
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { winget install OpenJS.NodeJS.LTS }

git clone https://github.com/yufenglin64/foldertree.git foldertree
cd foldertree
npm install
npm start
```

### Linux

```bash
# Check Node.js; install Node.js LTS automatically if missing
# 检查 Node.js；如果没有则自动安装 Node.js LTS
command -v node >/dev/null 2>&1 || (curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash - && sudo apt install -y nodejs)

git clone https://github.com/yufenglin64/foldertree.git foldertree
cd foldertree
npm install
npm start
```

### macOS

```bash
# Check Node.js; install Node.js automatically with Homebrew if missing
# 检查 Node.js；如果没有则通过 Homebrew 自动安装
command -v node >/dev/null 2>&1 || brew install node

git clone https://github.com/yufenglin64/foldertree.git foldertree
cd foldertree
npm install
npm start
```

> Development requires Node.js 20+.
> 开发环境需要 Node.js 20 或更高版本。
>
> If Electron downloads slowly in China, you can use a mirror:
> 国内安装 Electron 慢可设镜像：
>
> ```bash
> ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install
> ```

## 🎮 Usage 操作

- **Open a folder** — Drag a folder into the window, use the welcome screen or press Ctrl+O (⌘O on macOS). Each folder opens in its own tab.
  **打开文件夹** — 拖入文件夹、点击欢迎页的打开按钮，或按 Ctrl+O（macOS 上按 ⌘O）。每个文件夹独占一个标签页。
- **Mouse wheel / drag blank canvas** — Zoom or pan the canvas.
  **滚轮 / 拖空白处** — 缩放 / 平移画布。
- **Double-click a folder** — Expand / collapse it and center on the middle child node.
  **双击文件夹** — 展开 / 收起，并居中到中间子节点。
- **Double-click a file** — Open it with the system default app.
  **双击文件** — 用系统默认程序打开。
- **Right-click a node** — Copy path, lock highlight, search within this folder, expand all, and more.
  **右键节点** — 复制路径、锁定高亮、在此文件夹下搜索、展开全部等。
- **Rename** — Right-click a file or subfolder and choose **Rename**. Enter saves the new name and Esc cancels. The file extension stays outside the initial selection.
  **重命名** — 右键单击文件或子文件夹，选择「重命名」。默认选中文件主名，保留扩展名。按回车保存，按 Esc 取消。
- **Copy, move or delete** — The top row of the right-click menu contains the three file actions. Copy creates a numbered item in the same folder, such as `Report (1).txt`. Move lets you right-click a destination and choose **Move here**. Esc repairs the original branch. Delete sends the item to the system Trash or Recycle Bin. Progress and results appear above the tree.
  **复制、移动和删除** — 右键菜单顶部有三个图文按钮。「复制」在同一目录生成 `报告 (1).txt`，再次复制时自动递增编号。「移动」剪断枝条，在目标文件夹上右键选择「移动到这里」即可接回，也可以按 Esc 取消。「删除」将文件或文件夹移到系统回收站。操作进度和结果会显示在画布上方。
- **Undo / redo** — Use the curved arrows on the toolbar or press Ctrl+Z and Ctrl+Y (also Ctrl+Shift+Z). On macOS, use ⌘Z and ⇧⌘Z. Change these keys in Settings → Shortcuts. While choosing a move destination, Undo cancels the pending move.
  **撤销和重做** — 点击工具栏上的弯箭头，或按 Ctrl+Z 撤销、Ctrl+Y 或 Ctrl+Shift+Z 重做。macOS 使用 ⌘Z 和 ⇧⌘Z。可在「设置 → 快捷键」中修改。选择移动目标时，撤销会取消当前移动。
- **History** — Each folder tab keeps its own last 50 steps until it closes. Undo and redo apply only to the current tab. Supported actions include copies, renames, deletions, moves within the tree, card positions, widths and resets. Moves between tabs are excluded. Restoring a deletion or redoing a copy requires the original item in the system Trash or Recycle Bin. A name conflict stops the operation.
  **操作记录** — 每个文件夹标签页独立保留最近 50 步，关闭标签页时清空。撤销和重做只作用于当前页，支持复制、重命名、删除、同一棵树内移动、拖动卡片、调整宽度及重置位置。跨标签页的移动不计入历史。还原删除和重做复制需要在系统回收站中找到对应项目。遇到同名冲突时会停止操作。
- **Path locks and search** — Undoing a scoped search also undoes its automatic path lock. Existing locks stay in place. After typing, use the toolbar to undo the scope while keeping the search text.
  **锁定路径与搜索** — 撤销「在此文件夹下搜索」时，会一起撤销这一步新增的锁定，并恢复先前的搜索范围。原本锁定的路径会保留。输入搜索词后，可点击工具栏的撤销按钮保留搜索词并恢复范围。
- **Hover over a document** — Move into the preview to scroll, turn PDF pages or switch Excel worksheets. Word shows body text. TXT and Markdown preview the first 64 KiB. Moving off a video pauses playback. Closing the panel releases the preview and revokes its media URLs. The Office preview supports DOC, DOCX, XLS and XLSX up to 32 MiB. PDF previews support up to 128 MiB.
  **悬停文档** — 移入预览框可滚动、翻 PDF 页或切换 Excel 工作表。Word 显示正文节选，Excel 最多显示前 6 张工作表、每张 40 行 × 12 列。TXT 和 Markdown 读取开头 64 KiB，Markdown 会排版，并可显示所浏览目录内的本地插图。移开鼠标会暂停视频，关闭预览会释放内容和临时媒体地址。Office 预览上限为 32 MiB，PDF 为 128 MiB。
- **Drag a card** — Drag the card to reposition it. Drag its right edge to widen it.
  **拖动卡片** — 拖动卡片调整位置，拖动右边缘调整宽度。
- **`Ctrl+F` / Enter** — Search and jump to the next match. Clearing the query restores the previous view.
  **`Ctrl+F` / 回车** — 搜索并跳到下一个匹配。清空搜索后会恢复原来的视图。
- **`Ctrl+T` / `Ctrl+W`** — Create / close a tab.
  **`Ctrl+T` / `Ctrl+W`** — 新建 / 关闭标签。
- **`Esc`** — Clear search and all locked highlights.
  **`Esc`** — 清除搜索与全部锁定高亮。

## 🧱 Tech Stack 技术栈

- **Electron 33** — Cross-platform desktop runtime; the main process handles file-system scanning and native dialogs.
  **Electron 33** — 跨平台桌面运行环境，主进程负责文件系统扫描与原生对话框。
- **Native HTML / CSS / JS** — No frontend framework; SVG draws connection lines, and CSS `transform` handles GPU-composited zooming and panning.
  **原生 HTML / CSS / JS** — 无前端框架；SVG 绘制连线，CSS `transform` 做 GPU 合成的缩放平移。
- **Security** — `contextIsolation` plus a preload bridge, so the renderer process does not directly access Node.js.
  **安全** — `contextIsolation` + preload 桥接，渲染进程不直接访问 Node。

```text
foldertree/
├── main.js            # Main process: scanning, window, IPC / 主进程：扫描、窗口、IPC
├── preload.js         # Secure bridge / 安全桥接
└── renderer/
    ├── index.html
    ├── settings.js    # Preferences and shortcuts / 外观和快捷键设置
    ├── notices.js     # Operation feedback / 操作提示
    ├── styles.css     # Light and dark workspace themes / 工作区亮暗主题
    ├── brand.js       # Startup animation and replay / 启动动画与重播
    ├── layout.js      # Tree coordinates and viewport index / 树形布局与视口索引
    ├── renderer.js    # Rendering and interactions / 画面渲染与交互
    └── icons/         # File-type icons / 文件类型图标
```

## 🤝 Contributing 贡献

Issues and PRs are welcome. Before submitting, please make sure `npm test` and `node --check` pass and the app starts normally.

欢迎 Issue 与 PR。提交前请确保 `npm test` 和 `node --check` 通过、应用可正常启动。

The bundled Bootstrap Icons font contains the glyphs used in `renderer/icons.css`. Include the corresponding glyph when you add an icon. Keep the license in `renderer/fonts`.

项目使用了精简的 Bootstrap Icons 字体。向 `renderer/icons.css` 添加新图标时，请同步补入对应字形，并保留 `renderer/fonts` 中的许可证。

Run `npm run test:ui` for the Electron interaction tests. On headless Linux, use `xvfb-run -a npm run test:ui`.

运行 `npm run test:ui` 可复测悬浮预览与关闭、视频播放、枝条动效、回收站、跨标签移动和主题配色。无图形桌面的 Linux 可使用 `xvfb-run -a npm run test:ui`。

To check an existing Windows installer, open **Actions → Verify Windows installer**, choose **Run workflow** and enter the release tag, such as `v1.7.0`. The check supports both draft and published releases.

要验证已有的 Windows 安装包，在 **Actions → Verify Windows installer** 中选择 **Run workflow**，输入版本标签（例如 `v1.7.0`）。草稿和已发布的版本都能验证。

## 📄 License 许可

[Apache-2.0](LICENSE) © 林宇锋 (yufenglin64)
