import test from 'node:test';
import assert from 'node:assert/strict';
import { JSZip, seededStore, DataStore } from './helpers.mjs';
import {
  buildWorkbook, colLetter, defaultFilename, escapeXml, ALL_SHEETS,
  SHEET_ATTENDANCE, SHEET_MATRIX, SHEET_PERIODIC, SHEET_SUMMARY, SHEET_TASKS, EXPORT_SCOPES,
} from '../src/js/core/xlsx.js';
import { buildReport, makePeriod } from '../src/js/core/report.js';

async function build(store, opts = {}) {
  const period = makePeriod('month', { year: 2026, month: 11 });
  const report = buildReport(store, period);
  const bytes = await buildWorkbook(JSZip, {
    profile: { full_name: 'Skyriz Uji', internship_start: '2026-10-01', internship_end: '2026-12-31' },
    periodLabel: period.label,
    periodStart: period.start,
    periodEnd: period.end,
    activities: report.activities,
    tasks: report.tasks,
    attendance: store.listAttendance({ dateFrom: period.start, dateTo: period.end }),
    summary: report,
    ...opts,
  });
  const zip = await JSZip.loadAsync(bytes);
  return { bytes, zip, report };
}
const text = (zip, name) => zip.file(name).async('string');

test('paket zip memiliki bagian OpenXML wajib dan [Content_Types].xml pertama', async () => {
  const { zip, bytes } = await build(seededStore());
  assert.deepEqual([bytes[0], bytes[1]], [0x50, 0x4b]);
  for (const n of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml',
    'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet5.xml', 'xl/worksheets/sheet6.xml', 'xl/worksheets/sheet7.xml', 'docProps/core.xml']) assert.ok(zip.file(n), n);
});

test('workbook memuat tujuh sheet bernama sesuai spesifikasi', async () => {
  const { zip } = await build(seededStore());
  const wb = await text(zip, 'xl/workbook.xml');
  const names = [...wb.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(names, ['Data Kegiatan', 'Rekapitulasi', 'Daftar Tugas', 'Refleksi', 'Matriks Program', 'Daftar Hadir', 'Catatan Berkala']);
  assert.match(wb, /_xlnm\._FilterDatabase/);
  assert.match(wb, /_xlnm\.Print_Titles/);
});

test('sheet kegiatan: tanggal sebagai serial, jam sebagai pecahan hari, durasi [h]:mm, kolom Ket., total jam, dan blok tanda tangan', async () => {
  const { zip } = await build(seededStore());
  const xml = await text(zip, 'xl/worksheets/sheet1.xml');
  assert.match(xml, /<c r="B5" s="6"><v>46328<\/v><\/c>/); // 2026-11-02
  assert.match(xml, /<c r="F5" s="8"><v>0\.104166/); // 150 menit
  assert.match(xml, /<c r="D5" s="7"><v>0\.3333/); // 08:00
  assert.match(xml, /Membuat laporan/);
  assert.match(xml, /Ket\./);
  assert.match(xml, /JUMLAH JAM KEGIATAN/);
  assert.match(xml, /4\.75 jam/);
  assert.match(xml, /Pembimbing Instansi/);
  assert.match(xml, /Dosen Pembimbing/);
  assert.match(xml, /<pane xSplit="2" ySplit="4" topLeftCell="C5"/);
  assert.match(xml, /<autoFilter ref="A4:N7"\/>/);
  const rows = [...xml.matchAll(/<row r="(\d+)"/g)].length;
  assert.equal(rows, 2 + 1 + 3 + 1 + 4); // judul(2), header(1), 3 data, total jam(1), tanda tangan(4)
  const styles = await text(zip, 'xl/styles.xml');
  assert.match(styles, /formatCode="\[h\]:mm"/);
  assert.match(styles, /formatCode="dd\/mm\/yyyy"/);
});

test('format tanggal mengikuti pengaturan', async () => {
  const { zip } = await build(seededStore(), { dateFormat: 'DD MMM YYYY' });
  assert.match(await text(zip, 'xl/styles.xml'), /formatCode="dd mmm yyyy"/);
  const b = await build(seededStore(), { dateFormat: 'YYYY-MM-DD' });
  assert.match(await text(b.zip, 'xl/styles.xml'), /formatCode="yyyy-mm-dd"/);
});

test('rekapitulasi: ringkasan dan persentase kategori', async () => {
  const { zip, report } = await build(seededStore());
  const xml = await text(zip, 'xl/worksheets/sheet2.xml');
  assert.match(xml, /Skyriz Uji/);
  assert.match(xml, /Politeknik/);
  assert.match(xml, /Instansi \/ Mitra/);
  assert.match(xml, /01\/10\/2026 s\.d\. 31\/12\/2026/);
  assert.match(xml, /<mergeCell ref="B5:D5"\/>/);
  assert.equal(report.total_activities, 3);
  assert.match(xml, /<c r="D\d+" s="14"><v>0\.3333/);
});

test('sheet tugas dan refleksi: hanya kegiatan berisi refleksi', async () => {
  const { zip } = await build(seededStore());
  const tasks = await text(zip, 'xl/worksheets/sheet3.xml');
  assert.match(tasks, /Susun dokumentasi/); assert.match(tasks, /Tinggi/); assert.match(tasks, /Selesai/);
  const refl = await text(zip, 'xl/worksheets/sheet4.xml');
  assert.match(refl, /Testing modul A/);
  assert.doesNotMatch(refl, /Rapat mingguan/);
  assert.match(refl, /Data uji kurang/);
});

test('export tanpa data tetap menghasilkan berkas valid dengan header', async () => {
  const { zip } = await build(new DataStore());
  const xml = await text(zip, 'xl/worksheets/sheet1.xml');
  assert.match(xml, /Nomor/);
  assert.match(xml, /<autoFilter ref="A4:N5"\/>/);
  assert.match(await text(zip, 'xl/worksheets/sheet2.xml'), /Belum ada kegiatan pada periode ini/);
  assert.match(await text(zip, 'xl/worksheets/sheet5.xml'), /MATRIKS PROGRAM KEGIATAN DI INSTANSI/);
});

test('cakupan export: rekap saja, tugas saja, matriks saja, daftar hadir, dan catatan berkala', async () => {
  const a = await build(seededStore(), { sheets: EXPORT_SCOPES.recap.sheets });
  assert.deepEqual([...(await text(a.zip, 'xl/workbook.xml')).matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]), [SHEET_SUMMARY]);
  const b = await build(seededStore(), { sheets: EXPORT_SCOPES.tasks.sheets });
  assert.ok(!b.zip.file('xl/worksheets/sheet2.xml'));
  assert.match(await text(b.zip, 'xl/workbook.xml'), new RegExp(SHEET_TASKS));
  const m = await build(seededStore(), { sheets: EXPORT_SCOPES.matrix.sheets });
  assert.deepEqual([...(await text(m.zip, 'xl/workbook.xml')).matchAll(/<sheet name="([^"]+)"/g)].map((x) => x[1]), [SHEET_MATRIX]);
  const att = await build(seededStore(), { sheets: EXPORT_SCOPES.attendance.sheets });
  assert.deepEqual([...(await text(att.zip, 'xl/workbook.xml')).matchAll(/<sheet name="([^"]+)"/g)].map((x) => x[1]), [SHEET_ATTENDANCE]);
  const per = await build(seededStore(), { sheets: EXPORT_SCOPES.periodic.sheets });
  assert.deepEqual([...(await text(per.zip, 'xl/workbook.xml')).matchAll(/<sheet name="([^"]+)"/g)].map((x) => x[1]), [SHEET_PERIODIC]);
  await assert.rejects(build(seededStore(), { sheets: [] }), /setidaknya satu/);
});

test('karakter XML khusus, kontrol, dan formula tidak dieksekusi', async () => {
  const s = new DataStore();
  s.createActivity({ title: '=HYPERLINK("x") <b>&</b>', date: '2026-11-02', start_time: '08:00', end_time: '09:00', category_id: 1, description: 'a\u0001b\nbaris dua' });
  const { zip } = await build(s);
  const xml = await text(zip, 'xl/worksheets/sheet1.xml');
  assert.match(xml, /t="inlineStr"><is><t xml:space="preserve">=HYPERLINK\(&quot;x&quot;\) &lt;b&gt;&amp;&lt;\/b&gt;/);
  assert.doesNotMatch(xml, /\u0001/);
  assert.doesNotMatch(xml, /<f>/);
});

test('utilitas: huruf kolom, escape, nama berkas bawaan dan judul program', async () => {
  assert.deepEqual([1, 26, 27, 52, 53, 702, 703].map(colLetter), ['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
  assert.equal(escapeXml('<&>"'), '&lt;&amp;&gt;&quot;');
  assert.equal(defaultFilename('Budi Santoso', '2026-11-02'), 'Laporan_Kegiatan_Budi_20261102.xlsx');
  assert.equal(defaultFilename('', '2026-11-02'), 'Laporan_Kegiatan_Mahasiswa_20261102.xlsx');
  assert.equal(defaultFilename('../../x', '2026-11-02'), 'Laporan_Kegiatan_x_20261102.xlsx');
  assert.equal(defaultFilename('Budi', '2026-11-02', 'mbkm'), 'Laporan_MBKM_Budi_20261102.xlsx');
  assert.equal(defaultFilename('Budi', '2026-11-02', 'pkl'), 'Laporan_PKL_Budi_20261102.xlsx');
  assert.equal(defaultFilename('Budi', '2026-11-02', 'magang'), 'Laporan_Magang_Budi_20261102.xlsx');
  assert.equal(ALL_SHEETS.length, 7);

  const s = seededStore();
  s.setAttendance({ date: '02/11/2026', status: 'present', check_in: '08:00', check_out: '16:00' });
  s.setAttendance({ date: '04/11/2026', status: 'permit', note: 'Urusan keluarga' });
  s.createActivity({ title: 'Kegiatan pekan berikut', date: '09/11/2026', start_time: '09:00', end_time: '12:00', category_id: 1, result: 'Draft awal' });

  const mbkm = await build(s, {
    profile: {
      full_name: 'Skyriz',
      student_id: '20671126',
      company: 'PT Nusantara Digital Solusi',
      company_address: 'Jl. Industri Raya No. 21, Kawasan Industri Terpadu, Tegal',
      supervisor: 'Rangga Aditya Pratama',
      supervisor_id: 'NIP.199003152018011005',
      academic_supervisor: 'Dr. Arif Wicaksono, S.Kom., M.T.',
      academic_supervisor_id: 'NIDN.0612078502',
      daily_hours_label: '8 jam praktik per hari',
      signing_place: 'Tegal',
      program_type: 'mbkm',
    },
  });
  assert.match(await text(mbkm.zip, 'xl/worksheets/sheet1.xml'), /Data Kegiatan MBKM/);
  assert.match(await text(mbkm.zip, 'xl/worksheets/sheet2.xml'), /Rekapitulasi Kegiatan MBKM/);
  assert.match(await text(mbkm.zip, 'xl/worksheets/sheet2.xml'), /Informasi Mahasiswa MBKM/);
  assert.match(await text(mbkm.zip, 'xl/worksheets/sheet3.xml'), /Daftar Tugas MBKM/);

  const matrixXml = await text(mbkm.zip, 'xl/worksheets/sheet5.xml');
  assert.match(matrixXml, /MATRIKS PROGRAM KEGIATAN MBKM DI INSTANSI/);
  assert.match(matrixXml, /BULAN NOVEMBER TAHUN 2026/);
  assert.match(matrixXml, /PT Nusantara Digital Solusi/);
  assert.match(matrixXml, /Jl\. Industri Raya No\. 21, Kawasan Industri Terpadu, Tegal/);
  assert.match(matrixXml, /Rangga Aditya Pratama/);
  assert.match(matrixXml, /NIP\.199003152018011005/);
  assert.match(matrixXml, /Dr\. Arif Wicaksono, S\.Kom\., M\.T\./);
  assert.match(matrixXml, /NIDN\.0612078502/);
  assert.match(matrixXml, /NIM\.20671126/);
  assert.match(matrixXml, /JUMLAH JAM KEGIATAN/);

  const attXml = await text(mbkm.zip, 'xl/worksheets/sheet6.xml');
  assert.match(attXml, /DAFTAR HADIR MAHASISWA MBKM/);
  assert.match(attXml, /MINGGU KE-/);
  assert.match(attXml, /PARAF PEMBIMBING INSTANSI/);
  assert.match(attXml, /Sabtu, 07 November 2026/); // Senin-Sabtu disertakan
  assert.match(attXml, /08:00/);
  assert.match(attXml, /16:00/);
  assert.match(attXml, /Izin/);
  assert.match(attXml, /Urusan keluarga/);

  const perXml = await text(mbkm.zip, 'xl/worksheets/sheet7.xml');
  assert.match(perXml, /CATATAN KEGIATAN BERKALA MBKM/);
  assert.match(perXml, /8 jam praktik per hari/);
  assert.match(perXml, /URAIAN KEGIATAN/);
  assert.match(perXml, /KUANTITAS/);
  assert.match(perXml, /Pembimbing Industri atau Instansi/);
  assert.match(perXml, /Tegal, /);
  assert.match(perXml, /<rowBreaks count="1" manualBreakCount="1">/); // 2 minggu -> 1 page break
});
