/* ===================================================
   Expense & Budget Visualizer — app.js
   Features: custom categories, monthly summary,
             sorting, budget highlight, dark/light mode
   =================================================== */

// ── Storage keys ──────────────────────────────────────
const KEY_TRANSACTIONS  = 'expense-visualizer-transactions';
const KEY_CUSTOM_CATS   = 'expense-visualizer-custom-cats';
const KEY_BUDGET        = 'expense-visualizer-budget';
const KEY_THEME         = 'expense-visualizer-theme';

// ── Default categories ────────────────────────────────
const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Fun', 'Bills', 'Healthcare', 'Education'];

// ── State ─────────────────────────────────────────────
let transactions   = [];
let customCategories = [];
let budgetLimit    = 0;
let chartInstance  = null;
let currentSort    = 'date-desc';
let viewMonth      = new Date(); // month currently shown in summary

// ── DOM refs ─────────────────────────────────────────
const form            = document.getElementById('transaction-form');
const inputName       = document.getElementById('item-name');
const inputAmount     = document.getElementById('amount');
const inputCat        = document.getElementById('category');
const errName         = document.getElementById('error-name');
const errAmount       = document.getElementById('error-amount');
const errCat          = document.getElementById('error-category');
const balanceEl       = document.getElementById('balance-amount');
const listEl          = document.getElementById('transaction-list');
const chartCanvas     = document.getElementById('spending-chart');
const chartFallback   = document.getElementById('chart-fallback');
const chartEmpty      = document.getElementById('chart-empty');
const themeToggle     = document.getElementById('theme-toggle');
const themeIcon       = document.getElementById('theme-icon');
const monthLabel      = document.getElementById('month-label');
const monthDisplay    = document.getElementById('month-display');
const btnPrevMonth    = document.getElementById('btn-prev-month');
const btnNextMonth    = document.getElementById('btn-next-month');
const monthlySummary  = document.getElementById('monthly-summary');
const sortSelect      = document.getElementById('sort-select');
const newCatInput     = document.getElementById('new-category-input');
const btnAddCat       = document.getElementById('btn-add-category');
const errCustomCat    = document.getElementById('error-custom-cat');
const customCatList   = document.getElementById('custom-cat-list');
const budgetInput     = document.getElementById('budget-input');
const btnSetBudget    = document.getElementById('btn-set-budget');
const budgetStatus    = document.getElementById('budget-status');

// ── Storage helpers ───────────────────────────────────
function storageGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch { return fallback; }
}

function storageSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* silent */ }
}

// ── Pure helpers ──────────────────────────────────────
function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString() + Math.random().toString(36).slice(2);
}

function formatCurrency(value) {
  return '$' + Number(value).toFixed(2);
}

function computeBalance(list) {
  return list.reduce((s, t) => s + t.amount, 0);
}

function computeCategoryTotals(list) {
  const totals = {};
  list.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });
  return totals;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function allCategories() {
  return [...DEFAULT_CATEGORIES, ...customCategories];
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(date) {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function isSameMonth(dateStr, refDate) {
  const d = new Date(dateStr);
  return d.getFullYear() === refDate.getFullYear() && d.getMonth() === refDate.getMonth();
}

// ── Validation ────────────────────────────────────────
function validateForm(name, amount, category) {
  const errors = { name: null, amount: null, category: null };
  if (!name.trim()) errors.name = 'Item name is required';

  const trimAmt = String(amount).trim();
  if (!trimAmt) errors.amount = 'Amount is required';
  else if (isNaN(parseFloat(trimAmt))) errors.amount = 'Amount must be a valid number';
  else if (parseFloat(trimAmt) <= 0) errors.amount = 'Amount must be a positive number';

  if (!category) errors.category = 'Please select a category';
  else if (!allCategories().includes(category)) errors.category = 'Invalid category';

  return { valid: !errors.name && !errors.amount && !errors.category, errors };
}

function showErrors(errors) {
  errName.textContent   = errors.name     || '';
  errAmount.textContent = errors.amount   || '';
  errCat.textContent    = errors.category || '';
  inputName.classList.toggle('input-error',   !!errors.name);
  inputAmount.classList.toggle('input-error', !!errors.amount);
  inputCat.classList.toggle('input-error',    !!errors.category);
}

function clearErrors() {
  showErrors({ name: null, amount: null, category: null });
}

// ── Sorting ───────────────────────────────────────────
function sortedTransactions(list, mode) {
  const copy = [...list];
  switch (mode) {
    case 'date-asc':     return copy.sort((a, b) => new Date(a.date) - new Date(b.date));
    case 'amount-desc':  return copy.sort((a, b) => b.amount - a.amount);
    case 'amount-asc':   return copy.sort((a, b) => a.amount - b.amount);
    case 'category-asc': return copy.sort((a, b) => a.category.localeCompare(b.category));
    default:             return copy.sort((a, b) => new Date(b.date) - new Date(a.date));
  }
}

// ── Mutations ─────────────────────────────────────────
function addTransaction(name, amount, category) {
  transactions.push({
    id: generateId(),
    name: name.trim(),
    amount: parseFloat(parseFloat(amount).toFixed(2)),
    category,
    date: new Date().toISOString()
  });
  storageSet(KEY_TRANSACTIONS, transactions);
  renderAll();
}

function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  storageSet(KEY_TRANSACTIONS, transactions);
  renderAll();
}

// ── Theme ─────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
  storageSet(KEY_THEME, theme);
  if (chartInstance) renderChart(transactions);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ── Custom Categories ─────────────────────────────────
function addCustomCategory(name) {
  const trimmed = name.trim();
  if (!trimmed) { errCustomCat.textContent = 'Category name is required'; return; }
  if (allCategories().map(c => c.toLowerCase()).includes(trimmed.toLowerCase())) {
    errCustomCat.textContent = 'Category already exists'; return;
  }
  errCustomCat.textContent = '';
  customCategories.push(trimmed);
  storageSet(KEY_CUSTOM_CATS, customCategories);
  renderCategorySelect();
  renderCustomCatList();
}

function removeCustomCategory(name) {
  customCategories = customCategories.filter(c => c !== name);
  storageSet(KEY_CUSTOM_CATS, customCategories);
  renderCategorySelect();
  renderCustomCatList();
}

function renderCategorySelect() {
  // Keep default options, rebuild custom ones
  const existing = Array.from(inputCat.options).map(o => o.value);
  // Remove old custom options (not in DEFAULT_CATEGORIES and not empty)
  Array.from(inputCat.options).forEach(o => {
    if (o.value && !DEFAULT_CATEGORIES.includes(o.value)) o.remove();
  });
  customCategories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    inputCat.appendChild(opt);
  });
}

function renderCustomCatList() {
  customCatList.innerHTML = '';
  if (customCategories.length === 0) {
    customCatList.innerHTML = '<span style="font-size:0.78rem;color:var(--text-muted)">No custom categories yet.</span>';
    return;
  }
  customCategories.forEach(cat => {
    const tag = document.createElement('span');
    tag.className = 'cat-tag';
    tag.innerHTML = `${escapeHtml(cat)}
      <button class="cat-tag-remove" data-cat="${escapeHtml(cat)}" aria-label="Remove ${escapeHtml(cat)}">&#x2715;</button>`;
    customCatList.appendChild(tag);
  });
}

// ── Budget ────────────────────────────────────────────
function setBudget(value) {
  const parsed = parseFloat(value);
  budgetLimit = isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  storageSet(KEY_BUDGET, budgetLimit);
  budgetInput.value = budgetLimit > 0 ? budgetLimit : '';
  renderBudgetStatus();
  renderList(transactions); // re-render to update highlights
}

function renderBudgetStatus() {
  if (budgetLimit <= 0) { budgetStatus.className = 'budget-status'; budgetStatus.textContent = ''; return; }
  const total = computeBalance(transactions);
  const pct = (total / budgetLimit) * 100;
  if (pct >= 100) {
    budgetStatus.className = 'budget-status over';
    budgetStatus.textContent = `⚠️ Over budget! Spent ${formatCurrency(total)} of ${formatCurrency(budgetLimit)}`;
    balanceEl.classList.add('over-budget');
  } else if (pct >= 80) {
    budgetStatus.className = 'budget-status warn';
    budgetStatus.textContent = `⚡ ${pct.toFixed(0)}% of budget used (${formatCurrency(total)} / ${formatCurrency(budgetLimit)})`;
    balanceEl.classList.remove('over-budget');
  } else {
    budgetStatus.className = 'budget-status ok';
    budgetStatus.textContent = `✓ ${formatCurrency(total)} of ${formatCurrency(budgetLimit)} (${pct.toFixed(0)}% used)`;
    balanceEl.classList.remove('over-budget');
  }
}

// ── Render: Balance ───────────────────────────────────
function renderBalance(list) {
  balanceEl.textContent = formatCurrency(computeBalance(list));
}

// ── Render: Monthly Summary ───────────────────────────
function renderMonthlySummary() {
  monthDisplay.textContent = formatMonthLabel(viewMonth);
  monthLabel.textContent   = formatMonthLabel(new Date()); // current month in header

  const monthTx = transactions.filter(t => isSameMonth(t.date, viewMonth));
  monthlySummary.innerHTML = '';

  if (monthTx.length === 0) {
    monthlySummary.innerHTML = '<p class="summary-empty">No transactions this month.</p>';
    return;
  }

  const total = computeBalance(monthTx);
  const totals = computeCategoryTotals(monthTx);

  // Total card
  const totalCard = document.createElement('div');
  totalCard.className = 'summary-item';
  totalCard.innerHTML = `<div class="s-label">Total</div>
    <div class="s-value">${formatCurrency(total)}</div>
    <div class="s-count">${monthTx.length} item${monthTx.length !== 1 ? 's' : ''}</div>`;
  monthlySummary.appendChild(totalCard);

  // Per-category cards
  Object.entries(totals).sort((a, b) => b[1] - a[1]).forEach(([cat, amt]) => {
    const count = monthTx.filter(t => t.category === cat).length;
    const card = document.createElement('div');
    card.className = 'summary-item';
    card.innerHTML = `<div class="s-label">${escapeHtml(cat)}</div>
      <div class="s-value">${formatCurrency(amt)}</div>
      <div class="s-count">${count} item${count !== 1 ? 's' : ''}</div>`;
    monthlySummary.appendChild(card);
  });
}

// ── Render: List ──────────────────────────────────────
function renderList(list) {
  listEl.innerHTML = '';
  if (list.length === 0) {
    const li = document.createElement('li');
    li.className = 'list-empty';
    li.textContent = 'No transactions yet. Add one above!';
    listEl.appendChild(li);
    return;
  }

  const sorted = sortedTransactions(list, currentSort);
  sorted.forEach(t => {
    const isOver = budgetLimit > 0 && t.amount > budgetLimit;
    const li = document.createElement('li');
    li.className = 'transaction-item' + (isOver ? ' over-limit' : '');
    li.dataset.id = t.id;

    const catKey = t.category.toLowerCase().replace(/\s+/g, '-');
    const isDefault = DEFAULT_CATEGORIES.includes(t.category);
    const badgeClass = isDefault ? `badge-${catKey}` : 'badge-custom';

    const dateStr = t.date
      ? new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : '';

    li.innerHTML = `
      <div class="transaction-info">
        <span class="transaction-name">${escapeHtml(t.name)}</span>
        <div class="transaction-meta">
          <span class="category-badge ${badgeClass}">${escapeHtml(t.category)}</span>
          <span class="transaction-date">${dateStr}</span>
        </div>
      </div>
      <div class="transaction-right">
        ${isOver ? '<span class="over-limit-icon" title="Exceeds budget limit">⚠️</span>' : ''}
        <span class="transaction-amount">${formatCurrency(t.amount)}</span>
        <button class="btn-delete" aria-label="Delete ${escapeHtml(t.name)}" data-id="${t.id}">&#x2715;</button>
      </div>`;
    listEl.appendChild(li);
  });
}

// ── Render: Chart ─────────────────────────────────────
function renderChart(list) {
  if (typeof Chart === 'undefined') {
    chartCanvas.classList.add('hidden');
    chartFallback.classList.remove('hidden');
    return;
  }

  const totals = computeCategoryTotals(list);
  const labels = Object.keys(totals);
  const values = Object.values(totals);
  const hasData = values.some(v => v > 0);

  if (!hasData) {
    chartCanvas.classList.add('hidden');
    chartEmpty.classList.remove('hidden');
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
    return;
  }

  chartCanvas.classList.remove('hidden');
  chartEmpty.classList.add('hidden');
  chartFallback.classList.add('hidden');

  // Generate colors — defaults first, then hsl for custom
  const palette = ['#4ade80','#60a5fa','#f472b6','#fb923c','#a78bfa','#34d399','#f87171','#fbbf24'];
  const bgColors     = labels.map((_, i) => palette[i % palette.length]);
  const borderColors = bgColors;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  const data = {
    labels,
    datasets: [{
      data: values,
      backgroundColor: bgColors,
      borderColor: isDark ? '#1a1a2e' : '#fff',
      borderWidth: 2,
      hoverOffset: 8
    }]
  };

  if (chartInstance) {
    chartInstance.data = data;
    chartInstance.options.plugins.legend.labels.color = isDark ? '#e2e8f0' : '#1a1a2e';
    chartInstance.update();
  } else {
    chartInstance = new Chart(chartCanvas, {
      type: 'pie',
      data,
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              padding: 14,
              font: { size: 12 },
              color: isDark ? '#e2e8f0' : '#1a1a2e'
            }
          },
          tooltip: {
            callbacks: {
              label(ctx) {
                const val = ctx.parsed;
                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                return ` ${formatCurrency(val)} (${pct}%)`;
              }
            }
          }
        }
      }
    });
  }
}

// ── Render all ────────────────────────────────────────
function renderAll() {
  renderBalance(transactions);
  renderBudgetStatus();
  renderList(transactions);
  renderChart(transactions);
  renderMonthlySummary();
}

// ── Events ────────────────────────────────────────────
form.addEventListener('submit', e => {
  e.preventDefault();
  clearErrors();
  const { valid, errors } = validateForm(inputName.value, inputAmount.value, inputCat.value);
  if (!valid) { showErrors(errors); return; }
  addTransaction(inputName.value, inputAmount.value, inputCat.value);
  form.reset();
});

listEl.addEventListener('click', e => {
  const btn = e.target.closest('.btn-delete');
  if (btn && btn.dataset.id) deleteTransaction(btn.dataset.id);
});

themeToggle.addEventListener('click', toggleTheme);

sortSelect.addEventListener('change', () => {
  currentSort = sortSelect.value;
  renderList(transactions);
});

btnAddCat.addEventListener('click', () => {
  addCustomCategory(newCatInput.value);
  newCatInput.value = '';
});

newCatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); btnAddCat.click(); }
});

customCatList.addEventListener('click', e => {
  const btn = e.target.closest('.cat-tag-remove');
  if (btn) removeCustomCategory(btn.dataset.cat);
});

btnSetBudget.addEventListener('click', () => setBudget(budgetInput.value));
budgetInput.addEventListener('keydown', e => { if (e.key === 'Enter') btnSetBudget.click(); });

btnPrevMonth.addEventListener('click', () => {
  viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1);
  renderMonthlySummary();
});

btnNextMonth.addEventListener('click', () => {
  viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1);
  renderMonthlySummary();
});

// ── Init ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Load persisted state
  transactions     = storageGet(KEY_TRANSACTIONS, []);
  customCategories = storageGet(KEY_CUSTOM_CATS, []);
  budgetLimit      = storageGet(KEY_BUDGET, 0);
  const savedTheme = storageGet(KEY_THEME, 'light');

  // Apply theme
  applyTheme(savedTheme);

  // Restore budget input
  if (budgetLimit > 0) budgetInput.value = budgetLimit;

  // Restore custom categories in select + tag list
  renderCategorySelect();
  renderCustomCatList();

  // Set view month to current
  viewMonth = new Date();

  renderAll();
});
