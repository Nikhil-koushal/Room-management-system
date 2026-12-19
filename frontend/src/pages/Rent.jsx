import { useCallback, useEffect, useMemo, useState } from 'react';
import { CreditCard, Plus, Receipt } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import { generateInvoices, getInvoices } from '../services/invoiceService';
import { recordPayment } from '../services/paymentService';
import { getTenancies, getTenants } from '../services/tenantService';
import { getRooms } from '../services/roomService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  currentDateInput,
  currentMonthInput,
  formatCurrency,
  formatDate,
  formatMonthYear
} from '../utils/formatters';

export default function Rent() {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [invoices, setInvoices] = useState([]);
  const [tenancies, setTenancies] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [tenantFilter, setTenantFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Generate Rent modal
  const [genOpen, setGenOpen] = useState(false);
  const [genTenancyId, setGenTenancyId] = useState('');
  const [genMonth, setGenMonth] = useState(currentMonthInput());
  const [genDueDate, setGenDueDate] = useState('');
  const [genIncludeUtilities, setGenIncludeUtilities] = useState(true);
  const [genError, setGenError] = useState('');
  const [generating, setGenerating] = useState(false);

  // Record Payment modal
  const [payInvoice, setPayInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(currentDateInput());
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState('');
  const [paying, setPaying] = useState(false);

  // History modal
  const [historyInvoice, setHistoryInvoice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [invList, tenList, tList, rList] = await Promise.all([
        getInvoices({
          month: monthFilter || undefined,
          year: yearFilter || undefined,
          tenantId: tenantFilter || undefined,
          roomId: roomFilter || undefined,
          status: statusFilter
        }),
        getTenancies('ACTIVE'),
        getTenants(),
        getRooms()
      ]);
      setInvoices(Array.isArray(invList) ? invList : []);
      setTenancies(Array.isArray(tenList) ? tenList : []);
      setTenants(Array.isArray(tList) ? tList : []);
      setRooms(Array.isArray(rList) ? rList : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [monthFilter, yearFilter, tenantFilter, roomFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenError('');
    if (!genMonth) {
      setGenError('Billing month is required.');
      return;
    }

    setGenerating(true);
    try {
      const summary = await generateInvoices({
        tenancyId: genTenancyId ? Number(genTenancyId) : null,
        billingMonth: genMonth,
        dueDate: genDueDate || null,
        includeUtilities: genIncludeUtilities
      });
      showToast(
        `Generated ${summary.generatedCount} rent invoice(s)` +
          (summary.skippedCount > 0 ? ` (${summary.skippedCount} already billed skipped)` : '') +
          '.',
        'success'
      );
      setGenOpen(false);
      await loadData();
    } catch (err) {
      setGenError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const openPaymentModal = (inv) => {
    setPayInvoice(inv);
    setPayAmount(String(inv.outstandingBalance));
    setPayDate(currentDateInput());
    setPayMethod('UPI');
    setPayRef('');
    setPayNotes('');
    setPayError('');
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setPayError('');
    const amt = Number(payAmount);
    if (!amt || Number.isNaN(amt) || amt <= 0) {
      setPayError('Payment amount must be greater than zero.');
      return;
    }
    if (amt > Number(payInvoice.outstandingBalance)) {
      setPayError(`Payment cannot exceed outstanding balance (${formatCurrency(payInvoice.outstandingBalance)}).`);
      return;
    }

    setPaying(true);
    try {
      await recordPayment({
        invoiceId: payInvoice.invoiceId,
        amountPaid: amt,
        paymentDate: payDate || currentDateInput(),
        paymentMethod: payMethod,
        referenceNo: payRef.trim() || null,
        notes: payNotes.trim() || null
      });
      showToast('Payment recorded successfully.', 'success');
      setPayInvoice(null);
      await loadData();
    } catch (err) {
      setPayError(err.message);
    } finally {
      setPaying(false);
    }
  };

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return [current - 1, current, current + 1];
  }, []);

  const paginated = useMemo(() => {
    const start = (page - 1) * 10;
    return invoices.slice(start, start + 10);
  }, [invoices, page]);

  const columns = [
    { key: 'tenantName', label: t('dashboard.colTenant'), render: (i) => <span style={{ fontWeight: 600 }}>{i.tenantName}</span> },
    { key: 'roomNo', label: t('dashboard.colRoom'), render: (i) => i.roomNo },
    { key: 'billingMonth', label: t('profile.billingMonth'), render: (i) => formatMonthYear(i.billingMonth) },
    { key: 'rentAmount', label: t('rooms.monthlyRent'), render: (i) => formatCurrency(i.rentAmount) },
    { key: 'totalAmount', label: t('profile.totalBilled'), render: (i) => <strong>{formatCurrency(i.totalAmount)}</strong> },
    { key: 'amountPaid', label: t('profile.paidAmount'), render: (i) => formatCurrency(i.amountPaid) },
    {
      key: 'outstandingBalance',
      label: t('profile.dueAmount'),
      render: (i) => (
        <span style={{ color: Number(i.outstandingBalance) > 0 ? 'var(--danger-text)' : 'var(--success-text)', fontWeight: 600 }}>
          {formatCurrency(i.outstandingBalance)}
        </span>
      )
    },
    { key: 'dueDate', label: t('dashboard.colExpiry'), render: (i) => formatDate(i.dueDate) },
    { key: 'status', label: t('common.status'), render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'actions',
      label: t('common.actions'),
      render: (i) => (
        <div className="table-actions">
          {Number(i.outstandingBalance) > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openPaymentModal(i)}
            >
              <CreditCard size={14} /> {t('rentPage.payBtn')}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setHistoryInvoice(i)}
          >
            {t('rentPage.historyBtn')} ({i.payments?.length || 0})
          </button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('rentPage.title')}</h2>
          <p className="page-subtitle">{t('rentPage.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              setGenTenancyId('');
              setGenMonth(currentMonthInput());
              setGenDueDate('');
              setGenError('');
              setGenOpen(true);
            }}
          >
            <Plus size={16} /> {t('rentPage.generateBtn')}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <select
              className="select filter-select"
              value={monthFilter}
              onChange={(e) => { setMonthFilter(e.target.value); setPage(1); }}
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
              className="select filter-select"
              value={yearFilter}
              onChange={(e) => { setYearFilter(e.target.value); setPage(1); }}
              aria-label="Filter by year"
            >
              <option value="">All years</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              className="select filter-select"
              value={tenantFilter}
              onChange={(e) => { setTenantFilter(e.target.value); setPage(1); }}
              aria-label="Filter by tenant"
            >
              <option value="">All tenants</option>
              {tenants.map((t) => (
                <option key={t.tenantId} value={t.tenantId}>{t.name}</option>
              ))}
            </select>
            <select
              className="select filter-select"
              value={roomFilter}
              onChange={(e) => { setRoomFilter(e.target.value); setPage(1); }}
              aria-label="Filter by room"
            >
              <option value="">All rooms</option>
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>Room {r.roomNo}</option>
              ))}
            </select>
            <select
              className="select filter-select"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              aria-label="Filter by payment status"
            >
              <option value="ALL">All statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PENDING">Pending</option>
              <option value="OVERDUE">Overdue</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey="invoiceId"
          loading={loading}
          page={page}
          pageSize={10}
          totalItems={invoices.length}
          onPageChange={setPage}
          emptyTitle="No rent records yet"
          emptyDescription="Assign a tenant to a room and generate monthly rent invoices."
        />
      </div>

      {/* Generate Monthly Rent Modal */}
      <Modal
        open={genOpen}
        onClose={() => !generating && setGenOpen(false)}
        title="Generate Monthly Rent & Bills"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGenOpen(false)} disabled={generating}>
              Cancel
            </button>
            <button type="submit" form="gen-rent-form" className="btn btn-primary" disabled={generating || tenancies.length === 0}>
              {generating ? 'Generating...' : 'Generate'}
            </button>
          </>
        }
      >
        <form id="gen-rent-form" className="form-grid" onSubmit={handleGenerate} noValidate>
          {genError && <div className="alert alert-error form-field full">{genError}</div>}

          {tenancies.length === 0 ? (
            <div className="alert alert-info form-field full">
              No active tenancies found. Assign a tenant to a room first.
            </div>
          ) : (
            <>
              <div className="form-field full">
                <label className="form-label" htmlFor="gen-tenancy">Tenancy Scope</label>
                <select
                  id="gen-tenancy"
                  className="select"
                  value={genTenancyId}
                  onChange={(e) => setGenTenancyId(e.target.value)}
                >
                  <option value="">All Active Tenancies ({tenancies.length})</option>
                  {tenancies.map((t) => (
                    <option key={t.tenancyId} value={t.tenancyId}>
                      Room {t.roomNo} — {t.tenantName} ({formatCurrency(t.monthlyRent)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="gen-month">Billing Month *</label>
                <input
                  id="gen-month"
                  type="month"
                  className="input"
                  value={genMonth}
                  onChange={(e) => setGenMonth(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="gen-due">Due Date (optional)</label>
                <input
                  id="gen-due"
                  type="date"
                  className="input"
                  value={genDueDate}
                  onChange={(e) => setGenDueDate(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={genIncludeUtilities}
                    onChange={(e) => setGenIncludeUtilities(e.target.checked)}
                  />
                  <span>Include recorded utility readings &amp; configured fixed room charges</span>
                </label>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInvoice)}
        onClose={() => !paying && setPayInvoice(null)}
        title={payInvoice ? `Record Payment — ${payInvoice.invoiceNumber}` : 'Record Payment'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPayInvoice(null)} disabled={paying}>
              Cancel
            </button>
            <button type="submit" form="rent-pay-form" className="btn btn-primary" disabled={paying}>
              {paying ? 'Recording...' : 'Record Payment'}
            </button>
          </>
        }
      >
        {payInvoice && (
          <form id="rent-pay-form" className="form-grid" onSubmit={handleRecordPayment} noValidate>
            {payError && <div className="alert alert-error form-field full">{payError}</div>}

            <div className="alert alert-info form-field full">
              <Receipt size={16} />
              <div>
                <strong>{payInvoice.tenantName}</strong> (Room {payInvoice.roomNo}) · Outstanding:{' '}
                <strong>{formatCurrency(payInvoice.outstandingBalance)}</strong>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rp-amt">Amount *</label>
              <input
                id="rp-amt"
                type="number"
                min="0.01"
                step="0.01"
                max={payInvoice.outstandingBalance}
                className="input"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rp-date">Payment Date *</label>
              <input
                id="rp-date"
                type="date"
                className="input"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rp-method">Payment Method *</label>
              <select
                id="rp-method"
                className="select"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                <option value="CASH">CASH</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="rp-ref">Transaction Reference</label>
              <input
                id="rp-ref"
                type="text"
                className="input"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI / UTR / Receipt #"
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="rp-notes">Notes</label>
              <input
                id="rp-notes"
                type="text"
                className="input"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Payment History Modal */}
      <Modal
        open={Boolean(historyInvoice)}
        onClose={() => setHistoryInvoice(null)}
        title={historyInvoice ? `Payment History — ${historyInvoice.invoiceNumber}` : 'Payment History'}
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setHistoryInvoice(null)}>
            Close
          </button>
        }
      >
        {historyInvoice && (
          <div>
            {!historyInvoice.payments || historyInvoice.payments.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No payments recorded for this invoice yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Amount</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyInvoice.payments.map((p) => (
                      <tr key={p.paymentId}>
                        <td>{formatDate(p.paymentDate)}</td>
                        <td><span className="badge badge-neutral">{p.paymentMethod}</span></td>
                        <td>{p.referenceNo || '—'}</td>
                        <td style={{ fontWeight: 600 }}>{formatCurrency(p.amountPaid)}</td>
                        <td>{p.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
