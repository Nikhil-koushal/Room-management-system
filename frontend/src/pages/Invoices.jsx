import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, FileText, Plus, Printer } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import { generateInvoices, getInvoices } from '../services/invoiceService';
import { getTenancies } from '../services/tenantService';
import { getChargeTypes } from '../services/utilityService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  currentMonthInput,
  formatCurrency,
  formatDate,
  formatMonthYear
} from '../utils/formatters';

export default function Invoices() {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [invoices, setInvoices] = useState([]);
  const [tenancies, setTenancies] = useState([]);
  const [chargeTypes, setChargeTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Generate Modal
  const [genOpen, setGenOpen] = useState(false);
  const [genTenancyId, setGenTenancyId] = useState('');
  const [genMonth, setGenMonth] = useState(currentMonthInput());
  const [genDueDate, setGenDueDate] = useState('');
  const [includeUtilities, setIncludeUtilities] = useState(true);
  const [extraChargeTypeId, setExtraChargeTypeId] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [extraDesc, setExtraDesc] = useState('');
  const [genNotes, setGenNotes] = useState('');
  const [genError, setGenError] = useState('');
  const [generating, setGenerating] = useState(false);

  // View / Print Modal
  const [viewInvoice, setViewInvoice] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [invList, tenList, ctList] = await Promise.all([
        getInvoices({ status: statusFilter }),
        getTenancies('ACTIVE'),
        getChargeTypes()
      ]);
      setInvoices(Array.isArray(invList) ? invList : []);
      setTenancies(Array.isArray(tenList) ? tenList : []);
      setChargeTypes(Array.isArray(ctList) ? ctList : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenError('');
    if (!genMonth) {
      setGenError('Billing month is required.');
      return;
    }

    const extraItems = [];
    if (genTenancyId && extraChargeTypeId && extraAmount) {
      const amt = Number(extraAmount);
      if (Number.isNaN(amt) || amt <= 0) {
        setGenError('Extra charge amount must be greater than zero.');
        return;
      }
      extraItems.push({
        chargeTypeId: Number(extraChargeTypeId),
        amount: amt,
        description: extraDesc.trim() || null
      });
    }

    setGenerating(true);
    try {
      const res = await generateInvoices({
        tenancyId: genTenancyId ? Number(genTenancyId) : null,
        billingMonth: genMonth,
        dueDate: genDueDate || null,
        includeUtilities,
        extraItems: extraItems.length > 0 ? extraItems : null,
        notes: genNotes.trim() || null
      });
      showToast(
        `Generated ${res.generatedCount} invoice(s)` +
          (res.skippedCount ? ` (${res.skippedCount} duplicate skipped)` : '') +
          '.',
        'success'
      );
      setGenOpen(false);
      await loadAll();
    } catch (err) {
      setGenError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const paginated = useMemo(() => {
    const start = (page - 1) * 10;
    return invoices.slice(start, start + 10);
  }, [invoices, page]);

  const columns = [
    { key: 'invoiceNumber', label: 'Invoice #', render: (i) => <strong>{i.invoiceNumber}</strong> },
    { key: 'tenantName', label: t('dashboard.colTenant') },
    { key: 'roomNo', label: t('dashboard.colRoom'), render: (i) => i.roomNo },
    { key: 'billingMonth', label: t('profile.billingMonth'), render: (i) => formatMonthYear(i.billingMonth) },
    { key: 'totalAmount', label: t('profile.totalBilled'), render: (i) => <strong>{formatCurrency(i.totalAmount)}</strong> },
    { key: 'amountPaid', label: t('profile.paidAmount'), render: (i) => formatCurrency(i.amountPaid) },
    { key: 'outstandingBalance', label: t('profile.dueAmount'), render: (i) => formatCurrency(i.outstandingBalance) },
    { key: 'status', label: t('common.status'), render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'actions',
      label: t('common.actions'),
      render: (i) => (
        <div className="table-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setViewInvoice(i)}>
            <Eye size={14} /> {t('invoicesPage.viewPrint')}
          </button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h2 className="page-title">{t('invoicesPage.title')}</h2>
          <p className="page-subtitle">{t('invoicesPage.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              setGenTenancyId('');
              setGenMonth(currentMonthInput());
              setGenDueDate('');
              setExtraChargeTypeId('');
              setExtraAmount('');
              setExtraDesc('');
              setGenNotes('');
              setGenError('');
              setGenOpen(true);
            }}
          >
            <Plus size={16} /> {t('invoicesPage.generateBtn')}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error no-print" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card no-print">
        <div className="toolbar">
          <div className="toolbar-group">
            <select
              className="select"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              aria-label="Filter invoices by status"
            >
              <option value="ALL">All statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PENDING">Pending</option>
              <option value="OVERDUE">Overdue</option>
            </select>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            {invoices.length} invoice{invoices.length === 1 ? '' : 's'}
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
          emptyTitle="No invoices generated yet"
          emptyDescription="Generate monthly invoices for your active tenancies to start collecting payments."
        />
      </div>

      {/* Generate Invoice Modal */}
      <Modal
        open={genOpen}
        onClose={() => !generating && setGenOpen(false)}
        title="Generate Invoice"
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGenOpen(false)} disabled={generating}>
              Cancel
            </button>
            <button type="submit" form="inv-gen-form" className="btn btn-primary" disabled={generating || tenancies.length === 0}>
              {generating ? 'Generating...' : 'Generate Invoice'}
            </button>
          </>
        }
      >
        <form id="inv-gen-form" className="form-grid" onSubmit={handleGenerate} noValidate>
          {genError && <div className="alert alert-error form-field full">{genError}</div>}

          {tenancies.length === 0 ? (
            <div className="alert alert-info form-field full">
              Assign a tenant to a room before generating invoices.
            </div>
          ) : (
            <>
              <div className="form-field full">
                <label className="form-label" htmlFor="inv-tenancy">Tenancy</label>
                <select
                  id="inv-tenancy"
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
                <label className="form-label" htmlFor="inv-month">Billing Period *</label>
                <input
                  id="inv-month"
                  type="month"
                  className="input"
                  value={genMonth}
                  onChange={(e) => setGenMonth(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="inv-due">Due Date</label>
                <input
                  id="inv-due"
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
                    checked={includeUtilities}
                    onChange={(e) => setIncludeUtilities(e.target.checked)}
                  />
                  <span>Include recorded electricity readings &amp; fixed utility room charges</span>
                </label>
              </div>

              {genTenancyId && (
                <>
                  <div className="form-field">
                    <label className="form-label" htmlFor="inv-ext-type">Optional Extra Charge</label>
                    <select
                      id="inv-ext-type"
                      className="select"
                      value={extraChargeTypeId}
                      onChange={(e) => setExtraChargeTypeId(e.target.value)}
                    >
                      <option value="">None</option>
                      {chargeTypes
                        .filter((c) => c.chargeName !== 'RENT')
                        .map((c) => (
                          <option key={c.chargeTypeId} value={c.chargeTypeId}>{c.chargeName}</option>
                        ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="inv-ext-amt">Extra Charge Amount</label>
                    <input
                      id="inv-ext-amt"
                      type="number"
                      min="0.01"
                      step="0.01"
                      className="input"
                      value={extraAmount}
                      onChange={(e) => setExtraAmount(e.target.value)}
                      disabled={!extraChargeTypeId}
                    />
                  </div>
                  {extraChargeTypeId && (
                    <div className="form-field full">
                      <label className="form-label" htmlFor="inv-ext-desc">Extra Charge Description</label>
                      <input
                        id="inv-ext-desc"
                        type="text"
                        className="input"
                        value={extraDesc}
                        onChange={(e) => setExtraDesc(e.target.value)}
                      />
                    </div>
                  )}
                </>
              )}

              <div className="form-field full">
                <label className="form-label" htmlFor="inv-notes">Notes</label>
                <input
                  id="inv-notes"
                  type="text"
                  className="input"
                  value={genNotes}
                  onChange={(e) => setGenNotes(e.target.value)}
                />
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Invoice View / Print Modal */}
      <Modal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={viewInvoice ? `Invoice ${viewInvoice.invoiceNumber}` : 'Invoice'}
        size="lg"
        footer={
          <div className="no-print" style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setViewInvoice(null)}>
              Close
            </button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        }
      >
        {viewInvoice && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={18} /> {viewInvoice.invoiceNumber}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Billing Period: {formatMonthYear(viewInvoice.billingMonth)} · Due: {formatDate(viewInvoice.dueDate)}
                </div>
              </div>
              <StatusBadge status={viewInvoice.status} />
            </div>

            <div className="grid-2" style={{ padding: 14, background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
              <div>
                <div className="form-label">From (Owner)</div>
                <div style={{ fontWeight: 600 }}>{viewInvoice.ownerName}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{viewInvoice.ownerEmail}</div>
                {viewInvoice.ownerAddress && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{viewInvoice.ownerAddress}</div>
                )}
              </div>
              <div>
                <div className="form-label">Billed To (Tenant)</div>
                <div style={{ fontWeight: 600 }}>{viewInvoice.tenantName} — Room {viewInvoice.roomNo}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{viewInvoice.tenantPhone}</div>
                {viewInvoice.tenantEmail && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{viewInvoice.tenantEmail}</div>
                )}
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Charge</th>
                    <th>Description</th>
                    <th>Units / Rate</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {viewInvoice.items?.map((item) => (
                    <tr key={item.itemId}>
                      <td style={{ fontWeight: 600 }}>{item.chargeName}</td>
                      <td>{item.description || '—'}</td>
                      <td>
                        {item.units
                          ? `${item.units} × ${formatCurrency(item.perUnitCharge)}`
                          : 'Fixed'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <div>Total Amount: <strong>{formatCurrency(viewInvoice.totalAmount)}</strong></div>
              <div>Amount Paid: <strong style={{ color: 'var(--success-text)' }}>{formatCurrency(viewInvoice.amountPaid)}</strong></div>
              <div style={{ fontSize: '1.05rem' }}>
                Outstanding Balance: <strong style={{ color: 'var(--danger-text)' }}>{formatCurrency(viewInvoice.outstandingBalance)}</strong>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
