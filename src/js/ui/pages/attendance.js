import { ABSENT_ATTENDANCE_STATUSES, ATTENDANCE_STATUSES, DEFAULT_CHECK_OUT_TIME } from '../../core/config.js';
import { dayName, formatDate, longDate, parseDate, todayISO } from '../../core/dates.js';
import { ValidationError } from '../../core/errors.js';
import { makePeriod } from '../../core/report.js';
import { exportReport } from '../../actions.js';
import { h, replace } from '../dom.js';
import { icon } from '../icons.js';
import { badge, card, emptyState, field, iconButton, messageDialog, selectInput, statCard, textInput, toast } from '../widgets.js';

const STATUS_BADGE = {
  present: 'primary',
  absent: 'danger',
  permit: 'warning',
  sick: 'danger',
  holiday: '',
};

export function attendancePage(ctx, params = {}) {
  const { store } = ctx;
  const fmt = (d) => formatDate(d, store.dateFormat);
  const today = todayISO();
  const initialDate = params.date || ctx.selectedDate || today;
  const state = { filterStatus: '' };

  const f = {
    date: field({
      label: 'Tanggal',
      required: true,
      help: `Contoh: ${fmt('2026-12-31')}`,
      control: textInput({ placeholder: fmt('2026-12-31'), value: fmt(initialDate) }),
    }),
    status: field({
      label: 'Status kehadiran',
      control: selectInput(Object.entries(ATTENDANCE_STATUSES), 'present'),
    }),
    check_in: field({
      label: 'Jam datang (opsional)',
      help: 'Contoh: 08:00 (pagi) atau 13:00 (siang)',
      control: textInput({ placeholder: '08:00 / 13:00' }),
    }),
    check_out: field({
      label: 'Jam pulang (opsional)',
      help: `Default ${DEFAULT_CHECK_OUT_TIME}, kosongkan bila diisi manual`,
      control: textInput({ placeholder: DEFAULT_CHECK_OUT_TIME, value: DEFAULT_CHECK_OUT_TIME }),
    }),
    note: field({
      label: 'Keterangan (opsional)',
      help: 'Alasan izin/sakit atau catatan kehadiran',
      control: textInput({ maxLength: 150, placeholder: 'Contoh: Izin urusan kampus' }),
    }),
  };

  const presetWrap = h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap;margin-top:8px' });
  const deleteBtn = h('button', {
    class: 'btn btn-outline',
    type: 'button',
    id: 'attendance-delete',
    hidden: true,
    onclick: removeCurrent,
  }, icon('trash', 15), h('span', { text: 'Hapus Catatan' }));

  const statsBox = h('div', { class: 'report-stats-grid' });
  const listBox = h('div');

  function syncTimeFields() {
    const isPresent = f.status.control.value === 'present';
    f.check_in.control.disabled = !isPresent;
    f.check_out.control.disabled = !isPresent;
    presetWrap.hidden = !isPresent;
    if (!isPresent) {
      f.check_in.setError(null);
      f.check_out.setError(null);
    } else if (!f.check_out.control.value && !f.check_in.control.value) {
      f.check_out.control.value = DEFAULT_CHECK_OUT_TIME;
    }
  }

  function loadDateIntoForm(iso) {
    Object.values(f).forEach((x) => x.setError(null));
    f.date.control.value = fmt(iso);
    const existing = store.getAttendance(iso);
    if (existing) {
      f.status.control.value = existing.status;
      f.check_in.control.value = existing.check_in || '';
      f.check_out.control.value = existing.check_out || '';
      f.note.control.value = existing.note || '';
      deleteBtn.hidden = false;
    } else {
      f.status.control.value = 'present';
      f.check_in.control.value = '';
      f.check_out.control.value = DEFAULT_CHECK_OUT_TIME;
      f.note.control.value = '';
      deleteBtn.hidden = true;
    }
    syncTimeFields();
  }

  function setShift(inTime, outTime) {
    f.status.control.value = 'present';
    f.check_in.control.value = inTime;
    f.check_out.control.value = outTime;
    syncTimeFields();
  }

  function fillFromActivity() {
    f.date.setError(null);
    let iso;
    try {
      iso = parseDate(f.date.control.value);
    } catch (e) {
      f.date.setError(e.message);
      return;
    }
    const acts = store.listActivities({ dateFrom: iso, dateTo: iso, newestFirst: false });
    if (!acts.length) {
      toast('Belum ada kegiatan tercatat pada tanggal tersebut.', 'error');
      return;
    }
    const firstStart = acts[0].start_time;
    const lastEnd = acts.reduce((mx, a) => (a.end_time > mx ? a.end_time : mx), DEFAULT_CHECK_OUT_TIME);
    setShift(firstStart, lastEnd > DEFAULT_CHECK_OUT_TIME ? lastEnd : DEFAULT_CHECK_OUT_TIME);
    toast('Jam diisi dari kegiatan hari tersebut.');
  }

  replace(
    presetWrap,
    [
      ['Pagi (08:00 - 16:00)', () => setShift('08:00', DEFAULT_CHECK_OUT_TIME)],
      ['Siang (13:00 - 16:00)', () => setShift('13:00', DEFAULT_CHECK_OUT_TIME)],
      ['Ambil dari Kegiatan', fillFromActivity],
      ['Kosongkan Jam', () => setShift('', '')],
    ].map(([label, handler]) => h('button', { type: 'button', class: 'btn btn-outline', style: 'padding:5px 10px;font-size:12px', onclick: handler, text: label }))
  );

  f.status.control.addEventListener('change', syncTimeFields);
  f.date.control.addEventListener('change', () => {
    try {
      const iso = parseDate(f.date.control.value);
      ctx.selectedDate = iso;
      loadDateIntoForm(iso);
      ctx.refreshSidebar?.();
    } catch {
      deleteBtn.hidden = true;
    }
  });

  function save() {
    Object.values(f).forEach((x) => x.setError(null));
    const payload = {
      date: f.date.control.value,
      status: f.status.control.value,
      check_in: f.check_in.control.value,
      check_out: f.check_out.control.value,
      note: f.note.control.value,
    };
    let savedIso;
    try {
      savedIso = store.setAttendance(payload);
    } catch (e) {
      if (!(e instanceof ValidationError)) throw e;
      let first = null;
      for (const [k, msg] of Object.entries(e.errors)) {
        f[k]?.setError(msg);
        first ||= f[k];
      }
      first?.control.focus();
      return false;
    }
    ctx.selectedDate = savedIso;
    ctx.calMonth = savedIso.slice(0, 7);
    deleteBtn.hidden = false;
    renderStatsAndList();
    toast(ABSENT_ATTENDANCE_STATUSES.includes(payload.status) ? 'Ketidakhadiran dicatat & ditandai di kalender.' : 'Kehadiran disimpan.');
    return true;
  }

  function removeCurrent() {
    let iso;
    try {
      iso = parseDate(f.date.control.value);
    } catch {
      return false;
    }
    if (!store.deleteAttendance(iso)) return false;
    loadDateIntoForm(iso);
    renderStatsAndList();
    toast('Catatan kehadiran dihapus.');
    return true;
  }

  const filterSelect = field({
    label: 'Filter status',
    control: selectInput([['', 'Semua status'], ...Object.entries(ATTENDANCE_STATUSES)], ''),
  });
  filterSelect.control.addEventListener('change', () => {
    state.filterStatus = filterSelect.control.value;
    renderStatsAndList();
  });

  async function exportSheet() {
    const baseIso = ctx.selectedDate || today;
    const [y, m] = baseIso.split('-').map(Number);
    const period = makePeriod('month', { year: y, month: m, dateFormat: store.dateFormat });
    try {
      const path = await exportReport({ store, period, scope: 'attendance' });
      if (path) toast('Daftar Hadir Excel berhasil dibuat.');
      return Boolean(path);
    } catch (e) {
      await messageDialog({ title: 'Export gagal', message: e.message, kind: 'error' });
      return false;
    }
  }

  function renderStatsAndList() {
    const counts = store.attendanceCounts();
    replace(
      statsBox,
      [
        statCard('Hadir Tercatat', String(counts.present), 'hari masuk').el,
        statCard('Tidak Hadir / Izin / Sakit', String(counts.total_absent), `${counts.permit} izin · ${counts.sick} sakit`).el,
        statCard('Hari Libur', String(counts.holiday), 'ditandai di kalender').el,
        statCard('Total Catatan', String(counts.total), 'hari tercatat').el,
      ]
    );

    const rows = store.listAttendance({ status: state.filterStatus || null, newestFirst: true });
    if (!rows.length) {
      replace(
        listBox,
        emptyState(
          'Belum ada catatan kehadiran',
          'Catat jam datang/pulang atau tandai Izin, Sakit, atau Tidak Hadir di formulir di atas. Hari tidak hadir otomatis berwarna di kalender.'
        )
      );
      return;
    }
    replace(
      listBox,
      h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          { class: 'data-table' },
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              ['Tanggal', 'Hari', 'Status', 'Datang', 'Pulang', 'Keterangan'].map((t) => h('th', { text: t })),
              h('th', { class: 'num', text: 'Aksi' })
            )
          ),
          h(
            'tbody',
            {},
            rows.map((item) =>
              h(
                'tr',
                {},
                h('td', { class: 'tabular-nums', text: fmt(item.date), style: 'white-space:nowrap;font-weight:600' }),
                h('td', { text: dayName(item.date) }),
                h('td', {}, badge(ATTENDANCE_STATUSES[item.status] || item.status, STATUS_BADGE[item.status] || '')),
                h('td', { class: 'tabular-nums', text: item.status === 'present' ? (item.check_in || '-') : '-' }),
                h('td', { class: 'tabular-nums', text: item.status === 'present' ? (item.check_out || '-') : '-' }),
                h('td', { class: 'muted', text: item.note || '-' }),
                h(
                  'td',
                  {},
                  h(
                    'div',
                    { class: 'actions' },
                    iconButton('edit', `Ubah kehadiran ${longDate(item.date)}`, () => {
                      ctx.selectedDate = item.date;
                      ctx.calMonth = item.date.slice(0, 7);
                      loadDateIntoForm(item.date);
                      ctx.refreshSidebar?.();
                    }),
                    iconButton('trash', `Hapus kehadiran ${longDate(item.date)}`, () => {
                      store.deleteAttendance(item.date);
                      if (f.date.control.value === fmt(item.date)) loadDateIntoForm(item.date);
                      renderStatsAndList();
                      toast('Catatan kehadiran dihapus.');
                    })
                  )
                )
              )
            )
          )
        )
      )
    );
  }

  const grid2 = (...kids) => h('div', { class: 'form-grid-2 grid cols-2' }, kids);
  const el = h(
    'div',
    { class: 'page' },
    h(
      'div',
      { class: 'page-head workspace-title-row' },
      h(
        'div',
        {},
        h('h1', { class: 'workspace-title', text: 'Kehadiran' }),
        h('p', {
          class: 'workspace-subtitle',
          text: 'Catat jam hadir (pulang 16:00) dan tandai hari Tidak Hadir / Izin / Sakit agar langsung berubah warna di kalender.',
        })
      ),
      h(
        'div',
        { class: 'header-actions' },
        h(
          'button',
          { class: 'btn btn-outline', type: 'button', id: 'attendance-export', onclick: exportSheet },
          icon('download', 15),
          h('span', { text: 'Export Daftar Hadir' })
        )
      )
    ),
    h(
      'div',
      { class: 'stack' },
      statsBox,
      card(
        'Catat / Ubah Kehadiran',
        h(
          'div',
          { class: 'stack' },
          grid2(f.date.el, f.status.el, f.check_in.el, f.check_out.el),
          presetWrap,
          f.note.el,
          h(
            'div',
            { class: 'row', style: 'justify-content:flex-end;gap:10px' },
            deleteBtn,
            h('button', { class: 'btn primary btn-primary', type: 'button', id: 'attendance-save', onclick: save }, 'Simpan Kehadiran')
          )
        )
      ),
      card(
        'Riwayat Kehadiran',
        h(
          'div',
          { class: 'stack' },
          h('div', { style: 'max-width:240px' }, filterSelect.el),
          listBox
        )
      )
    )
  );

  loadDateIntoForm(initialDate);
  renderStatsAndList();

  return {
    el,
    save,
    removeCurrent,
    selectDate(iso) {
      ctx.selectedDate = iso;
      loadDateIntoForm(iso);
    },
  };
}
