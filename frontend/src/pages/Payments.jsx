import { useCallback, useEffect, useMemo, useState } from 'react';
import { CreditCard, Plus, Search } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import { getPayments, recordPayment } from '../services/paymentService';
import { getInvoices } from '../services/invoiceService';
import { getTenants } from '../services/tenantService';
import { getRooms } from '../services/roomService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { currentDateInput, formatCurrency, formatDate } from '../utils/formatters';

export default function Payments() {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [payments, setPayments] = useState([]);
  const [openInvoices, setOpenInvoices] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [tenantFilter, setTenantFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  // Record Payment Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentDate, setPaymentDate] = useState(currentDateInput());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payList, invList, tList, rList] = await Promise.all([
        getPayments({
          method: methodFilter,
          tenantId: tenantFilter || undefined,
          roomId: roomFilter || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined
        }),
        getInvoices(),
        getTenants(),
        getRooms()
      ]);
      setPayments(Array.isArray(payList) ? payList : []);
      const unpaid = (Array.isArray(invList) ? invList : []).filter(
        (i) => Number(i.outstandingBalance) > 0
      );
      setOpenInvoices(unpaid);
      setTenants(Array.isArray(tList) ? tList : []);
      setRooms(Array.isArray(rList) ? rList : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [methodFilter, tenantFilter, roomFilter, fromDate, toDate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedInvoice = useMemo(
    () => openInvoices.find((i) => String(i.invoiceId) === String(invoiceId)),
    [openInvoices, invoiceId]
  );

  const openModal = () => {
    const first = openInvoices[0];
    setInvoiceId(first ? String(first.invoiceId) : '');
    setAmountPaid(first ? String(first.outstandingBalance) : '');
    setPaymentDate(currentDateInput());
    setPaymentMethod('UPI');
    setReferenceNo('');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const handleInvoiceSelect = (id) => {
    setInvoiceId(id);
    const inv = openInvoices.find((i) => String(i.invoiceId) === String(id));
    if (inv) setAmountPaid(String(inv.outstandingBalance));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!invoiceId) {
      setFormError('Please select an invoice.');
      return;
    }
    const amt = Number(amountPaid);
    if (!amt || Number.isNaN(amt) || amt <= 0) {
      setFormError('Payment amount must be greater than zero.');
      return;
    }
    if (selectedInvoice && amt > Number(selectedInvoice.outstandingBalance)) {
      setFormError(`Amount exceeds outstanding balance (${formatCurrency(selectedInvoice.outstandingBalance)}).`);
      return;
    }

    setSaving(true);
    try {
      await recordPayment({
        invoiceId: Number(invoiceId),
        amountPaid: amt,
        paymentDate: paymentDate || currentDateInput(),
        paymentMethod,
        referenceNo: referenceNo.trim() || null,
        notes: notes.trim() || null
      });
      showToast('Payment recorded.', 'success');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter(
      (p) =>
        String(p.tenantName || '').toLowerCase().includes(q) ||
        String(p.roomNo || '').toLowerCase().includes(q) ||
        String(p.invoiceNumber || '').toLowerCase().includes(q) ||
        String(p.referenceNo || '').toLowerCase().includes(q)
    );
  }, [payments, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * 10;
    return filtered.slice(start, start + 10);
  }, [filtered, page]);

  const columns = [
    { key: 'paymentId', label: 'ID', render: (p) => `#${p.paymentId}` },
    { key: 'paymentDate', label: t('paymentModal.paymentDate'), render: (p) => formatDate(p.paymentDate) },
    { key: 'tenantName', label: t('dashboard.colTenant'), render: (p) => <strong>{p.tenantName}</strong> },
    { key: 'roomNo', label: t('dashboard.colRoom'), render: (p) => p.roomNo },
    { key: 'chargeName', label: t('profile.chargeName'), render: (p) => <span className="badge badge-info">{p.chargeName || p.paymentCategory || 'PAYMENT'}</span> },
    { key: 'invoiceNumber', label: 'Invoice' },
    { key: 'amountPaid', label: t('activities.colAmount'), render: (p) => <strong>{formatCurrency(p.amountPaid)}</strong> },
    { key: 'paymentMethod', label: t('paymentModal.paymentMethod'), render: (p) => <span className="badge badge-neutral">{p.paymentMethod}</span> },
    { key: 'referenceNo', label: t('paymentModal.referenceNo'), render: (p) => p.referenceNo || '—' },
    { key: 'notes', label: t('common.notes'), render: (p) => p.notes || '—' }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('paymentsPage.title')}</h2>
          <p className="page-subtitle">{t('paymentsPage.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={openModal}>
            <Plus size={16} /> {t('paymentsPage.recordBtn')}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="search-box">
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search tenant, invoice, ref..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <select
              className="select"
              style={{ width: 150 }}
              value={methodFilter}
              onChange={(e) => { setMethodFilter(e.target.value); setPage(1); }}
              aria-label="Filter by method"
            >
              <option value="ALL">All methods</option>
              <option value="CASH">CASH</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">BANK_TRANSFER</option>
              <option value="OTHER">OTHER</option>
            </select>
            <select
              className="select"
              style={{ width: 150 }}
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
              className="select"
              style={{ width: 130 }}
              value={roomFilter}
              onChange={(e) => { setRoomFilter(e.target.value); setPage(1); }}
              aria-label="Filter by room"
            >
              <option value="">All rooms</option>
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>Room {r.roomNo}</option>
              ))}
            </select>
            <input
              type="date"
              className="input"
              style={{ width: 145 }}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
            />
            <input
              type="date"
              className="input"
              style={{ width: 145 }}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey="paymentId"
          loading={loading}
          page={page}
          pageSize={10}
          totalItems={filtered.length}
          onPageChange={setPage}
          emptyTitle="No payments recorded yet"
          emptyDescription="Payments recorded against pending invoices will appear here."
        />
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title="Record Payment"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="pay-form" className="btn btn-primary" disabled={saving || openInvoices.length === 0}>
              {saving ? 'Recording...' : 'Save Payment'}
            </button>
          </>
        }
      >
        <form id="pay-form" className="form-grid" onSubmit={handleSubmit} noValidate>
          {formError && <div className="alert alert-error form-field full">{formError}</div>}

          {openInvoices.length === 0 ? (
            <div className="alert alert-info form-field full">
              <CreditCard size={16} />
              <span>All generated invoices are paid, or no invoices have been generated yet.</span>
            </div>
          ) : (
            <>
              <div className="form-field full">
                <label className="form-label" htmlFor="p-inv">Invoice *</label>
                <select
                  id="p-inv"
                  className="select"
                  value={invoiceId}
                  onChange={(e) => handleInvoiceSelect(e.target.value)}
                >
                  {openInvoices.map((inv) => (
                    <option key={inv.invoiceId} value={inv.invoiceId}>
                      {inv.invoiceNumber} — {inv.tenantName} (Room {inv.roomNo}) · Due {formatCurrency(inv.outstandingBalance)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="p-amt">Amount *</label>
                <input
                  id="p-amt"
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={selectedInvoice?.outstandingBalance}
                  className="input"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="p-date">Payment Date *</label>
                <input
                  id="p-date"
                  type="date"
                  className="input"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="p-method">Payment Method *</label>
                <select
                  id="p-method"
                  className="select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="p-ref">Transaction Reference</label>
                <input
                  id="p-ref"
                  type="text"
                  className="input"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="p-notes">Notes</label>
                <input
                  id="p-notes"
                  type="text"
                  className="input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}
