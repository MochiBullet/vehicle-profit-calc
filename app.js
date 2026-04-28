(() => {
  const STORAGE_KEY = 'vehicle-profit-calc.history.v1';

  const COST_FIELDS = [
    { id: 'vehicle', label: '車両代' },
    { id: 'vehicleTax', label: '車両代消費税' },
    { id: 'auctionFee', label: '落札手数料' },
    { id: 'auctionFeeTax', label: '落札手数料消費税' },
    { id: 'transport', label: '陸送費' },
    { id: 'transportTax', label: '陸送費消費税' },
  ];

  const TAX_RATE = 0.1;
  const AUTO_TAX_PAIRS = [
    { source: 'vehicle', tax: 'vehicleTax' },
    { source: 'auctionFee', tax: 'auctionFeeTax' },
    { source: 'transport', tax: 'transportTax' },
  ];

  const PART_FIELDS = ['part1', 'part2', 'part3', 'part4', 'part5'];

  const LEGACY_KEY_MAP = {
    transportFee: 'transportTax',
  };

  const $ = (id) => document.getElementById(id);

  const yen = (n) => {
    const v = Number.isFinite(n) ? Math.round(n) : 0;
    const sign = v < 0 ? '-' : '';
    return sign + '¥' + Math.abs(v).toLocaleString('ja-JP');
  };

  const pct = (n) => {
    if (!Number.isFinite(n)) return '0.0%';
    return n.toFixed(1) + '%';
  };

  const parseNumberInput = (raw) => {
    if (raw == null) return 0;
    const cleaned = String(raw).replace(/[,\s]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  };

  const formatWithCommas = (raw) => {
    if (raw === '' || raw == null) return '';
    const cleaned = String(raw).replace(/[,\s]/g, '');
    if (cleaned === '' || cleaned === '-') return cleaned;
    if (!/^-?\d*\.?\d*$/.test(cleaned)) return raw;
    const [intPart, decPart] = cleaned.split('.');
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
  };

  const collectInputs = () => {
    const costs = {};
    let costTotal = 0;
    for (const f of COST_FIELDS) {
      const v = parseNumberInput($(f.id).value);
      costs[f.id] = v;
      costTotal += v;
    }

    const partsEnabled = $('partsToggle').checked;
    const parts = PART_FIELDS.map((id) => parseNumberInput($(id).value));
    const partsBase = parts.reduce((a, b) => a + b, 0);
    const partsTax = Math.round(partsBase * TAX_RATE);
    const partsTotal = partsBase + partsTax;
    if (partsEnabled) costTotal += partsTotal;

    const salePrice = parseNumberInput($('salePrice').value);
    const profit = salePrice - costTotal;
    const margin = salePrice > 0 ? (profit / salePrice) * 100 : 0;

    return {
      costs,
      costTotal,
      salePrice,
      profit,
      margin,
      partsEnabled,
      parts,
      partsBase,
      partsTax,
      partsTotal,
    };
  };

  const recomputeAutoTaxes = () => {
    for (const { source, tax } of AUTO_TAX_PAIRS) {
      const base = parseNumberInput($(source).value);
      const taxValue = Math.round(base * TAX_RATE);
      $(tax).value = taxValue ? formatWithCommas(String(taxValue)) : '';
    }
  };

  const renderResult = () => {
    recomputeAutoTaxes();
    const { costTotal, profit, margin, partsTax, partsTotal } = collectInputs();
    $('costTotal').textContent = yen(costTotal);
    $('partsTax').textContent = yen(partsTax);
    $('partsTotal').textContent = yen(partsTotal);

    const profitEl = $('profit');
    profitEl.textContent = yen(profit);
    profitEl.classList.toggle('result__value--negative', profit < 0);

    const marginEl = $('margin');
    marginEl.textContent = pct(margin);
    marginEl.classList.toggle('result__value--negative', margin < 0);
  };

  const showToast = (msg) => {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('is-visible');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('is-visible'), 1800);
  };

  const loadHistory = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const saveHistory = (list) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  };

  const formatDate = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}/${m}/${day} ${hh}:${mm}`;
  };

  const renderHistory = () => {
    const list = loadHistory();
    const ul = $('historyList');
    const empty = $('historyEmpty');
    ul.innerHTML = '';

    if (list.length === 0) {
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    list
      .slice()
      .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''))
      .forEach((entry) => {
        const li = document.createElement('li');
        li.className = 'history__item';

        const head = document.createElement('div');
        head.className = 'history__item-head';
        const memo = document.createElement('div');
        memo.className = 'history__item-memo';
        memo.textContent = entry.memo || '(無題)';
        const date = document.createElement('div');
        date.className = 'history__item-date';
        date.textContent = formatDate(entry.savedAt);
        head.appendChild(memo);
        head.appendChild(date);

        const grid = document.createElement('div');
        grid.className = 'history__item-grid';
        grid.innerHTML = `
          <span>販売価格</span><b>${yen(entry.salePrice)}</b>
          <span>原価合計</span><b>${yen(entry.costTotal)}</b>
          <span>利益額</span><b>${yen(entry.profit)}</b>
          <span>利益率</span><b>${pct(entry.margin)}</b>
        `;

        const actions = document.createElement('div');
        actions.className = 'history__item-actions';
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'btn btn--small';
        loadBtn.textContent = '読込';
        loadBtn.addEventListener('click', () => loadEntry(entry));
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn--small btn--danger';
        delBtn.textContent = '削除';
        delBtn.addEventListener('click', () => deleteEntry(entry.id));
        actions.appendChild(loadBtn);
        actions.appendChild(delBtn);

        li.appendChild(head);
        li.appendChild(grid);
        li.appendChild(actions);
        ul.appendChild(li);
      });
  };

  const loadEntry = (entry) => {
    const costs = { ...(entry.costs || {}) };
    for (const [legacy, current] of Object.entries(LEGACY_KEY_MAP)) {
      if (costs[legacy] != null && costs[current] == null) {
        costs[current] = costs[legacy];
      }
    }
    for (const f of COST_FIELDS) {
      const el = $(f.id);
      if (el.readOnly) continue;
      const v = costs[f.id] ?? 0;
      el.value = v ? formatWithCommas(String(v)) : '';
    }
    $('salePrice').value = entry.salePrice ? formatWithCommas(String(entry.salePrice)) : '';
    $('memo').value = entry.memo || '';

    const parts = Array.isArray(entry.parts) ? entry.parts : [];
    PART_FIELDS.forEach((id, i) => {
      const v = parts[i] ?? 0;
      $(id).value = v ? formatWithCommas(String(v)) : '';
    });
    const open = !!entry.partsEnabled || parts.some((v) => v > 0);
    setPartsOpen(open);

    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('履歴を読み込んだよ');
  };

  const deleteEntry = (id) => {
    const list = loadHistory().filter((e) => e.id !== id);
    saveHistory(list);
    renderHistory();
    showToast('削除したよ');
  };

  const saveCurrent = () => {
    const {
      costs,
      costTotal,
      salePrice,
      profit,
      margin,
      partsEnabled,
      parts,
      partsBase,
      partsTax,
      partsTotal,
    } = collectInputs();
    const memo = $('memo').value.trim();
    if (costTotal === 0 && salePrice === 0) {
      showToast('入力が空っぽだよ〜');
      return;
    }
    const entry = {
      id: 'e_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      savedAt: new Date().toISOString(),
      memo,
      costs,
      costTotal,
      salePrice,
      profit,
      margin,
      partsEnabled,
      parts,
      partsBase,
      partsTax,
      partsTotal,
    };
    const list = loadHistory();
    list.push(entry);
    saveHistory(list);
    renderHistory();
    showToast('保存したよ ✨');
  };

  const clearForm = () => {
    for (const f of COST_FIELDS) $(f.id).value = '';
    for (const id of PART_FIELDS) $(id).value = '';
    $('salePrice').value = '';
    $('memo').value = '';
    setPartsOpen(false);
  };

  const clearAllHistory = () => {
    const list = loadHistory();
    if (list.length === 0) {
      showToast('履歴は空っぽだよ');
      return;
    }
    if (!confirm(`履歴 ${list.length} 件を全て削除する？この操作は元に戻せないよ`)) return;
    saveHistory([]);
    renderHistory();
    showToast('全削除したよ');
  };

  const exportHistory = () => {
    const list = loadHistory();
    if (list.length === 0) {
      showToast('履歴がないから書き出せないよ');
      return;
    }
    const payload = {
      app: 'vehicle-profit-calc',
      version: 1,
      exportedAt: new Date().toISOString(),
      history: list,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.href = url;
    a.download = `vehicle-profit-history_${ts}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('JSON を書き出したよ');
  };

  const importHistory = async (file) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const incoming = Array.isArray(data) ? data : data.history;
      if (!Array.isArray(incoming)) throw new Error('履歴の配列が見つからないよ');

      const existing = loadHistory();
      const seenIds = new Set(existing.map((e) => e.id));
      let added = 0;
      for (const e of incoming) {
        if (!e || typeof e !== 'object') continue;
        if (!e.id) e.id = 'e_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        if (seenIds.has(e.id)) continue;
        seenIds.add(e.id);
        existing.push(e);
        added++;
      }
      saveHistory(existing);
      renderHistory();
      showToast(`${added} 件取り込んだよ`);
    } catch (err) {
      console.error(err);
      showToast('読み込みに失敗したよ…');
    }
  };

  const wireInputs = () => {
    const numericIds = [...COST_FIELDS.map((f) => f.id), ...PART_FIELDS, 'salePrice'];
    for (const id of numericIds) {
      const el = $(id);
      if (el.readOnly) continue;
      el.addEventListener('input', (e) => {
        const target = e.target;
        const before = target.value;
        const caret = target.selectionStart ?? before.length;
        const formatted = formatWithCommas(before);
        if (formatted !== before) {
          const diff = formatted.length - before.length;
          target.value = formatted;
          const newCaret = Math.max(0, caret + diff);
          try { target.setSelectionRange(newCaret, newCaret); } catch {}
        }
        renderResult();
      });
      el.addEventListener('blur', (e) => {
        const v = parseNumberInput(e.target.value);
        e.target.value = v === 0 && e.target.value.trim() === '' ? '' : formatWithCommas(String(v));
        renderResult();
      });
    }
  };

  const setPartsOpen = (open) => {
    $('partsToggle').checked = open;
    $('partsSection').hidden = !open;
    renderResult();
  };

  const wireButtons = () => {
    $('saveBtn').addEventListener('click', saveCurrent);
    $('clearFormBtn').addEventListener('click', clearForm);
    $('clearAllBtn').addEventListener('click', clearAllHistory);
    $('exportBtn').addEventListener('click', exportHistory);
    $('importInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importHistory(file);
      e.target.value = '';
    });
    $('partsToggle').addEventListener('change', (e) => {
      $('partsSection').hidden = !e.target.checked;
      renderResult();
    });
  };

  const init = () => {
    $('year').textContent = new Date().getFullYear();
    wireInputs();
    wireButtons();
    renderResult();
    renderHistory();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
