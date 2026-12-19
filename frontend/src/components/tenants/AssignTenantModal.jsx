import { useEffect, useState } from 'react';
import { DoorClosed, ShieldCheck, Upload } from 'lucide-react';
import Modal from '../common/Modal';
import { createTenant, uploadTenantAadhaarDocument } from '../../services/tenantService';
import { useToast } from '../../context/ToastContext';
import { currentDateInput, formatCurrency } from '../../utils/formatters';

function addMonthsToDate(dateStr, months) {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1 + Number(months || 1), parts[2]);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function AssignTenantModal({ open, room, onClose, onSuccess }) {
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [aadhaarFile, setAadhaarFile] = useState(null);
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [startDate, setStartDate] = useState(currentDateInput());
  const [durationMonths, setDurationMonths] = useState('1');
  const [expiryDate, setExpiryDate] = useState(addMonthsToDate(currentDateInput(), 1));
  const [agreedRent, setAgreedRent] = useState('');
  const [generateInitialInvoice, setGenerateInitialInvoice] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && room) {
      const today = currentDateInput();
      setName('');
      setPhone('');
      setAadhaarNumber('');
      setAadhaarFile(null);
      setAddress('');
      setEmergencyContact('');
      setStartDate(today);
      setDurationMonths('1');
      setExpiryDate(addMonthsToDate(today, 1));
      setAgreedRent(room.defaultRent ?? room.rent ?? '');
      setGenerateInitialInvoice(true);
      setError('');
    }
  }, [open, room]);

  if (!room) return null;

  const activeCharges = (room.charges || []).filter((c) => c.active);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Tenant full name is required.');
      return;
    }
    if (!phone.trim()) {
      setError('Mobile number is required.');
      return;
    }
    const cleanAadhaar = aadhaarNumber.replace(/[\s-]+/g, '');
    if (!cleanAadhaar && !aadhaarFile) {
      setError('Please provide the 12-digit Aadhaar number or upload an Aadhaar document.');
      return;
    }
    if (cleanAadhaar && !/^\d{12}$/.test(cleanAadhaar)) {
      setError('Aadhaar number must be exactly 12 digits.');
      return;
    }
    const rentVal = Number(agreedRent);
    if (!agreedRent || Number.isNaN(rentVal) || rentVal <= 0) {
      setError('Agreed monthly rent must be greater than zero.');
      return;
    }
    if (!startDate) {
      setError('Subscription start date is required.');
      return;
    }
    if (expiryDate && expiryDate < startDate) {
      setError('Subscription end date cannot be earlier than start date.');
      return;
    }

    setSaving(true);
    try {
      const created = await createTenant({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim() || null,
        emergencyContact: emergencyContact.trim() || null,
        idProofType: 'Aadhaar',
        idProofNumber: cleanAadhaar || null,
        status: 'ACTIVE',
        roomId: room.roomId,
        moveInDate: startDate,
        durationMonths: Number(durationMonths || 1),
        expiryDate: expiryDate || null,
        monthlyRent: rentVal,
        generateInitialInvoice
      });

      if (aadhaarFile && created?.tenantId) {
        try {
          await uploadTenantAadhaarDocument(created.tenantId, aadhaarFile);
        } catch (uploadErr) {
          showToast(`Tenant assigned, but Aadhaar upload failed: ${uploadErr.message}`, 'warning');
          onClose();
          if (onSuccess) await onSuccess(created);
          return;
        }
      }

      showToast(`Tenant ${name.trim()} assigned to Room ${room.roomNo}.`, 'success');
      onClose();
      if (onSuccess) await onSuccess(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={`Rent Room ${room.roomNo} — Assign Tenant`}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="assign-tenant-room-form" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? 'Assigning...' : 'Assign Tenant & Occupy Room'}
          </button>
        </>
      }
    >
      <form id="assign-tenant-room-form" className="form-grid" onSubmit={handleSubmit} noValidate>
        {error && <div className="alert alert-error form-field full">{error}</div>}

        {/* Selected Room Banner */}
        <div
          className="form-field full"
          style={{
            padding: 14,
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="stat-icon">
              <DoorClosed size={18} />
            </span>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>Room {room.roomNo}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Default Rent: {formatCurrency(room.defaultRent ?? room.rent)}
                {room.roomDescription || room.description
                  ? ` · ${room.roomDescription || room.description}`
                  : ''}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {activeCharges.length === 0 ? (
              <span className="badge badge-neutral">No additional charges</span>
            ) : (
              activeCharges.map((c) => (
                <span key={c.configId || c.chargeName} className="badge badge-info">
                  {c.chargeName}:{' '}
                  {c.calculationType === 'METERED'
                    ? `₹${c.perUnitCharge}/u`
                    : formatCurrency(c.fixedAmount)}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Tenant Details */}
        <div className="form-field">
          <label className="form-label" htmlFor="atr-name">Tenant Full Name *</label>
          <input
            id="atr-name"
            type="text"
            className="input"
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rahul Sharma"
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-phone">Mobile Number *</label>
          <input
            id="atr-phone"
            type="tel"
            className="input"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 9876543210"
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-aadhaar">Aadhaar Card Number *</label>
          <input
            id="atr-aadhaar"
            type="text"
            className="input"
            maxLength={16}
            value={aadhaarNumber}
            onChange={(e) => setAadhaarNumber(e.target.value)}
            placeholder="12-digit Aadhaar number"
          />
          <span className="form-hint" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <ShieldCheck size={12} /> Masked in normal displays (XXXX-XXXX-1234).
          </span>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-aadhaar-file">
            Aadhaar Document (Optional JPG/PNG/PDF)
          </label>
          <label
            htmlFor="atr-aadhaar-file"
            className="btn btn-secondary"
            style={{ justifyContent: 'flex-start', cursor: 'pointer', fontWeight: 500 }}
          >
            <Upload size={15} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {aadhaarFile ? aadhaarFile.name : 'Choose file (max 5 MB)'}
            </span>
          </label>
          <input
            id="atr-aadhaar-file"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => setAadhaarFile(e.target.files?.[0] || null)}
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-emergency">Emergency Contact (Optional)</label>
          <input
            id="atr-emergency"
            type="text"
            className="input"
            maxLength={150}
            value={emergencyContact}
            onChange={(e) => setEmergencyContact(e.target.value)}
            placeholder="Relative phone number"
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-address">Permanent Address (Optional)</label>
          <input
            id="atr-address"
            type="text"
            className="input"
            maxLength={500}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Home address"
          />
        </div>

        {/* Subscription Details */}
        <div
          className="form-field full"
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: 12,
            marginTop: 4,
            fontWeight: 700,
            fontSize: '0.94rem'
          }}
        >
          Subscription &amp; Agreed Rent
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-start">Subscription Start Date *</label>
          <input
            id="atr-start"
            type="date"
            className="input"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setExpiryDate(addMonthsToDate(e.target.value, durationMonths));
            }}
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-duration">Duration (Months)</label>
          <select
            id="atr-duration"
            className="select"
            value={durationMonths}
            onChange={(e) => {
              setDurationMonths(e.target.value);
              setExpiryDate(addMonthsToDate(startDate, e.target.value));
            }}
          >
            <option value="1">1 Month</option>
            <option value="3">3 Months</option>
            <option value="6">6 Months</option>
            <option value="11">11 Months</option>
            <option value="12">12 Months</option>
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-expiry">Subscription End Date *</label>
          <input
            id="atr-expiry"
            type="date"
            className="input"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="atr-rent">Agreed Monthly Rent (₹) *</label>
          <input
            id="atr-rent"
            type="number"
            min="0.01"
            step="0.01"
            className="input"
            value={agreedRent}
            onChange={(e) => setAgreedRent(e.target.value)}
            required
          />
          <span className="form-hint">
            Saved on this tenancy so future room rent edits do not change this agreement.
          </span>
        </div>

        <div className="form-field full">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={generateInitialInvoice}
              onChange={(e) => setGenerateInitialInvoice(e.target.checked)}
            />
            <span>Generate rent &amp; applicable recurring charge bill(s) starting from subscription month</span>
          </label>
        </div>
      </form>
    </Modal>
  );
}
