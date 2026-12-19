import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import Modal from '../common/Modal';
import {
  recordAdditionalPayment,
  recordBulkPayment,
  recordRentPayment,
  recordSingleItemPayment
} from '../../services/paymentService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { currentDateInput, formatCurrency, formatMonthYear } from '../../utils/formatters';

function makeKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function roundMoney(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function ReceiveRentModal({
  open,
  onClose,
  tenantId,
  tenantName,
  roomNo,
  outstandingRent,
  billingMonth,
  invoiceId = null,
  onSuccess
}) {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const lockRef = useRef(false);

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(currentDateInput());
  const [method, setMethod] = useState('CASH');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);

  useEffect(() => {
    if (open) {
      lockRef.current = false;
      setAmount(outstandingRent !== undefined && outstandingRent !== null ? String(outstandingRent) : '');
      setPaymentDate(currentDateInput());
      setMethod('CASH');
      setReferenceNo('');
      setNotes('');
      setConfirmStep(false);
      setError('');
      setIdempotencyKey(makeKey());
    }
  }, [open, outstandingRent]);

  const parsedAmount = roundMoney(amount);
  const dueNum = roundMoney(outstandingRent || 0);
  const remainingAfter = Math.max(0, roundMoney(dueNum - (Number.isNaN(parsedAmount) ? 0 : parsedAmount)));

  const handleProceed = (e) => {
    e.preventDefault();
    setError('');
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError(t('paymentModal.errInvalidAmount'));
      return;
    }
    if (dueNum > 0 && parsedAmount > dueNum) {
      setError(t('paymentModal.errExceedsDue', { due: formatCurrency(dueNum) }));
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmedSubmit = async () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      await recordRentPayment({
        tenantId,
        invoiceId,
        amountPaid: parsedAmount,
        paymentDate: paymentDate || currentDateInput(),
        paymentMethod: method,
        referenceNo: referenceNo.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey
      });
      showToast(t('paymentModal.rentSuccess', { amount: formatCurrency(parsedAmount) }), 'success');
      onClose();
      if (onSuccess) await onSuccess();
    } catch (err) {
      setError(err.message);
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
      lockRef.current = false;
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title="Receive Rent Payment"
      footer={
        confirmStep ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmStep(false)} disabled={submitting}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={handleConfirmedSubmit} disabled={submitting}>
              <CheckCircle2 size={18} />
              {submitting ? 'Saving...' : 'Confirm Payment Received'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" form="receive-rent-form" className="btn btn-primary btn-lg">
              Review &amp; Confirm
            </button>
          </>
        )
      }
    >
      {confirmStep ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info" style={{ fontSize: '0.96rem', fontWeight: 600 }}>
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>Have you actually received {formatCurrency(parsedAmount)} for Rent from {tenantName}?</div>
          </div>
          <div className="form-grid">
            <div><span className="form-label">Billing Period</span><div><strong>{billingMonth ? formatMonthYear(billingMonth) : 'All Unpaid Months (FIFO)'}</strong></div></div>
            <div><span className="form-label">Payment Date</span><div><strong>{paymentDate}</strong></div></div>
            <div><span className="form-label">Method</span><div><strong>{t(`paymentModal.method${method}`)}</strong></div></div>
            <div><span className="form-label">Remaining Due After</span><div><strong style={{ color: remainingAfter > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>{formatCurrency(remainingAfter)}</strong></div></div>
          </div>
        </div>
      ) : (
        <form id="receive-rent-form" className="form-grid" onSubmit={handleProceed} noValidate>
          {error && <div className="alert alert-error form-field full">{error}</div>}

          <div className="form-field">
            <span className="form-label">Tenant</span>
            <div style={{ fontWeight: 700 }}>{tenantName}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Room</span>
            <div style={{ fontWeight: 700 }}>{roomNo || '—'}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Remaining Due</span>
            <div style={{ fontWeight: 700, color: 'var(--danger-text)', fontSize: '1.1rem' }}>
              {formatCurrency(dueNum)}
            </div>
          </div>
          <div className="form-field">
            <span className="form-label">Billing Period</span>
            <div style={{ fontWeight: 600 }}>{billingMonth ? formatMonthYear(billingMonth) : 'All Unpaid Months'}</div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="rr-amt">Amount Received Now (₹) *</label>
            <input
              id="rr-amt"
              type="number"
              min="0.01"
              step="0.01"
              max={dueNum || undefined}
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="rr-date">Payment Date *</label>
            <input id="rr-date" type="date" className="input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="rr-method">Payment Method *</label>
            <select id="rr-method" className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="rr-ref">Reference / Receipt #</label>
            <input id="rr-ref" type="text" className="input" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
          </div>
          <div className="form-field full">
            <label className="form-label" htmlFor="rr-notes">Notes</label>
            <input id="rr-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
      )}
    </Modal>
  );
}

/**
 * Single Bill Item Payment Modal (works for BOTH Rent and any Additional Charge row).
 */
export function ReceiveAdditionalChargeModal({
  open,
  onClose,
  tenantName,
  chargeItem,
  useUnifiedItemEndpoint = false,
  onSuccess
}) {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const lockRef = useRef(false);

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(currentDateInput());
  const [method, setMethod] = useState('CASH');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);

  useEffect(() => {
    if (open && chargeItem) {
      lockRef.current = false;
      setAmount(String(chargeItem.dueAmount ?? ''));
      setPaymentDate(currentDateInput());
      setMethod('CASH');
      setReferenceNo('');
      setNotes('');
      setConfirmStep(false);
      setError('');
      setIdempotencyKey(makeKey());
    }
  }, [open, chargeItem]);

  if (!chargeItem) return null;

  const parsedAmount = roundMoney(amount);
  const dueNum = roundMoney(chargeItem.dueAmount || 0);
  const remainingAfter = Math.max(0, roundMoney(dueNum - (Number.isNaN(parsedAmount) ? 0 : parsedAmount)));

  const handleProceed = (e) => {
    e.preventDefault();
    setError('');
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError(t('paymentModal.errInvalidAmount'));
      return;
    }
    if (parsedAmount > dueNum) {
      setError(t('paymentModal.errExceedsDue', { due: formatCurrency(dueNum) }));
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmedSubmit = async () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        invoiceItemId: chargeItem.itemId,
        amountPaid: parsedAmount,
        paymentDate: paymentDate || currentDateInput(),
        paymentMethod: method,
        referenceNo: referenceNo.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey
      };
      if (useUnifiedItemEndpoint || chargeItem.chargeName === 'RENT') {
        await recordSingleItemPayment(payload);
      } else {
        await recordAdditionalPayment(payload);
      }
      showToast(`${formatCurrency(parsedAmount)} received for ${chargeItem.chargeName}.`, 'success');
      onClose();
      if (onSuccess) await onSuccess();
    } catch (err) {
      setError(err.message);
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
      lockRef.current = false;
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={`Receive Payment — ${chargeItem.chargeName}`}
      footer={
        confirmStep ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmStep(false)} disabled={submitting}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={handleConfirmedSubmit} disabled={submitting}>
              <CheckCircle2 size={18} />
              {submitting ? 'Saving...' : 'Confirm Payment Received'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" form="receive-extra-form" className="btn btn-primary btn-lg">
              Review &amp; Confirm
            </button>
          </>
        )
      }
    >
      {confirmStep ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info" style={{ fontSize: '0.96rem', fontWeight: 600 }}>
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>Have you actually received {formatCurrency(parsedAmount)} for {chargeItem.chargeName} from {tenantName}?</div>
          </div>
          <div className="form-grid">
            <div><span className="form-label">Billing Period</span><div><strong>{formatMonthYear(chargeItem.billingMonth)}</strong></div></div>
            <div><span className="form-label">Payment Date</span><div><strong>{paymentDate}</strong></div></div>
            <div><span className="form-label">Method</span><div><strong>{t(`paymentModal.method${method}`)}</strong></div></div>
            <div><span className="form-label">Remaining Due After</span><div><strong style={{ color: remainingAfter > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>{formatCurrency(remainingAfter)}</strong></div></div>
          </div>
        </div>
      ) : (
        <form id="receive-extra-form" className="form-grid" onSubmit={handleProceed} noValidate>
          {error && <div className="alert alert-error form-field full">{error}</div>}

          <div className="form-field">
            <span className="form-label">Charge Name</span>
            <div style={{ fontWeight: 700 }}>{chargeItem.chargeName}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Billing Period</span>
            <div style={{ fontWeight: 600 }}>{formatMonthYear(chargeItem.billingMonth)}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Total Billed</span>
            <div style={{ fontWeight: 600 }}>{formatCurrency(chargeItem.amount)}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Already Paid</span>
            <div style={{ color: 'var(--success-text)', fontWeight: 600 }}>{formatCurrency(chargeItem.paidAmount)}</div>
          </div>
          <div className="form-field full">
            <span className="form-label">Remaining Due</span>
            <div style={{ color: 'var(--danger-text)', fontWeight: 700, fontSize: '1.15rem' }}>
              {formatCurrency(dueNum)}
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="re-amt">Amount Received Now (₹) *</label>
            <input
              id="re-amt"
              type="number"
              min="0.01"
              step="0.01"
              max={dueNum}
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="re-date">Payment Date *</label>
            <input id="re-date" type="date" className="input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="re-method">Payment Method *</label>
            <select id="re-method" className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="re-ref">Reference / Receipt #</label>
            <input id="re-ref" type="text" className="input" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
          </div>
          <div className="form-field full">
            <label className="form-label" htmlFor="re-notes">Notes</label>
            <input id="re-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
      )}
    </Modal>
  );
}

/**
 * Charge-Type Summary Payment Modal (Section 7):
 * Handles paying any single charge type across one or multiple billing periods (FIFO oldest first).
 */
export function ReceiveChargeSummaryModal({
  open,
  onClose,
  tenantId,
  tenantName,
  chargeSummary,
  onSuccess
}) {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const lockRef = useRef(false);

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(currentDateInput());
  const [method, setMethod] = useState('CASH');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);

  const unpaidItems = useMemo(() => {
    if (!chargeSummary?.items) return [];
    return [...chargeSummary.items]
      .filter((it) => Number(it.dueAmount) > 0)
      .sort((a, b) => String(a.billingMonth).localeCompare(String(b.billingMonth)));
  }, [chargeSummary]);

  useEffect(() => {
    if (open && chargeSummary) {
      lockRef.current = false;
      setAmount(String(chargeSummary.totalDue ?? ''));
      setPaymentDate(currentDateInput());
      setMethod('CASH');
      setReferenceNo('');
      setNotes('');
      setConfirmStep(false);
      setError('');
      setIdempotencyKey(makeKey());
    }
  }, [open, chargeSummary]);

  if (!chargeSummary) return null;

  const totalDue = roundMoney(chargeSummary.totalDue || 0);
  const parsedAmount = roundMoney(amount);
  const remainingAfter = Math.max(0, roundMoney(totalDue - (Number.isNaN(parsedAmount) ? 0 : parsedAmount)));

  const periodLabel = unpaidItems.length === 0
    ? '—'
    : unpaidItems.length === 1
    ? formatMonthYear(unpaidItems[0].billingMonth)
    : `${formatMonthYear(unpaidItems[0].billingMonth)} – ${formatMonthYear(unpaidItems[unpaidItems.length - 1].billingMonth)} (${unpaidItems.length} bills)`;

  const handleProceed = (e) => {
    e.preventDefault();
    setError('');
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError(t('paymentModal.errInvalidAmount'));
      return;
    }
    if (parsedAmount > totalDue) {
      setError(t('paymentModal.errExceedsDue', { due: formatCurrency(totalDue) }));
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmedSubmit = async () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      let remaining = parsedAmount;
      const allocations = [];
      for (const item of unpaidItems) {
        if (remaining <= 0) break;
        const itemDue = roundMoney(item.dueAmount);
        const alloc = roundMoney(Math.min(remaining, itemDue));
        if (alloc > 0) {
          allocations.push({ invoiceItemId: item.itemId, amountPaid: alloc });
          remaining = roundMoney(remaining - alloc);
        }
      }

      await recordBulkPayment({
        tenantId,
        items: allocations,
        paymentDate: paymentDate || currentDateInput(),
        paymentMethod: method,
        referenceNo: referenceNo.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey
      });

      showToast(`${formatCurrency(parsedAmount)} received for ${chargeSummary.chargeName}.`, 'success');
      onClose();
      if (onSuccess) await onSuccess();
    } catch (err) {
      setError(err.message);
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
      lockRef.current = false;
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={`Receive Payment — ${chargeSummary.chargeName}`}
      footer={
        confirmStep ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmStep(false)} disabled={submitting}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={handleConfirmedSubmit} disabled={submitting}>
              <CheckCircle2 size={18} />
              {submitting ? 'Saving...' : 'Confirm Payment Received'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" form="charge-summary-pay-form" className="btn btn-primary btn-lg">
              Review &amp; Confirm
            </button>
          </>
        )
      }
    >
      {confirmStep ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info" style={{ fontSize: '0.96rem', fontWeight: 600 }}>
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>Have you actually received {formatCurrency(parsedAmount)} for {chargeSummary.chargeName} from {tenantName}?</div>
          </div>
          <div className="form-grid">
            <div><span className="form-label">Billing Period</span><div><strong>{periodLabel}</strong></div></div>
            <div><span className="form-label">Payment Date</span><div><strong>{paymentDate}</strong></div></div>
            <div><span className="form-label">Payment Method</span><div><strong>{t(`paymentModal.method${method}`)}</strong></div></div>
            <div><span className="form-label">Remaining Due After</span><div><strong style={{ color: remainingAfter > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>{formatCurrency(remainingAfter)}</strong></div></div>
          </div>
        </div>
      ) : (
        <form id="charge-summary-pay-form" className="form-grid" onSubmit={handleProceed} noValidate>
          {error && <div className="alert alert-error form-field full">{error}</div>}
          <div className="form-field">
            <span className="form-label">Charge Name</span>
            <div style={{ fontWeight: 700 }}>{chargeSummary.chargeName}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Billing Period</span>
            <div style={{ fontWeight: 600 }}>{periodLabel}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Total Billed</span>
            <div style={{ fontWeight: 600 }}>{formatCurrency(chargeSummary.totalBilled)}</div>
          </div>
          <div className="form-field">
            <span className="form-label">Already Paid</span>
            <div style={{ color: 'var(--success-text)', fontWeight: 600 }}>{formatCurrency(chargeSummary.totalPaid)}</div>
          </div>
          <div className="form-field full">
            <span className="form-label">Remaining Due</span>
            <div style={{ color: 'var(--danger-text)', fontWeight: 800, fontSize: '1.2rem' }}>{formatCurrency(totalDue)}</div>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="cs-amt">Amount Received Now (₹) *</label>
            <input
              id="cs-amt"
              type="number"
              min="0.01"
              step="0.01"
              max={totalDue}
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="cs-date">Payment Date *</label>
            <input id="cs-date" type="date" className="input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="cs-method">Payment Method *</label>
            <select id="cs-method" className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="cs-ref">Reference / Receipt #</label>
            <input id="cs-ref" type="text" className="input" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
          </div>
          <div className="form-field full">
            <label className="form-label" htmlFor="cs-notes">Notes</label>
            <input id="cs-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
      )}
    </Modal>
  );
}

/**
 * Receive Grand Total Payment Modal (Master Requirement Section 8):
 * Step 1: Review/edit per-bill amounts (defaults to FULL due amount; supports partial payments).
 * Step 2: Mandatory confirmation screen asking "Have you actually received this payment?"
 *         showing breakdown table, Total Amount to Receive, and Remaining Due After Payment.
 */
export function ReceiveTotalPaymentModal({
  open,
  onClose,
  tenantId,
  tenantName,
  dueItems = [],
  onSuccess
}) {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const lockRef = useRef(false);

  const [allocations, setAllocations] = useState({});
  const [paymentDate, setPaymentDate] = useState(currentDateInput());
  const [method, setMethod] = useState('CASH');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeKey);

  useEffect(() => {
    if (open) {
      lockRef.current = false;
      const initial = {};
      dueItems.forEach((item) => {
        initial[item.itemId] = String(item.dueAmount);
      });
      setAllocations(initial);
      setPaymentDate(currentDateInput());
      setMethod('CASH');
      setReferenceNo('');
      setNotes('');
      setConfirmStep(false);
      setError('');
      setIdempotencyKey(makeKey());
    }
  }, [open, dueItems]);

  const totalCurrentDue = useMemo(
    () => roundMoney(dueItems.reduce((sum, item) => sum + Number(item.dueAmount || 0), 0)),
    [dueItems]
  );

  const totalReceivingNow = useMemo(
    () =>
      roundMoney(
        dueItems.reduce((sum, item) => {
          const val = Number(allocations[item.itemId] || 0);
          return sum + (Number.isNaN(val) || val < 0 ? 0 : val);
        }, 0)
      ),
    [dueItems, allocations]
  );

  const remainingAfterPayment = Math.max(0, roundMoney(totalCurrentDue - totalReceivingNow));

  const preparedItems = useMemo(
    () =>
      dueItems
        .map((item) => ({
          item,
          amount: roundMoney(allocations[item.itemId] || 0)
        }))
        .filter((x) => !Number.isNaN(x.amount) && x.amount > 0),
    [dueItems, allocations]
  );

  const handleProceedToConfirm = (e) => {
    e.preventDefault();
    setError('');
    let hasPositive = false;
    for (const item of dueItems) {
      const raw = allocations[item.itemId];
      if (raw === '' || raw === undefined || Number(raw) === 0) continue;
      const num = roundMoney(raw);
      if (Number.isNaN(num) || num < 0) {
        setError(`${item.chargeName}: ${t('paymentModal.errInvalidAmount')}`);
        return;
      }
      if (num > roundMoney(item.dueAmount)) {
        setError(`${item.chargeName}: ${t('paymentModal.errExceedsDue', { due: formatCurrency(item.dueAmount) })}`);
        return;
      }
      if (num > 0) hasPositive = true;
    }
    if (!hasPositive) {
      setError(t('paymentModal.errInvalidAmount'));
      return;
    }
    setConfirmStep(true);
  };

  const handleConfirmedSubmit = async () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const payloadItems = preparedItems.map(({ item, amount }) => ({
        invoiceItemId: item.itemId,
        amountPaid: amount
      }));

      await recordBulkPayment({
        tenantId,
        items: payloadItems,
        paymentDate: paymentDate || currentDateInput(),
        paymentMethod: method,
        referenceNo: referenceNo.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey
      });
      showToast(`Grand total payment of ${formatCurrency(totalReceivingNow)} recorded successfully.`, 'success');
      onClose();
      if (onSuccess) await onSuccess();
    } catch (err) {
      setError(err.message);
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
      lockRef.current = false;
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={`Receive Grand Total Payment — ${tenantName}`}
      size="lg"
      footer={
        confirmStep ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmStep(false)} disabled={submitting}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={handleConfirmedSubmit} disabled={submitting}>
              <CheckCircle2 size={18} />
              {submitting ? 'Saving...' : 'Confirm Payment Received'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              form="bulk-pay-form"
              className="btn btn-primary btn-lg"
              disabled={totalReceivingNow <= 0}
            >
              Review Confirmation
            </button>
          </>
        )
      }
    >
      {confirmStep ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="alert alert-info" style={{ fontSize: '1rem', fontWeight: 700 }}>
            <ShieldAlert size={22} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>Have you actually received this payment?</div>
          </div>

          <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Charge Type</th>
                  <th>Billing Period</th>
                  <th style={{ textAlign: 'right' }}>Amount Due</th>
                  <th style={{ textAlign: 'right' }}>Amount to Receive</th>
                </tr>
              </thead>
              <tbody>
                {preparedItems.map(({ item, amount }) => (
                  <tr key={item.itemId}>
                    <td style={{ fontWeight: 700 }}>{item.chargeName}</td>
                    <td>{formatMonthYear(item.billingMonth)}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(item.dueAmount)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--success-text)' }}>
                      {formatCurrency(amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12
            }}
          >
            <div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total Amount to Receive</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--success-text)' }}>
                {formatCurrency(totalReceivingNow)}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Method: {t(`paymentModal.method${method}`)} · Date: {paymentDate}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Remaining Due After Payment</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: remainingAfterPayment > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>
                {formatCurrency(remainingAfterPayment)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form id="bulk-pay-form" onSubmit={handleProceedToConfirm} style={{ display: 'flex', flexDirection: 'column', gap: 18 }} noValidate>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Charge Type</th>
                  <th>Billing Period</th>
                  <th style={{ textAlign: 'right' }}>Amount Due</th>
                  <th style={{ minWidth: 140 }}>Amount to Receive (₹)</th>
                </tr>
              </thead>
              <tbody>
                {dueItems.map((item) => (
                  <tr key={item.itemId}>
                    <td style={{ fontWeight: 700 }}>{item.chargeName}</td>
                    <td>{formatMonthYear(item.billingMonth)}</td>
                    <td style={{ textAlign: 'right', color: 'var(--danger-text)', fontWeight: 600 }}>
                      {formatCurrency(item.dueAmount)}
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        max={item.dueAmount}
                        className="input"
                        value={allocations[item.itemId] ?? ''}
                        onChange={(e) =>
                          setAllocations((prev) => ({
                            ...prev,
                            [item.itemId]: e.target.value
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12
            }}
          >
            <div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total Amount to Receive</div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--success-text)' }}>
                {formatCurrency(totalReceivingNow)}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Remaining Due After Payment</div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: remainingAfterPayment > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>
                {formatCurrency(remainingAfterPayment)}
              </div>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="bp-date">Payment Date *</label>
              <input id="bp-date" type="date" className="input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="bp-method">Payment Method *</label>
              <select id="bp-method" className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="bp-ref">Reference / Receipt #</label>
              <input id="bp-ref" type="text" className="input" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="bp-notes">Notes</label>
              <input id="bp-notes" type="text" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
