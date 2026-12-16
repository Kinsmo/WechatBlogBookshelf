# WechatBlogBookshelf

公众号书架

[简体中文](#简体中文) · [English](#english)

## 简体中文

WechatBlogBookshelf 是一个在电脑上运行的微信公众号文章书架。

- **本地永久收藏**：粘贴公众号文章链接，正文和可下载图片保存在自己的电脑里。保存完成后，离线也能打开。
- **方便阅读**：在「阅读」Tab 查看正文，尽量保留原文的字体、字号和颜色。
- **方便管理**：在独立的「文章列表」Tab 浏览、搜索、打开和删除文章，也可以备份整个书架。
- **五色高亮**：选中文字后，用黄、绿、红、蓝、橙标记重点。
- **随文评论**：通过独立的「备注」按钮为选中的段落写下想法，点击侧栏引用可跳回原文位置。

![公众号书架截图，左侧是书架，中间是阅读区，右侧是高亮和备注 / Screenshot showing the bookshelf, reader, highlights, and notes](Assets/BookshelfScreenshot.png)

### 启动

需要 Node.js 20.18.1 或更新版本。

- **Windows**：双击 `Start.cmd`，首次启动会安装依赖。
- **macOS**：在「终端」进入项目目录，运行下面的命令。以后启动只需运行 `npm start`。

```sh
npm ci
npm start
```

在浏览器中打开 [本地书架](http://127.0.0.1:8788/)。阅读期间请保持终端运行，按 Ctrl+C 可停止服务。

### 用 AI 助手安装

将下面的指令复制给能运行本地终端命令的 AI 编程助手：

```text
请在这台电脑上安装并启动 WechatBlogBookshelf。
仓库：https://github.com/Kinsmo/WechatBlogBookshelf
先检查是否已有项目目录，以及 Node.js 是否达到 20.18.1。
已有项目就进入该目录。否则克隆仓库，再进入 WechatBlogBookshelf 目录。
如果缺少合适的 Node.js，先告诉我需要安装哪个版本。
在项目目录运行 npm ci，再运行 npm start。
告诉我项目位置、本地访问地址，以及如何停止服务。保留已有的 Library 数据。
```

### 使用

1. 点击「导入文章」，粘贴 `https://mp.weixin.qq.com/s/…` 形式的文章链接，然后保存到本地。
2. 在正文里选中文字，通过右键菜单或阅读工具栏选择黄色、绿色、红色、蓝色或橙色高亮。选择「备注」会单独打开编辑框，写完后点击「保存备注」。
3. 切到顶部「文章列表」Tab 浏览和搜索已保存的文章。点击标题会切回「阅读」Tab。两个 Tab 都可以删除文章。

微信未返回正文时，可在导入窗口展开「手动粘贴正文」并保存纯文本。图片保存取决于源站可访问性。音视频和互动组件不归档。

导入时尽量保留原文内嵌的字体、字号和颜色。阅读器会合并连续空行。旧版已经保存的文章也会压缩空行，原先未保存的样式无法从本地副本恢复。

### 数据与备份

独立安装将正文、成功下载的图片、高亮和备注保存在项目的 `Library/` 文件夹。程序也可以沿用同级旧版的 `Library/`。删除的文章及其图片和笔记会移到正在使用的 `Library/DeletedArticles/`，如需恢复，可把对应的文章文件夹移回 `Library/`。备份或迁移时复制正在使用的整个 `Library/`。该目录已从 Git 排除。

## English

WechatBlogBookshelf is a local bookshelf for WeChat Official Account articles.

- **Permanent local collection** — Paste an article URL to save the available text and images to your computer for offline access.
- **Easy reading** — Open the Reading tab to read archived articles with their available font styles, sizes, and colors.
- **Easy management** — Browse, search, open, and delete articles in a dedicated Article List tab. Back up your entire bookshelf as a folder.
- **Five highlight colors** — Mark passages in yellow, green, red, blue, or orange.
- **Passage comments** — Leave a local comment using the separate Note button. Click its quote in the sidebar to jump back to the passage.

### Getting started

Requires Node.js 20.18.1 or later.

- **Windows** — Double-click `Start.cmd`. It installs dependencies on the first run.
- **macOS** — Open Terminal, go to the project directory, and run the commands below. On subsequent launches, run `npm start`.

```sh
npm ci
npm start
```

Open the [local bookshelf](http://127.0.0.1:8788/) in your browser. Keep Terminal open while reading. Press Ctrl+C to stop the server.

### Install with an AI assistant

Copy this prompt into a coding assistant that can run commands on your computer:

```text
Install and start WechatBlogBookshelf on this computer.
Repository: https://github.com/Kinsmo/WechatBlogBookshelf
Check for an existing checkout and confirm that Node.js is at least 20.18.1.
Use the existing checkout if present. Otherwise, clone the repository and
enter the WechatBlogBookshelf directory.
If Node.js is missing or too old, tell me which version I need to install.
Run npm ci and then npm start from the project directory.
Report the project path, local URL, and how to stop it. Preserve existing Library data.
```

### Using the bookshelf

1. Click **Import article** (「导入文章」), paste a `https://mp.weixin.qq.com/s/…` URL, and save the article locally.
2. Select a passage and choose a yellow, green, red, blue, or orange highlight from the context menu or reader toolbar. **Note** (「备注」) opens a separate editor. Click **Save note** (「保存备注」) to keep it.
3. Switch to the **Article list** (「文章列表」) tab to browse and search saved articles. Clicking a title returns to the **Reading** (「阅读」) tab. You can delete articles from either tab.

If WeChat does not return the article body, use **Paste text manually** (「手动粘贴正文」) in the import dialog. Image downloads depend on source availability. Video, audio, and interactive components are excluded from the archive.

New imports preserve supported inline fonts, text sizes, and colors. The reader collapses consecutive blank lines in both new and existing articles. Styles omitted by older versions cannot be recovered from the local copies.

### Storage and backups

A standalone installation stores article text, downloaded images, highlights, and notes in the project's `Library/` folder. It can also reuse a sibling library from an earlier version. Deleted articles and their associated files move to `Library/DeletedArticles/`. Move the article folder back to `Library/` to restore it. Copy the entire active `Library/` folder to back up or migrate your bookshelf. Git ignores this folder.
