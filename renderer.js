const fs = require('fs');
const path = require('path');
const { clipboard } = require('electron');

const noteModal = document.getElementById('note-modal');
const noteTitleInput = document.getElementById('note-title-input');
const noteSaveBtn = document.getElementById('note-save-btn');
const noteCancelBtn = document.getElementById('note-cancel-btn');
let pendingNoteContent = '';

const bookList = document.getElementById('book-list');
const chapterContent = document.getElementById('chapter-content');
const searchBar = document.getElementById('search-bar');
const notesToggle = document.getElementById('notes-toggle');
const notesPanel = document.getElementById('notes-panel');
const notesList = document.getElementById('notes-list');
const savedNotesTab = document.getElementById('saved-notes-tab');
const closeNotesBtn = document.getElementById('close-notes');
const newNoteTab = document.getElementById('new-note-tab');

const kjvPath = path.join(__dirname, 'kjv.txt');
let kjvText = '';
let currentBook = '';
let currentChapter = '';

fs.readFile(kjvPath, 'utf8', (err, data) => {
  if (err) {
    chapterContent.textContent = 'Error loading KJV text.';
    console.error(err);
    return;
  }
  kjvText = data;
  loadBooks();
});

function loadBooks() {
  const lines = kjvText.split('\n');
  const bookSet = new Set();

  lines.forEach(line => {
    const match = line.match(/^([1-3]?\s?[A-Za-z]+(?: [A-Za-z]+)?)\s\d+:\d+/);
    if (match) {
      bookSet.add(match[1].trim());
    }
  });

  const books = Array.from(bookSet);
  books.forEach(book => {
    const div = document.createElement('div');
    div.className = 'book';
    div.textContent = book;
    div.onclick = () => loadChapters(book);
    bookList.appendChild(div);
  });
}

function loadChapters(book) {
  currentBook = book;
  chapterContent.innerHTML = '';
  const regex = new RegExp(`^${book} (\\d+):\\d+`, 'gm');
  const chapters = new Set();
  let match;
  while ((match = regex.exec(kjvText)) !== null) {
    chapters.add(match[1]);
  }

  [...chapters].forEach(ch => {
    const span = document.createElement('span');
    span.className = 'chapter';
    span.textContent = ch;
    span.onclick = () => loadChapter(book, ch);
    chapterContent.appendChild(span);
  });
}

function loadChapter(book, chapter) {
  currentBook = book;
  currentChapter = chapter;
  const regex = new RegExp(`^${book} ${chapter}:\\d+.*`, 'gm');
  const verses = kjvText.match(regex);
  if (!verses || verses.length === 0) {
    chapterContent.innerHTML = `<div>No verses found for ${book} ${chapter}</div>`;
    return;
  }

  chapterContent.innerHTML = `
    <div style="margin-bottom:1rem;"><strong>${book} ${chapter}</strong></div>
    ${verses.map(v => `<div class="verse">${v}</div>`).join('')}
  `;

  const navDiv = document.createElement('div');
  navDiv.style.marginTop = '1rem';

  const prevBtn = document.createElement('button');
  prevBtn.textContent = '◀ Previous';
  prevBtn.onclick = () => loadChapter(book, parseInt(chapter) - 1);

  const nextBtn = document.createElement('button');
  nextBtn.textContent = 'Next ▶';
  nextBtn.onclick = () => loadChapter(book, parseInt(chapter) + 1);

  navDiv.appendChild(prevBtn);
  navDiv.appendChild(nextBtn);
  chapterContent.appendChild(navDiv);
}

searchBar.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const query = searchBar.value.trim();
    if (!query) return;

    const refMatch = query.match(/^([1-3]?\s?[A-Za-z]+(?: [A-Za-z]+)?)\s(\d+):(\d+)$/);
    if (refMatch) {
      const [_, book, chapter, verse] = refMatch;
      const regex = new RegExp(`^${book} ${chapter}:${verse}.*`, 'gm');
      const match = kjvText.match(regex);
      chapterContent.innerHTML = match
        ? `<div><strong>${book} ${chapter}:${verse}</strong></div><div>${match[0]}</div>`
        : `<div>No match found for ${query}</div>`;
    } else {
      const matches = kjvText.split('\n').filter(line => line.toLowerCase().includes(query.toLowerCase()));
      chapterContent.innerHTML = `<div><strong>Search Results for "${query}"</strong></div>` +
        matches.map(line => {
          const refMatch = line.match(/^([1-3]?\s?[A-Za-z]+(?: [A-Za-z]+)?) (\d+):(\d+)/);
          if (refMatch) {
            const [_, book, chapter, verse] = refMatch;
            const verseText = line.replace(/^.*?\d+:\d+\s*/, '');
            return `<div class="verse"><span style="color:#ffd700; cursor:pointer;" onclick="loadChapter('${book}', '${chapter}')">${book} ${chapter}:${verse}</span> ${verseText}</div>`;
          } else {
            return `<div class="verse">${line}</div>`;
          }
        }).join('');
    }
  }
});

chapterContent.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const selection = document.getSelection();
  const selectedText = selection ? selection.toString().trim() : '';
  if (!selectedText) return;

  const menu = document.createElement('div');
  menu.style.position = 'absolute';
  menu.style.top = `${e.pageY}px`;
  menu.style.left = `${e.pageX}px`;
  menu.style.background = '#222';
  menu.style.border = '1px solid #444';
  menu.style.color = '#ffd700';
  menu.style.padding = '0.5rem';
  menu.style.zIndex = 1000;

  const copyBtn = document.createElement('div');
  copyBtn.textContent = 'Copy';
  copyBtn.style.cursor = 'pointer';
  copyBtn.onclick = () => {
    clipboard.writeText(selectedText);
    document.body.removeChild(menu);
  };

  const noteBtn = document.createElement('div');
  noteBtn.textContent = 'Send to Notes';
  noteBtn.style.cursor = 'pointer';
  noteBtn.onclick = () => {
    pendingNoteContent = selectedText;
    noteTitleInput.value = '';
    noteModal.style.display = 'block';
    document.body.removeChild(menu);
  };

  menu.appendChild(copyBtn);
  menu.appendChild(noteBtn);
  document.body.appendChild(menu);

  document.addEventListener('click', () => {
    if (document.body.contains(menu)) document.body.removeChild(menu);
  }, { once: true });
});

 function attachContextMenu(targetElement) {
  targetElement.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const selection = document.getSelection();
    const selectedText = selection ? selection.toString().trim() : '';

    const menu = document.createElement('div');
    menu.style.position = 'absolute';
    menu.style.top = `${e.pageY}px`;
    menu.style.left = `${e.pageX}px`;
    menu.style.background = '#222';
    menu.style.border = '1px solid #444';
    menu.style.color = '#ffd700';
    menu.style.padding = '0.5rem';
    menu.style.zIndex = 1000;

    if (selectedText) {
      const copyBtn = document.createElement('div');
      copyBtn.textContent = 'Copy';
      copyBtn.style.cursor = 'pointer';
      copyBtn.onclick = () => {
        clipboard.writeText(selectedText);
        document.body.removeChild(menu);
      };
      menu.appendChild(copyBtn);
    }

    const pasteBtn = document.createElement('div');
    pasteBtn.textContent = 'Paste';
    pasteBtn.style.cursor = 'pointer';
    pasteBtn.onclick = () => {
      try {
        const text = clipboard.readText();
        const active = document.activeElement;
        if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
          const start = active.selectionStart;
          const end = active.selectionEnd;
          const value = active.value;
          active.value = value.slice(0, start) + text + value.slice(end);
        }
      } catch (err) {
        console.error('Paste failed:', err);
      }
      document.body.removeChild(menu);
    };
    menu.appendChild(pasteBtn);

    document.body.appendChild(menu);
    document.addEventListener('click', () => {
      if (document.body.contains(menu)) document.body.removeChild(menu);
    }, { once: true });
  });
}

attachContextMenu(notesList);
attachContextMenu(document.getElementById('note-display-area'));

noteSaveBtn.onclick = () => {
  const title = noteTitleInput.value.trim();
  if (title) {
    saveNote(title, pendingNoteContent);
    renderNotesDropdown();
    notesPanel.classList.add('open');
  }
  noteModal.style.display = 'none';
};

noteCancelBtn.onclick = () => {
  noteModal.style.display = 'none';
};

notesToggle.onclick = () => {
  notesPanel.classList.toggle('open');
};

closeNotesBtn.onclick = () => {
  notesPanel.classList.remove('open');
};

savedNotesTab.onclick = () => {
  renderNotesDropdown();
  notesPanel.classList.add('open');
};

newNoteTab.onclick = () => {
  document.getElementById('notes-dropdown-container').innerHTML = '';
  document.getElementById('note-display-area').innerHTML = '';
  showNoteEditor();
  notesPanel.classList.add('open');
};

function saveNote(title, content) {
  const notes = JSON.parse(localStorage.getItem('spiritthread-notes') || '[]');
  const timestamp = new Date().toLocaleString();
  notes.push({ title, content, timestamp });
  localStorage.setItem('spiritthread-notes', JSON.stringify(notes));
}

function deleteNote(title) {
  let notes = JSON.parse(localStorage.getItem('spiritthread-notes') || '[]');
  notes = notes.filter(n => n.title !== title);
  localStorage.setItem('spiritthread-notes', JSON.stringify(notes));
}

function renderNotesDropdown() {
  const container = document.getElementById('notes-dropdown-container');
  const displayArea = document.getElementById('note-display-area');
  container.innerHTML = '';
  displayArea.innerHTML = '';
  container.style.display = 'block';

  const notes = JSON.parse(localStorage.getItem('spiritthread-notes') || '[]');
  if (notes.length === 0) {
    container.innerHTML = '<div>No saved notes yet.</div>';
    return;
  }

  const dropdown = document.createElement('select');
  dropdown.style.width = '100%';
  dropdown.style.marginBottom = '0.5rem';
  dropdown.onchange = () => {
    const selectedTitle = dropdown.value;
    const selectedNote = notes.find(n => n.title === selectedTitle);
    if (selectedNote) {
      displayNoteInArea(selectedNote, displayArea);
    }
  };

  notes.forEach(({ title }) => {
    const option = document.createElement('option');
    option.textContent = title;
    dropdown.appendChild(option);
  });

  container.appendChild(dropdown);
  dropdown.selectedIndex = notes.length - 1;
  displayNoteInArea(notes[notes.length - 1], displayArea);
}

function displayNoteInArea(note, target) {
  target.innerHTML = '';

  const container = document.createElement('div');
  container.className = 'note-entry';

  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.value = note.title;
  titleInput.style.width = '100%';
  titleInput.style.marginBottom = '0.5rem';
  titleInput.style.backgroundColor = '#000';
  titleInput.style.color = '#ffd700';
  titleInput.style.border = '1px solid #444';
  titleInput.style.padding = '0.5rem';

  const contentArea = document.createElement('textarea');
  contentArea.value = note.content;
  contentArea.style.width = '100%';
  contentArea.style.height = 'calc(100vh - 220px)';
  contentArea.style.backgroundColor = '#000';
  contentArea.style.color = '#ffd700';
  contentArea.style.border = '1px solid #444';
  contentArea.style.padding = '0.5rem';
  contentArea.style.fontSize = '1rem';
  contentArea.style.resize = 'vertical';

  const timestamp = document.createElement('div');
  timestamp.textContent = `Saved: ${note.timestamp}`;
  timestamp.style.fontSize = '0.8rem';
  timestamp.style.marginTop = '0.3rem';

  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = '🗑️ Delete';
  deleteBtn.onclick = () => {
    deleteNote(note.title);
    renderNotesDropdown();
  };

  const autoSave = () => {
    const notes = JSON.parse(localStorage.getItem('spiritthread-notes') || '[]');
    const targetNote = notes.find(n => n.title === note.title);
    if (targetNote) {
      targetNote.title = titleInput.value.trim();
      targetNote.content = contentArea.value.trim();
      targetNote.timestamp = new Date().toLocaleString();
      localStorage.setItem('spiritthread-notes', JSON.stringify(notes));
      timestamp.textContent = `Saved: ${targetNote.timestamp}`;
    }
  };

  titleInput.addEventListener('input', autoSave);
  contentArea.addEventListener('input', autoSave);

  container.appendChild(titleInput);
  container.appendChild(contentArea);
  container.appendChild(timestamp);
  container.appendChild(deleteBtn);
  target.appendChild(container);
}

function showNoteEditor() {
  notesList.innerHTML = '';

  const editor = document.createElement('div');
  editor.className = 'note-entry';

  const titleInput = document.createElement('input');
  titleInput.placeholder = 'Note Title';
  titleInput.style.width = '100%';
  titleInput.style.marginBottom = '0.5rem';
  titleInput.style.backgroundColor = '#000';
  titleInput.style.color = '#ffd700';
  titleInput.style.border = '1px solid #444';
  titleInput.style.padding = '0.5rem';

  const contentArea = document.createElement('textarea');
  contentArea.placeholder = 'Write your note here...';
  contentArea.style.width = '100%';
  contentArea.style.height = 'calc(100vh - 220px)';
  contentArea.style.backgroundColor = '#000';
  contentArea.style.color = '#ffd700';
  contentArea.style.border = '1px solid #444';
  contentArea.style.padding = '0.5rem';
  contentArea.style.fontSize = '1rem';
  contentArea.style.resize = 'vertical';

  const timestamp = document.createElement('div');
  timestamp.textContent = 'Saved: —';
  timestamp.style.fontSize = '0.8rem';
  timestamp.style.marginTop = '0.3rem';

  let saved = false;

  const autoSave = () => {
    const title = titleInput.value.trim();
    const content = contentArea.value.trim();
    if (!title || !content || saved) return;

    saveNote(title, content);
    saved = true;
    timestamp.textContent = `Saved: ${new Date().toLocaleString()}`;
    renderNotesDropdown();
  };

  titleInput.addEventListener('input', autoSave);
  contentArea.addEventListener('input', autoSave);

  editor.appendChild(titleInput);
  editor.appendChild(contentArea);
  editor.appendChild(timestamp);
  notesList.appendChild(editor);
}