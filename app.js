// Isi URL Web App Google Apps Script (/exec) di sini sekali saja
// agar semua HP/device otomatis terhubung tanpa perlu setting URL manual lagi.
const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbwXiJ_QfbOE4lFINqnkz3NN2eH5bORyTZo6vaxc472aVl6iR7j5BdsA3JEudxdkUSbFqw/exec';

const STORAGE_KEY_URL = 'stok_gas_url';
const STORAGE_KEY_ITEMS = 'stok_local_items';
const STORAGE_KEY_HISTORY = 'stok_local_history';
const STORAGE_KEY_DOCS = 'stok_local_docs';
const STORAGE_KEY_COMPANY_NAME = 'stok_company_name';
const STORAGE_KEY_COMPANY_ADDR = 'stok_company_addr';
const STORAGE_KEY_THEME = 'stok_theme';
const SESSION_KEY_USER = 'stok_logged_user';

const state = {
  user: sessionStorage.getItem(SESSION_KEY_USER) || '',
  gasUrl: localStorage.getItem(STORAGE_KEY_URL) || DEFAULT_GAS_URL,
  companyName: localStorage.getItem(STORAGE_KEY_COMPANY_NAME) || 'Pendataan Stok',
  companyAddr: localStorage.getItem(STORAGE_KEY_COMPANY_ADDR) || '',
  items: [],
  history: [],
  documents: [],
  search: '',
  category: '',
  historyFilter: '',
  docFilter: ''
};

// Screens
const screens = {
  splash: document.getElementById('screen-splash'),
  login: document.getElementById('screen-login'),
  input: document.getElementById('screen-input'),
  stock: document.getElementById('screen-stock')
};

// Common Elements
const syncDotEl = document.getElementById('sync-dot');
const syncStatusEl = document.getElementById('sync-status');
const settingsSyncLabelEl = document.getElementById('settings-sync-label');
const loginSheetsStatusEl = document.getElementById('login-sheets-status');
const btnLoginSettingsEl = document.getElementById('btn-login-settings');
const accountUsernameEl = document.getElementById('account-username');
const accountInitialEl = document.getElementById('account-initial');
const toastEl = document.getElementById('toast');

// Lists & Filters
const recentListEl = document.getElementById('recent-list');
const itemListEl = document.getElementById('item-list');
const historyListEl = document.getElementById('history-list');
const docListEl = document.getElementById('doc-list');
const totalItemsEl = document.getElementById('total-items');
const searchInput = document.getElementById('search-input');
const categoryFilter = document.getElementById('category-filter');
const historyFilterSelect = document.getElementById('history-filter');
const docFilterSelect = document.getElementById('doc-filter');

// Pembelian Elements
const buyNamaInput = document.getElementById('buy-nama');
const buySuggestionsEl = document.getElementById('buy-nama-suggestions');
const buyExistingInfo = document.getElementById('buy-existing-info');
const buyKodeInput = document.getElementById('buy-kode');
const buyKategoriInput = document.getElementById('buy-kategori');
const buyQtyInput = document.getElementById('buy-qty');
const buySatuanSelect = document.getElementById('buy-satuan');
const buyHargaSatuanEl = document.getElementById('buy-harga-satuan');
const buyHargaInput = document.getElementById('buy-harga');
const buyHargaTotalInput = document.getElementById('buy-harga-total');
const buyTokoInput = document.getElementById('buy-toko');
const buyCatatanInput = document.getElementById('buy-catatan');

// Penjualan Elements
const sellItemSelect = document.getElementById('sell-item-id');
const sellStockInfo = document.getElementById('sell-stock-info');
const sellKategoriInput = document.getElementById('sell-kategori');
const sellSatuanSelect = document.getElementById('sell-satuan');
const sellQtyInput = document.getElementById('sell-qty');
const sellHargaSatuanEl = document.getElementById('sell-harga-satuan');
const sellHargaInput = document.getElementById('sell-harga');
const sellHargaTotalInput = document.getElementById('sell-harga-total');
const sellTujuanInput = document.getElementById('sell-tujuan');
const sellCatatanInput = document.getElementById('sell-catatan');

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle('active', key === name);
  });
  window.scrollTo(0, 0);
}

function formatRupiah(num) {
  return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
}

function roundPrice(val) {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapTextHtml(str, maxLen = 40) {
  const raw = String(str || '');
  if (!raw) return '';
  const paragraphs = raw.split(/\r?\n/);
  const resultLines = [];

  paragraphs.forEach(para => {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      resultLines.push('');
      return;
    }
    let currentLine = '';
    words.forEach(word => {
      if (word.length > maxLen) {
        if (currentLine) {
          resultLines.push(currentLine);
          currentLine = '';
        }
        for (let i = 0; i < word.length; i += maxLen) {
          const chunk = word.slice(i, i + maxLen);
          if (i + maxLen < word.length) {
            resultLines.push(chunk);
          } else {
            currentLine = chunk;
          }
        }
        return;
      }

      if (!currentLine) {
        currentLine = word;
      } else if (currentLine.length + 1 + word.length > maxLen) {
        resultLines.push(currentLine);
        currentLine = word;
      } else {
        currentLine += ' ' + word;
      }
    });
    if (currentLine) resultLines.push(currentLine);
  });

  return resultLines.map(escapeHtml).join('<br>');
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function updateAccountUI() {
  const name = state.user || 'User';
  accountUsernameEl.textContent = name;
  accountInitialEl.textContent = name.charAt(0).toUpperCase();
}

function updateSyncStatus(customText) {
  if (customText) {
    syncStatusEl.textContent = customText;
    settingsSyncLabelEl.textContent = customText;
    return;
  }
  if (state.gasUrl) {
    syncStatusEl.textContent = 'Terhubung ke Google Sheets';
    settingsSyncLabelEl.textContent = 'Status: Terhubung ke Google Sheets';
    syncStatusEl.classList.add('online');
    syncDotEl.classList.add('online');
    if (loginSheetsStatusEl) {
      loginSheetsStatusEl.textContent = 'Database Google Sheets terhubung';
      loginSheetsStatusEl.style.color = 'var(--success)';
    }
    if (btnLoginSettingsEl) {
      btnLoginSettingsEl.textContent = 'Ubah URL';
    }
  } else {
    syncStatusEl.textContent = 'Mode Lokal (Demo)';
    settingsSyncLabelEl.textContent = 'Status: Belum terhubung';
    syncStatusEl.classList.remove('online');
    syncDotEl.classList.remove('online');
    if (loginSheetsStatusEl) {
      loginSheetsStatusEl.textContent = 'URL database belum diatur';
      loginSheetsStatusEl.style.color = 'var(--muted)';
    }
    if (btnLoginSettingsEl) {
      btnLoginSettingsEl.textContent = 'Atur URL Google Sheets';
    }
  }
}

function loadLocalData() {
  try {
    state.items = JSON.parse(localStorage.getItem(STORAGE_KEY_ITEMS) || '[]');
    state.history = JSON.parse(localStorage.getItem(STORAGE_KEY_HISTORY) || '[]');
    state.documents = JSON.parse(localStorage.getItem(STORAGE_KEY_DOCS) || '[]');
  } catch {
    state.items = [];
    state.history = [];
    state.documents = [];
  }
}

function saveLocalData() {
  localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(state.items));
  localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(state.history));
  localStorage.setItem(STORAGE_KEY_DOCS, JSON.stringify(state.documents));
}

async function fetchFromSheets() {
  if (!state.gasUrl) {
    loadLocalData();
    updateSyncStatus();
    renderAll();
    return;
  }

  updateSyncStatus('Menyinkronkan...');
  try {
    const res = await fetch(state.gasUrl);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Gagal memuat data');
    state.items = data.items || [];
    state.history = data.history || [];
    state.documents = data.documents || [];
    saveLocalData();
    updateSyncStatus();
    renderAll();
  } catch (err) {
    showToast('Gagal sinkron: ' + err.message);
    loadLocalData();
    updateSyncStatus();
    renderAll();
  }
}

async function postToSheets(payload) {
  const res = await fetch(state.gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Gagal menyimpan ke Sheets');
  return data;
}

// Two-way Price <-> Total Price Binder
function bindPricePair({ qtyEl, unitEl, totalEl }) {
  let lastSource = 'unit';

  function updateFromUnit() {
    lastSource = 'unit';
    const qty = Number(qtyEl.value || 0);
    const unit = Number(unitEl.value || 0);
    if (unitEl.value === '') {
      totalEl.value = '';
      return;
    }
    totalEl.value = qty > 0 ? roundPrice(unit * qty) : 0;
  }

  function updateFromTotal() {
    lastSource = 'total';
    const qty = Number(qtyEl.value || 0);
    const total = Number(totalEl.value || 0);
    if (totalEl.value === '') {
      unitEl.value = '';
      return;
    }
    if (qty > 0) {
      unitEl.value = roundPrice(total / qty);
    }
  }

  function updateFromQty() {
    const qty = Number(qtyEl.value || 0);
    if (lastSource === 'total' && totalEl.value !== '') {
      if (qty > 0) {
        unitEl.value = roundPrice(Number(totalEl.value) / qty);
      }
    } else if (unitEl.value !== '') {
      totalEl.value = qty > 0 ? roundPrice(Number(unitEl.value) * qty) : 0;
    }
  }

  unitEl.addEventListener('input', updateFromUnit);
  totalEl.addEventListener('input', updateFromTotal);
  qtyEl.addEventListener('input', updateFromQty);

  return {
    reset() {
      lastSource = 'unit';
    },
    syncFromUnit: updateFromUnit
  };
}

// Renderers
function renderItemCard(item) {
  const stok = Number(item.stok || 0);
  const stokClass = stok <= 5 ? 'stat-stok low' : 'stat-stok';
  const kodeText = item.kode ? `${escapeHtml(item.kode)} - ` : '';
  const kategori = item.kategori || 'Online';
  const satuan = escapeHtml(item.satuan || 'pcs');
  return `
    <div class="card">
      <div class="card-main">
        <div class="card-title">${escapeHtml(item.nama)}</div>
        <div class="card-meta">${kodeText}${escapeHtml(kategori)}</div>
        <div class="card-stats">
          <span class="${stokClass}">Stok: ${stok} ${satuan}</span>
          <span>Beli: ${formatRupiah(item.harga_beli)}/${satuan}</span>
          <span>Jual: ${formatRupiah(item.harga_jual)}/${satuan}</span>
        </div>
      </div>
      <button class="btn-secondary btn-edit-item" data-id="${escapeHtml(item.id)}" type="button">Update</button>
    </div>
  `;
}

function renderHistoryCard(h) {
  const dateStr = h.timestamp ? new Date(h.timestamp).toLocaleString('id-ID') : '-';
  const aksi = h.aksi || 'Update';
  const isBuy = aksi === 'Pembelian' || aksi === 'Tambah Barang';
  const isSell = aksi === 'Penjualan' || aksi === 'Penjualan Custom';
  const aksiClass = isBuy ? 'tx-buy' : (isSell ? 'tx-sell' : '');
  const kategori = h.kategori ? ` - ${escapeHtml(h.kategori)}` : '';
  const pihakLabel = h.toko_tujuan
    ? `<div class="card-meta">${isSell ? 'Dijual ke' : 'Toko'}: ${escapeHtml(h.toko_tujuan)}</div>`
    : '';
  const catatan = h.catatan ? `<div class="card-meta">Catatan: ${escapeHtml(h.catatan)}</div>` : '';

  const qtyText = aksi === 'Penjualan Custom'
    ? `${h.qty}`
    : (isBuy
      ? `+${h.qty ?? (Number(h.stok_baru || 0) - Number(h.stok_lama || 0))} (Stok: ${h.stok_lama} &rarr; ${h.stok_baru})`
      : (isSell || aksi === 'Ambil Bahan (Custom)' || aksi === 'Surat Jalan'
        ? `-${h.qty ?? (Number(h.stok_lama || 0) - Number(h.stok_baru || 0))} (Stok: ${h.stok_lama} &rarr; ${h.stok_baru})`
        : `${h.stok_lama} &rarr; ${h.stok_baru}`));

  const hargaSatuan = h.harga_satuan !== undefined ? h.harga_satuan : (isSell ? h.harga_jual_baru : h.harga_baru);
  const hargaTotal = h.harga_total !== undefined ? h.harga_total : (Number(hargaSatuan || 0) * Math.abs(Number(h.qty || 0)));

  return `
    <div class="card">
      <div class="card-main">
        <div class="card-title"><span class="${aksiClass}">${escapeHtml(aksi)}</span> - ${escapeHtml(h.nama_barang)}</div>
        <div class="card-meta">${dateStr}${kategori}</div>
        ${pihakLabel}
        <div class="card-stats">
          <span>Jumlah: ${qtyText}</span>
          <span>Harga: ${formatRupiah(hargaSatuan)}</span>
          <span>Total: ${formatRupiah(hargaTotal)}</span>
        </div>
        ${catatan}
      </div>
    </div>
  `;
}

function renderItemOptions() {
  // Dropdown for Penjualan
  const prevVal = sellItemSelect.value;
  const options = ['<option value="">-- Pilih barang dari stok --</option>'];
  state.items.forEach(item => {
    const stok = Number(item.stok || 0);
    const satuan = item.satuan || 'pcs';
    options.push(
      `<option value="${escapeHtml(item.id)}">${escapeHtml(item.nama)} (Stok: ${stok} ${escapeHtml(satuan)})</option>`
    );
  });
  sellItemSelect.innerHTML = options.join('');
  if (prevVal && state.items.some(i => String(i.id) === String(prevVal))) {
    sellItemSelect.value = prevVal;
  }
  updateSellItemInfo();
}

function renderRecent() {
  if (state.history.length === 0) {
    recentListEl.innerHTML = '<div class="empty-state">Belum ada transaksi pembelian atau penjualan.</div>';
    return;
  }
  recentListEl.innerHTML = state.history.slice(0, 3).map(renderHistoryCard).join('');
}

function renderItems() {
  const q = state.search.toLowerCase();
  const filtered = state.items.filter(item => {
    const matchSearch = !q ||
      String(item.nama || '').toLowerCase().includes(q) ||
      String(item.kode || '').toLowerCase().includes(q);
    const matchCat = !state.category || String(item.kategori || '') === state.category;
    return matchSearch && matchCat;
  });

  totalItemsEl.textContent = `${filtered.length} barang`;

  if (filtered.length === 0) {
    itemListEl.innerHTML = '<div class="empty-state">Data stok kosong atau tidak ditemukan.</div>';
    return;
  }

  itemListEl.innerHTML = [...filtered].reverse().map(renderItemCard).join('');
}

function renderHistory() {
  const filtered = state.history.filter(h => {
    if (!state.historyFilter) return true;
    if (state.historyFilter === 'Pembelian') {
      return h.aksi === 'Pembelian' || h.aksi === 'Tambah Barang';
    }
    if (state.historyFilter === 'Update') {
      return h.aksi === 'Update' || h.aksi === 'Update Stok/Harga';
    }
    return h.aksi === state.historyFilter;
  });

  if (filtered.length === 0) {
    historyListEl.innerHTML = '<div class="empty-state">Belum ada riwayat transaksi.</div>';
    return;
  }

  historyListEl.innerHTML = filtered.map(renderHistoryCard).join('');
}

function renderDocuments() {
  if (!docListEl) return;
  const filtered = state.documents.filter(d => !state.docFilter || String(d.jenis) === state.docFilter);
  if (filtered.length === 0) {
    docListEl.innerHTML = '<div class="empty-state">Belum ada Surat Jalan atau Purchase Order.</div>';
    return;
  }

  docListEl.innerHTML = filtered.map(doc => {
    const isPO = String(doc.jenis) === 'PO';
    const label = isPO ? 'Purchase Order' : 'Surat Jalan';
    const labelClass = isPO ? 'tx-buy' : 'tx-sell';
    let itemCount = 0;
    try {
      const parsed = typeof doc.items_json === 'string' ? JSON.parse(doc.items_json) : (doc.items_json || []);
      itemCount = parsed.length;
    } catch {
      itemCount = 0;
    }
    const totalInfo = isPO ? `<span>Total: ${formatRupiah(doc.total_harga)}</span>` : '';
    const refInfo = !isPO && doc.ref_po ? ` | Ref: ${escapeHtml(doc.ref_po)}` : '';
    const statusText = String(doc.status || '');
    const hasSJ = statusText.startsWith('SJ Terbit');
    const statusInfo = isPO
      ? `<div class="card-meta">${hasSJ ? escapeHtml(statusText) : 'Status: Menunggu Surat Jalan'}</div>`
      : '';
    const issueSjBtn = (isPO && !hasSJ)
      ? `<button class="btn-primary btn-issue-sj" data-no="${escapeHtml(doc.no_dokumen)}" type="button">Terbitkan SJ</button>`
      : '';

    return `
      <div class="card">
        <div class="card-main">
          <div class="card-title"><span class="${labelClass}">${label}</span> - ${escapeHtml(doc.no_dokumen)}</div>
          <div class="card-meta">${escapeHtml(doc.tanggal)} | ${escapeHtml(doc.pihak)}${refInfo}</div>
          ${statusInfo}
          <div class="card-stats">
            <span>${itemCount} item</span>
            ${totalInfo}
          </div>
        </div>
        <div class="card-actions-col">
          <button class="btn-secondary btn-preview-doc" data-no="${escapeHtml(doc.no_dokumen)}" type="button">PDF</button>
          ${issueSjBtn}
        </div>
      </div>
    `;
  }).join('');
}

function renderAll() {
  renderItemOptions();
  renderRecent();
  renderItems();
  renderHistory();
  renderDocuments();
}

function getDeviceLabel() {
  const ua = navigator.userAgent || '';
  let os = 'Unknown';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/Chrome/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';

  return `${os} / ${browser}`;
}

// 1. Login Handler (strictly validated against Google Sheets 'User' tab)
document.getElementById('form-login').addEventListener('submit', async e => {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value.trim();
  const errEl = document.getElementById('login-error');
  const submitBtn = document.getElementById('btn-login-submit');

  if (!username || !password) {
    errEl.textContent = 'Username dan password wajib diisi.';
    errEl.classList.remove('hidden');
    return;
  }

  if (!state.gasUrl) {
    errEl.textContent = 'URL Google Sheets belum diatur. Klik "Pengaturan URL Google Sheets" di bawah untuk menghubungkan.';
    errEl.classList.remove('hidden');
    return;
  }

  errEl.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Memeriksa...';

  try {
    const res = await postToSheets({ action: 'login', username, password, device: getDeviceLabel() });
    const loggedUser = res.user || username;
    state.user = loggedUser;
    sessionStorage.setItem(SESSION_KEY_USER, loggedUser);
    updateAccountUI();
    showScreen('input');
    fetchFromSheets();
    showToast('Selamat datang, ' + loggedUser);
  } catch (err) {
    errEl.textContent = err.message || 'Gagal memeriksa akun.';
    errEl.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Masuk';
  }
});

// 1b. Change Password Handler (from Login Menu)
document.getElementById('btn-open-change-password').addEventListener('click', () => {
  const form = document.getElementById('form-change-password');
  form.reset();
  document.getElementById('cp-error').classList.add('hidden');
  const typedUser = document.getElementById('login-username').value.trim();
  if (typedUser) {
    document.getElementById('cp-username').value = typedUser;
  }
  openModal('modal-change-password');
});

document.getElementById('form-change-password').addEventListener('submit', async e => {
  e.preventDefault();
  const username = document.getElementById('cp-username').value.trim();
  const oldPassword = document.getElementById('cp-old-password').value.trim();
  const newPassword = document.getElementById('cp-new-password').value.trim();
  const confirmPassword = document.getElementById('cp-confirm-password').value.trim();
  const errEl = document.getElementById('cp-error');
  const submitBtn = document.getElementById('btn-cp-submit');

  if (!username || !oldPassword || !newPassword) {
    errEl.textContent = 'Semua kolom wajib diisi.';
    errEl.classList.remove('hidden');
    return;
  }

  if (newPassword !== confirmPassword) {
    errEl.textContent = 'Konfirmasi password baru tidak cocok.';
    errEl.classList.remove('hidden');
    return;
  }

  if (!state.gasUrl) {
    errEl.textContent = 'URL Google Sheets belum diatur.';
    errEl.classList.remove('hidden');
    return;
  }

  errEl.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan...';

  try {
    await postToSheets({
      action: 'change_password',
      username,
      old_password: oldPassword,
      new_password: newPassword
    });
    closeModal('modal-change-password');
    document.getElementById('login-username').value = username;
    document.getElementById('login-password').value = '';
    showToast('Password berhasil diubah');
  } catch (err) {
    errEl.textContent = err.message || 'Gagal mengubah password.';
    errEl.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan Password';
  }
});

// 2. Navigation (Input <-> Data Stok)
document.getElementById('btn-open-stock').addEventListener('click', () => {
  showScreen('stock');
  renderItems();
});

document.getElementById('btn-see-all-stock').addEventListener('click', () => {
  showScreen('stock');
  renderItems();
});

document.getElementById('btn-back-input').addEventListener('click', () => {
  showScreen('input');
});

// 3. Transaction Tabs (Pembelian / Penjualan)
document.querySelectorAll('.tx-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    const tx = btn.dataset.tx;
    document.querySelectorAll('.tx-tab').forEach(b => {
      const isActive = b === btn;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    document.getElementById('panel-pembelian').classList.toggle('active', tx === 'pembelian');
    document.getElementById('panel-penjualan').classList.toggle('active', tx === 'penjualan');
    if (tx === 'penjualan') {
      renderItemOptions();
    }
  });
});

// 4. Online / Offline Segmented Controls
document.querySelectorAll('.segmented-control').forEach(group => {
  const targetId = group.dataset.target;
  if (!targetId) return;
  const targetInput = document.getElementById(targetId);
  group.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      group.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-checked', 'true');
      targetInput.value = btn.dataset.value;
    });
  });
});

// 5. Settings Modal & Account Modal (separated)
document.querySelectorAll('.btn-settings').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById('settings-company-name').value = state.companyName === 'Pendataan Stok' ? '' : state.companyName;
    document.getElementById('settings-company-addr').value = state.companyAddr;
    document.getElementById('settings-gas-url').value = state.gasUrl;
    openModal('modal-settings');
  });
});

document.querySelectorAll('.btn-account').forEach(btn => {
  btn.addEventListener('click', () => {
    updateAccountUI();
    openModal('modal-account');
  });
});

document.getElementById('form-settings').addEventListener('submit', e => {
  e.preventDefault();
  const compName = document.getElementById('settings-company-name').value.trim();
  const compAddr = document.getElementById('settings-company-addr').value.trim();
  state.companyName = compName || 'Pendataan Stok';
  state.companyAddr = compAddr;
  localStorage.setItem(STORAGE_KEY_COMPANY_NAME, state.companyName);
  localStorage.setItem(STORAGE_KEY_COMPANY_ADDR, state.companyAddr);

  const inputUrl = document.getElementById('settings-gas-url').value.trim();
  if (inputUrl) {
    localStorage.setItem(STORAGE_KEY_URL, inputUrl);
    state.gasUrl = inputUrl;
  } else {
    localStorage.removeItem(STORAGE_KEY_URL);
    state.gasUrl = DEFAULT_GAS_URL;
  }
  updateSyncStatus();
  closeModal('modal-settings');
  if (state.user) {
    fetchFromSheets();
  }
  showToast('Pengaturan disimpan');
});

document.getElementById('btn-logout').addEventListener('click', async () => {
  const logoutBtn = document.getElementById('btn-logout');
  const currentUser = state.user;
  logoutBtn.disabled = true;
  logoutBtn.textContent = 'Keluar...';

  if (state.gasUrl && currentUser) {
    try {
      await postToSheets({ action: 'logout', username: currentUser, device: getDeviceLabel() });
    } catch {
      // Tetap lanjut logout meski jaringan terputus
    }
  }

  state.user = '';
  sessionStorage.removeItem(SESSION_KEY_USER);
  document.getElementById('form-login').reset();
  closeModal('modal-account');
  showScreen('login');
  showToast('Berhasil keluar');
  logoutBtn.disabled = false;
  logoutBtn.textContent = 'Keluar (Logout)';
});

// 6. Pembelian Form Logic
function syncBuySatuanLabel() {
  buyHargaSatuanEl.textContent = buySatuanSelect.value || 'pcs';
}
buySatuanSelect.addEventListener('change', syncBuySatuanLabel);

const buyBeliPair = bindPricePair({
  qtyEl: buyQtyInput,
  unitEl: buyHargaInput,
  totalEl: buyHargaTotalInput
});

function applyExistingBuyItem(existing) {
  const satuan = existing.satuan || 'pcs';
  buyNamaInput.value = existing.nama;
  buyKodeInput.value = existing.kode || '';
  buySatuanSelect.value = satuan;
  syncBuySatuanLabel();
  buyExistingInfo.textContent = `Barang sudah ada (Stok: ${existing.stok} ${satuan}). Pembelian akan menambah stok.`;
  buyExistingInfo.classList.remove('hidden');
}

function renderBuySuggestions(query) {
  const q = query.trim().toLowerCase();
  if (!q) {
    buySuggestionsEl.classList.add('hidden');
    buySuggestionsEl.innerHTML = '';
    return;
  }

  const matches = state.items.filter(item =>
    String(item.nama || '').toLowerCase().includes(q) ||
    String(item.kode || '').toLowerCase().includes(q)
  ).slice(0, 8);

  if (matches.length === 0) {
    buySuggestionsEl.classList.add('hidden');
    buySuggestionsEl.innerHTML = '';
    return;
  }

  buySuggestionsEl.innerHTML = matches.map(item => {
    const skuText = item.kode ? `SKU: ${escapeHtml(item.kode)} | ` : '';
    const satuan = escapeHtml(item.satuan || 'pcs');
    return `
      <button type="button" class="autocomplete-item" data-id="${escapeHtml(item.id)}" role="option">
        <span class="autocomplete-name">${escapeHtml(item.nama)}</span>
        <span class="autocomplete-meta">${skuText}Stok: ${Number(item.stok || 0)} ${satuan}</span>
      </button>
    `;
  }).join('');
  buySuggestionsEl.classList.remove('hidden');
}

buyNamaInput.addEventListener('input', () => {
  const raw = buyNamaInput.value;
  const name = raw.trim().toLowerCase();
  renderBuySuggestions(raw);

  const existing = state.items.find(i => String(i.nama || '').trim().toLowerCase() === name);
  if (existing) {
    const satuan = existing.satuan || 'pcs';
    buyExistingInfo.textContent = `Barang sudah ada (Stok: ${existing.stok} ${satuan}). Pembelian akan menambah stok.`;
    buyExistingInfo.classList.remove('hidden');
    buyKodeInput.value = existing.kode || '';
    buySatuanSelect.value = satuan;
    syncBuySatuanLabel();
  } else {
    buyExistingInfo.classList.add('hidden');
  }
});

buyNamaInput.addEventListener('focus', () => {
  if (buyNamaInput.value.trim()) {
    renderBuySuggestions(buyNamaInput.value);
  }
});

buySuggestionsEl.addEventListener('click', e => {
  const opt = e.target.closest('.autocomplete-item');
  if (!opt) return;
  const item = state.items.find(i => String(i.id) === String(opt.dataset.id));
  if (item) {
    applyExistingBuyItem(item);
  }
  buySuggestionsEl.classList.add('hidden');
});

document.addEventListener('click', e => {
  if (!e.target.closest('.autocomplete-wrap')) {
    buySuggestionsEl.classList.add('hidden');
  }
});

buyNamaInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    buySuggestionsEl.classList.add('hidden');
  }
});

document.getElementById('form-buy').addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-buy');
  const nama = buyNamaInput.value.trim();
  const kode = buyKodeInput.value.trim();
  const kategori = buyKategoriInput.value || 'Online';
  const satuan = buySatuanSelect.value || 'pcs';
  const qty = Number(buyQtyInput.value || 0);
  const hargaBeli = Number(buyHargaInput.value || 0);
  const hargaTotal = buyHargaTotalInput.value !== '' ? Number(buyHargaTotalInput.value) : roundPrice(hargaBeli * qty);
  const tokoTujuan = buyTokoInput.value.trim();
  const catatanRaw = buyCatatanInput.value.trim();
  const catatan = state.user ? `[${state.user}] ${catatanRaw}`.trim() : catatanRaw;

  if (!nama || qty <= 0) {
    showToast('Nama barang dan jumlah wajib diisi');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan...';

  try {
    const payload = {
      action: 'purchase',
      nama,
      kode,
      kategori,
      toko_tujuan: tokoTujuan,
      satuan,
      qty,
      harga_beli: hargaBeli,
      harga_total: hargaTotal,
      catatan
    };

    if (state.gasUrl) {
      await postToSheets(payload);
      await fetchFromSheets();
    } else {
      const now = new Date().toISOString();
      const existing = state.items.find(i => String(i.nama || '').trim().toLowerCase() === nama.toLowerCase());

      if (existing) {
        const stokLama = Number(existing.stok || 0);
        const stokBaru = stokLama + qty;
        if (kode) existing.kode = kode;
        existing.kategori = kategori;
        existing.satuan = satuan;
        existing.stok = stokBaru;
        existing.harga_beli = hargaBeli;
        existing.updated_at = now;

        state.history.unshift({
          timestamp: now,
          item_id: existing.id,
          nama_barang: existing.nama,
          aksi: 'Pembelian',
          kategori,
          toko_tujuan: tokoTujuan,
          qty,
          stok_lama: stokLama,
          stok_baru: stokBaru,
          harga_satuan: hargaBeli,
          harga_total: hargaTotal,
          catatan
        });
      } else {
        const id = 'BRG-' + Date.now();
        state.items.push({
          id,
          kode,
          nama,
          kategori,
          satuan,
          stok: qty,
          harga_beli: hargaBeli,
          harga_jual: 0,
          updated_at: now
        });
        state.history.unshift({
          timestamp: now,
          item_id: id,
          nama_barang: nama,
          aksi: 'Pembelian',
          kategori,
          toko_tujuan: tokoTujuan,
          qty,
          stok_lama: 0,
          stok_baru: qty,
          harga_satuan: hargaBeli,
          harga_total: hargaTotal,
          catatan
        });
      }

      saveLocalData();
      renderAll();
    }

    const selectedMode = buyKategoriInput.value;
    document.getElementById('form-buy').reset();
    buyKategoriInput.value = selectedMode;
    buySatuanSelect.value = 'pcs';
    syncBuySatuanLabel();
    buyExistingInfo.classList.add('hidden');
    buyBeliPair.reset();
    showToast('Pembelian berhasil disimpan');
  } catch (err) {
    showToast(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan Pembelian';
  }
});

// 7. Penjualan Form Logic
function syncSellSatuanLabel() {
  sellHargaSatuanEl.textContent = sellSatuanSelect.value || 'pcs';
}
sellSatuanSelect.addEventListener('change', syncSellSatuanLabel);

function convertQtyToStockUnit(qty, sellUnit, stockUnit) {
  if (sellUnit === stockUnit) return qty;
  if (sellUnit === 'g' && stockUnit === 'kg') return roundPrice(qty / 1000);
  if (sellUnit === 'kg' && stockUnit === 'g') return roundPrice(qty * 1000);
  if (sellUnit === 'pcs' && stockUnit === 'lusin') return roundPrice(qty / 12);
  if (sellUnit === 'lusin' && stockUnit === 'pcs') return roundPrice(qty * 12);
  return qty;
}

const sellJualPair = bindPricePair({
  qtyEl: sellQtyInput,
  unitEl: sellHargaInput,
  totalEl: sellHargaTotalInput
});

function updateSellItemInfo() {
  const id = sellItemSelect.value;
  const item = state.items.find(i => String(i.id) === String(id));
  if (!item) {
    sellStockInfo.classList.add('hidden');
    sellSatuanSelect.value = 'pcs';
    syncSellSatuanLabel();
    sellQtyInput.removeAttribute('max');
    return;
  }

  const satuan = item.satuan || 'pcs';
  const stok = Number(item.stok || 0);
  sellSatuanSelect.value = satuan;
  syncSellSatuanLabel();
  sellStockInfo.textContent = `Tersedia: ${stok} ${satuan} | Harga Beli: ${formatRupiah(item.harga_beli)}/${satuan}`;
  sellStockInfo.classList.remove('hidden');

  if (Number(item.harga_jual || 0) > 0) {
    sellHargaInput.value = Number(item.harga_jual);
    sellJualPair.syncFromUnit();
  }
}

sellItemSelect.addEventListener('change', updateSellItemInfo);

document.getElementById('form-sell').addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-sell');
  const id = sellItemSelect.value;
  const item = state.items.find(i => String(i.id) === String(id));
  const kategori = sellKategoriInput.value || 'Online';
  const sellSatuan = sellSatuanSelect.value || 'pcs';
  const qtyInputVal = Number(sellQtyInput.value || 0);
  const hargaJual = Number(sellHargaInput.value || 0);
  const hargaTotal = sellHargaTotalInput.value !== '' ? Number(sellHargaTotalInput.value) : roundPrice(hargaJual * qtyInputVal);
  const tokoTujuan = sellTujuanInput.value.trim();
  const catatanRaw = sellCatatanInput.value.trim();
  const catatan = state.user ? `[${state.user}] ${catatanRaw}`.trim() : catatanRaw;

  if (!item) {
    showToast('Pilih barang terlebih dahulu');
    return;
  }
  if (qtyInputVal <= 0) {
    showToast('Jumlah terjual harus lebih dari 0');
    return;
  }

  const stockUnit = item.satuan || 'pcs';
  const qtyInStockUnit = convertQtyToStockUnit(qtyInputVal, sellSatuan, stockUnit);

  if (qtyInStockUnit > Number(item.stok || 0)) {
    showToast(`Stok tidak cukup (tersedia: ${item.stok} ${stockUnit})`);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan...';

  try {
    const unitNote = sellSatuan !== stockUnit ? `(${qtyInputVal} ${sellSatuan}) ` : '';
    const finalCatatan = (unitNote + catatan).trim();
    const payload = {
      action: 'sale',
      id,
      kategori,
      toko_tujuan: tokoTujuan,
      satuan: sellSatuan,
      qty: qtyInStockUnit,
      qty_input: qtyInputVal,
      harga_jual: hargaJual,
      harga_total: hargaTotal,
      catatan: finalCatatan,
      dibuat_oleh: state.user || ''
    };

    let createdPO = null;
    if (state.gasUrl) {
      const res = await postToSheets(payload);
      createdPO = res.document || null;
      await fetchFromSheets();
    } else {
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const stokLama = Number(item.stok || 0);
      const stokBaru = roundPrice(stokLama - qtyInStockUnit);
      item.stok = stokBaru;
      item.harga_jual = hargaJual;
      item.updated_at = now;

      const ym = today.replace(/-/g, '').slice(0, 6);
      const prefix = `PO-${ym}-`;
      const seq = state.documents.filter(d => String(d.no_dokumen || '').startsWith(prefix)).length + 1;
      const noPO = prefix + String(seq).padStart(3, '0');

      createdPO = {
        no_dokumen: noPO,
        jenis: 'PO',
        tanggal: today,
        pihak: tokoTujuan || 'Pelanggan',
        alamat: '',
        items_json: JSON.stringify([{
          id: item.id,
          kode: item.kode || '',
          nama: item.nama,
          qty: qtyInputVal,
          satuan: sellSatuan,
          harga: hargaJual,
          subtotal: roundPrice(hargaTotal)
        }]),
        total_harga: roundPrice(hargaTotal),
        catatan: finalCatatan,
        dibuat_oleh: state.user || '',
        created_at: new Date().toLocaleString('id-ID'),
        ref_po: '',
        status: 'Menunggu SJ'
      };
      state.documents.unshift(createdPO);

      state.history.unshift({
        timestamp: now,
        item_id: item.id,
        nama_barang: item.nama,
        aksi: 'Penjualan',
        kategori,
        toko_tujuan: tokoTujuan,
        qty: qtyInStockUnit,
        stok_lama: stokLama,
        stok_baru: stokBaru,
        harga_satuan: hargaJual,
        harga_total: hargaTotal,
        catatan: noPO + (finalCatatan ? ' - ' + finalCatatan : '')
      });

      saveLocalData();
      renderAll();
    }

    const selectedMode = sellKategoriInput.value;
    document.getElementById('form-sell').reset();
    sellKategoriInput.value = selectedMode;
    sellSatuanSelect.value = 'pcs';
    syncSellSatuanLabel();
    sellStockInfo.classList.add('hidden');
    sellJualPair.reset();
    showToast('Penjualan disimpan & PO diterbitkan');
    if (createdPO) {
      openDocumentPreview(createdPO);
    }
  } catch (err) {
    showToast(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan Penjualan & Terbitkan PO';
  }
});

// 7b. Penjualan Biasa vs Penjualan Custom Mode Switch & Logic
const formSellRegular = document.getElementById('form-sell');
const formSellCustom = document.getElementById('form-sell-custom');
const customBahanContainer = document.getElementById('custom-bahan-container');
const customModalTotalEl = document.getElementById('custom-modal-total');
const customSatuanSelect = document.getElementById('custom-satuan');
const customHargaSatuanEl = document.getElementById('custom-harga-satuan');
const customQtyInput = document.getElementById('custom-qty');
const customHargaInput = document.getElementById('custom-harga');
const customHargaTotalInput = document.getElementById('custom-harga-total');
const customHargaJasaInput = document.getElementById('custom-harga-jasa');
const customGrandTotalEl = document.getElementById('custom-grand-total');
const customKategoriInput = document.getElementById('custom-kategori');

const UNIT_OPTIONS_HTML = ['pcs', 'kg', 'g', 'lusin', 'set', 'pasang', 'rol', 'm', 'lembar', 'liter']
  .map(u => `<option value="${u}">${u}</option>`).join('');

const customJualPair = bindPricePair({
  qtyEl: customQtyInput,
  unitEl: customHargaInput,
  totalEl: customHargaTotalInput
});

function updateCustomGrandTotal() {
  const qty = Number(customQtyInput.value || 0);
  const unit = Number(customHargaInput.value || 0);
  const subtotalBarang = customHargaTotalInput.value !== ''
    ? Number(customHargaTotalInput.value || 0)
    : roundPrice(unit * qty);
  const jasa = Number(customHargaJasaInput.value || 0);
  customGrandTotalEl.textContent = formatRupiah(roundPrice(subtotalBarang + jasa));
}

[customQtyInput, customHargaInput, customHargaTotalInput, customHargaJasaInput].forEach(el => {
  el.addEventListener('input', updateCustomGrandTotal);
});

function syncCustomSatuanLabel() {
  customHargaSatuanEl.textContent = customSatuanSelect.value || 'set';
}
customSatuanSelect.addEventListener('change', syncCustomSatuanLabel);

function updateCustomModalEstimate() {
  let totalModal = 0;
  customBahanContainer.querySelectorAll('.doc-item-row').forEach(row => {
    const itemId = row.querySelector('.bahan-item').value;
    const qtyVal = Number(row.querySelector('.bahan-qty').value || 0);
    const unitVal = row.querySelector('.bahan-satuan').value || 'pcs';
    const item = state.items.find(i => String(i.id) === String(itemId));
    if (!item || qtyVal <= 0) return;
    const qtyInStock = convertQtyToStockUnit(qtyVal, unitVal, item.satuan || 'pcs');
    totalModal += qtyInStock * Number(item.harga_beli || 0);
  });
  customModalTotalEl.textContent = formatRupiah(roundPrice(totalModal));
}

function addCustomBahanRow() {
  const row = document.createElement('div');
  row.className = 'doc-item-row';
  const options = ['<option value="">-- Pilih bahan dari gudang --</option>']
    .concat(state.items.map(item =>
      `<option value="${escapeHtml(item.id)}">${escapeHtml(item.nama)} (Stok: ${Number(item.stok || 0)} ${escapeHtml(item.satuan || 'pcs')})</option>`
    )).join('');

  row.innerHTML = `
    <div class="doc-item-top">
      <select class="bahan-item" required>${options}</select>
      <button type="button" class="btn-remove-row" aria-label="Hapus bahan">&times;</button>
    </div>
    <div class="doc-item-subrow">
      <input type="number" class="bahan-qty" inputmode="decimal" min="0.01" step="any" required placeholder="Jumlah">
      <select class="bahan-satuan">${UNIT_OPTIONS_HTML}</select>
    </div>
  `;

  const selectEl = row.querySelector('.bahan-item');
  const qtyEl = row.querySelector('.bahan-qty');
  const satuanEl = row.querySelector('.bahan-satuan');

  selectEl.addEventListener('change', () => {
    const item = state.items.find(i => String(i.id) === String(selectEl.value));
    if (item && item.satuan) {
      satuanEl.value = item.satuan;
    }
    updateCustomModalEstimate();
  });
  qtyEl.addEventListener('input', updateCustomModalEstimate);
  satuanEl.addEventListener('change', updateCustomModalEstimate);

  row.querySelector('.btn-remove-row').addEventListener('click', () => {
    if (customBahanContainer.children.length > 1) {
      row.remove();
      updateCustomModalEstimate();
    }
  });

  customBahanContainer.appendChild(row);
}

document.getElementById('btn-add-custom-bahan').addEventListener('click', addCustomBahanRow);

document.querySelectorAll('[data-sell-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.sellMode;
    document.querySelectorAll('[data-sell-mode]').forEach(b => {
      const isActive = b === btn;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    const isCustom = mode === 'custom';
    formSellRegular.classList.toggle('hidden', isCustom);
    formSellCustom.classList.toggle('hidden', !isCustom);
    if (isCustom && customBahanContainer.children.length === 0) {
      addCustomBahanRow();
    }
  });
});

formSellCustom.addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-custom');
  const namaCustom = document.getElementById('custom-nama').value.trim();
  const kategori = customKategoriInput.value || 'Online';
  const satuan = customSatuanSelect.value || 'set';
  const qtyJual = Number(customQtyInput.value || 0);
  const hargaJual = Number(customHargaInput.value || 0);
  const subtotalBarang = customHargaTotalInput.value !== '' ? Number(customHargaTotalInput.value) : roundPrice(hargaJual * qtyJual);
  const hargaJasa = Number(customHargaJasaInput.value || 0);
  const grandTotal = roundPrice(subtotalBarang + hargaJasa);
  const tokoTujuan = document.getElementById('custom-tujuan').value.trim();
  const catatanRaw = document.getElementById('custom-catatan').value.trim();
  const catatan = state.user ? `[${state.user}] ${catatanRaw}`.trim() : catatanRaw;

  const bahanList = [];
  let valid = true;
  customBahanContainer.querySelectorAll('.doc-item-row').forEach(row => {
    const itemId = row.querySelector('.bahan-item').value;
    const qtyVal = Number(row.querySelector('.bahan-qty').value || 0);
    const unitVal = row.querySelector('.bahan-satuan').value || 'pcs';
    const stockItem = state.items.find(i => String(i.id) === String(itemId));
    if (!stockItem || qtyVal <= 0) {
      valid = false;
      return;
    }
    const qtyStockUnit = convertQtyToStockUnit(qtyVal, unitVal, stockItem.satuan || 'pcs');
    bahanList.push({
      id: stockItem.id,
      nama: stockItem.nama,
      qty_input: qtyVal,
      satuan_input: unitVal,
      qty_stock_unit: qtyStockUnit
    });
  });

  if (!namaCustom || qtyJual <= 0 || !valid || bahanList.length === 0) {
    showToast('Lengkapi nama item custom, jumlah, dan daftar bahan gudang');
    return;
  }

  // Validate aggregated stock availability before submit
  const neededById = {};
  bahanList.forEach(b => { neededById[b.id] = (neededById[b.id] || 0) + b.qty_stock_unit; });
  for (const id in neededById) {
    const stockItem = state.items.find(i => String(i.id) === String(id));
    if (!stockItem || neededById[id] > Number(stockItem.stok || 0)) {
      showToast(`Stok bahan ${stockItem ? stockItem.nama : ''} tidak cukup (tersedia: ${stockItem ? stockItem.stok : 0})`);
      return;
    }
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan...';

  try {
    const payload = {
      action: 'custom_sale',
      nama_custom: namaCustom,
      kategori,
      toko_tujuan: tokoTujuan,
      satuan,
      qty: qtyJual,
      harga_jual: hargaJual,
      harga_total_barang: subtotalBarang,
      harga_jasa: hargaJasa,
      harga_total: grandTotal,
      bahan: bahanList,
      catatan,
      dibuat_oleh: state.user || ''
    };

    let createdPO = null;
    if (state.gasUrl) {
      const res = await postToSheets(payload);
      createdPO = res.document || null;
      await fetchFromSheets();
    } else {
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      let totalModal = 0;
      const ringkasan = [];

      const ym = today.replace(/-/g, '').slice(0, 6);
      const prefix = `PO-${ym}-`;
      const seq = state.documents.filter(d => String(d.no_dokumen || '').startsWith(prefix)).length + 1;
      const noPO = prefix + String(seq).padStart(3, '0');

      for (const id in neededById) {
        const stockItem = state.items.find(i => String(i.id) === String(id));
        const qtyDeduct = roundPrice(neededById[id]);
        const stokLama = Number(stockItem.stok || 0);
        const stokBaru = roundPrice(stokLama - qtyDeduct);
        const biaya = roundPrice(Number(stockItem.harga_beli || 0) * qtyDeduct);
        totalModal += biaya;
        ringkasan.push(`${stockItem.nama} (${qtyDeduct} ${stockItem.satuan || 'pcs'})`);

        stockItem.stok = stokBaru;
        stockItem.updated_at = now;
        state.history.unshift({
          timestamp: now,
          item_id: stockItem.id,
          nama_barang: stockItem.nama,
          aksi: 'Ambil Bahan (Custom)',
          kategori,
          toko_tujuan: tokoTujuan,
          qty: qtyDeduct,
          stok_lama: stokLama,
          stok_baru: stokBaru,
          harga_satuan: Number(stockItem.harga_beli || 0),
          harga_total: biaya,
          catatan: `${noPO} - Untuk: ${namaCustom} (${qtyJual} ${satuan})`
        });
      }

      const customId = 'CST-' + Date.now();
      const poItems = [{
        id: customId,
        kode: 'CUSTOM',
        nama: namaCustom,
        qty: qtyJual,
        satuan,
        harga: hargaJual,
        subtotal: roundPrice(subtotalBarang)
      }];
      if (hargaJasa > 0) {
        poItems.push({
          id: 'JASA',
          kode: 'JASA',
          nama: `Biaya Jasa (${namaCustom})`,
          qty: 1,
          satuan: 'jasa',
          harga: hargaJasa,
          subtotal: roundPrice(hargaJasa),
          is_service: true
        });
      }

      createdPO = {
        no_dokumen: noPO,
        jenis: 'PO',
        tanggal: today,
        pihak: tokoTujuan || 'Pelanggan',
        alamat: '',
        items_json: JSON.stringify(poItems),
        total_harga: grandTotal,
        catatan: `Bahan: ${ringkasan.join(', ')}${catatan ? ' | ' + catatan : ''}`,
        dibuat_oleh: state.user || '',
        created_at: new Date().toLocaleString('id-ID'),
        ref_po: '',
        status: 'Menunggu SJ'
      };
      state.documents.unshift(createdPO);

      state.history.unshift({
        timestamp: now,
        item_id: customId,
        nama_barang: `${namaCustom} (${satuan})`,
        aksi: 'Penjualan Custom',
        kategori,
        toko_tujuan: tokoTujuan,
        qty: qtyJual,
        stok_lama: 0,
        stok_baru: 0,
        harga_satuan: hargaJual,
        harga_total: grandTotal,
        catatan: `${noPO} | Bahan: ${ringkasan.join(', ')} | Modal: ${formatRupiah(roundPrice(totalModal))}${hargaJasa > 0 ? ' | Jasa: ' + formatRupiah(hargaJasa) : ''}${catatan ? ' | ' + catatan : ''}`
      });

      saveLocalData();
      renderAll();
    }

    const selectedMode = customKategoriInput.value;
    formSellCustom.reset();
    customKategoriInput.value = selectedMode;
    customSatuanSelect.value = 'set';
    customQtyInput.value = '1';
    syncCustomSatuanLabel();
    customBahanContainer.innerHTML = '';
    addCustomBahanRow();
    customModalTotalEl.textContent = 'Rp 0';
    customGrandTotalEl.textContent = 'Rp 0';
    customJualPair.reset();
    showToast('Penjualan custom disimpan & PO diterbitkan');
    if (createdPO) {
      openDocumentPreview(createdPO);
    }
  } catch (err) {
    showToast(err.message || 'Gagal menyimpan penjualan custom');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan Custom & Terbitkan PO';
  }
});

// 8. Stock Screen Tabs, Search, Filters & Refresh
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  });
});

searchInput.addEventListener('input', e => {
  state.search = e.target.value;
  renderItems();
});

categoryFilter.addEventListener('change', e => {
  state.category = e.target.value;
  renderItems();
});

historyFilterSelect.addEventListener('change', e => {
  state.historyFilter = e.target.value;
  renderHistory();
});

document.getElementById('btn-refresh').addEventListener('click', fetchFromSheets);

// 9. Update Stock & Price Modal
const updateBeliPair = bindPricePair({
  qtyEl: document.getElementById('update-stok'),
  unitEl: document.getElementById('update-harga'),
  totalEl: document.getElementById('update-harga-total')
});

const updateJualPair = bindPricePair({
  qtyEl: document.getElementById('update-stok'),
  unitEl: document.getElementById('update-harga-jual'),
  totalEl: document.getElementById('update-harga-jual-total')
});

itemListEl.addEventListener('click', e => {
  const btn = e.target.closest('.btn-edit-item');
  if (!btn) return;
  const item = state.items.find(i => String(i.id) === String(btn.dataset.id));
  if (!item) return;

  const satuan = item.satuan || 'pcs';
  const stok = Number(item.stok || 0);
  const hargaBeli = Number(item.harga_beli || 0);
  const hargaJual = Number(item.harga_jual || 0);

  document.getElementById('update-id').value = item.id;
  document.getElementById('update-item-name').textContent = `${item.nama} (${item.kategori || 'Online'})`;
  document.getElementById('update-satuan').textContent = satuan;
  document.getElementById('update-harga-satuan').textContent = satuan;
  document.getElementById('update-harga-jual-satuan').textContent = satuan;
  document.getElementById('update-stok').value = stok;
  document.getElementById('update-harga').value = hargaBeli;
  document.getElementById('update-harga-total').value = roundPrice(hargaBeli * stok);
  document.getElementById('update-harga-jual').value = hargaJual;
  document.getElementById('update-harga-jual-total').value = roundPrice(hargaJual * stok);
  document.getElementById('update-catatan').value = '';
  updateBeliPair.reset();
  updateJualPair.reset();
  openModal('modal-update');
});

document.getElementById('btn-stok-minus').addEventListener('click', () => {
  const input = document.getElementById('update-stok');
  input.value = Math.max(0, Number(input.value || 0) - 1);
  input.dispatchEvent(new Event('input'));
});

document.getElementById('btn-stok-plus').addEventListener('click', () => {
  const input = document.getElementById('update-stok');
  input.value = Number(input.value || 0) + 1;
  input.dispatchEvent(new Event('input'));
});

document.getElementById('form-update').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('update-id').value;
  const stokBaru = Number(document.getElementById('update-stok').value || 0);
  const hargaBaru = Number(document.getElementById('update-harga').value || 0);
  const hargaJualBaru = Number(document.getElementById('update-harga-jual').value || 0);
  const catatanRaw = document.getElementById('update-catatan').value.trim();
  const catatan = state.user ? `[${state.user}] ${catatanRaw}`.trim() : catatanRaw;

  try {
    if (state.gasUrl) {
      await postToSheets({ action: 'update', id, stok: stokBaru, harga_beli: hargaBaru, harga_jual: hargaJualBaru, catatan });
      await fetchFromSheets();
    } else {
      const item = state.items.find(i => String(i.id) === String(id));
      if (!item) throw new Error('Barang tidak ditemukan');
      const now = new Date().toISOString();
      const stokLama = Number(item.stok || 0);
      item.stok = stokBaru;
      item.harga_beli = hargaBaru;
      item.harga_jual = hargaJualBaru;
      item.updated_at = now;

      state.history.unshift({
        timestamp: now,
        item_id: id,
        nama_barang: item.nama,
        aksi: 'Update',
        kategori: item.kategori || 'Online',
        qty: stokBaru - stokLama,
        stok_lama: stokLama,
        stok_baru: stokBaru,
        harga_satuan: hargaBaru,
        harga_total: roundPrice(hargaBaru * stokBaru),
        catatan: catatan || 'Koreksi stok/harga'
      });

      saveLocalData();
      renderAll();
    }
    closeModal('modal-update');
    showToast('Stok & harga diperbarui');
  } catch (err) {
    showToast(err.message);
  }
});

// Delete Item from Update Modal
document.getElementById('btn-delete-item').addEventListener('click', async () => {
  const id = document.getElementById('update-id').value;
  const item = state.items.find(i => String(i.id) === String(id));
  if (!item) return;

  const confirmed = window.confirm(`Hapus barang "${item.nama}" dari daftar stok?`);
  if (!confirmed) return;

  const delBtn = document.getElementById('btn-delete-item');
  delBtn.disabled = true;

  try {
    const catatan = state.user ? `[${state.user}] Barang dihapus` : 'Barang dihapus';
    if (state.gasUrl) {
      await postToSheets({ action: 'delete', id, catatan });
      await fetchFromSheets();
    } else {
      const now = new Date().toISOString();
      const stokLama = Number(item.stok || 0);
      const hargaLama = Number(item.harga_beli || 0);
      state.items = state.items.filter(i => String(i.id) !== String(id));
      state.history.unshift({
        timestamp: now,
        item_id: id,
        nama_barang: item.nama,
        aksi: 'Hapus Barang',
        kategori: item.kategori || 'Online',
        toko_tujuan: '',
        qty: -stokLama,
        stok_lama: stokLama,
        stok_baru: 0,
        harga_satuan: hargaLama,
        harga_total: 0,
        catatan
      });
      saveLocalData();
      renderAll();
    }
    closeModal('modal-update');
    showToast('Barang berhasil dihapus');
  } catch (err) {
    showToast(err.message || 'Gagal menghapus barang');
  } finally {
    delBtn.disabled = false;
  }
});

// 10. Surat Jalan & Purchase Order (SJ & PO)
const docItemsContainer = document.getElementById('doc-items-container');
const docJenisInput = document.getElementById('doc-jenis');
const docTotalWrap = document.getElementById('doc-total-wrap');
const docTotalValueEl = document.getElementById('doc-total-value');
const docStockWarningEl = document.getElementById('doc-stock-warning');

function updateDocTotal() {
  if (docJenisInput.value !== 'PO') return;
  let total = 0;
  docItemsContainer.querySelectorAll('.doc-item-row').forEach(row => {
    const qty = Number(row.querySelector('.doc-row-qty').value || 0);
    const harga = Number(row.querySelector('.doc-row-harga')?.value || 0);
    total += qty * harga;
  });
  docTotalValueEl.textContent = formatRupiah(roundPrice(total));
}

function addDocRow(jenis) {
  const isPO = jenis === 'PO';
  const row = document.createElement('div');
  row.className = 'doc-item-row';

  const options = ['<option value="">-- Pilih barang --</option>']
    .concat(state.items.map(item =>
      `<option value="${escapeHtml(item.id)}">${escapeHtml(item.nama)} (Stok: ${Number(item.stok || 0)} ${escapeHtml(item.satuan || 'pcs')})</option>`
    )).join('');

  row.innerHTML = `
    <div class="doc-item-top">
      <select class="doc-row-item" required>${options}</select>
      <button type="button" class="btn-remove-row" aria-label="Hapus baris">&times;</button>
    </div>
    <div class="doc-item-subrow ${isPO ? 'po-mode' : ''}">
      <input type="number" class="doc-row-qty" inputmode="decimal" min="0.01" step="any" required placeholder="Jumlah">
      <input type="text" class="doc-row-satuan" placeholder="Satuan" value="pcs" readonly>
      ${isPO ? '<input type="number" class="doc-row-harga" inputmode="decimal" min="0" step="any" required placeholder="Harga (Rp)">' : ''}
    </div>
  `;

  const selectEl = row.querySelector('.doc-row-item');
  const satuanEl = row.querySelector('.doc-row-satuan');
  const qtyEl = row.querySelector('.doc-row-qty');
  const hargaEl = row.querySelector('.doc-row-harga');

  selectEl.addEventListener('change', () => {
    const item = state.items.find(i => String(i.id) === String(selectEl.value));
    if (!item) return;
    satuanEl.value = item.satuan || 'pcs';
    if (hargaEl) {
      hargaEl.value = Number(item.harga_beli || 0);
      updateDocTotal();
    }
  });

  qtyEl.addEventListener('input', updateDocTotal);
  if (hargaEl) hargaEl.addEventListener('input', updateDocTotal);

  row.querySelector('.btn-remove-row').addEventListener('click', () => {
    if (docItemsContainer.children.length > 1) {
      row.remove();
      updateDocTotal();
    }
  });

  docItemsContainer.appendChild(row);
}

function openCreateDocModal(jenis) {
  const isPO = jenis === 'PO';
  document.getElementById('form-doc').reset();
  docJenisInput.value = jenis;
  document.getElementById('modal-doc-title').textContent = isPO ? 'Buat Purchase Order (PO)' : 'Buat Surat Jalan';
  document.getElementById('doc-pihak-label').textContent = isPO ? 'Kepada Supplier *' : 'Kepada / Penerima *';
  document.getElementById('doc-pihak').placeholder = isPO ? 'Nama supplier / toko' : 'Nama penerima / perusahaan';
  document.getElementById('doc-tanggal').value = new Date().toISOString().slice(0, 10);
  docTotalWrap.classList.toggle('hidden', !isPO);
  docStockWarningEl.classList.toggle('hidden', isPO);
  docTotalValueEl.textContent = 'Rp 0';
  docItemsContainer.innerHTML = '';
  addDocRow(jenis);
  openModal('modal-doc');
}

const btnNewSj = document.getElementById('btn-new-sj');
const btnNewPo = document.getElementById('btn-new-po');
if (btnNewSj) btnNewSj.addEventListener('click', () => openCreateDocModal('SJ'));
if (btnNewPo) btnNewPo.addEventListener('click', () => openCreateDocModal('PO'));
document.getElementById('btn-add-doc-row').addEventListener('click', () => addDocRow(docJenisInput.value));

if (docFilterSelect) {
  docFilterSelect.addEventListener('change', e => {
    state.docFilter = e.target.value;
    renderDocuments();
  });
}

let currentPreviewDoc = null;
const btnPreviewIssueSj = document.getElementById('btn-preview-issue-sj');

function openIssueSjModal(poDoc) {
  document.getElementById('form-issue-sj').reset();
  document.getElementById('sj-ref-po').value = poDoc.no_dokumen;
  document.getElementById('sj-po-summary').textContent = `${poDoc.no_dokumen} - ${poDoc.pihak}`;
  document.getElementById('sj-tanggal').value = new Date().toISOString().slice(0, 10);
  document.getElementById('sj-alamat').value = poDoc.alamat || '';
  openModal('modal-issue-sj');
}

if (btnPreviewIssueSj) {
  btnPreviewIssueSj.addEventListener('click', () => {
    if (!currentPreviewDoc) return;
    closeModal('modal-doc-preview');
    openIssueSjModal(currentPreviewDoc);
  });
}

document.getElementById('form-issue-sj').addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-sj');
  const refPO = document.getElementById('sj-ref-po').value;
  const tanggal = document.getElementById('sj-tanggal').value;
  const alamat = document.getElementById('sj-alamat').value.trim();
  const catatan = document.getElementById('sj-catatan').value.trim();

  submitBtn.disabled = true;
  submitBtn.textContent = 'Menerbitkan...';

  try {
    let sjDoc = null;
    if (state.gasUrl) {
      const res = await postToSheets({
        action: 'issue_sj_from_po',
        ref_po: refPO,
        tanggal,
        alamat,
        catatan,
        dibuat_oleh: state.user || ''
      });
      sjDoc = res.document;
      await fetchFromSheets();
    } else {
      const poDoc = state.documents.find(d => String(d.no_dokumen) === String(refPO) && String(d.jenis) === 'PO');
      if (!poDoc) throw new Error('PO tidak ditemukan');
      if (String(poDoc.status || '').startsWith('SJ Terbit')) {
        throw new Error('Surat Jalan sudah pernah diterbitkan untuk PO ini');
      }
      let poItems = [];
      try {
        poItems = typeof poDoc.items_json === 'string' ? JSON.parse(poDoc.items_json) : (poDoc.items_json || []);
      } catch {
        poItems = [];
      }
      const sjItems = poItems.filter(it => !it.is_service && String(it.kode || '') !== 'JASA');
      const ym = (tanggal || new Date().toISOString().slice(0, 10)).replace(/-/g, '').slice(0, 6);
      const prefix = `SJ-${ym}-`;
      const seq = state.documents.filter(d => String(d.no_dokumen || '').startsWith(prefix)).length + 1;
      const noSJ = prefix + String(seq).padStart(3, '0');

      sjDoc = {
        no_dokumen: noSJ,
        jenis: 'SJ',
        tanggal,
        pihak: poDoc.pihak || 'Pelanggan',
        alamat: alamat || poDoc.alamat || '',
        items_json: JSON.stringify(sjItems),
        total_harga: 0,
        catatan,
        dibuat_oleh: state.user || '',
        created_at: new Date().toLocaleString('id-ID'),
        ref_po: refPO,
        status: 'Terbit'
      };
      poDoc.status = `SJ Terbit: ${noSJ}`;
      state.documents.unshift(sjDoc);
      saveLocalData();
      renderAll();
    }

    closeModal('modal-issue-sj');
    showToast('Surat Jalan berhasil diterbitkan');
    if (sjDoc) {
      openDocumentPreview(sjDoc);
    }
  } catch (err) {
    showToast(err.message || 'Gagal menerbitkan Surat Jalan');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Terbitkan & Preview SJ';
  }
});

function openDocumentPreview(doc) {
  const isPO = String(doc.jenis) === 'PO';
  const title = isPO ? 'PURCHASE ORDER' : 'SURAT JALAN';
  let items = [];
  try {
    items = typeof doc.items_json === 'string' ? JSON.parse(doc.items_json) : (doc.items_json || []);
  } catch {
    items = [];
  }

  const companyName = state.companyName || 'Pendataan Stok';
  const companyAddr = state.companyAddr ? `<div class="ps-company-sub">${wrapTextHtml(state.companyAddr, 40)}</div>` : '';

  const rowsHtml = items.map((it, idx) => {
    const kodeCell = it.kode ? ` (${escapeHtml(it.kode)})` : '';
    if (isPO) {
      const subtotal = Number(it.subtotal !== undefined ? it.subtotal : (Number(it.qty || 0) * Number(it.harga || 0)));
      return `
        <tr>
          <td class="ps-num">${idx + 1}</td>
          <td>${wrapTextHtml(it.nama, 40)}${kodeCell}</td>
          <td class="ps-num">${it.qty} ${escapeHtml(it.satuan || 'pcs')}</td>
          <td class="ps-num">${formatRupiah(it.harga)}</td>
          <td class="ps-num">${formatRupiah(subtotal)}</td>
        </tr>
      `;
    }
    return `
      <tr>
        <td class="ps-num">${idx + 1}</td>
        <td>${escapeHtml(it.kode || '-')}</td>
        <td>${wrapTextHtml(it.nama, 40)}</td>
        <td class="ps-num">${it.qty}</td>
        <td>${escapeHtml(it.satuan || 'pcs')}</td>
      </tr>
    `;
  }).join('');

  const tableHtml = isPO
    ? `
      <table class="ps-table">
        <thead>
          <tr>
            <th style="width:36px;">No</th>
            <th>Nama Barang</th>
            <th class="ps-num">Qty</th>
            <th class="ps-num">Harga</th>
            <th class="ps-num">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="ps-total-row">
            <td colspan="4" class="ps-num">Total</td>
            <td class="ps-num">${formatRupiah(doc.total_harga)}</td>
          </tr>
        </tbody>
      </table>
    `
    : `
      <table class="ps-table">
        <thead>
          <tr>
            <th style="width:36px;">No</th>
            <th>Kode / SKU</th>
            <th>Nama Barang</th>
            <th class="ps-num">Jumlah</th>
            <th>Satuan</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

  const sigLabels = isPO
    ? ['Dibuat Oleh', 'Disetujui Oleh', 'Supplier']
    : ['Pengirim', 'Supir / Ekspedisi', 'Penerima'];

  const notesHtml = doc.catatan ? `<div class="ps-notes"><strong>Catatan:</strong><br>${wrapTextHtml(doc.catatan, 40)}</div>` : '';

  currentPreviewDoc = doc;
  if (btnPreviewIssueSj) {
    const canIssueSj = isPO && !String(doc.status || '').startsWith('SJ Terbit');
    btnPreviewIssueSj.classList.toggle('hidden', !canIssueSj);
  }

  const refPoLine = !isPO && doc.ref_po ? `<div class="ps-info-label">Ref. PO: <strong>${escapeHtml(doc.ref_po)}</strong></div>` : '';

  document.getElementById('modal-doc-preview-title').textContent = `${title} - ${doc.no_dokumen}`;
  document.getElementById('doc-preview-sheet').innerHTML = `
    <div class="ps-header">
      <div class="ps-brand">
        <img src="logo.png" alt="Logo" class="ps-logo" width="48" height="48">
        <div>
          <div class="ps-company">${wrapTextHtml(companyName, 40)}</div>
          ${companyAddr}
        </div>
      </div>
      <div class="ps-doc-meta">
        <div class="ps-doc-title">${title}</div>
        <div class="ps-doc-no">${escapeHtml(doc.no_dokumen)}</div>
        ${refPoLine}
      </div>
    </div>

    <div class="ps-info-grid">
      <div>
        <div class="ps-info-label">${isPO ? 'Kepada Supplier' : 'Kepada / Penerima'}</div>
        <strong>${wrapTextHtml(doc.pihak, 40)}</strong>
        ${doc.alamat ? `<div>${wrapTextHtml(doc.alamat, 40)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div class="ps-info-label">Tanggal</div>
        <strong>${escapeHtml(doc.tanggal)}</strong>
        ${doc.dibuat_oleh ? `<div class="ps-info-label" style="margin-top:4px;">Petugas: ${escapeHtml(doc.dibuat_oleh)}</div>` : ''}
      </div>
    </div>

    ${tableHtml}
    ${notesHtml}

    <div class="ps-signatures">
      <div>
        <div>${sigLabels[0]}</div>
        <div class="ps-sig-space"></div>
        <div class="ps-sig-line">${escapeHtml(doc.dibuat_oleh || '')}</div>
      </div>
      <div>
        <div>${sigLabels[1]}</div>
        <div class="ps-sig-space"></div>
        <div class="ps-sig-line">&nbsp;</div>
      </div>
      <div>
        <div>${sigLabels[2]}</div>
        <div class="ps-sig-space"></div>
        <div class="ps-sig-line">&nbsp;</div>
      </div>
    </div>
  `;

  openModal('modal-doc-preview');
}

if (docListEl) {
  docListEl.addEventListener('click', e => {
    const previewBtn = e.target.closest('.btn-preview-doc');
    if (previewBtn) {
      const doc = state.documents.find(d => String(d.no_dokumen) === String(previewBtn.dataset.no));
      if (doc) openDocumentPreview(doc);
      return;
    }
    const issueBtn = e.target.closest('.btn-issue-sj');
    if (issueBtn) {
      const poDoc = state.documents.find(d => String(d.no_dokumen) === String(issueBtn.dataset.no) && String(d.jenis) === 'PO');
      if (poDoc) openIssueSjModal(poDoc);
    }
  });
}

document.getElementById('btn-print-doc').addEventListener('click', () => {
  window.print();
});

document.getElementById('form-doc').addEventListener('submit', async e => {
  e.preventDefault();
  const submitBtn = document.getElementById('btn-submit-doc');
  const jenis = docJenisInput.value === 'PO' ? 'PO' : 'SJ';
  const tanggal = document.getElementById('doc-tanggal').value;
  const pihak = document.getElementById('doc-pihak').value.trim();
  const alamat = document.getElementById('doc-alamat').value.trim();
  const catatan = document.getElementById('doc-catatan').value.trim();

  const items = [];
  let valid = true;
  docItemsContainer.querySelectorAll('.doc-item-row').forEach(row => {
    const itemId = row.querySelector('.doc-row-item').value;
    const qty = Number(row.querySelector('.doc-row-qty').value || 0);
    const harga = Number(row.querySelector('.doc-row-harga')?.value || 0);
    const found = state.items.find(i => String(i.id) === String(itemId));
    if (!found || qty <= 0) {
      valid = false;
      return;
    }
    items.push({
      id: found.id,
      kode: found.kode || '',
      nama: found.nama,
      qty,
      satuan: found.satuan || 'pcs',
      harga: jenis === 'PO' ? harga : 0,
      subtotal: jenis === 'PO' ? roundPrice(qty * harga) : 0
    });
  });

  if (!pihak || !valid || items.length === 0) {
    showToast('Lengkapi tujuan dan daftar barang terlebih dahulu');
    return;
  }

  // Client-side stock validation for Surat Jalan
  if (jenis === 'SJ') {
    const needed = {};
    items.forEach(it => { needed[it.id] = (needed[it.id] || 0) + it.qty; });
    for (const id in needed) {
      const stockItem = state.items.find(i => String(i.id) === String(id));
      if (!stockItem || needed[id] > Number(stockItem.stok || 0)) {
        showToast(`Stok ${stockItem ? stockItem.nama : ''} tidak mencukupi (tersedia: ${stockItem ? stockItem.stok : 0})`);
        return;
      }
    }
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan...';

  try {
    let savedDoc = null;
    if (state.gasUrl) {
      const res = await postToSheets({
        action: 'create_document',
        jenis,
        tanggal,
        pihak,
        alamat,
        items,
        catatan,
        dibuat_oleh: state.user || ''
      });
      savedDoc = res.document;
      await fetchFromSheets();
    } else {
      const ym = (tanggal || new Date().toISOString().slice(0, 10)).replace(/-/g, '').slice(0, 6);
      const prefix = `${jenis}-${ym}-`;
      const seq = state.documents.filter(d => String(d.no_dokumen || '').startsWith(prefix)).length + 1;
      const noDokumen = prefix + String(seq).padStart(3, '0');
      const totalHarga = jenis === 'PO' ? roundPrice(items.reduce((s, it) => s + it.subtotal, 0)) : 0;

      if (jenis === 'SJ') {
        const now = new Date().toISOString();
        items.forEach(it => {
          const stockItem = state.items.find(i => String(i.id) === String(it.id));
          if (stockItem) {
            const stokLama = Number(stockItem.stok || 0);
            const stokBaru = roundPrice(stokLama - it.qty);
            stockItem.stok = stokBaru;
            stockItem.updated_at = now;
            state.history.unshift({
              timestamp: now,
              item_id: stockItem.id,
              nama_barang: stockItem.nama,
              aksi: 'Surat Jalan',
              kategori: stockItem.kategori || 'Online',
              toko_tujuan: pihak,
              qty: it.qty,
              stok_lama: stokLama,
              stok_baru: stokBaru,
              harga_satuan: Number(stockItem.harga_jual || 0),
              harga_total: roundPrice(Number(stockItem.harga_jual || 0) * it.qty),
              catatan: noDokumen + (catatan ? ' - ' + catatan : '')
            });
          }
        });
      }

      savedDoc = {
        no_dokumen: noDokumen,
        jenis,
        tanggal,
        pihak,
        alamat,
        items_json: JSON.stringify(items),
        total_harga: totalHarga,
        catatan,
        dibuat_oleh: state.user || '',
        created_at: new Date().toLocaleString('id-ID')
      };
      state.documents.unshift(savedDoc);
      saveLocalData();
      renderAll();
    }

    closeModal('modal-doc');
    showToast(`${jenis === 'PO' ? 'Purchase Order' : 'Surat Jalan'} berhasil dibuat`);
    if (savedDoc) {
      openDocumentPreview(savedDoc);
    }
  } catch (err) {
    showToast(err.message || 'Gagal membuat dokumen');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan & Preview PDF';
  }
});

// Close Modals
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

// Export CSV
document.getElementById('btn-export-csv').addEventListener('click', () => {
  if (state.items.length === 0) {
    showToast('Tidak ada data untuk diexport');
    return;
  }
  const headers = ['id', 'kode', 'nama', 'kategori', 'satuan', 'stok', 'harga_beli', 'harga_jual', 'updated_at'];
  const rows = state.items.map(item =>
    headers.map(h => `"${String(item[h] ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stok-barang-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// Theme (Light / Night Mode)
const metaThemeColor = document.getElementById('meta-theme-color');
const settingsThemeBtn = document.getElementById('btn-settings-theme');

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', isDark ? '#1f2937' : '#ffffff');
  }
  if (settingsThemeBtn) {
    settingsThemeBtn.setAttribute('aria-checked', String(isDark));
  }
  document.querySelectorAll('.btn-theme-toggle').forEach(btn => {
    const moon = btn.querySelector('.icon-moon');
    const sun = btn.querySelector('.icon-sun');
    if (moon) moon.classList.toggle('hidden', isDark);
    if (sun) sun.classList.toggle('hidden', !isDark);
  });
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

if (settingsThemeBtn) {
  settingsThemeBtn.addEventListener('click', toggleTheme);
}

document.querySelectorAll('.btn-theme-toggle').forEach(btn => {
  btn.addEventListener('click', toggleTheme);
});

applyTheme(localStorage.getItem(STORAGE_KEY_THEME) || 'light');

// Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// App Boot Flow: Splash Screen -> Login (or Input if already logged in this session)
updateSyncStatus();
setTimeout(() => {
  if (state.user) {
    updateAccountUI();
    showScreen('input');
    fetchFromSheets();
  } else {
    showScreen('login');
  }
}, 1400);
