'use strict';

const input = document.getElementById('input');
const preview = document.getElementById('preview');
const charCount = document.getElementById('charCount');
const wordCount = document.getElementById('wordCount');
const changeCount = document.getElementById('changeCount');
const changesContainer = document.getElementById('changesContainer');

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Сжатие двойных пробелов
function fixSpaces(text) {
  let changes = 0;
  const result = text.replace(/[ \t]{2,}/g, (match) => {
    changes++;
    return ' ';
  });
  return { text: result, changes };
}

// Замена прямых кавычек на «ёлочки»
// "текст" → «текст»
// Вложенные: "текст "вложено" продолжение" → «текст „вложено" продолжение»
function fixQuotes(text) {
  let changes = 0;

  // Сначала заменяем прямые двойные кавычки на «»
  let result = text.replace(/"([^"]+?)"/g, (match, inner) => {
    changes++;
    return '«' + inner + '»';
  });

  // Вложенные «ёлочки» внутри уже расставленных: «…«…»…» → «…„…"…»
  result = result.replace(/«([^«»]*)«([^«»]*)»([^«»]*)»/g, (match, before, inner, after) => {
    changes++;
    return '«' + before + '„' + inner + '"' + after + '»';
  });

  return { text: result, changes };
}

// Замена дефиса на тире в роли тире (пробел-дефис-пробел или начало строки)
function fixDashes(text) {
  let changes = 0;

  // Диалоговое тире в начале строки: "- Слово" → "— Слово"
  let result = text.replace(/^- /gm, () => {
    changes++;
    return '— ';
  });

  // Тире между словами через пробел: " - " → " — "
  result = result.replace(/ - /g, () => {
    changes++;
    return ' — ';
  });

  return { text: result, changes };
}

// Удаление одиночных переносов строк внутри абзацев
// Два и более переноса подряд — граница абзаца, сохраняется
function fixLineBreaks(text) {
  let changes = 0;

  // Нормализуем концы строк
  const result = text.replace(/([^\n])\n(?!\n)/g, (match, before) => {
    changes++;
    return before + ' ';
  });

  return { text: result, changes };
}

// Построение HTML с подсветкой изменённых фрагментов через diff по символам
function buildHighlightedHtml(original, processed) {
  // Используем простой посимвольный LCS-diff для коротких текстов,
  // для длинных — сегментный подход по словам/фрагментам.
  // Выбираем сегментный подход по токенам (слова + разделители).
  const tokenize = (str) => str.match(/\S+|\s+/g) || [];

  const origTokens = tokenize(original);
  const procTokens = tokenize(processed);

  const n = origTokens.length;
  const m = procTokens.length;

  // LCS по токенам (DP, O(n*m))
  // Ограничиваем размер для производительности
  if (n * m > 200000) {
    // Fallback: просто escapeHtml без подсветки
    return escapeHtml(processed);
  }

  const dp = new Uint16Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (origTokens[i] === procTokens[j]) {
        dp[i * (m + 1) + j] = dp[(i + 1) * (m + 1) + (j + 1)] + 1;
      } else {
        const a = dp[(i + 1) * (m + 1) + j];
        const b = dp[i * (m + 1) + (j + 1)];
        dp[i * (m + 1) + j] = a > b ? a : b;
      }
    }
  }

  // Восстанавливаем путь
  let html = '';
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && origTokens[i] === procTokens[j]) {
      html += escapeHtml(procTokens[j]);
      i++; j++;
    } else if (j < m && (i >= n || dp[i * (m + 1) + (j + 1)] >= dp[(i + 1) * (m + 1) + j])) {
      // Добавленный токен — подсвечиваем
      html += '<span class="highlight">' + escapeHtml(procTokens[j]) + '</span>';
      j++;
    } else {
      // Удалённый токен из оригинала — пропускаем
      i++;
    }
  }

  return html;
}

function processText() {
  const raw = input.value;

  let totalChanges = 0;
  let text = raw;

  const r1 = fixLineBreaks(text);
  text = r1.text;
  totalChanges += r1.changes;

  const r2 = fixSpaces(text);
  text = r2.text;
  totalChanges += r2.changes;

  const r3 = fixQuotes(text);
  text = r3.text;
  totalChanges += r3.changes;

  const r4 = fixDashes(text);
  text = r4.text;
  totalChanges += r4.changes;

  preview.innerHTML = buildHighlightedHtml(raw, text);

  changeCount.textContent = totalChanges;
  changesContainer.style.display = totalChanges > 0 ? 'flex' : 'none';

  charCount.textContent = raw.length;
  wordCount.textContent = raw.trim() ? raw.trim().split(/\s+/).length : 0;
}

function clearText() {
  input.value = '';
  preview.innerHTML = '';
  changeCount.textContent = '0';
  changesContainer.style.display = 'none';
  charCount.textContent = '0';
  wordCount.textContent = '0';
}

function copyText() {
  navigator.clipboard.writeText(preview.innerText).then(() => {
    const btn = document.querySelector('.panel:last-child .panel-header button');
    const orig = btn.textContent;
    btn.textContent = 'Скопировано!';
    setTimeout(() => { btn.textContent = orig; }, 1500);
  });
}

input.addEventListener('input', processText);
processText();
