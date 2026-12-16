# 微信公众号文章本地收藏夹
# WechatBlogCollect

[简体中文](#简体中文) · [English](#english)

## 简体中文

WechatBlogCollect 是一个在电脑上运行的微信公众号文章书架。粘贴文章链接即可保存可读取的正文和图片。保存后可离线阅读，也可为原文片段添加高亮或备注。

### 启动

需要 Node.js 20.18.1 或更新版本。

- Windows 上双击 `Start.cmd`。首次启动会安装依赖。
- 也可以在项目目录执行以下命令。

```sh
npm ci
node Server.mjs
```

在浏览器中打开 [本地书架](http://127.0.0.1:8788/)。阅读期间请保持本地服务运行。

### 使用

1. 点击「导入文章」，粘贴 `https://mp.weixin.qq.com/s/…` 形式的文章链接，然后保存到本地。
2. 在正文里选中文字，通过右键菜单或阅读工具栏选择「高亮」或「备注」。「高亮」只标记文字，「备注」会打开编辑框，写完后点击「保存备注」。
3. 可以在书架按标题或公众号名称搜索，也可以点击侧栏中的引用跳回正文。

微信未返回正文时，可在导入窗口展开「手动粘贴正文」并保存纯文本。图片保存取决于源站可访问性。音视频和互动组件不归档。

导入时尽量保留原文内嵌的字体、字号和颜色。阅读器会合并连续空行。旧版已经保存的文章也会压缩空行，原先未保存的样式无法从本地副本恢复。

### 数据与备份

独立安装将正文、成功下载的图片、高亮和备注保存在项目的 `Library/` 文件夹。旧版用户如果保留了同级的 `01-WeChatBookshelf/Library/`，程序会继续使用该书架。备份或迁移时复制实际使用的整个 `Library/` 文件夹。该目录已从 Git 排除。

## English

WechatBlogCollect is a local bookshelf for WeChat Official Account articles. Paste an article URL to save the available text and images, read them offline, and add highlights or notes to selected passages.

### Getting started

Requires Node.js 20.18.1 or later.

- On Windows, double-click `Start.cmd`. It installs dependencies on the first run.
- Alternatively, run these commands from the project directory.

```sh
npm ci
node Server.mjs
```

Open the [local bookshelf](http://127.0.0.1:8788/) in your browser. Keep the local server running while reading.

### Using the bookshelf

1. Click **Import article** (「导入文章」), paste a `https://mp.weixin.qq.com/s/…` URL, and save the article locally.
2. Select a passage and choose **Highlight** (「高亮」) or **Note** (「备注」) from the context menu or reader toolbar. Highlight marks the text. Note opens an editor. Click **Save note** (「保存备注」) to keep it.
3. Search by article title or account name. Click a quoted passage in the sidebar to jump back to the article.

If WeChat does not return the article body, use **Paste text manually** (「手动粘贴正文」) in the import dialog. Image downloads depend on source availability. Video, audio, and interactive components are excluded from the archive.

New imports preserve supported inline fonts, text sizes, and colors. The reader collapses consecutive blank lines in both new and existing articles. Styles omitted by older versions cannot be recovered from the local copies.

### Storage and backups

A standalone installation stores article text, downloaded images, highlights, and notes in the project's `Library/` folder. Existing installations continue using a sibling `01-WeChatBookshelf/Library/` folder if it exists. Copy the entire active `Library/` folder to back up or migrate your bookshelf. Git ignores this folder.
