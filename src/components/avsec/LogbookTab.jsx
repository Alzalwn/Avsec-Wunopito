'use client';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  PlusCircle,
  FileCheck,
  ExternalLink,
  Clock,
  Trash2,
  Printer,
  Edit3,
  Smartphone,
  HelpCircle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Compass,
  Layers,
  RefreshCw,
  Search,
  Settings2,
  RotateCcw,
  AlertCircle,
  Loader2,
  FileText
} from 'lucide-react';
import { googleSheetsUrl } from '../../utils/helpers.js';
import { downloadLogbookPatroliDocx } from '../../utils/exportLogbookDocx.js';
import LogbookPatroliPrint, {
  NAMA_BULAN,
  getNamaBulan,
  getJumlahHariBulan,
  buildDefaultKeteranganKosong,
  buildDefaultPrintMeta
} from './LogbookPatroliPrint.jsx';

const APPS_SCRIPT_STORAGE_PREFIX = 'avsec_apps_script_url_';
const DEFAULT_APPS_SCRIPT_URLS = {
  patroli:
    process.env.NEXT_PUBLIC_APPS_SCRIPT_PATROLI_URL ||
    'https://script.google.com/macros/s/AKfycbyx1AileEt_S_Q9uo-48Ee2BZKa-rSXbo0yot-4Ht9A3cTBPdSJIo4msDuOp4PsqO1I/exec',
  penyisiran:
    process.env.NEXT_PUBLIC_APPS_SCRIPT_PENYISIRAN_URL ||
    'https://script.google.com/macros/s/AKfycbwISj5kqyUC36InRxCalsoX6uqIvhGT156jrDvHNjA2j9Q7XvC_gwiviv9pg0aasYjF/exec'
};

function resolveLogbookMode(formObj, selectedFormKey) {
  const key = String(selectedFormKey || formObj?.id || '').toLowerCase();
  const title = String(formObj?.title || '').toUpperCase();
  if (key.includes('penyisiran') || title.includes('PENYISIRAN')) return 'penyisiran';
  if (key.includes('patroli') || title.includes('PATROLI')) return 'patroli';
  return key || 'patroli';
}

function getStoredAppsScriptUrl(mode) {
  const defaultUrl = DEFAULT_APPS_SCRIPT_URLS[mode] || '';
  if (typeof window === 'undefined') return defaultUrl;
  try {
    const saved = localStorage.getItem(`${APPS_SCRIPT_STORAGE_PREFIX}${mode}`);
    if (saved) return saved;
    if (mode === 'patroli') {
      const legacy = localStorage.getItem('avsec_patroli_apps_script_url');
      if (legacy) return legacy;
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  return defaultUrl;
}

export default function LogbookTab({
  logbookMainTab,
  setLogbookMainTab,
  logbookCategories,
  selectedFormKey,
  setSelectedFormKey,
  isIframeLoading,
  setIsIframeLoading,
  activeFormObj,
  currentUser,
  openEditLogbookModal
}) {
  const [showCookieHelp, setShowCookieHelp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSheetIframeLoading, setIsSheetIframeLoading] = useState(true);

  // Filter Logbook Patroli (Default: PAGI, bulan & tahun berjalan)
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const [dinas, setDinas] = useState('PAGI');
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(currentYear);
  const [searchQuery, setSearchQuery] = useState('');

  const currentFormObj = activeFormObj || logbookCategories.find(c => c.id === selectedFormKey) || logbookCategories[0] || {
    id: 'default',
    title: 'LOGBOOK AVSEC',
    url: '',
    nativeUrl: '',
    sheetsUrl: googleSheetsUrl
  };

  const logbookMode = useMemo(
    () => resolveLogbookMode(currentFormObj, selectedFormKey),
    [currentFormObj, selectedFormKey]
  );
  const isPenyisiran = logbookMode === 'penyisiran';

  // Konfigurasi URL Google Apps Script sesuai kategori logbook aktif
  const [appsScriptUrl, setAppsScriptUrl] = useState(() => DEFAULT_APPS_SCRIPT_URLS.patroli);
  const [urlInput, setUrlInput] = useState(() => DEFAULT_APPS_SCRIPT_URLS.patroli);
  const [showUrlConfig, setShowUrlConfig] = useState(false);
  const [urlSavedNotice, setUrlSavedNotice] = useState(false);

  // State Data Real-Time dari Google Sheets (via Apps Script)
  const [rawApiData, setRawApiData] = useState({
    jumlahHari: getJumlahHariBulan(currentYear, now.getMonth() + 1),
    tanggalKosong: [],
    rows: []
  });
  const [editableRows, setEditableRows] = useState([]);
  const [keteranganKosong, setKeteranganKosong] = useState('');
  const [printMeta, setPrintMeta] = useState(() =>
    buildDefaultPrintMeta('PAGI', now.getMonth() + 1, currentYear, getJumlahHariBulan(currentYear, now.getMonth() + 1), 'patroli')
  );

  // State Loading, Error, & Mode Edit Sebelum Cetak
  const [isPatroliLoading, setIsPatroliLoading] = useState(false);
  const [patroliError, setPatroliError] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Sinkronkan URL Apps Script & reset mode edit saat berpindah jenis logbook
  useEffect(() => {
    const resolved = getStoredAppsScriptUrl(logbookMode);
    setAppsScriptUrl(resolved);
    setUrlInput(resolved);
    setShowUrlConfig(!resolved);
    setIsEditMode(false);
    setPatroliError('');
  }, [logbookMode]);

  const yearOptions = useMemo(() => {
    const years = [];
    for (let y = currentYear - 3; y <= currentYear + 2; y += 1) {
      years.push(y);
    }
    return years;
  }, [currentYear]);

  const applyFetchedData = useCallback((data, targetMode, targetDinas, targetBulan, targetTahun) => {
    const jumlahHari = Number(data?.jumlahHari) || getJumlahHariBulan(targetTahun, targetBulan);
    const tanggalKosong = Array.isArray(data?.tanggalKosong) ? data.tanggalKosong : [];
    const incomingRows = Array.isArray(data?.rows) ? data.rows : [];

    const mappedRows = incomingRows.map((row, idx) => ({
      _localId: `row-${targetMode}-${targetTahun}-${targetBulan}-${targetDinas}-${idx}-${Date.now()}`,
      tanggal: String(row.tanggal || ''),
      jam: String(row.jam || ''),
      shift: String(row.shift || (targetMode === 'penyisiran' ? 'PENYISIRAN' : targetDinas)),
      nama: String(row.nama || ''),
      tugas: String(row.tugas || ''),
      link: String(row.link || ''),
      jamDinas: String(row.jamDinas || '')
    }));

    setRawApiData({ jumlahHari, tanggalKosong, rows: mappedRows });
    setEditableRows(mappedRows);
    setKeteranganKosong(buildDefaultKeteranganKosong(tanggalKosong, mappedRows.length, targetMode));
    setPrintMeta(buildDefaultPrintMeta(targetDinas, targetBulan, targetTahun, jumlahHari, targetMode));
  }, []);

  // Fetch otomatis ke Google Apps Script setiap filter, kategori, atau URL berubah
  useEffect(() => {
    if (logbookMainTab !== 'rekap') return;

    const cleanUrl = (appsScriptUrl || '').trim();
    if (!cleanUrl) {
      const fallbackDays = getJumlahHariBulan(tahun, bulan);
      setRawApiData({ jumlahHari: fallbackDays, tanggalKosong: [], rows: [] });
      setEditableRows([]);
      setKeteranganKosong('');
      setPrintMeta(buildDefaultPrintMeta(dinas, bulan, tahun, fallbackDays, logbookMode));
      setPatroliError('');
      return;
    }

    if (!/^https?:\/\//i.test(cleanUrl)) {
      setPatroliError('URL Apps Script tidak valid. Harus diawali https:// (Web App URL dari Google Apps Script).');
      return;
    }

    const controller = new AbortController();
    const separator = cleanUrl.includes('?') ? '&' : '?';
    const dinasParam = isPenyisiran ? '' : `&dinas=${encodeURIComponent(dinas)}`;
    const requestUrl = `${cleanUrl}${separator}bulan=${encodeURIComponent(bulan)}&tahun=${encodeURIComponent(tahun)}${dinasParam}`;

    setIsPatroliLoading(true);
    setPatroliError('');

    fetch(requestUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: Gagal menghubungi Google Apps Script.`);
        }
        return res.json();
      })
      .then((json) => {
        if (json?.status === 'error') {
          throw new Error(json.message || 'Apps Script mengembalikan status error.');
        }
        applyFetchedData(json, logbookMode, dinas, bulan, tahun);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        console.error(`Gagal memuat data ${currentFormObj.title}:`, err);
        setPatroliError(err.message || 'Gagal memuat data dari Google Sheets. Pastikan Web App URL sudah di-deploy dengan akses "Anyone".');
        const fallbackDays = getJumlahHariBulan(tahun, bulan);
        setEditableRows([]);
        setKeteranganKosong('');
        setPrintMeta(buildDefaultPrintMeta(dinas, bulan, tahun, fallbackDays, logbookMode));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsPatroliLoading(false);
        }
      });

    return () => controller.abort();
  }, [appsScriptUrl, bulan, tahun, dinas, logbookMode, isPenyisiran, currentFormObj.title, logbookMainTab, refreshTick, applyFetchedData]);

  const handleSaveAppsScriptUrl = (e) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    setAppsScriptUrl(trimmed);
    try {
      const storageKey = `${APPS_SCRIPT_STORAGE_PREFIX}${logbookMode}`;
      if (trimmed) {
        localStorage.setItem(storageKey, trimmed);
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Abaikan jika storage penuh/diblokir
    }
    setUrlSavedNotice(true);
    setTimeout(() => setUrlSavedNotice(false), 2500);
    setRefreshTick((t) => t + 1);
  };

  const handleCopyLink = (text) => {
    const link = text || currentFormObj.nativeUrl || currentFormObj.url;
    if (navigator?.clipboard && link) {
      navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Convert Google Sheets URL to safe embed preview URL
  const getSheetsEmbedUrl = (url) => {
    if (!url) return '';
    if (url.includes('/pubhtml') || url.includes('/htmlembed')) return url;
    return url.replace(/\/edit(\?.*)?$/, '/preview?rm=minimal');
  };

  // Filter hasil fetch dengan searchQuery
  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return editableRows;
    const q = searchQuery.toLowerCase();
    return editableRows.filter((row) =>
      (row.tanggal || '').toLowerCase().includes(q) ||
      (row.jam || '').toLowerCase().includes(q) ||
      (row.shift || '').toLowerCase().includes(q) ||
      (row.nama || '').toLowerCase().includes(q) ||
      (row.tugas || '').toLowerCase().includes(q) ||
      (row.link || '').toLowerCase().includes(q)
    );
  }, [editableRows, searchQuery]);

  // Handler Mode Edit Sebelum Cetak
  const handleUpdateRowField = (localId, field, value) => {
    setEditableRows((prev) =>
      prev.map((row) => (row._localId === localId ? { ...row, [field]: value } : row))
    );
  };

  const handleDeleteLocalRow = (localId) => {
    setEditableRows((prev) => prev.filter((row) => row._localId !== localId));
  };

  const handleResetEdits = () => {
    setEditableRows(rawApiData.rows.map((r) => ({ ...r })));
    setKeteranganKosong(buildDefaultKeteranganKosong(rawApiData.tanggalKosong, rawApiData.rows.length, logbookMode));
    setPrintMeta(buildDefaultPrintMeta(dinas, bulan, tahun, rawApiData.jumlahHari, logbookMode));
  };

  // Handler Cetak PDF Resmi AVSEC
  const handlePrintPdf = () => {
    const prevTitle = document.title;
    const namaBulanKapital = getNamaBulan(bulan).toUpperCase();
    document.title = isPenyisiran
      ? `LOGBOOK PENYISIRAN AVSEC ${namaBulanKapital} ${tahun}`
      : `LOGBOOK DINAS ${dinas} ${namaBulanKapital} ${tahun}`;

    const restoreTitle = () => {
      document.title = prevTitle;
    };
    window.addEventListener('afterprint', restoreTitle, { once: true });
    window.print();
  };

  // Handler Unduh Dokumen Word (.docx) agar user bisa tambah tanda tangan di Microsoft Word
  const handleDownloadWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    try {
      await downloadLogbookPatroliDocx({
        mode: logbookMode,
        dinas,
        bulan,
        tahun,
        rows: filteredRows,
        keteranganKosong,
        printMeta
      });
    } catch (err) {
      console.error('Gagal membuat file Word:', err);
      setPatroliError('Gagal membuat dokumen Word (.docx). Silakan coba lagi.');
    } finally {
      setIsExportingWord(false);
    }
  };

  return (
    <div className="space-y-6 print:space-y-0">
      {/* HEADER UTAMA */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pelaporan &amp; Log Operasional</h1>
          <p className="text-slate-500 text-sm mt-1">Integrasi Google Form &amp; Google Sheets untuk pencatatan logbook AVSEC terpusat.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLogbookMainTab('form')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer ${logbookMainTab === 'form' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'}`}
          >
            <PlusCircle className="w-4 h-4" /> Tab 1: Input Laporan Baru (Google Form)
          </button>
          <button
            onClick={() => setLogbookMainTab('rekap')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer ${logbookMainTab === 'rekap' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'}`}
          >
            <FileCheck className="w-4 h-4" /> Tab 2: Riwayat &amp; Rekap Log (Google Sheets)
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* TAB 1: INPUT LAPORAN BARU (GOOGLE FORM EMBED)            */}
      {/* ========================================================= */}
      {logbookMainTab === 'form' && (
        <div className="space-y-5 print:hidden">
          {/* Logbook Selector Buttons (Dynamic) */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider px-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" /> Pilih Form Logbook ({logbookCategories.length}):
            </span>
            {logbookCategories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => { setSelectedFormKey(cat.id); setIsIframeLoading(true); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${selectedFormKey === cat.id ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                {cat.title}
              </button>
            ))}

            <div className="ml-auto flex items-center gap-2">
              <a
                href={currentFormObj.nativeUrl || currentFormObj.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all"
              >
                Buka Form di Tab Baru <ExternalLink className="w-3.5 h-3.5" />
              </a>

              {currentUser?.role === 'ADMIN' && openEditLogbookModal && (
                <button
                  type="button"
                  onClick={() => openEditLogbookModal(currentFormObj)}
                  className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                  title="Ubah tautan link Google Form atau Google Sheets untuk logbook ini"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Ubah Link Form
                </button>
              )}
            </div>
          </div>

          {/* SMART MOBILE & COOKIE ASSISTANCE CARD */}
          <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50/70 border border-amber-200/90 rounded-2xl p-4 sm:p-5 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-xs shrink-0 mt-0.5">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm text-slate-900">Akses Google Form via Smartphone / Masalah Cookie?</h3>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded-full">
                      Penting untuk HP
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                    Browser HP (seperti Chrome &amp; Safari) secara otomatis memblokir <em>third-party cookies</em> di dalam bingkai, sehingga Google Form dapat menampilkan pesan meminta izin cookie atau tidak bisa diisi. Gunakan tombol di samping untuk langsung membuka form di browser HP tanpa hambatan cookie.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={currentFormObj.nativeUrl || currentFormObj.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all"
                >
                  <ExternalLink className="w-4 h-4" /> Buka Form Langsung (Bebas Cookie HP)
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyLink(currentFormObj.nativeUrl || currentFormObj.url)}
                  className="flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                  title="Salin tautan formulir Google Form"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700 font-bold">Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCookieHelp(!showCookieHelp)}
                  className="flex items-center gap-1 text-xs font-semibold text-amber-900 hover:text-amber-950 bg-amber-200/60 hover:bg-amber-200 px-3 py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-amber-700" />
                  <span>Panduan Cookie</span>
                  {showCookieHelp ? <ChevronUp className="w-3.5 h-3.5 ml-0.5" /> : <ChevronDown className="w-3.5 h-3.5 ml-0.5" />}
                </button>
              </div>
            </div>

            {/* Collapsible Guidance Accordion */}
            {showCookieHelp && (
              <div className="mt-4 pt-4 border-t border-amber-200 text-xs text-slate-700 space-y-3 animate-fadeIn">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-white/80 p-3 rounded-xl border border-amber-200/70">
                    <h4 className="font-bold text-slate-900 mb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-blue-700">
                      <Compass className="w-3.5 h-3.5" /> Google Chrome (Android / HP)
                    </h4>
                    <ol className="list-decimal list-inside space-y-1 text-slate-600">
                      <li>Buka aplikasi <strong>Chrome</strong> di HP Anda.</li>
                      <li>Ketuk titik tiga di pojok kanan atas &gt; pilih <strong>Setelan</strong>.</li>
                      <li>Pilih <strong>Setelan Situs</strong> &gt; <strong>Cookie Pihak Ketiga</strong>.</li>
                      <li>Pilih <strong>Izinkan cookie pihak ketiga</strong> (atau cukup tekan tombol <em>&quot;Buka Form Langsung&quot;</em> di atas).</li>
                    </ol>
                  </div>
                  <div className="bg-white/80 p-3 rounded-xl border border-amber-200/70">
                    <h4 className="font-bold text-slate-900 mb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-indigo-700">
                      <ShieldAlert className="w-3.5 h-3.5" /> Safari / iPhone (iOS)
                    </h4>
                    <ol className="list-decimal list-inside space-y-1 text-slate-600">
                      <li>Buka <strong>Pengaturan (Settings)</strong> iPhone.</li>
                      <li>Gulir ke bawah dan pilih <strong>Safari</strong>.</li>
                      <li>Pada bagian Privasi &amp; Keamanan, matikan <strong>&quot;Cegah Pelacakan Lintas Situs&quot;</strong> (Prevent Cross-Site Tracking).</li>
                      <li>Atau cukup tekan tombol <strong>&quot;Buka Form Langsung&quot;</strong> untuk membuka di tab baru tanpa perlu ubah setelan.</li>
                    </ol>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Form Embed Container */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden relative min-h-[780px]">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                Tampilan Embed Form: <span className="font-bold text-slate-900">{currentFormObj.title}</span>
              </span>
              <a
                href={currentFormObj.nativeUrl || currentFormObj.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
              >
                Buka Layar Penuh <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {isIframeLoading && (
              <div className="absolute inset-0 bg-white/90 z-10 flex flex-col items-center justify-center space-y-3">
                <Clock className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-sm font-bold text-slate-700">Memuat {currentFormObj.title}...</p>
              </div>
            )}
            <iframe
              src={currentFormObj.url}
              onLoad={() => setIsIframeLoading(false)}
              className="w-full h-[780px] border-0"
              title={currentFormObj.title}
              allow="camera; microphone; geolocation"
            />
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: RIWAYAT & REKAP LOG (GOOGLE SHEETS)                */}
      {/* ========================================================= */}
      {logbookMainTab === 'rekap' && (
        <>
          <div className="space-y-6 print:hidden">

            {/* 1. KATEGORI SELECTOR YANG MENYESUAIKAN JUMLAH LOGBOOK */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider px-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" /> Pilih Logbook ({logbookCategories.length}):
              </span>
              {logbookCategories.map((cat) => {
                const isSelected = selectedFormKey === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setSelectedFormKey(cat.id);
                      setIsSheetIframeLoading(true);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-emerald-400' : 'bg-slate-400'}`}></span>
                    {cat.title}
                  </button>
                );
              })}

              <div className="ml-auto flex items-center gap-2 flex-wrap">
                <a
                  href={currentFormObj.sheetsUrl || googleSheetsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-all"
                >
                  Buka Google Sheets Full <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {currentUser?.role === 'ADMIN' && openEditLogbookModal && (
                  <button
                    type="button"
                    onClick={() => openEditLogbookModal(currentFormObj)}
                    className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                    title="Ubah atau tempel link Google Sheets untuk logbook ini"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Tempel Link Sheets
                  </button>
                )}
              </div>
            </div>

            {/* 2. TAMPILAN SPREADSHEET LIVE GOOGLE SHEETS */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden relative min-h-[750px]">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Tampilan Live Google Sheets: <span className="font-bold text-slate-900">{currentFormObj.title}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSheetIframeLoading(true)}
                    className="text-slate-600 hover:text-slate-900 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Muat Ulang
                  </button>
                  <a
                    href={currentFormObj.sheetsUrl || googleSheetsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 ml-2"
                  >
                    Buka Layar Penuh <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {isSheetIframeLoading && (
                <div className="absolute inset-0 bg-white/90 z-10 flex flex-col items-center justify-center space-y-3">
                  <Clock className="w-8 h-8 text-emerald-600 animate-spin" />
                  <p className="text-sm font-bold text-slate-700">Memuat spreadsheet {currentFormObj.title}...</p>
                </div>
              )}
              <iframe
                src={getSheetsEmbedUrl(currentFormObj.sheetsUrl || googleSheetsUrl)}
                onLoad={() => setIsSheetIframeLoading(false)}
                className="w-full h-[750px] border-0"
                title={`Google Sheet - ${currentFormObj.title}`}
                allow="clipboard-read; clipboard-write"
              />
            </div>

            {/* 3. LOG OPERASIONAL TERDAFTAR (KONEKSI REAL-TIME GOOGLE SHEETS + EDIT SEBELUM CETAK) */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
              {/* Baris Atas: Judul + Filter + Tombol Aksi */}
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <span>Log Operasional Terdaftar ({filteredRows.length})</span>
                    {isPatroliLoading && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        <Loader2 className="w-3 h-3 animate-spin" /> Memuat...
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isPenyisiran
                      ? `LOGBOOK PENYISIRAN AVSEC — ${getNamaBulan(bulan).toUpperCase()} ${tahun} (Data Real-Time Google Sheets)`
                      : logbookMode === 'patroli'
                      ? `LOGBOOK DINAS ${dinas} — ${getNamaBulan(bulan).toUpperCase()} ${tahun} (Data Real-Time Google Sheets)`
                      : `${currentFormObj.title} — ${getNamaBulan(bulan).toUpperCase()} ${tahun}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari nama, area, tugas..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 w-44 sm:w-48"
                    />
                  </div>

                  {/* Filter 1: Dinas / Shift (khusus Logbook Patroli / non-Penyisiran) */}
                  {!isPenyisiran && (
                    <select
                      value={dinas}
                      onChange={(e) => setDinas(e.target.value)}
                      aria-label="Filter Dinas"
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="PAGI">Dinas: PAGI</option>
                      <option value="SIANG">Dinas: SIANG</option>
                      <option value="MALAM">Dinas: MALAM</option>
                    </select>
                  )}

                  {/* Filter 2: Bulan */}
                  <select
                    value={bulan}
                    onChange={(e) => setBulan(Number(e.target.value))}
                    aria-label="Filter Bulan"
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {NAMA_BULAN.map((nama, idx) => (
                      <option key={nama} value={idx + 1}>
                        {nama}
                      </option>
                    ))}
                  </select>

                  {/* Filter 3: Tahun */}
                  <select
                    value={tahun}
                    onChange={(e) => setTahun(Number(e.target.value))}
                    aria-label="Filter Tahun"
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>

                  {/* Muat Ulang API */}
                  <button
                    type="button"
                    onClick={() => setRefreshTick((t) => t + 1)}
                    disabled={isPatroliLoading}
                    title="Muat ulang data dari Google Sheets"
                    className="flex items-center gap-1 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isPatroliLoading ? 'animate-spin' : ''}`} />
                  </button>

                  {/* Konfigurasi URL Apps Script */}
                  <button
                    type="button"
                    onClick={() => setShowUrlConfig((v) => !v)}
                    title="Atur URL Web App Google Apps Script"
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      showUrlConfig || !appsScriptUrl
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Settings2 className="w-3.5 h-3.5" /> API URL
                  </button>

                  {/* Tombol Mode Edit (sebelah Cetak) */}
                  <button
                    type="button"
                    onClick={() => setIsEditMode((prev) => !prev)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      isEditMode
                        ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shadow-xs'
                        : 'bg-white hover:bg-amber-50 text-amber-700 border-amber-300'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isEditMode ? 'Selesai Edit' : 'Mode Edit'}
                  </button>

                  {/* Tombol Unduh Word (.docx) */}
                  <button
                    type="button"
                    onClick={handleDownloadWord}
                    disabled={isExportingWord || isPatroliLoading}
                    title="Unduh sebagai dokumen Microsoft Word (.docx) untuk menambahkan tanda tangan"
                    className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                  >
                    {isExportingWord ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                    Word (.docx)
                  </button>

                  {/* Tombol Cetak PDF Resmi */}
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Cetak
                  </button>
                </div>
              </div>

              {/* Panel Konfigurasi Web App URL Apps Script */}
              {showUrlConfig && (
                <form
                  onSubmit={handleSaveAppsScriptUrl}
                  className="px-4 py-3 bg-slate-100/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2 text-xs"
                >
                  <label className="font-bold text-slate-700 shrink-0">
                    URL Apps Script ({currentFormObj.title}):
                  </label>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-xl font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all cursor-pointer"
                    >
                      {urlSavedNotice ? 'Tersimpan!' : 'Simpan & Muat Data'}
                    </button>
                    {appsScriptUrl && (
                      <button
                        type="button"
                        onClick={() => setShowUrlConfig(false)}
                        className="px-2.5 py-1.5 bg-white hover:bg-slate-200 text-slate-600 font-semibold rounded-xl border border-slate-300 cursor-pointer"
                      >
                        Tutup
                      </button>
                    )}
                  </div>
                </form>
              )}

              {/* Banner Info Mode Edit */}
              {isEditMode && (
                <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                  <span>
                    <strong>Mode Edit Sebelum Cetak Aktif:</strong> Klik langsung kolom untuk mengubah teks atau hapus baris ganda. Perubahan hanya berlaku untuk pratinjau &amp; cetak PDF (tidak mengubah data di Google Sheets).
                  </span>
                  <button
                    type="button"
                    onClick={handleResetEdits}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Perubahan
                  </button>
                </div>
              )}

              {/* Error Banner */}
              {patroliError && (
                <div className="px-4 py-3 bg-red-50 border-b border-red-200 flex items-center gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{patroliError}</span>
                </div>
              )}

              {/* Tabel Data */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 uppercase tracking-wider font-bold border-b border-slate-200">
                      <th className="p-3.5 whitespace-nowrap">TANGGAL/JAM</th>
                      {!isPenyisiran && <th className="p-3.5 whitespace-nowrap">SHIFT</th>}
                      <th className="p-3.5">NAMA PERSONEL</th>
                      <th className="p-3.5">
                        {isPenyisiran ? 'TUGAS' : 'AREA & PELAKSANAAN TUGAS'}
                      </th>
                      <th className="p-3.5">LINK DOKUMENTASI</th>
                      {isEditMode && (
                        <>
                          {!isPenyisiran && (
                            <th className="p-3.5 whitespace-nowrap">JAM MASUK &amp; PULANG</th>
                          )}
                          <th className="p-3.5 text-center whitespace-nowrap">HAPUS</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {isPatroliLoading ? (
                      <tr>
                        <td colSpan={isPenyisiran ? (isEditMode ? 5 : 4) : (isEditMode ? 7 : 5)} className="p-10 text-center text-slate-500">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                            <span className="font-semibold">
                              Mengambil data {currentFormObj.title} ({getNamaBulan(bulan)} {tahun}) dari Google Sheets...
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : !appsScriptUrl ? (
                      <tr>
                        <td colSpan={isPenyisiran ? (isEditMode ? 5 : 4) : (isEditMode ? 7 : 5)} className="p-8 text-center text-slate-500">
                          {logbookMode !== 'patroli' && logbookMode !== 'penyisiran' ? (
                            <>
                              Pilih <strong>LOGBOOK PATROLI AVSEC</strong> atau <strong>LOGBOOK PENYISIRAN AVSEC</strong> di atas untuk melihat rekap otomatis, atau tempel URL Web App Apps Script untuk <strong>{currentFormObj.title}</strong> pada kolom <em>API URL</em> di atas.
                            </>
                          ) : (
                            <>
                              Tempel <strong>URL Web App Google Apps Script</strong> pada kolom <em>API URL</em> di atas, lalu klik <strong>Simpan &amp; Muat Data</strong> untuk menampilkan data real-time dari Google Sheets.
                            </>
                          )}
                        </td>
                      </tr>
                    ) : filteredRows.length === 0 ? (
                      <tr>
                        <td colSpan={isPenyisiran ? (isEditMode ? 5 : 4) : (isEditMode ? 7 : 5)} className="p-8 text-center text-slate-400">
                          {isPenyisiran
                            ? `Tidak ada data pelaporan LogBook Penyisiran pada bulan ${getNamaBulan(bulan)} ${tahun}.`
                            : `Tidak ada data pelaporan LogBook untuk Dinas ${dinas} pada bulan ${getNamaBulan(bulan)} ${tahun}.`}
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => (
                        <tr key={row._localId} className="hover:bg-slate-50/80 transition-colors align-top">
                          <td className="p-3.5 font-mono whitespace-nowrap text-slate-800">
                            <div className="font-bold">{row.tanggal}</div>
                            {row.jam && <div className="text-[11px] text-slate-500">{row.jam}</div>}
                          </td>

                          {!isPenyisiran && (
                            <td className="p-3.5 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  row.shift === 'PAGI'
                                    ? 'bg-sky-100 text-sky-700'
                                    : row.shift === 'SIANG'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-indigo-100 text-indigo-800'
                                }`}
                              >
                                {row.shift}
                              </span>
                            </td>
                          )}

                          <td className="p-3.5 min-w-[180px]">
                            {isEditMode ? (
                              <textarea
                                value={row.nama}
                                onChange={(e) => handleUpdateRowField(row._localId, 'nama', e.target.value)}
                                rows={3}
                                className="w-full p-2 bg-white border border-amber-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                              />
                            ) : (
                              <div className="whitespace-pre-wrap font-semibold text-slate-800">{row.nama}</div>
                            )}
                          </td>

                          <td className="p-3.5 min-w-[260px]">
                            {isEditMode ? (
                              <textarea
                                value={row.tugas}
                                onChange={(e) => handleUpdateRowField(row._localId, 'tugas', e.target.value)}
                                rows={4}
                                className="w-full p-2 bg-white border border-amber-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                              />
                            ) : (
                              <div className="whitespace-pre-wrap text-slate-600 leading-relaxed">{row.tugas}</div>
                            )}
                          </td>

                          <td className="p-3.5 min-w-[180px] max-w-[240px]">
                            {isEditMode ? (
                              <textarea
                                value={row.link}
                                onChange={(e) => handleUpdateRowField(row._localId, 'link', e.target.value)}
                                rows={3}
                                className="w-full p-2 bg-white border border-amber-300 rounded-lg text-[11px] font-mono text-blue-700 break-all focus:outline-none focus:ring-2 focus:ring-amber-400"
                              />
                            ) : row.link ? (
                              /^https?:\/\//i.test(row.link.trim()) ? (
                                <a
                                  href={row.link.trim()}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:underline break-all text-[11px]"
                                >
                                  {row.link}
                                </a>
                              ) : (
                                <span className="text-blue-700 break-all text-[11px]">{row.link}</span>
                              )
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>

                          {isEditMode && (
                            <>
                              {!isPenyisiran && (
                                <td className="p-3.5 min-w-[140px]">
                                  <input
                                    type="text"
                                    value={row.jamDinas}
                                    onChange={(e) => handleUpdateRowField(row._localId, 'jamDinas', e.target.value)}
                                    className="w-full p-2 bg-white border border-amber-300 rounded-lg text-xs text-center text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                  />
                                </td>
                              )}
                              <td className="p-3.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLocalRow(row._localId)}
                                  title="Hapus baris ini dari pratinjau cetak"
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg border border-red-200 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Catatan Tanggal Kosong & Panel Edit Tanda Tangan / Tanggal Cetak */}
              <div className="p-4 bg-slate-50/70 border-t border-slate-200 space-y-4">
                {isEditMode ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Keterangan Tanggal Kosong (Catatan Bawah Tabel PDF)
                      </label>
                      <input
                        type="text"
                        value={keteranganKosong}
                        onChange={(e) => setKeteranganKosong(e.target.value)}
                        placeholder="Contoh: Keterangan: Tanggal 4, 12 & 25 tidak ada pelaporan LogBook"
                        className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs italic text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                      <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                        <div className="text-[11px] font-bold text-slate-700 uppercase">Tanggal Cetak</div>
                        <input
                          type="text"
                          value={printMeta.tanggalCetak}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, tanggalCetak: e.target.value }))}
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-700 uppercase">Supervisor Patroli &amp; Pengawasan</div>
                        <input
                          type="text"
                          value={printMeta.supervisorNama}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, supervisorNama: e.target.value }))}
                          placeholder="Nama Supervisor"
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <input
                          type="text"
                          value={printMeta.supervisorNip}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, supervisorNip: e.target.value }))}
                          placeholder="NIP Supervisor"
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-700 uppercase">Komandan Regu Patroli</div>
                        <input
                          type="text"
                          value={printMeta.danruNama}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, danruNama: e.target.value }))}
                          placeholder="Nama Danru"
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <input
                          type="text"
                          value={printMeta.danruNip}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, danruNip: e.target.value }))}
                          placeholder="NIP Danru"
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-700 uppercase">Koordinator Unit AVSEC</div>
                        <input
                          type="text"
                          value={printMeta.koordinatorNama}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, koordinatorNama: e.target.value }))}
                          placeholder="Nama Koordinator"
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <input
                          type="text"
                          value={printMeta.koordinatorNip}
                          onChange={(e) => setPrintMeta((p) => ({ ...p, koordinatorNip: e.target.value }))}
                          placeholder="NIP Koordinator"
                          className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="italic">
                      {keteranganKosong
                        ? keteranganKosong
                        : isPenyisiran
                        ? 'Format resmi 4 kolom LOGBOOK PENYISIRAN AVSEC siap cetak / unduh Word.'
                        : 'Semua tanggal pada periode ini memiliki pelaporan atau belum ada data.'}
                    </div>
                    <div className="text-[11px] text-slate-500 shrink-0">
                      Pejabat Cetak: <strong>{printMeta.supervisorNama}</strong> &amp; <strong>{printMeta.danruNama}</strong> ({printMeta.tanggalCetak})
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* AREA KHUSUS CETAK PDF RESMI A4 PORTRAIT */}
          <LogbookPatroliPrint
            mode={logbookMode}
            dinas={dinas}
            bulan={bulan}
            tahun={tahun}
            rows={filteredRows}
            keteranganKosong={keteranganKosong}
            printMeta={printMeta}
          />
        </>
      )}
    </div>
  );
}
