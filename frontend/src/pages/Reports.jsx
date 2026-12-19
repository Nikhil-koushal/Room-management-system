import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import { getReport } from '../services/reportService';
import { useLanguage } from '../context/LanguageContext';
import { toCsvAndDownload } from '../utils/formatters';

const REPORT_TYPES = [
  { value: 'MONTHLY_INCOME', label: 'Monthly Income Report' },
  { value: 'PENDING_RENT', label: 'Pending Rent Report' },
  { value: 'ROOM_OCCUPANCY', label: 'Room Occupancy Report' },
  { value: 'TENANT', label: 'Tenant Report' },
  { value: 'ELECTRICITY', label: 'Electricity Charges Report' },
  { value: 'WATER', label: 'Water Charges Report' },
  { value: 'GARBAGE', label: 'Garbage Charges Report' },
  { value: 'PAYMENT_HISTORY', label: 'Payment History Report' }
];

export default function Reports() {
  const { t } = useLanguage();
  const [reportType, setReportType] = useState('MONTHLY_INCOME');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getReport({
        type: reportType,
        month: month || undefined,
        year: year || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined
      });
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reportType, month, year, fromDate, toDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return [current - 1, current, current + 1];
  }, []);

  const filteredRows = useMemo(() => {
    if (!report?.rows) return [];
    const q = search.trim().toLowerCase();
    if (!q) return report.rows;
    return report.rows.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q))
    );
  }, [report, search]);

  const columns = useMemo(() => {
    if (!report?.columns) return [];
    return report.columns.map((col) => ({
      key: col,
      label: col,
      render: (row) => row[col] ?? '—'
    }));
  }, [report]);

  const handleExportCsv = () => {
    if (!report) return;
    const cols = report.columns || [];
    const rows = filteredRows.map((r) => cols.map((c) => r[c] ?? ''));
    toCsvAndDownload(`${report.reportType.toLowerCase()}_report.csv`, cols, rows);
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h2 className="page-title">{t('reportsPage.title')}</h2>
          <p className="page-subtitle">{t('reportsPage.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCsv}
            disabled={!report || filteredRows.length === 0}
          >
            <Download size={15} /> {t('common.exportCsv')}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> {t('common.print')}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error no-print" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        <div className="toolbar no-print">
          <div className="toolbar-group">
            <select
              className="select"
              style={{ width: 240 }}
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              aria-label="Report type"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>{rt.label}</option>
              ))}
            </select>

            {reportType !== 'ROOM_OCCUPANCY' && reportType !== 'TENANT' && reportType !== 'PAYMENT_HISTORY' && (
              <>
                <select
                  className="select"
                  style={{ width: 140 }}
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  aria-label="Filter by month"
                >
                  <option value="">All months</option>
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      {new Date(2026, idx, 1).toLocaleString('en-IN', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <select
                  className="select"
                  style={{ width: 110 }}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  aria-label="Filter by year"
                >
                  <option value="">All years</option>
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </>
            )}

            {reportType === 'PAYMENT_HISTORY' && (
              <>
                <input
                  type="date"
                  className="input"
                  style={{ width: 145 }}
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
                <input
                  type="date"
                  className="input"
                  style={{ width: 145 }}
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </>
            )}

            <div className="search-box">
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search report rows..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {report && (
          <div className="card-header">
            <h3 className="card-title">{report.title}</h3>
            {report.totals && Object.keys(report.totals).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: '0.84rem' }}>
                {Object.entries(report.totals).map(([k, v]) => (
                  <span key={k}>
                    <span style={{ color: 'var(--text-muted)' }}>{k}: </span>
                    <strong>{v}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <DataTable
          columns={columns}
          data={filteredRows}
          rowKey={(_, idx) => idx}
          loading={loading}
          emptyTitle="No data for selected report"
          emptyDescription="Adjust filters or record transactions to populate this report."
        />
      </div>
    </div>
  );
}
