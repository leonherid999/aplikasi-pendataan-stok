/**
 * Google Apps Script Backend for Aplikasi Pendataan Stok
 * Supports Pembelian (purchase), Penjualan (sale), and manual Update.
 * Deploy as Web App: Execute as "Me", Who has access "Anyone"
 */

const SHEET_ITEMS = 'Barang';
const SHEET_HISTORY = 'Riwayat';
const SHEET_USERS = 'User';
const SHEET_AUTH_LOG = 'Log Login';
const SHEET_DOCS = 'Dokumen';

const REKAP_SHEET_IDS = {
  '2026': '1wvkNEFsksAhCCznD8RAHsaHdpik_PVUw5-btMLDZNVo',
  '2027': '1LtmvNxoVv17qjexPf2cSJPMoCijFdch5wsb_srZUl9Y'
};

const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const ITEM_HEADERS = ['id', 'kode', 'nama', 'kategori', 'satuan', 'stok', 'harga_beli', 'harga_jual', 'updated_at'];
const HISTORY_HEADERS = ['timestamp', 'item_id', 'nama_barang', 'aksi', 'kategori', 'toko_tujuan', 'qty', 'stok_lama', 'stok_baru', 'harga_satuan', 'harga_total', 'catatan'];
const USER_HEADERS = ['user', 'password'];
const AUTH_LOG_HEADERS = ['timestamp', 'user', 'aksi', 'device', 'keterangan'];
const DOC_HEADERS = ['no_dokumen', 'jenis', 'tanggal', 'pihak', 'alamat', 'items_json', 'total_harga', 'catatan', 'dibuat_oleh', 'created_at', 'ref_po', 'status'];

function generateDocNumber(docSheet, jenis, tanggal) {
  const ym = String(tanggal || '').replace(/-/g, '').slice(0, 6) || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
  const prefix = jenis + '-' + ym + '-';
  let maxSeq = 0;
  const lastDocRow = docSheet.getLastRow();
  if (lastDocRow > 1) {
    const docNos = docSheet.getRange(2, 1, lastDocRow - 1, 1).getValues();
    for (let i = 0; i < docNos.length; i++) {
      const val = String(docNos[i][0] || '');
      if (val.indexOf(prefix) === 0) {
        const seq = parseInt(val.slice(prefix.length), 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    }
  }
  return prefix + String(maxSeq + 1).padStart(3, '0');
}

function appendDocumentRow(docSheet, doc) {
  docSheet.appendRow([
    doc.no_dokumen,
    doc.jenis,
    doc.tanggal,
    doc.pihak,
    doc.alamat,
    doc.items_json,
    doc.total_harga,
    doc.catatan,
    doc.dibuat_oleh,
    doc.created_at,
    doc.ref_po || '',
    doc.status || ''
  ]);
}

function appendToRekapBulanan(tanggalStr, noPO, modal, jasa, jual) {
  try {
    const parts = String(tanggalStr || '').split('-');
    if (parts.length < 2) return;
    const year = parts[0];
    const monthIdx = parseInt(parts[1], 10) - 1;
    const rekapId = REKAP_SHEET_IDS[year];
    if (!rekapId || monthIdx < 0 || monthIdx > 11) return;

    const rekapSS = SpreadsheetApp.openById(rekapId);
    const monthName = MONTH_NAMES_ID[monthIdx];
    const sheet = rekapSS.getSheetByName(monthName);
    if (!sheet) return;

    const lastRow = sheet.getLastRow();
    let totalRow = -1;
    if (lastRow >= 2) {
      const colA = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < colA.length; i++) {
        if (String(colA[i][0] || '').trim().toUpperCase() === 'TOTAL') {
          totalRow = i + 2;
          break;
        }
      }
    }

    const modalVal = Math.round(Number(modal || 0) * 100) / 100;
    const jasaVal = Math.round(Number(jasa || 0) * 100) / 100;
    const jualVal = Math.round(Number(jual || 0) * 100) / 100;

    if (totalRow > 2 && String(sheet.getRange(totalRow - 1, 1).getValue() || '').trim() === '') {
      const targetRow = totalRow - 1;
      sheet.getRange(targetRow, 1, 1, 5).setValues([[noPO, modalVal, jasaVal, jualVal, '=D' + targetRow + '-(B' + targetRow + '+C' + targetRow + ')']]);
    } else if (totalRow >= 2) {
      // Geser hanya kolom A:E agar Tabel Karyawan di kolom G:M tidak ikut bergeser
      sheet.getRange(totalRow, 1, 1, 5).copyTo(sheet.getRange(totalRow + 1, 1, 1, 5));
      sheet.getRange(totalRow, 1, 1, 5).clearFormat();
      sheet.getRange(totalRow, 2, 1, 4).setNumberFormat('"Rp "#,##0');
      sheet.getRange(totalRow, 1, 1, 5).setValues([[noPO, modalVal, jasaVal, jualVal, '=D' + totalRow + '-(B' + totalRow + '+C' + totalRow + ')']]);
    } else {
      const nextRow = Math.max(2, lastRow + 1);
      sheet.getRange(nextRow, 1, 1, 5).setValues([[noPO, modalVal, jasaVal, jualVal, '=D' + nextRow + '-(B' + nextRow + '+C' + nextRow + ')']]);
    }
  } catch (err) {
    // Jangan gagalkan transaksi penjualan jika rekap eksternal belum diotorisasi
  }
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Jalankan fungsi ini sekali dari editor Apps Script (opsional)
 * untuk langsung membuat tab Barang & Riwayat beserta header-nya.
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getOrCreateSheet(ss, SHEET_ITEMS, ITEM_HEADERS);
  getOrCreateSheet(ss, SHEET_HISTORY, HISTORY_HEADERS);
  getOrCreateSheet(ss, SHEET_USERS, USER_HEADERS);
  getOrCreateSheet(ss, SHEET_AUTH_LOG, AUTH_LOG_HEADERS);
  getOrCreateSheet(ss, SHEET_DOCS, DOC_HEADERS);
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheetToObjects(sheet, headers) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values.map(row => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = row[i];
    });
    return obj;
  });
}

function doGet() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const itemSheet = getOrCreateSheet(ss, SHEET_ITEMS, ITEM_HEADERS);
    const historySheet = getOrCreateSheet(ss, SHEET_HISTORY, HISTORY_HEADERS);
    const docSheet = getOrCreateSheet(ss, SHEET_DOCS, DOC_HEADERS);

    const items = sheetToObjects(itemSheet, ITEM_HEADERS);
    const history = sheetToObjects(historySheet, HISTORY_HEADERS).reverse().slice(0, 150);
    const documents = sheetToObjects(docSheet, DOC_HEADERS).reverse().slice(0, 100);

    return jsonResponse({ ok: true, items: items, history: history, documents: documents });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const itemSheet = getOrCreateSheet(ss, SHEET_ITEMS, ITEM_HEADERS);
    const historySheet = getOrCreateSheet(ss, SHEET_HISTORY, HISTORY_HEADERS);
    const userSheet = getOrCreateSheet(ss, SHEET_USERS, USER_HEADERS);
    const authLogSheet = getOrCreateSheet(ss, SHEET_AUTH_LOG, AUTH_LOG_HEADERS);
    const now = new Date().toISOString();
    const waktuWib = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    if (action === 'login') {
      const username = String(payload.username || '').trim();
      const password = String(payload.password || '').trim();
      const device = String(payload.device || '').trim();
      if (!username || !password) {
        return jsonResponse({ ok: false, error: 'Username dan password wajib diisi.' });
      }

      const lastUserRow = userSheet.getLastRow();
      if (lastUserRow <= 1) {
        return jsonResponse({ ok: false, error: 'Belum ada akun di sheet User. Silakan isi tabel user & password terlebih dahulu.' });
      }

      const rows = userSheet.getRange(2, 1, lastUserRow - 1, 2).getValues();
      for (let i = 0; i < rows.length; i++) {
        const sheetUser = String(rows[i][0] || '').trim();
        const sheetPass = String(rows[i][1] || '').trim();
        if (sheetUser && sheetUser.toLowerCase() === username.toLowerCase() && sheetPass === password) {
          authLogSheet.appendRow([waktuWib, sheetUser, 'Login', device, 'Login berhasil']);
          return jsonResponse({ ok: true, user: sheetUser });
        }
      }

      return jsonResponse({ ok: false, error: 'Username atau password salah.' });
    }

    if (action === 'logout') {
      const username = String(payload.username || '').trim();
      const device = String(payload.device || '').trim();
      if (username) {
        authLogSheet.appendRow([waktuWib, username, 'Logout', device, 'Logout oleh user']);
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'change_password') {
      const username = String(payload.username || '').trim();
      const oldPassword = String(payload.old_password || '').trim();
      const newPassword = String(payload.new_password || '').trim();

      if (!username || !oldPassword || !newPassword) {
        return jsonResponse({ ok: false, error: 'Username, password lama, dan password baru wajib diisi.' });
      }

      const lastUserRow = userSheet.getLastRow();
      if (lastUserRow <= 1) {
        return jsonResponse({ ok: false, error: 'Belum ada akun di sheet User.' });
      }

      const rows = userSheet.getRange(2, 1, lastUserRow - 1, 2).getValues();
      for (let i = 0; i < rows.length; i++) {
        const sheetUser = String(rows[i][0] || '').trim();
        const sheetPass = String(rows[i][1] || '').trim();
        if (sheetUser && sheetUser.toLowerCase() === username.toLowerCase() && sheetPass === oldPassword) {
          userSheet.getRange(i + 2, 2).setValue(newPassword);
          return jsonResponse({ ok: true });
        }
      }

      return jsonResponse({ ok: false, error: 'Username atau password lama salah.' });
    }

    if (action === 'purchase' || action === 'add') {
      const nama = String(payload.nama || '').trim();
      const kode = String(payload.kode || '').trim();
      const kategori = String(payload.kategori || 'Online').trim();
      const tokoTujuan = String(payload.toko_tujuan || '').trim();
      const satuan = String(payload.satuan || 'pcs').trim();
      const qty = Number(payload.qty !== undefined ? payload.qty : (payload.stok || 0));
      const hargaBeli = Number(payload.harga_beli || 0);
      const hargaTotal = Number(payload.harga_total !== undefined ? payload.harga_total : (hargaBeli * qty));

      if (!nama) return jsonResponse({ ok: false, error: 'Nama barang wajib diisi.' });
      if (qty < 0) return jsonResponse({ ok: false, error: 'Jumlah barang tidak valid.' });

      const lastRow = itemSheet.getLastRow();
      let foundRow = -1;
      let existingRow = null;

      if (lastRow > 1) {
        const rows = itemSheet.getRange(2, 1, lastRow - 1, ITEM_HEADERS.length).getValues();
        for (let i = 0; i < rows.length; i++) {
          if (String(rows[i][2]).trim().toLowerCase() === nama.toLowerCase()) {
            foundRow = i + 2;
            existingRow = rows[i];
            break;
          }
        }
      }

      if (foundRow !== -1) {
        const id = String(existingRow[0]);
        const stokLama = Number(existingRow[5] || 0);
        const stokBaru = stokLama + qty;

        if (kode) itemSheet.getRange(foundRow, 2).setValue(kode);
        itemSheet.getRange(foundRow, 4).setValue(kategori);
        itemSheet.getRange(foundRow, 5).setValue(satuan);
        itemSheet.getRange(foundRow, 6).setValue(stokBaru);
        itemSheet.getRange(foundRow, 7).setValue(hargaBeli);
        itemSheet.getRange(foundRow, 9).setValue(now);

        historySheet.appendRow([now, id, nama, 'Pembelian', kategori, tokoTujuan, qty, stokLama, stokBaru, hargaBeli, hargaTotal, payload.catatan || '']);
        return jsonResponse({ ok: true, id: id });
      } else {
        const id = 'BRG-' + Date.now();
        itemSheet.appendRow([id, kode, nama, kategori, satuan, qty, hargaBeli, 0, now]);
        historySheet.appendRow([now, id, nama, 'Pembelian', kategori, tokoTujuan, qty, 0, qty, hargaBeli, hargaTotal, payload.catatan || '']);
        return jsonResponse({ ok: true, id: id });
      }
    }

    if (action === 'sale') {
      const id = String(payload.id || '');
      const kategori = String(payload.kategori || 'Online').trim();
      const tokoTujuan = String(payload.toko_tujuan || '').trim();
      const qty = Number(payload.qty || 0);
      const hargaJual = Number(payload.harga_jual || 0);
      const hargaTotal = Number(payload.harga_total !== undefined ? payload.harga_total : (hargaJual * qty));

      if (!id) return jsonResponse({ ok: false, error: 'Barang wajib dipilih.' });
      if (qty <= 0) return jsonResponse({ ok: false, error: 'Jumlah terjual harus lebih dari 0.' });

      const lastRow = itemSheet.getLastRow();
      if (lastRow <= 1) return jsonResponse({ ok: false, error: 'Data barang kosong.' });

      const ids = itemSheet.getRange(2, 1, lastRow - 1, 1).getValues().map(r => String(r[0]));
      const rowIndex = ids.indexOf(id);
      if (rowIndex === -1) return jsonResponse({ ok: false, error: 'Barang tidak ditemukan.' });

      const sheetRow = rowIndex + 2;
      const currentRow = itemSheet.getRange(sheetRow, 1, 1, ITEM_HEADERS.length).getValues()[0];
      const nama = currentRow[2];
      const stokLama = Number(currentRow[5] || 0);

      if (qty > stokLama) {
        return jsonResponse({ ok: false, error: 'Stok tidak mencukupi. Tersedia: ' + stokLama });
      }

      const stokBaru = Math.round((stokLama - qty) * 100) / 100;
      itemSheet.getRange(sheetRow, 6).setValue(stokBaru);
      itemSheet.getRange(sheetRow, 8).setValue(hargaJual);
      itemSheet.getRange(sheetRow, 9).setValue(now);

      const docSheet = getOrCreateSheet(ss, SHEET_DOCS, DOC_HEADERS);
      const tanggalHariIni = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
      const noPO = generateDocNumber(docSheet, 'PO', tanggalHariIni);
      const satuanJual = String(payload.satuan || currentRow[4] || 'pcs');
      const qtyTampil = Number(payload.qty_input !== undefined ? payload.qty_input : qty);
      const poItems = [{
        id: id,
        kode: String(currentRow[1] || ''),
        nama: String(nama),
        qty: qtyTampil,
        satuan: satuanJual,
        harga: hargaJual,
        subtotal: Math.round(hargaTotal * 100) / 100
      }];

      const poDoc = {
        no_dokumen: noPO,
        jenis: 'PO',
        tanggal: tanggalHariIni,
        pihak: tokoTujuan || 'Pelanggan',
        alamat: String(payload.alamat || '').trim(),
        items_json: JSON.stringify(poItems),
        total_harga: Math.round(hargaTotal * 100) / 100,
        catatan: String(payload.catatan || '').trim(),
        dibuat_oleh: String(payload.dibuat_oleh || '').trim(),
        created_at: waktuWib,
        ref_po: '',
        status: 'Menunggu SJ'
      };
      appendDocumentRow(docSheet, poDoc);
      const modalSale = Math.round(Number(currentRow[6] || 0) * qty * 100) / 100;
      appendToRekapBulanan(tanggalHariIni, noPO, modalSale, 0, Math.round(hargaTotal * 100) / 100);

      historySheet.appendRow([now, id, nama, 'Penjualan', kategori, tokoTujuan, qty, stokLama, stokBaru, hargaJual, hargaTotal, noPO + (payload.catatan ? ' - ' + payload.catatan : '')]);
      return jsonResponse({ ok: true, document: poDoc });
    }

    if (action === 'custom_sale') {
      const namaCustom = String(payload.nama_custom || '').trim();
      const kategori = String(payload.kategori || 'Online').trim();
      const tokoTujuan = String(payload.toko_tujuan || '').trim();
      const satuan = String(payload.satuan || 'set').trim();
      const qtyJual = Number(payload.qty || 0);
      const hargaJual = Number(payload.harga_jual || 0);
      const subtotalBarang = Number(payload.harga_total_barang !== undefined ? payload.harga_total_barang : (hargaJual * qtyJual));
      const hargaJasa = Number(payload.harga_jasa || 0);
      const grandTotal = Math.round((subtotalBarang + hargaJasa) * 100) / 100;
      const bahanList = Array.isArray(payload.bahan) ? payload.bahan : [];
      const catatan = String(payload.catatan || '').trim();

      if (!namaCustom) return jsonResponse({ ok: false, error: 'Nama item custom wajib diisi.' });
      if (qtyJual <= 0) return jsonResponse({ ok: false, error: 'Jumlah terjual harus lebih dari 0.' });
      if (bahanList.length === 0) return jsonResponse({ ok: false, error: 'Minimal pilih 1 item bahan dari gudang.' });

      const lastItemRow = itemSheet.getLastRow();
      if (lastItemRow <= 1) return jsonResponse({ ok: false, error: 'Data barang gudang kosong.' });
      const allItemRows = itemSheet.getRange(2, 1, lastItemRow - 1, ITEM_HEADERS.length).getValues();

      const rowMap = {};
      for (let r = 0; r < allItemRows.length; r++) {
        rowMap[String(allItemRows[r][0])] = { sheetRow: r + 2, data: allItemRows[r] };
      }

      const neededById = {};
      for (let i = 0; i < bahanList.length; i++) {
        const b = bahanList[i];
        const itemId = String(b.id || '');
        const qtyStock = Number(b.qty_stock_unit || 0);
        if (!itemId || qtyStock <= 0) {
          return jsonResponse({ ok: false, error: 'Item bahan dan jumlah harus valid.' });
        }
        neededById[itemId] = (neededById[itemId] || 0) + qtyStock;
      }

      const deductions = [];
      let totalModal = 0;
      const ringkasanBahan = [];

      for (const itemId in neededById) {
        const found = rowMap[itemId];
        if (!found) return jsonResponse({ ok: false, error: 'Salah satu item bahan tidak ditemukan di gudang.' });
        const stokLama = Number(found.data[5] || 0);
        const qtyNeeded = Math.round(neededById[itemId] * 100) / 100;
        if (qtyNeeded > stokLama) {
          return jsonResponse({ ok: false, error: 'Stok bahan ' + found.data[2] + ' tidak cukup (tersedia: ' + stokLama + ').' });
        }
        const hargaBeli = Number(found.data[6] || 0);
        const satuanStok = String(found.data[4] || 'pcs');
        const biayaBahan = Math.round(hargaBeli * qtyNeeded * 100) / 100;
        totalModal += biayaBahan;
        ringkasanBahan.push(found.data[2] + ' (' + qtyNeeded + ' ' + satuanStok + ')');

        deductions.push({
          sheetRow: found.sheetRow,
          id: itemId,
          nama: found.data[2],
          stokLama: stokLama,
          qty: qtyNeeded,
          hargaBeli: hargaBeli,
          biayaBahan: biayaBahan
        });
      }

      const customId = 'CST-' + Date.now();
      const docSheet = getOrCreateSheet(ss, SHEET_DOCS, DOC_HEADERS);
      const tanggalHariIni = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
      const noPO = generateDocNumber(docSheet, 'PO', tanggalHariIni);

      for (let d = 0; d < deductions.length; d++) {
        const rec = deductions[d];
        const stokBaru = Math.round((rec.stokLama - rec.qty) * 100) / 100;
        itemSheet.getRange(rec.sheetRow, 6).setValue(stokBaru);
        itemSheet.getRange(rec.sheetRow, 9).setValue(now);

        historySheet.appendRow([
          now,
          rec.id,
          rec.nama,
          'Ambil Bahan (Custom)',
          kategori,
          tokoTujuan,
          rec.qty,
          rec.stokLama,
          stokBaru,
          rec.hargaBeli,
          rec.biayaBahan,
          noPO + ' - Untuk: ' + namaCustom + ' (' + qtyJual + ' ' + satuan + ')'
        ]);
      }

      totalModal = Math.round(totalModal * 100) / 100;
      const poItems = [{
        id: customId,
        kode: 'CUSTOM',
        nama: namaCustom,
        qty: qtyJual,
        satuan: satuan,
        harga: hargaJual,
        subtotal: Math.round(subtotalBarang * 100) / 100
      }];

      if (hargaJasa > 0) {
        poItems.push({
          id: 'JASA',
          kode: 'JASA',
          nama: 'Biaya Jasa (' + namaCustom + ')',
          qty: 1,
          satuan: 'jasa',
          harga: hargaJasa,
          subtotal: Math.round(hargaJasa * 100) / 100,
          is_service: true
        });
      }

      const poDoc = {
        no_dokumen: noPO,
        jenis: 'PO',
        tanggal: tanggalHariIni,
        pihak: tokoTujuan || 'Pelanggan',
        alamat: String(payload.alamat || '').trim(),
        items_json: JSON.stringify(poItems),
        total_harga: grandTotal,
        catatan: 'Bahan: ' + ringkasanBahan.join(', ') + (catatan ? ' | ' + catatan : ''),
        dibuat_oleh: String(payload.dibuat_oleh || '').trim(),
        created_at: waktuWib,
        ref_po: '',
        status: 'Menunggu SJ'
      };
      appendDocumentRow(docSheet, poDoc);
      appendToRekapBulanan(tanggalHariIni, noPO, totalModal, hargaJasa, grandTotal);

      const catatanFinal = noPO + ' | Bahan: ' + ringkasanBahan.join(', ') + ' | Modal: Rp ' + totalModal + (hargaJasa > 0 ? ' | Jasa: Rp ' + hargaJasa : '') + (catatan ? ' | ' + catatan : '');
      historySheet.appendRow([
        now,
        customId,
        namaCustom + ' (' + satuan + ')',
        'Penjualan Custom',
        kategori,
        tokoTujuan,
        qtyJual,
        0,
        0,
        hargaJual,
        grandTotal,
        catatanFinal
      ]);

      return jsonResponse({ ok: true, id: customId, total_modal: totalModal, document: poDoc });
    }

    if (action === 'update') {
      const id = String(payload.id || '');
      const lastRow = itemSheet.getLastRow();
      if (lastRow <= 1) return jsonResponse({ ok: false, error: 'Data barang kosong.' });

      const ids = itemSheet.getRange(2, 1, lastRow - 1, 1).getValues().map(r => String(r[0]));
      const rowIndex = ids.indexOf(id);
      if (rowIndex === -1) return jsonResponse({ ok: false, error: 'Barang tidak ditemukan.' });

      const sheetRow = rowIndex + 2;
      const currentRow = itemSheet.getRange(sheetRow, 1, 1, ITEM_HEADERS.length).getValues()[0];
      const nama = currentRow[2];
      const kategori = currentRow[3] || 'Online';
      const stokLama = Number(currentRow[5] || 0);
      const hargaLama = Number(currentRow[6] || 0);
      const hargaJualLama = Number(currentRow[7] || 0);

      const stokBaru = payload.stok !== undefined ? Number(payload.stok) : stokLama;
      const hargaBaru = payload.harga_beli !== undefined ? Number(payload.harga_beli) : hargaLama;
      const hargaJualBaru = payload.harga_jual !== undefined ? Number(payload.harga_jual) : hargaJualLama;

      itemSheet.getRange(sheetRow, 6).setValue(stokBaru);
      itemSheet.getRange(sheetRow, 7).setValue(hargaBaru);
      itemSheet.getRange(sheetRow, 8).setValue(hargaJualBaru);
      itemSheet.getRange(sheetRow, 9).setValue(now);

      historySheet.appendRow([now, id, nama, 'Update', kategori, '', stokBaru - stokLama, stokLama, stokBaru, hargaBaru, hargaBaru * stokBaru, payload.catatan || 'Koreksi stok/harga']);
      return jsonResponse({ ok: true });
    }

    if (action === 'delete') {
      const id = String(payload.id || '');
      const lastRow = itemSheet.getLastRow();
      if (lastRow <= 1) return jsonResponse({ ok: false, error: 'Data barang kosong.' });

      const ids = itemSheet.getRange(2, 1, lastRow - 1, 1).getValues().map(r => String(r[0]));
      const rowIndex = ids.indexOf(id);
      if (rowIndex === -1) return jsonResponse({ ok: false, error: 'Barang tidak ditemukan.' });

      const sheetRow = rowIndex + 2;
      const currentRow = itemSheet.getRange(sheetRow, 1, 1, ITEM_HEADERS.length).getValues()[0];
      const nama = currentRow[2];
      const kategori = currentRow[3] || 'Online';
      const stokLama = Number(currentRow[5] || 0);
      const hargaLama = Number(currentRow[6] || 0);

      itemSheet.deleteRow(sheetRow);
      historySheet.appendRow([now, id, nama, 'Hapus Barang', kategori, '', -stokLama, stokLama, 0, hargaLama, 0, payload.catatan || 'Barang dihapus']);
      return jsonResponse({ ok: true });
    }

    if (action === 'issue_sj_from_po') {
      const docSheet = getOrCreateSheet(ss, SHEET_DOCS, DOC_HEADERS);
      const refPO = String(payload.ref_po || '').trim();
      const tanggal = String(payload.tanggal || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd')).trim();
      const alamatInput = String(payload.alamat || '').trim();
      const catatan = String(payload.catatan || '').trim();
      const dibuatOleh = String(payload.dibuat_oleh || '').trim();

      if (!refPO) return jsonResponse({ ok: false, error: 'Nomor PO referensi wajib diisi.' });

      const lastDocRow = docSheet.getLastRow();
      if (lastDocRow <= 1) return jsonResponse({ ok: false, error: 'PO tidak ditemukan.' });

      const allDocs = docSheet.getRange(2, 1, lastDocRow - 1, DOC_HEADERS.length).getValues();
      let poRowIndex = -1;
      let poData = null;
      for (let i = 0; i < allDocs.length; i++) {
        if (String(allDocs[i][0]) === refPO && String(allDocs[i][1]) === 'PO') {
          poRowIndex = i + 2;
          poData = allDocs[i];
          break;
        }
      }

      if (poRowIndex === -1) {
        return jsonResponse({ ok: false, error: 'PO ' + refPO + ' tidak ditemukan.' });
      }

      const poStatus = String(poData[11] || '');
      if (poStatus.indexOf('SJ Terbit') === 0) {
        return jsonResponse({ ok: false, error: 'Surat Jalan sudah diterbitkan untuk ' + refPO + ' (' + poStatus + ').' });
      }

      let poItems = [];
      try {
        poItems = JSON.parse(String(poData[5] || '[]'));
      } catch (err) {
        poItems = [];
      }

      // Exclude service fee lines from physical Surat Jalan
      const sjItems = poItems.filter(it => !it.is_service && String(it.kode || '') !== 'JASA');
      const noSJ = generateDocNumber(docSheet, 'SJ', tanggal);
      const sjDoc = {
        no_dokumen: noSJ,
        jenis: 'SJ',
        tanggal: tanggal,
        pihak: String(poData[3] || 'Pelanggan'),
        alamat: alamatInput || String(poData[4] || ''),
        items_json: JSON.stringify(sjItems),
        total_harga: 0,
        catatan: catatan,
        dibuat_oleh: dibuatOleh,
        created_at: waktuWib,
        ref_po: refPO,
        status: 'Terbit'
      };

      appendDocumentRow(docSheet, sjDoc);
      docSheet.getRange(poRowIndex, 12).setValue('SJ Terbit: ' + noSJ);

      return jsonResponse({ ok: true, document: sjDoc });
    }

    if (action === 'create_document') {
      const docSheet = getOrCreateSheet(ss, SHEET_DOCS, DOC_HEADERS);
      const jenis = String(payload.jenis || 'SJ').toUpperCase() === 'PO' ? 'PO' : 'SJ';
      const tanggal = String(payload.tanggal || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd')).trim();
      const pihak = String(payload.pihak || '').trim();
      const alamat = String(payload.alamat || '').trim();
      const catatan = String(payload.catatan || '').trim();
      const dibuatOleh = String(payload.dibuat_oleh || '').trim();
      const reqItems = Array.isArray(payload.items) ? payload.items : [];

      if (!pihak) return jsonResponse({ ok: false, error: 'Nama tujuan / supplier wajib diisi.' });
      if (reqItems.length === 0) return jsonResponse({ ok: false, error: 'Minimal pilih 1 barang.' });

      // Generate auto document number: SJ-YYYYMM-001 or PO-YYYYMM-001
      const ym = tanggal.replace(/-/g, '').slice(0, 6) || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
      const prefix = jenis + '-' + ym + '-';
      let maxSeq = 0;
      const lastDocRow = docSheet.getLastRow();
      if (lastDocRow > 1) {
        const docNos = docSheet.getRange(2, 1, lastDocRow - 1, 1).getValues();
        for (let i = 0; i < docNos.length; i++) {
          const val = String(docNos[i][0] || '');
          if (val.indexOf(prefix) === 0) {
            const seq = parseInt(val.slice(prefix.length), 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      }
      const noDokumen = prefix + String(maxSeq + 1).padStart(3, '0');

      // If Surat Jalan (SJ), validate all items have enough stock before deducting
      const sjDeductions = [];
      if (jenis === 'SJ') {
        const lastItemRow = itemSheet.getLastRow();
        if (lastItemRow <= 1) return jsonResponse({ ok: false, error: 'Data barang kosong.' });
        const allItemRows = itemSheet.getRange(2, 1, lastItemRow - 1, ITEM_HEADERS.length).getValues();

        // Aggregate required qty per item ID in case same item appears twice
        const neededById = {};
        for (let i = 0; i < reqItems.length; i++) {
          const it = reqItems[i];
          const itemId = String(it.id || '');
          const qty = Number(it.qty || 0);
          if (!itemId || qty <= 0) {
            return jsonResponse({ ok: false, error: 'Barang dan jumlah harus valid.' });
          }
          neededById[itemId] = (neededById[itemId] || 0) + qty;
        }

        const rowMap = {};
        for (let r = 0; r < allItemRows.length; r++) {
          rowMap[String(allItemRows[r][0])] = { sheetRow: r + 2, data: allItemRows[r] };
        }

        for (const itemId in neededById) {
          const found = rowMap[itemId];
          if (!found) return jsonResponse({ ok: false, error: 'Barang tidak ditemukan di stok.' });
          const stokLama = Number(found.data[5] || 0);
          const qtyNeeded = neededById[itemId];
          if (qtyNeeded > stokLama) {
            return jsonResponse({ ok: false, error: 'Stok ' + found.data[2] + ' tidak cukup (tersedia: ' + stokLama + ').' });
          }
          sjDeductions.push({
            sheetRow: found.sheetRow,
            id: itemId,
            nama: found.data[2],
            kategori: found.data[3] || 'Online',
            hargaJual: Number(found.data[7] || 0),
            stokLama: stokLama,
            qty: qtyNeeded
          });
        }

        // Apply stock deductions and write Riwayat
        for (let d = 0; d < sjDeductions.length; d++) {
          const rec = sjDeductions[d];
          const stokBaru = Math.round((rec.stokLama - rec.qty) * 100) / 100;
          itemSheet.getRange(rec.sheetRow, 6).setValue(stokBaru);
          itemSheet.getRange(rec.sheetRow, 9).setValue(now);
          historySheet.appendRow([
            now,
            rec.id,
            rec.nama,
            'Surat Jalan',
            rec.kategori,
            pihak,
            rec.qty,
            rec.stokLama,
            stokBaru,
            rec.hargaJual,
            Math.round(rec.hargaJual * rec.qty * 100) / 100,
            noDokumen + (catatan ? ' - ' + catatan : '')
          ]);
        }
      }

      let totalHarga = 0;
      const cleanItems = reqItems.map(it => {
        const qty = Number(it.qty || 0);
        const harga = Number(it.harga || 0);
        const subtotal = Math.round(qty * harga * 100) / 100;
        totalHarga += subtotal;
        return {
          id: String(it.id || ''),
          kode: String(it.kode || ''),
          nama: String(it.nama || ''),
          qty: qty,
          satuan: String(it.satuan || 'pcs'),
          harga: harga,
          subtotal: subtotal
        };
      });

      totalHarga = Math.round(totalHarga * 100) / 100;
      const docRecord = {
        no_dokumen: noDokumen,
        jenis: jenis,
        tanggal: tanggal,
        pihak: pihak,
        alamat: alamat,
        items_json: JSON.stringify(cleanItems),
        total_harga: jenis === 'PO' ? totalHarga : 0,
        catatan: catatan,
        dibuat_oleh: dibuatOleh,
        created_at: waktuWib
      };

      docSheet.appendRow([
        docRecord.no_dokumen,
        docRecord.jenis,
        docRecord.tanggal,
        docRecord.pihak,
        docRecord.alamat,
        docRecord.items_json,
        docRecord.total_harga,
        docRecord.catatan,
        docRecord.dibuat_oleh,
        docRecord.created_at
      ]);

      return jsonResponse({ ok: true, document: docRecord });
    }

    return jsonResponse({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
