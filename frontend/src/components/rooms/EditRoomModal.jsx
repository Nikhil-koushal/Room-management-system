import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import Modal from '../common/Modal';
import { updateRoom } from '../../services/roomService';
import { useToast } from '../../context/ToastContext';
import { currentDateInput } from '../../utils/formatters';

const STANDARD_CHARGES = [
  { chargeName: 'ELECTRICITY', calculationType: 'METERED', defaultAmount: '10', billingFrequency: 'MONTHLY' },
  { chargeName: 'WATER', calculationType: 'FIXED', defaultAmount: '200', billingFrequency: 'MONTHLY' },
  { chargeName: 'GARBAGE', calculationType: 'FIXED', defaultAmount: '50', billingFrequency: 'MONTHLY' },
  { chargeName: 'CLEANING', calculationType: 'FIXED', defaultAmount: '150', billingFrequency: 'MONTHLY' },
  { chargeName: 'MAINTENANCE', calculationType: 'FIXED', defaultAmount: '300', billingFrequency: 'MONTHLY' },
  { chargeName: 'PARKING', calculationType: 'FIXED', defaultAmount: '300', billingFrequency: 'MONTHLY' }
];

export default function EditRoomModal({ open, room, chargeTypes = [], onClose, onSuccess }) {
  const { showToast } = useToast();

  const [roomNo, setRoomNo] = useState('');
  const [rent, setRent] = useState('');
  const [description, setDescription] = useState('');
  const [rentEffectiveDate, setRentEffectiveDate] = useState(currentDateInput());
  const [selectedCharges, setSelectedCharges] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerChecked, setPickerChecked] = useState({});
  const [customChecked, setCustomChecked] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState('FIXED');
  const [customFreq, setCustomFreq] = useState('MONTHLY');
  const [customAmt, setCustomAmt] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectablePool = useMemo(() => {
    const map = new Map();
    STANDARD_CHARGES.forEach((sc) => map.set(sc.chargeName, { ...sc, chargeTypeId: null }));
    chargeTypes
      .filter((ct) => ct.chargeName !== 'RENT')
      .forEach((ct) => {
        const existing = map.get(ct.chargeName);
        map.set(ct.chargeName, {
          chargeTypeId: ct.chargeTypeId,
          chargeName: ct.chargeName,
          calculationType: ct.calculationType,
          defaultAmount: existing?.defaultAmount || (ct.calculationType === 'METERED' ? '10' : '200'),
          billingFrequency: existing?.billingFrequency || 'MONTHLY'
        });
      });
    return Array.from(map.values());
  }, [chargeTypes]);

  useEffect(() => {
    if (open && room) {
      setRoomNo(room.roomNo || '');
      const baseRent = room.roomDefaultRent ?? room.rent ?? '';
      setRent(baseRent !== null && baseRent !== undefined ? String(baseRent) : '');
      setDescription(room.roomDescription ?? room.description ?? '');
      setRentEffectiveDate(room.roomRentEffectiveDate ?? room.rentEffectiveDate ?? currentDateInput());
      const srcCharges = room.allRoomCharges ?? room.charges ?? [];
      setSelectedCharges(
        srcCharges.map((c) => ({
          uid: `${c.chargeTypeId || c.chargeName}-${Math.random().toString(36).slice(2, 6)}`,
          chargeTypeId: c.chargeTypeId,
          chargeName: c.chargeName,
          calculationType: c.calculationType,
          billingFrequency: c.billingFrequency || 'MONTHLY',
          active: Boolean(c.active),
          amount: String(c.calculationType === 'METERED' ? c.perUnitCharge ?? '' : c.fixedAmount ?? '')
        }))
      );
      setPickerOpen(false);
      setPickerChecked({});
      setCustomChecked(false);
      setCustomName('');
      setCustomAmt('');
      setError('');
    }
  }, [open, room]);

  if (!room) return null;

  const handleApplyPicker = () => {
    const additions = [];
    for (const item of selectablePool) {
      if (pickerChecked[item.chargeName]) {
        const exists = selectedCharges.some((sc) => sc.chargeName.toUpperCase() === item.chargeName.toUpperCase());
        if (!exists) {
          additions.push({
            uid: `${item.chargeName}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            chargeTypeId: item.chargeTypeId,
            chargeName: item.chargeName,
            calculationType: item.calculationType,
            billingFrequency: item.billingFrequency,
            active: true,
            amount: item.defaultAmount
          });
        }
      }
    }
    if (customChecked) {
      const cleanName = customName.trim().toUpperCase();
      if (!cleanName) {
        setError('Please enter a custom charge name.');
        return;
      }
      if (selectedCharges.some((sc) => sc.chargeName.toUpperCase() === cleanName)) {
        setError('A charge with this name already exists on this room.');
        return;
      }
      additions.push({
        uid: `custom-${Date.now()}`,
        chargeTypeId: null,
        chargeName: cleanName,
        calculationType: customType,
        billingFrequency: customType === 'METERED' ? 'MONTHLY' : customFreq,
        active: true,
        amount: customAmt.trim() === '' ? '0' : customAmt.trim()
      });
    }
    setSelectedCharges((prev) => [...prev, ...additions]);
    setPickerOpen(false);
    setPickerChecked({});
    setCustomChecked(false);
    setCustomName('');
    setCustomAmt('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!roomNo.trim()) {
      setError('Room number is required.');
      return;
    }
    const parsedRent = Number(rent);
    if (!rent || Number.isNaN(parsedRent) || parsedRent <= 0) {
      setError('Monthly rent must be greater than zero.');
      return;
    }

    const charges = [];
    for (const row of selectedCharges) {
      const cleanName = row.chargeName.trim().toUpperCase();
      if (!cleanName) continue;
      const amtNum = row.amount === '' ? 0 : Number(row.amount);
      if (row.active && row.calculationType === 'METERED' && (Number.isNaN(amtNum) || amtNum <= 0)) {
        setError(`${cleanName}: rate per unit must be greater than zero.`);
        return;
      }
      if (row.active && row.calculationType === 'FIXED' && (Number.isNaN(amtNum) || amtNum < 0)) {
        setError(`${cleanName}: amount cannot be negative.`);
        return;
      }
      charges.push({
        chargeTypeId: null,
        chargeName: cleanName,
        calculationType: row.calculationType,
        fixedAmount: row.calculationType === 'FIXED' ? amtNum : null,
        perUnitCharge: row.calculationType === 'METERED' ? amtNum : null,
        billingFrequency: row.calculationType === 'METERED' ? 'MONTHLY' : row.billingFrequency,
        active: row.active
      });
    }

    setSaving(true);
    try {
      await updateRoom(room.roomId, {
        roomNo: roomNo.trim(),
        rent: parsedRent,
        rentEffectiveDate: rentEffectiveDate || null,
        description: description.trim() || null,
        status: room.roomStatus || room.status || 'OCCUPIED',
        charges
      });
      showToast(`Room ${roomNo.trim()} updated. Existing tenancy agreed rent and past bills remain unchanged.`, 'success');
      onClose();
      if (onSuccess) await onSuccess();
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
      title={`Edit Room ${room.roomNo}`}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="edit-room-inline-form" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? 'Saving...' : 'Save Room Details'}
          </button>
        </>
      }
    >
      <form id="edit-room-inline-form" className="form-grid" onSubmit={handleSubmit} noValidate>
        {error && <div className="alert alert-error form-field full">{error}</div>}
        <div className="alert alert-info form-field full" style={{ fontSize: '0.84rem' }}>
          Editing the room&apos;s default rent or charges does NOT silently change this tenant&apos;s agreed tenancy rent or any previously generated bills.
        </div>

        <div className="form-field">
          <label className="form-label">Room Number *</label>
          <input type="text" className="input" value={roomNo} onChange={(e) => setRoomNo(e.target.value)} required />
        </div>
        <div className="form-field">
          <label className="form-label">Room Default Monthly Rent (₹) *</label>
          <input type="number" min="0.01" step="0.01" className="input" value={rent} onChange={(e) => setRent(e.target.value)} required />
        </div>
        <div className="form-field full">
          <label className="form-label">Room Description (Optional)</label>
          <textarea className="textarea" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div className="form-field full">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>Additional Charges Configuration</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerOpen((o) => !o)}>
              <Plus size={14} /> Add Additional Charge
            </button>
          </div>

          {pickerOpen && (
            <div className="charge-picker-panel" style={{ marginBottom: 12 }}>
              <div className="charge-picker-chips">
                {selectablePool.map((item) => {
                  const alreadyAdded = selectedCharges.some((sc) => sc.chargeName.toUpperCase() === item.chargeName.toUpperCase());
                  return (
                    <label
                      key={item.chargeName}
                      className="checkbox-row"
                      style={{ padding: '5px 10px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', opacity: alreadyAdded ? 0.5 : 1 }}
                    >
                      <input
                        type="checkbox"
                        disabled={alreadyAdded}
                        checked={Boolean(pickerChecked[item.chargeName])}
                        onChange={(e) => setPickerChecked((p) => ({ ...p, [item.chargeName]: e.target.checked }))}
                      />
                      <span>{item.chargeName}</span>
                    </label>
                  );
                })}
                <label className="checkbox-row" style={{ padding: '5px 10px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)' }}>
                  <input type="checkbox" checked={customChecked} onChange={(e) => setCustomChecked(e.target.checked)} />
                  <span>Custom Charge</span>
                </label>
              </div>
              {customChecked && (
                <div className="form-grid" style={{ marginTop: 8 }}>
                  <input type="text" className="input" placeholder="Charge name (e.g. WIFI)" value={customName} onChange={(e) => setCustomName(e.target.value)} />
                  <select className="select" value={customType} onChange={(e) => setCustomType(e.target.value)}>
                    <option value="FIXED">Fixed</option>
                    <option value="METERED">Metered</option>
                  </select>
                  <select className="select" value={customFreq} disabled={customType === 'METERED'} onChange={(e) => setCustomFreq(e.target.value)}>
                    <option value="MONTHLY">Monthly</option>
                    <option value="ONE_TIME">One-time</option>
                  </select>
                  <input type="number" min="0" step="0.01" className="input" placeholder="Amount / Rate" value={customAmt} onChange={(e) => setCustomAmt(e.target.value)} />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPickerOpen(false)}>Cancel</button>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleApplyPicker}>
                  <Check size={14} /> Add Selected
                </button>
              </div>
            </div>
          )}

          {selectedCharges.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', padding: 12, border: '1px dashed var(--border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
              No additional charges configured for this room.
            </div>
          ) : (
            <div className="charge-list">
              {selectedCharges.map((row) => (
                <div key={row.uid} className={`charge-editor-card ${!row.active ? 'disabled-card' : ''}`}>
                  <div className="charge-editor-grid">
                    <input
                      type="text"
                      className="input"
                      value={row.chargeName}
                      onChange={(e) => setSelectedCharges((prev) => prev.map((r) => (r.uid === row.uid ? { ...r, chargeName: e.target.value } : r)))}
                    />
                    <select
                      className="select"
                      value={row.calculationType}
                      onChange={(e) => setSelectedCharges((prev) => prev.map((r) => (r.uid === row.uid ? { ...r, calculationType: e.target.value, billingFrequency: e.target.value === 'METERED' ? 'MONTHLY' : r.billingFrequency } : r)))}
                    >
                      <option value="FIXED">Fixed</option>
                      <option value="METERED">Metered</option>
                    </select>
                    <select
                      className="select"
                      value={row.billingFrequency}
                      disabled={row.calculationType === 'METERED'}
                      onChange={(e) => setSelectedCharges((prev) => prev.map((r) => (r.uid === row.uid ? { ...r, billingFrequency: e.target.value } : r)))}
                    >
                      <option value="MONTHLY">Monthly</option>
                      {row.calculationType === 'FIXED' && <option value="ONE_TIME">One-time</option>}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="input"
                      value={row.amount}
                      onChange={(e) => setSelectedCharges((prev) => prev.map((r) => (r.uid === row.uid ? { ...r, amount: e.target.value } : r)))}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--danger-text)' }}
                      onClick={() => setSelectedCharges((prev) => prev.filter((r) => r.uid !== row.uid))}
                    >
                      <X size={15} /> Remove
                    </button>
                  </div>
                  <label className="checkbox-row" style={{ fontSize: '0.84rem' }}>
                    <input
                      type="checkbox"
                      checked={row.active}
                      onChange={(e) => setSelectedCharges((prev) => prev.map((r) => (r.uid === row.uid ? { ...r, active: e.target.checked } : r)))}
                    />
                    <span>{row.active ? 'Applicable' : 'Not Applicable'}</span>
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
