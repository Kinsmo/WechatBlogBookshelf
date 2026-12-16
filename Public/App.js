const byId = id => document.getElementById(id);
const content = byId('Article');
const dialog = byId('ImportDialog');
const notes = byId('Notes');
const highlight = byId('Highlight');
const addNote = byId('AddNote');
const selectionMenu = byId('SelectionMenu');
let menuSelection;
let books = [];
let article;
let selection;
let activeNote;
let saving = false;
let openRequest = 0;
let toastTimer;

async function api(path, method = 'GET', data) {
  const options = { method };
  if (data !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}

function notify(message) {
  const status = byId('Status');
  status.textContent = message;
  status.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { status.hidden = true; }, 4500);
}

function create(tag, className, label) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (label !== undefined) element.textContent = label;
  return element;
}

function renderShelf() {
  const query = byId('Search').value.trim().toLowerCase();
  const matches = books.filter(book => (book.title + ' ' + book.author).toLowerCase().includes(query));
  byId('Count').textContent = books.length + ' 篇';
  byId('Books').replaceChildren(...matches.map(book => {
    const button = create('button', 'Book');
    button.setAttribute('aria-current', String(book.id === article?.id));
    button.append(create('span', '', book.title), create('small', '', book.author || '公众号文章'));
    button.addEventListener('click', () => openBook(book.id));
    return button;
  }));
  if (query && !matches.length) byId('Books').append(create('p', 'Muted', '没有找到相关文章'));
}

function toggleNotes(visible) {
  notes.hidden = !visible;
  byId('ToggleNotes').setAttribute('aria-expanded', String(visible));
}

function showArticle(item) {
  closeSelectionMenu();
  item.annotations = item.annotations.flatMap(annotation => {
    if (annotation.kind) return [annotation];
    const highlight = { ...annotation, kind: 'highlight', note: '' };
    if (!annotation.note) return [highlight];
    return [highlight, { ...annotation, id: crypto.randomUUID(), kind: 'note' }];
  });
  article = item;
  activeNote = null;
  selection = null;
  highlight.disabled = true;
  addNote.disabled = true;
  byId('Empty').hidden = true;
  byId('Reader').hidden = false;
  byId('Title').textContent = item.title;
  byId('Source').href = item.url;
  const date = new Date(item.savedAt).toLocaleDateString('zh-CN');
  byId('Meta').textContent = [item.author, '保存于 ' + date, item.missingImages ? item.missingImages + ' 张图片未能保存' : ''].filter(Boolean).join(' · ');
  toggleNotes(true);
  renderArticle();
  renderNotes();
  renderShelf();
}

async function openBook(id) {
  const request = ++openRequest;
  try {
    const item = await api('/Api/Articles/' + id);
    if (request === openRequest) showArticle(item);
  } catch (error) {
    notify(error.message);
  }
}

function compactBlankLines(parent) {
  const blankText = /^[\s\u200b\u200c\u200d\ufeff]*$/u;
  const blockTags = 'p,div,section,article,blockquote,header,footer,h1,h2,h3,h4,h5,h6';
  let breaks = 0;
  let blankBlocks = 0;
  for (const child of parent.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && blankText.test(child.data)) continue;
    if (child.nodeType === Node.COMMENT_NODE) continue;
    if (child instanceof HTMLElement && child.matches('br')) {
      breaks++;
      if (breaks > (blankBlocks ? 1 : 2)) child.hidden = true;
      continue;
    }
    if (child instanceof HTMLElement && child.matches(blockTags) &&
        blankText.test(child.textContent) && !child.querySelector('img,hr')) {
      blankBlocks++;
      if (blankBlocks > 1 || breaks > 1) child.hidden = true;
      continue;
    }
    breaks = 0;
    blankBlocks = 0;
    if (child instanceof HTMLElement && !child.matches('pre,code')) compactBlankLines(child);
  }
}

function renderArticle() {
  content.innerHTML = article.html;
  compactBlankLines(content);
  const annotations = article.annotations.filter(item => item.kind === 'highlight').sort((a, b) => a.start - b.start);
  if (!annotations.length) return;
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let offset = 0;
  let firstAnnotation = 0;
  for (const node of nodes) {
    const text = node.data;
    const end = offset + text.length;
    while (annotations[firstAnnotation]?.end <= offset) firstAnnotation++;
    if (annotations[firstAnnotation]?.start < end) {
      const fragment = document.createDocumentFragment();
      let previous = 0;
      for (let index = firstAnnotation; index < annotations.length && annotations[index].start < end; index++) {
        const item = annotations[index];
        const start = Math.max(previous, item.start - offset);
        const stop = Math.min(text.length, item.end - offset);
        if (stop <= start) continue;
        fragment.append(text.slice(previous, start));
        const mark = create('mark', '', text.slice(start, stop));
        mark.dataset.note = item.id;
        fragment.append(mark);
        previous = stop;
      }
      fragment.append(text.slice(previous));
      node.replaceWith(fragment);
    }
    offset = end;
  }
  updateActiveNote();
}

function updateActiveNote() {
  for (const element of document.querySelectorAll('[data-note]')) {
    element.classList.toggle('Active', element.dataset.note === activeNote);
  }
}

function selectNote(id, scrollTarget) {
  activeNote = id;
  toggleNotes(true);
  updateActiveNote();
  const target = document.querySelector(scrollTarget + '[data-note="' + id + '"]');
  if (target) {
    target.scrollIntoView({ block: 'nearest' });
  } else if (scrollTarget === 'mark') {
    const item = article.annotations.find(annotation => annotation.id === id);
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    let offset = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      offset += node.length;
      if (offset > item.start) {
        node.parentElement.scrollIntoView({ block: 'center' });
        break;
      }
    }
  }
}

function renderNotes() {
  const list = byId('NoteList');
  list.replaceChildren();
  if (!article.annotations.length) {
    list.append(create('p', 'Muted', '选中正文里的文字，可添加高亮或单独写备注。'));
    return;
  }
  for (const item of [...article.annotations].sort((a, b) => a.start - b.start)) {
    const card = create('div', 'Note');
    card.dataset.note = item.id;
    const quote = create('button', 'Quote', item.quote);
    quote.addEventListener('click', () => selectNote(item.id, 'mark'));
    const actions = create('div', 'NoteActions');
    let input;
    if (item.kind === 'note') {
      input = create('textarea');
      input.rows = 3;
      input.maxLength = 5000;
      input.value = item.note;
      input.placeholder = '写下你的备注…';
      input.setAttribute('aria-label', '备注');
      const save = create('button', '', '保存备注');
      save.addEventListener('click', async () => {
        save.disabled = true;
        const updated = article.annotations.map(note => note.id === item.id ? { ...note, note: input.value } : note);
        if (await saveAnnotations(updated)) notify('备注已保存');
        save.disabled = false;
      });
      actions.append(save);
    }
    card.classList.toggle('HighlightEntry', item.kind === 'highlight');
    const remove = create('button', '', item.kind === 'note' ? '移除备注' : '移除高亮');
    remove.addEventListener('click', async () => {
      if (item.kind === 'note' && input.value && !confirm('移除这条备注？')) return;
      const current = article;
      if (await saveAnnotations(article.annotations.filter(note => note.id !== item.id)) && article === current) {
        card.remove();
        if (!article.annotations.length) renderNotes();
      }
    });
    actions.append(remove);
    card.append(quote);
    if (input) card.append(input);
    card.append(actions);
    list.append(card);
  }
  updateActiveNote();
}

async function saveAnnotations(annotations) {
  if (saving) {
    notify('正在保存，请稍后再试。');
    return false;
  }
  const current = article;
  saving = true;
  try {
    current.annotations = await api('/Api/Articles/' + current.id + '/Annotations', 'PUT', annotations);
    if (current === article) renderArticle();
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  } finally {
    saving = false;
  }
}

function readSelection() {
  const current = getSelection();
  if (!current || current.isCollapsed || !current.rangeCount) {
    selection = null;
  } else {
    const range = current.getRangeAt(0);
    if (!content.contains(range.startContainer) || !content.contains(range.endContainer)) {
      selection = null;
    } else {
      const prefix = document.createRange();
      prefix.selectNodeContents(content);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      const quote = range.toString();
      selection = quote.trim() ? { start, end: start + quote.length, quote } : null;
    }
  }
  highlight.disabled = !selection;
  addNote.disabled = !selection;
}

async function addAnnotation(selected, kind) {
  if (!selected) return;
  const isNote = kind === 'note';
  if (!isNote && article.annotations.some(item =>
    item.kind === 'highlight' && item.start < selected.end && selected.start < item.end
  )) {
    notify('所选文字与已有高亮重叠。');
    return;
  }
  const current = article;
  const item = { ...selected, id: crypto.randomUUID(), kind, note: '' };
  getSelection()?.removeAllRanges();
  const drafts = new Map([...notes.querySelectorAll('.Note textarea')].map(input => [
    input.closest('.Note').dataset.note, input.value,
  ]));
  if (!await saveAnnotations([...article.annotations, item]) || article !== current) return;
  renderNotes();
  for (const input of notes.querySelectorAll('.Note textarea')) {
    const id = input.closest('.Note').dataset.note;
    if (drafts.has(id)) input.value = drafts.get(id);
  }
  if (isNote) {
    selectNote(item.id, '.Note');
    notes.querySelector('.Note.Active textarea')?.focus({ preventScroll: true });
  }
}

for (const [button, kind] of [[highlight, 'highlight'], [addNote, 'note']]) {
  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', () => addAnnotation(selection, kind));
}

function closeSelectionMenu() {
  selectionMenu.hidden = true;
  menuSelection = null;
}

content.addEventListener('contextmenu', event => {
  closeSelectionMenu();
  readSelection();
  if (!selection) return;
  event.preventDefault();
  menuSelection = selection;
  selectionMenu.hidden = false;
  const margin = 8;
  selectionMenu.style.left = Math.max(margin, Math.min(event.clientX, innerWidth - selectionMenu.offsetWidth - margin)) + 'px';
  selectionMenu.style.top = Math.max(margin, Math.min(event.clientY, innerHeight - selectionMenu.offsetHeight - margin)) + 'px';
});

for (const [id, kind] of [['MenuHighlight', 'highlight'], ['MenuNote', 'note']]) {
  const button = byId(id);
  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', () => {
    const selected = menuSelection;
    closeSelectionMenu();
    addAnnotation(selected, kind);
  });
}
document.addEventListener('pointerdown', event => {
  if (!selectionMenu.contains(event.target)) closeSelectionMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSelectionMenu();
});
window.addEventListener('resize', closeSelectionMenu);
window.addEventListener('scroll', closeSelectionMenu, true);

document.addEventListener('selectionchange', readSelection);
byId('ToggleNotes').addEventListener('click', () => toggleNotes(notes.hidden));
byId('Search').addEventListener('input', renderShelf);
byId('OpenImport').addEventListener('click', () => dialog.showModal());
byId('EmptyImport').addEventListener('click', () => dialog.showModal());
byId('CloseImport').addEventListener('click', () => dialog.close());

byId('ImportForm').addEventListener('submit', async event => {
  event.preventDefault();
  const status = byId('ImportStatus');
  const button = byId('SaveImport');
  button.disabled = true;
  status.textContent = '正在保存文章和图片…';
  try {
    const item = await api('/Api/Articles', 'POST', {
      url: byId('Url').value.trim(),
      title: byId('Manual').open ? byId('ManualTitle').value : '',
      text: byId('Manual').open ? byId('ManualText').value : '',
    });
    const { html, annotations, ...book } = item;
    if (!books.some(existing => existing.id === book.id)) books.unshift(book);
    openRequest++;
    byId('Search').value = '';
    dialog.close();
    event.target.reset();
    byId('Manual').open = false;
    status.textContent = '';
    showArticle(item);
    notify('文章已保存在本地');
  } catch (error) {
    status.textContent = error.message;
    byId('Manual').open = true;
  } finally {
    button.disabled = false;
  }
});

try {
  const initial = await api('/Api/Articles');
  const currentIds = new Set(books.map(book => book.id));
  books.push(...initial.filter(book => !currentIds.has(book.id)));
  renderShelf();
  if (books.length && !article && !openRequest) await openBook(books[0].id);
} catch (error) {
  notify(error.message);
}



