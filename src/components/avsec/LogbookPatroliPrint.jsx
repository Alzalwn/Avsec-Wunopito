'use client';
import React from 'react';

export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export const KOORDINATOR_DEFAULT = {
  nama: 'ALFONS GONSALES WORA',
  nip: 'NIP. 19861116 201012 1 003'
};

export const SHIFT_OFFICERS = {
  PAGI: {
    supervisorNama: 'KORONA OHE LAJAR',
    supervisorNip: 'NIP. 19700519 201409 2 002',
    danruNama: 'NI LUH PUTU PRAMESTHI ARASWARI',
    danruNip: 'NIP. 20030125 202512 2 002'
  },
  SIANG: {
    supervisorNama: 'RIZKY RADITYO NUR IMAN',
    supervisorNip: 'NIP. 19920620 201402 1 001',
    danruNama: 'MUHAMMAD RAFIF ALDI',
    danruNip: 'NIP. 20020530 202412 1 004'
  },
  MALAM: {
    supervisorNama: 'RIZKY RADITYO NUR IMAN',
    supervisorNip: 'NIP. 19920620 201402 1 001',
    danruNama: 'ALZA ALIWAN',
    danruNip: 'NIP. 20020213 202512 1 003'
  }
};

export const PENYISIRAN_OFFICERS = {
  supervisorNama: 'KORONA OHE LAJAR',
  supervisorNip: 'NIP. 19700519 201409 2 002',
  danruNama: 'ARKADIUS AMA',
  danruNip: 'NIP. 19720420 201409 1 001'
};

export function getNamaBulan(bulan) {
  return NAMA_BULAN[(Number(bulan) || 1) - 1] || 'Januari';
}

export function getJumlahHariBulan(tahun, bulan) {
  return new Date(Number(tahun), Number(bulan), 0).getDate();
}

export function formatTanggalKosongList(dates) {
  if (!Array.isArray(dates) || dates.length === 0) return '';
  if (dates.length === 1) return String(dates[0]);
  if (dates.length === 2) return `${dates[0]} & ${dates[1]}`;
  return `${dates.slice(0, -1).join(', ')} & ${dates[dates.length - 1]}`;
}

export function buildDefaultKeteranganKosong(tanggalKosong, rowsLength, mode = 'patroli') {
  if (mode === 'penyisiran') {
    return '';
  }
  if (!Array.isArray(tanggalKosong) || tanggalKosong.length === 0 || !rowsLength) {
    return '';
  }
  return `Keterangan: Tanggal ${formatTanggalKosongList(tanggalKosong)} tidak ada pelaporan LogBook`;
}

export function buildDefaultPrintMeta(dinas, bulan, tahun, jumlahHari, mode = 'patroli') {
  const days = jumlahHari || getJumlahHariBulan(tahun, bulan);
  const namaBulan = getNamaBulan(bulan);

  const officers =
    mode === 'penyisiran'
      ? PENYISIRAN_OFFICERS
      : SHIFT_OFFICERS[SHIFT_OFFICERS[dinas] ? dinas : 'PAGI'];

  return {
    tanggalCetak: `Lewoleba, ${days} ${namaBulan} ${tahun}`,
    supervisorNama: officers.supervisorNama,
    supervisorNip: officers.supervisorNip,
    danruNama: officers.danruNama,
    danruNip: officers.danruNip,
    koordinatorNama: KOORDINATOR_DEFAULT.nama,
    koordinatorNip: KOORDINATOR_DEFAULT.nip
  };
}

/**
 * Komponen khusus area cetak (hidden di layar, tampil sebagai A4 portrait saat print).
 * Mendukung template resmi LOGBOOK PATROLI AVSEC (5 kolom) & LOGBOOK PENYISIRAN AVSEC (4 kolom).
 */
export default function LogbookPatroliPrint({
  mode = 'patroli',
  dinas,
  bulan,
  tahun,
  rows,
  keteranganKosong,
  printMeta
}) {
  const namaBulanKapital = getNamaBulan(bulan).toUpperCase();
  const isPenyisiran = mode === 'penyisiran';

  return (
    <div className="hidden print:block text-black bg-white w-full">
      {/* Judul Tengah Bold Kapital */}
      <div className="text-center font-bold uppercase leading-snug mb-4" style={{ fontSize: '12pt' }}>
        <div>{isPenyisiran ? 'LOGBOOK PENYISIRAN AVSEC' : `LOGBOOK DINAS ${String(dinas || 'PAGI').toUpperCase()}`}</div>
        <div>
          AVSEC {namaBulanKapital} {tahun}
        </div>
      </div>

      {/* Tabel Utama Resmi AVSEC */}
      {isPenyisiran ? (
        <table
          className="w-full border-collapse"
          style={{
            border: '1px solid #000000',
            fontSize: '9.5pt',
            tableLayout: 'fixed',
            fontFamily: '"Times New Roman", Times, serif'
          }}
        >
          <thead style={{ display: 'table-header-group' }}>
            <tr style={{ backgroundColor: '#2F5597', color: '#FFFFFF' }}>
              <th
                style={{
                  width: '13%',
                  border: '1px solid #000000',
                  padding: '8px 4px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                TANGGAL<br />/JAM
              </th>
              <th
                style={{
                  width: '23%',
                  border: '1px solid #000000',
                  padding: '8px 6px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                NAMA
              </th>
              <th
                style={{
                  width: '31%',
                  border: '1px solid #000000',
                  padding: '8px 6px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                TUGAS
              </th>
              <th
                style={{
                  width: '33%',
                  border: '1px solid #000000',
                  padding: '8px 6px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                LINK DOKUMENTASI
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row, idx) => (
                <tr key={row._localId || idx} style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 4px',
                      textAlign: 'center',
                      verticalAlign: 'top'
                    }}
                  >
                    <div>{row.tanggal}</div>
                    {row.jam && <div>{row.jam}</div>}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 6px',
                      whiteSpace: 'pre-wrap',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.nama}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 6px',
                      whiteSpace: 'pre-wrap',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.tugas}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 6px',
                      wordBreak: 'break-all',
                      fontSize: '9pt',
                      color: '#1d4ed8',
                      textDecoration: 'underline',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.link}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={4}
                  style={{
                    border: '1px solid #000000',
                    padding: '14px 8px',
                    textAlign: 'center',
                    fontStyle: 'italic'
                  }}
                >
                  Tidak ada data pelaporan LogBook Penyisiran pada periode ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      ) : (
        <table
          className="w-full border-collapse"
          style={{
            border: '1px solid #000000',
            fontSize: '9pt',
            tableLayout: 'fixed'
          }}
        >
          <thead style={{ display: 'table-header-group' }}>
            <tr style={{ backgroundColor: '#f2f2f2' }}>
              <th
                style={{
                  width: '12%',
                  border: '1px solid #000000',
                  padding: '6px 4px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                TANGGAL/JAM
              </th>
              <th
                style={{
                  width: '24%',
                  border: '1px solid #000000',
                  padding: '6px 5px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                NAMA
              </th>
              <th
                style={{
                  width: '35%',
                  border: '1px solid #000000',
                  padding: '6px 5px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                AREA PELAKSANAAN &amp; PELAKSANAAN TUGAS
              </th>
              <th
                style={{
                  width: '18%',
                  border: '1px solid #000000',
                  padding: '6px 4px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                LINK DOKUMENTASI
              </th>
              <th
                style={{
                  width: '11%',
                  border: '1px solid #000000',
                  padding: '6px 4px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  verticalAlign: 'middle'
                }}
              >
                JAM MASUK &amp; PULANG
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row, idx) => (
                <tr key={row._localId || idx} style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 4px',
                      textAlign: 'center',
                      verticalAlign: 'top'
                    }}
                  >
                    <div>{row.tanggal}</div>
                    {row.jam && <div>{row.jam}</div>}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 6px',
                      whiteSpace: 'pre-wrap',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.nama}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 6px',
                      whiteSpace: 'pre-wrap',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.tugas}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 5px',
                      wordBreak: 'break-all',
                      fontSize: '8pt',
                      color: '#1d4ed8',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.link}
                  </td>
                  <td
                    style={{
                      border: '1px solid #000000',
                      padding: '5px 4px',
                      textAlign: 'center',
                      verticalAlign: 'top'
                    }}
                  >
                    {row.jamDinas}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={5}
                  style={{
                    border: '1px solid #000000',
                    padding: '14px 8px',
                    textAlign: 'center',
                    fontStyle: 'italic'
                  }}
                >
                  Tidak ada data pelaporan LogBook pada periode dan dinas ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {/* Catatan Tanggal Kosong */}
      {keteranganKosong && keteranganKosong.trim() !== '' && (
        <div
          style={{
            marginTop: '10px',
            fontSize: '9.5pt',
            fontStyle: 'italic'
          }}
        >
          {keteranganKosong}
        </div>
      )}

      {/* Blok Tanda Tangan */}
      <div
        style={{
          fontFamily: '"Times New Roman", Times, serif',
          fontSize: '11pt',
          marginTop: '24px',
          breakInside: 'avoid',
          pageBreakInside: 'avoid'
        }}
      >
        {/* Tanggal Kanan Atas */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
          <div style={{ width: '44%', textAlign: 'center' }}>
            {printMeta.tanggalCetak}
          </div>
        </div>

        {/* Dua Kolom Atas: Supervisor & Komandan Regu */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
          <div style={{ width: '44%', textAlign: 'center' }}>
            {isPenyisiran && <div>Mengetahui</div>}
            <div style={{ fontWeight: 'bold' }}>
              {isPenyisiran ? (
                <>
                  SUPERVISOR
                  <br />
                  PATROLI &amp; PENGAWASAN
                </>
              ) : (
                'SUPERVISOR PATROLI & PENGAWASAN'
              )}
            </div>
            <div style={{ height: '62px' }} />
            <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>
              {printMeta.supervisorNama}
            </div>
            <div>{printMeta.supervisorNip}</div>
          </div>

          <div style={{ width: '44%', textAlign: 'center' }}>
            {isPenyisiran && <div style={{ visibility: 'hidden' }}>Mengetahui</div>}
            <div style={{ fontWeight: 'bold' }}>KOMANDAN REGU PATROLI</div>
            {isPenyisiran && <div style={{ visibility: 'hidden' }}>&nbsp;</div>}
            <div style={{ height: '62px' }} />
            <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>
              {printMeta.danruNama}
            </div>
            <div>{printMeta.danruNip}</div>
          </div>
        </div>

        {/* Tengah Bawah: Koordinator Unit AVSEC */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px' }}>
          <div style={{ width: '50%', textAlign: 'center' }}>
            {!isPenyisiran && <div>Mengetahui</div>}
            <div style={{ fontWeight: 'bold' }}>KOORDINATOR UNIT AVSEC</div>
            <div style={{ height: '62px' }} />
            <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>
              {printMeta.koordinatorNama}
            </div>
            <div>{printMeta.koordinatorNip}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
