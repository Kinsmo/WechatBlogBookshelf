import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, readdir } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import sanitizeHtml from 'sanitize-html';

const root = dirname(fileURLToPath(import.meta.url));
const legacyLibrary = join(root, '..', '01-WeChatBookshelf', 'Library');
const previousLibrary = join(root, '..', '02-WeChatBookshelf', 'Library');
const recentLibrary = join(root, '..', '03-WeChatBookshelf', 'Library');
const latestLibrary = join(root, '..', '04-WeChatBookshelf', 'Library');
const ownLibrary = join(root, 'Library');
const library = [ownLibrary, latestLibrary, recentLibrary, legacyLibrary, previousLibrary].find(folder => existsSync(folder)) || ownLibrary;
const deletedArticles = join(library, 'DeletedArticles');
const highlightColors = new Set(['yellow', 'green', 'red', 'blue', 'orange']);
const port = 8788;
const origin = 'http://127.0.0.1:' + port;
const idPattern = /^[0-9a-f-]{36}$/;
const assetPattern = /^Image\d+\.(jpg|png|gif|webp|avif)$/;
const imageExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif' };
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', ...Object.fromEntries(Object.entries(imageExtensions).map(([type, ext]) => ['.' + ext, type])) };

await mkdir(library, { recursive: true });

function sourceUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin !== 'https://mp.weixin.qq.com' || url.username || url.password || !/^\/s(?:\/[-\w]+)?\/?$/.test(url.pathname)) throw Error();
    return url;
  } catch {
    throw Error('请输入以 https://mp.weixin.qq.com/s 开头的公众号文章链接。');
  }
}

function articleKey(url) {
  const legacy = ['__biz', 'mid', 'idx', 'sn'];
  const path = url.pathname.replace(/\/$/, '');
  return path !== '/s' ? path : path + '?' + legacy.map(key => url.searchParams.get(key) || '').join('/');
}

async function limitedBytes(stream, max) {
  let size = 0;
  const chunks = [];
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > max) throw Error('内容超过大小限制。');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function fetchAllowed(url, allowed, headers) {
  const signal = AbortSignal.timeout(12000);
  for (let step = 0; step < 4; step++) {
    if (!allowed(url)) throw Error('来源地址不受支持。');
    const response = await fetch(url, { redirect: 'manual', signal, headers });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      url = new URL(response.headers.get('location'), url);
      continue;
    }
    if (response.ok && response.body) return response;
    await response.body?.cancel();
    throw Error('来源返回 HTTP ' + response.status);
  }
  throw Error('重定向次数过多。');
}

async function getArticle(id) {
  return JSON.parse(await readFile(join(library, id, 'Article.json'), 'utf8'));
}

async function listArticles() {
  const entries = await readdir(library, { withFileTypes: true });
  const articles = await Promise.all(entries.filter(entry => entry.isDirectory() && idPattern.test(entry.name)).map(entry =>
    getArticle(entry.name).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    })
  ));
  return articles.filter(Boolean).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

async function archiveImages($, content, url, id, folder) {
  const images = content.find('img').toArray();
  let missing = 0;
  async function saveImage(element, index) {
    const img = $(element);
    const raw = img.attr('data-src') || img.attr('src');
    try {
      if (!raw || index >= 120) throw Error();
      const response = await fetchAllowed(new URL(raw, url), candidate =>
        candidate.protocol === 'https:' && !candidate.port && !candidate.username && !candidate.password &&
        /^(?:[a-z0-9-]+\.)*(?:qpic\.cn|qlogo\.cn)$/.test(candidate.hostname),
      { Referer: url.href, 'User-Agent': 'Mozilla/5.0' });
      const ext = imageExtensions[response.headers.get('content-type')?.split(';')[0]];
      if (!ext) {
        await response.body.cancel();
        throw Error();
      }
      const bytes = await limitedBytes(response.body, 12 * 1024 * 1024);
      const name = 'Image' + index + '.' + ext;
      await writeFile(join(folder, name), bytes);
      img.attr('src', '/Media/' + id + '/' + name);
    } catch {
      missing++;
      img.replaceWith('<span class="ImagePlaceholder">[图片未能保存]</span>');
    }
  }
  for (let index = 0; index < images.length; index += 8) {
    await Promise.all(images.slice(index, index + 8).map((element, offset) => saveImage(element, index + offset)));
  }
  return missing;
}

function safeHtml(html) {
  const color = /^(?:#[0-9a-f]{3,8}|[a-z]+|(?:rgba?|hsla?)\([\d.,% /+-]+\))$/i;
  const size = /^(?:\d+(?:\.\d+)?(?:px|pt|em|rem|%)|small|medium|large|smaller|larger|inherit)$/i;
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'figure', 'figcaption', 'details', 'summary', 'sup', 'sub', 'font'],
    allowedAttributes: { '*': ['style'], a: ['href', 'target', 'rel'], img: ['src', 'alt', 'loading'], span: ['class'], td: ['rowspan', 'colspan'], th: ['rowspan', 'colspan'] },
    allowedStyles: {
      '*': {
        color: [color],
        'background-color': [color],
        'font-family': [/^[\p{L}\p{N}\s,'"_–-]+$/u],
        'font-size': [size],
        'font-weight': [/^(?:normal|bold|bolder|lighter|[1-9]00|inherit)$/i],
        'font-style': [/^(?:normal|italic|oblique|inherit)$/i],
        'text-align': [/^(?:left|right|center|justify|start|end|inherit)$/i],
        'text-decoration': [/^(?:none|underline|overline|line-through)(?:\s+(?:underline|overline|line-through))*$/i],
        'letter-spacing': [/^(?:normal|-?\d+(?:\.\d+)?(?:px|em|rem|pt))$/i],
      },
    },
    allowedSchemes: ['https', 'http'],
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }),
      img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }),
      font: (tagName, attributes) => {
        const declarations = [];
        if (attributes.color && color.test(attributes.color)) declarations.push('color:' + attributes.color);
        if (attributes.face) declarations.push('font-family:' + attributes.face.replace(/[^\p{L}\p{N}\s,'"_–-]/gu, ''));
        if (/^[1-7]$/.test(attributes.size)) declarations.push('font-size:' + [10, 13, 16, 18, 24, 32, 48][Number(attributes.size) - 1] + 'px');
        declarations.push(attributes.style || '');
        return { tagName: 'span', attribs: { style: declarations.join(';') } };
      },
    },
  });
}

async function importArticle(input) {
  const url = sourceUrl(input.url);
  const key = articleKey(url);
  const existing = (await listArticles()).find(item => item.key === key);
  if (existing) return existing;

  const id = randomUUID();
  const folder = join(library, id);
  const manual = typeof input.text === 'string' && input.text.trim();
  let title, author, html, missingImages = 0;
  if (manual) {
    title = String(input.title || '').trim().slice(0, 200) || '手动保存的文章';
    author = '';
    html = safeHtml(manual.split(/\r?\n/).map(line =>
      '<p>' + line.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]) + '</p>'
    ).join(''));
  } else {
    let $;
    try {
      const response = await fetchAllowed(url, candidate => {
        try { return !!sourceUrl(candidate.href); } catch { return false; }
      }, { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36', 'Accept-Language': 'zh-CN,zh;q=0.9' });
      $ = load((await limitedBytes(response.body, 8 * 1024 * 1024)).toString('utf8'));
    } catch {
      throw Error('暂时无法读取微信页面，可打开原文后粘贴正文保存。');
    }
    const content = $('#js_content').first();
    if (!content.length || !content.text().trim() && !content.find('img').length) {
      throw Error('微信页面未返回正文，可能需要在微信中打开。可粘贴正文继续保存。');
    }
    title = $('#activity-name').text().trim() || $('meta[property="og:title"]').attr('content') || $('title').text().trim() || '公众号文章';
    author = $('#js_name').text().trim() || $('meta[property="og:article:author"]').attr('content') || '';
    await mkdir(folder, { recursive: true });
    content.find('script,style,iframe,video,audio,source,svg,mpvoice,mpvideo').remove();
    missingImages = await archiveImages($, content, url, id, folder);
    html = safeHtml($.html(content));
  }

  await mkdir(folder, { recursive: true });
  const article = { id, key, url: url.href, title, author, html, missingImages, savedAt: new Date().toISOString(), annotations: [] };
  await saveArticle(article);
  return article;
}

async function saveArticle(article) {
  const folder = join(library, article.id);
  const temp = join(folder, randomUUID() + '.tmp');
  await writeFile(temp, JSON.stringify(article, null, 2), 'utf8');
  await rename(temp, join(folder, 'Article.json'));
}

function sendJson(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
}

let mutationQueue = Promise.resolve();

function mutate(operation) {
  const result = mutationQueue.then(operation);
  mutationQueue = result.catch(() => {});
  return result;
}

createServer(async (request, response) => {
  response.setHeader('Content-Security-Policy', "default-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  response.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (request.headers.host !== '127.0.0.1:' + port) return sendJson(response, 403, { error: '请使用本地地址打开。' });
    const path = new URL(request.url, origin).pathname;
    if (request.method === 'DELETE') {
      if (request.headers.origin !== origin) return sendJson(response, 403, { error: '请求来源无效。' });
      const match = path.match(/^\/Api\/Articles\/([0-9a-f-]{36})$/);
      if (match) {
        const [, id] = match;
        await mutate(async () => {
          await mkdir(deletedArticles, { recursive: true });
          await rename(join(library, id), join(deletedArticles, id));
        });
        return sendJson(response, 200, { id });
      }
    }
    if (request.method === 'POST' || request.method === 'PUT') {
      if (request.headers.origin !== origin || request.headers['content-type'] !== 'application/json') {
        return sendJson(response, 403, { error: '请求来源无效。' });
      }
      const body = JSON.parse((await limitedBytes(request, 2 * 1024 * 1024)).toString('utf8'));
      if (request.method === 'POST' && path === '/Api/Articles') {
        return sendJson(response, 200, await mutate(() => importArticle(body)));
      }
      const id = path.split('/')[3];
      if (request.method === 'PUT' && idPattern.test(id) && path === '/Api/Articles/' + id + '/Annotations') {
        if (!Array.isArray(body) || body.length > 2000 || body.some(item =>
          !idPattern.test(item.id) || !Number.isSafeInteger(item.start) || !Number.isSafeInteger(item.end) ||
          item.start < 0 || item.end <= item.start || typeof item.quote !== 'string' || typeof item.note !== 'string' ||
          item.quote.length > 20000 || item.note.length > 5000 ||
          (item.color !== undefined && (item.kind !== 'highlight' || !highlightColors.has(item.color)))
        )) throw Error('高亮或备注数据无效。');
        await mutate(async () => {
          const article = await getArticle(id);
          article.annotations = body;
          await saveArticle(article);
        });
        return sendJson(response, 200, body);
      }
    }
    if (request.method === 'GET') {
      if (path === '/Api/Articles') return sendJson(response, 200, (await listArticles()).map(({ html, annotations, ...item }) => item));
      const detail = path.match(/^\/Api\/Articles\/([0-9a-f-]{36})$/);
      if (detail) return sendJson(response, 200, await getArticle(detail[1]));
      const staticFiles = { '/': 'Index.html', '/App.js': 'App.js', '/Style.css': 'Style.css' };
      const media = path.split('/');
      let file;
      if (Object.hasOwn(staticFiles, path)) file = join(root, 'Public', staticFiles[path]);
      if (media.length === 4 && media[1] === 'Media' && idPattern.test(media[2]) && assetPattern.test(media[3])) {
        file = join(library, media[2], media[3]);
      }
      if (file) {
        const bytes = await readFile(file);
        response.writeHead(200, { 'Content-Type': mime[extname(file)] });
        return response.end(bytes);
      }
    }
    sendJson(response, 404, { error: '未找到内容。' });
  } catch (error) {
    sendJson(response, error.code === 'ENOENT' ? 404 : 400, { error: error.message });
  }
}).listen(port, '127.0.0.1', () => console.log(origin));


