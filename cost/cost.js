const STORAGE_KEY = 'cnst_items';
let currentFilter = 'all';
let periodMode = 'calendar';

function setPeriodMode(mode) {
  periodMode = mode;
  renderList();
}

function getPeriodKey(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (d >= 16) {
    return `${y}-${String(m).padStart(2, '0')}`;
  } else {
    const prev = new Date(y, m - 2, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  }
}

function formatPeriodLabel(key) {
  if (periodMode === 'calendar') {
    const [y, m] = key.split('-');
    return `${y}/${m}`;
  } else {
    const [y, m] = key.split('-').map(Number);
    const next = new Date(y, m, 1);
    const ny = next.getFullYear();
    const nm = String(next.getMonth() + 1).padStart(2, '0');
    return `${y}/${String(m).padStart(2, '0')}/16〜${ny}/${nm}/15`;
  }
}


function addMonths(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1 + n, 1);
  const ty = target.getFullYear();
  const tm = target.getMonth();
  const lastDay = new Date(ty, tm + 1, 0).getDate();
  const td = Math.min(d, lastDay);
  return `${ty}-${String(tm + 1).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
}

function setFilter(cat, btn) {
  currentFilter = cat;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderList();
}

function loadItems() {
return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function saveItems(items) {
localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function saveItem() {
const date   = document.getElementById('inputDate').value;
const name   = document.getElementById('inputName').value.trim();
const amount   = parseFloat(document.getElementById('inputAmount').value);
const category = document.getElementById('inputCategory').value;

if (!date)         { alert('日付を入力してください'); return; }
if (!name)         { alert('名称を入力してください'); return; }
if (isNaN(amount) || amount < 0) { alert('正しい金額を入力してください'); return; }

const items = loadItems();
items.push({ id: Date.now(), date, name, amount, category });

if (category === 'サブスク') {
  for (let i = 1; i <= 3; i++) {
    items.push({ id: Date.now() + i, date: addMonths(date, i), name, amount, category, autoAdded: true });
  }
}

saveItems(items);

document.getElementById('inputName').value   = '';
document.getElementById('inputAmount').value = '';

renderList();
}

function deleteItem(id) {
const items = loadItems().filter(i => i.id !== id);
saveItems(items);
renderList();
}

function renderList() {
const allItems = loadItems();
const items = currentFilter === 'all'
    ? allItems
    : allItems.filter(i => (i.category || 'その他') === currentFilter);
const wrap  = document.getElementById('tableWrap');
const badge = document.getElementById('countBadge');
const totalRow = document.getElementById('totalRow');

badge.textContent = `${items.length} 件`;

if (items.length === 0) {
    wrap.innerHTML = '<p class="empty-msg">まだデータがありません</p>';
    totalRow.style.display = 'none';
    renderMonthly([]);
    return;
}

const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
const total  = sorted.reduce((s, i) => s + i.amount, 0);

const rows = sorted.map(item => `
    <tr>
    <td class="col-date">${formatDate(item.date)}</td>
    <td class="col-name">${escHtml(item.name)}${item.autoAdded ? ' <span class="auto-badge">自動</span>' : ''}</td>
    <td class="col-category"><span class="cat-badge cat-${escHtml(item.category || 'その他')}">${escHtml(item.category || 'その他')}</span></td>
    <td class="col-amount">¥${item.amount.toLocaleString()}</td>
    <td class="col-del">
        <button class="btn btn-delete" onclick="deleteItem(${item.id})">削除</button>
    </td>
    </tr>
`).join('');

wrap.innerHTML = `
    <table>
    <thead>
        <tr>
        <th>日付</th>
        <th>名称</th>
        <th>カテゴリー</th>
        <th style="text-align:right">金額</th>
        <th></th>
        </tr>
    </thead>
    <tbody>${rows}</tbody>
    </table>
`;

document.getElementById('totalAmount').textContent = `¥${total.toLocaleString()}`;
totalRow.style.display = 'flex';

renderMonthly(sorted);
}

function exportCSV() {
const items = loadItems();
if (items.length === 0) { alert('エクスポートするデータがありません'); return; }

const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
const total  = sorted.reduce((s, i) => s + i.amount, 0);

const BOM = '﻿';
const header = '日付,名称,カテゴリー,金額\r\n';
const dataRows = sorted.map(i => {
    return `${i.date},${csvEsc(i.name)},${csvEsc(i.category || 'その他')},${i.amount}`
}).join('\r\n');
const totalLine = `\r\n合計,,${total}`;


const csv = BOM + header + dataRows + totalLine;
const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
const url  = URL.createObjectURL(blob);
const a    = document.createElement('a');
a.href     = url;
a.download = `費用管理_${new Date().toISOString().slice(0,10)}.csv`;
a.click();
URL.revokeObjectURL(url);
}

function formatDate(str) {
if (!str) return '';
const [y, m, d] = str.split('-');
return `${y}/${m}/${d}`;
}

function escHtml(str) {
return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function csvEsc(str) {
if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g,'""')}"`;
}
return str;
}

// 初期表示 & 今日の日付をセット
document.addEventListener('DOMContentLoaded', () => {
document.getElementById('inputDate').value = new Date().toISOString().slice(0,10);
renderList();
});

// Enterキーで保存
document.addEventListener('keydown', e => {
if (e.key === 'Enter' && (e.target.id === 'inputName' || e.target.id === 'inputAmount')) {
    saveItem();
}
});


function renderMonthly(items) {
    const wrap = document.getElementById('monthlyWrap');

    const grouped = items.reduce((acc, item) => {
        const key = periodMode === 'calendar'
            ? item.date.slice(0, 7)
            : getPeriodKey(item.date);
        acc[key] = (acc[key] || 0) + item.amount;
        return acc;
    }, {});

    const rows = Object.keys(grouped).sort().map(key => `
        <tr>
            <td>${formatPeriodLabel(key)}</td>
            <td style="text-align:right">¥${grouped[key].toLocaleString()}</td>
        </tr>
    `).join('');

    const emptyRow = `<tr><td colspan="2" class="empty-msg" style="padding:20px 0">データがありません</td></tr>`;

    wrap.innerHTML = `
        <div class="monthly-header">
            <h2>月次集計</h2>
            <div class="period-tabs">
                <button class="period-btn${periodMode === 'calendar' ? ' active' : ''}" onclick="setPeriodMode('calendar')">月初〜月末</button>
                <button class="period-btn${periodMode === '16-15' ? ' active' : ''}" onclick="setPeriodMode('16-15')">16日〜翌15日</button>
            </div>
        </div>
        <table>
            <thead>
                <tr><th>期間</th><th style="text-align:right">合計</th></tr>
            </thead>
            <tbody>${rows || emptyRow}</tbody>
        </table>
    `;
}

/**
function countByName() {
    const items = loadItems();

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const monthStr = String(month).padStart(2, "0");
    const thisMonth = `${year}-${monthStr}`;
    console.log("thisMonth:", thisMonth);

    const monthItems = items.filter((item) => {
        return item.date.slice(0,7) === thisMonth;
    });

    const counts = monthItems.reduce((acc, item) => {
        if (acc[item.name] === undefined) {
            acc[item.name] = 0;
        }
        acc[item.name] = acc[item.name] + 1;
        return acc;
    }, {});
    console.log(counts);
    return counts;
}

function renderMonthly() {
    const counts = countByName();
    const wrap = document.getElementById('monthlyWrap');

    wrap.innerHTML = '<h2>今月の回数</h2>';

    const names = Object.keys(counts);

    names.forEach((name) => {
        const row = document.createElement('div');

        row.textContent = `${name} : 今月${counts[name]}回`;

        if (counts[name] >= 5) {
            row.textContent = "⚠️" + row.textContent;
            row.className = "alert-row";

        }

        wrap.appendChild(row);

    });


}

renderMonthly();
*/