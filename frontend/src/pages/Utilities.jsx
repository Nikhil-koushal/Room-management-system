import { useCallback, useEffect, useMemo, useState } from 'react';
import { Droplets, Plus, Settings2, Trash2, Zap } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import StatusBadge from '../components/common/StatusBadge';
import { getRooms } from '../services/roomService';
import {
  applyBulkFixedCharge,
  createChargeType,
  getChargeTypes,
  getMeterReadings,
  getRoomChargeConfigs,
  recordMeterReading,
  saveRoomChargeConfig
} from '../services/utilityService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  currentDateInput,
  currentMonthInput,
  formatCurrency,
  formatDate,
  formatMonthYear
} from '../utils/formatters';

export default function Utilities() {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [tab, setTab] = useState('ELECTRICITY');
  const [rooms, setRooms] = useState([]);
  const [chargeTypes, setChargeTypes] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Meter Reading Form
  const [mrRoomId, setMrRoomId] = useState('');
  const [mrBillingMonth, setMrBillingMonth] = useState(currentMonthInput());
  const [mrDate, setMrDate] = useState(currentDateInput());
  const [mrPrev, setMrPrev] = useState('');
  const [mrCurrent, setMrCurrent] = useState('');
  const [mrRate, setMrRate] = useState('8');
  const [mrNotes, setMrNotes] = useState('');
  const [mrError, setMrError] = useState('');
  const [savingMr, setSavingMr] = useState(false);

  // Room Charge Config Form
  const [cfgRoomId, setCfgRoomId] = useState('');
  const [cfgChargeTypeId, setCfgChargeTypeId] = useState('');
  const [cfgAmount, setCfgAmount] = useState('');
  const [cfgApplyAll, setCfgApplyAll] = useState(false);
  const [cfgError, setCfgError] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  // Custom Charge Type Modal
  const [ctOpen, setCtOpen] = useState(false);
  const [ctName, setCtName] = useState('');
  const [ctCalcType, setCtCalcType] = useState('FIXED');
  const [ctError, setCtError] = useState('');
  const [savingCt, setSavingCt] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rList, ctList, cfgList, mrList] = await Promise.all([
        getRooms(),
        getChargeTypes(),
        getRoomChargeConfigs(),
        getMeterReadings()
      ]);
      const safeRooms = Array.isArray(rList) ? rList : [];
      const safeCt = Array.isArray(ctList) ? ctList : [];
      setRooms(safeRooms);
      setChargeTypes(safeCt);
      setConfigs(Array.isArray(cfgList) ? cfgList : []);
      setReadings(Array.isArray(mrList) ? mrList : []);

      if (safeRooms.length > 0 && !mrRoomId) {
        setMrRoomId(String(safeRooms[0].roomId));
        setCfgRoomId(String(safeRooms[0].roomId));
      }
      const nonRentFixed = safeCt.filter((c) => c.chargeName !== 'RENT' && c.calculationType === 'FIXED');
      if (nonRentFixed.length > 0 && !cfgChargeTypeId) {
        setCfgChargeTypeId(String(nonRentFixed[0].chargeTypeId));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mrRoomId, cfgChargeTypeId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Auto-fill previous reading from latest recorded reading for selected room
  useEffect(() => {
    if (!mrRoomId) return;
    const latest = readings.find((r) => String(r.roomId) === String(mrRoomId));
    if (latest) {
      setMrPrev(String(latest.readingValue));
      setMrRate(String(latest.ratePerUnit));
    } else {
      setMrPrev('0');
    }
  }, [mrRoomId, readings]);

  const previewUnits = useMemo(() => {
    const p = Number(mrPrev);
    const c = Number(mrCurrent);
    if (mrCurrent === '' || Number.isNaN(p) || Number.isNaN(c)) return null;
    return c - p;
  }, [mrPrev, mrCurrent]);

  const previewCharge = useMemo(() => {
    if (previewUnits === null || previewUnits < 0) return null;
    const rate = Number(mrRate);
    if (Number.isNaN(rate) || rate <= 0) return null;
    return previewUnits * rate;
  }, [previewUnits, mrRate]);

  const handleRecordMeter = async (e) => {
    e.preventDefault();
    setMrError('');
    if (!mrRoomId) {
      setMrError('Please select a room.');
      return;
    }
    const prevVal = Number(mrPrev || 0);
    const curVal = Number(mrCurrent);
    const rateVal = Number(mrRate);

    if (Number.isNaN(curVal) || curVal < 0) {
      setMrError('Current reading must be zero or greater.');
      return;
    }
    if (curVal < prevVal) {
      setMrError('Current reading cannot be lower than previous reading.');
      return;
    }
    if (!rateVal || Number.isNaN(rateVal) || rateVal <= 0) {
      setMrError('Rate per unit must be greater than zero.');
      return;
    }

    setSavingMr(true);
    try {
      await recordMeterReading({
        roomId: Number(mrRoomId),
        billingMonth: mrBillingMonth,
        readingDate: mrDate || currentDateInput(),
        previousReading: prevVal,
        readingValue: curVal,
        ratePerUnit: rateVal,
        notes: mrNotes.trim() || null
      });
      showToast('Meter reading recorded.', 'success');
      setMrCurrent('');
      setMrNotes('');
      await loadAll();
    } catch (err) {
      setMrError(err.message);
    } finally {
      setSavingMr(false);
    }
  };

  const fixedChargeTypes = useMemo(
    () => chargeTypes.filter((c) => c.chargeName !== 'RENT' && c.calculationType === 'FIXED'),
    [chargeTypes]
  );

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setCfgError('');
    const amt = Number(cfgAmount);
    if (cfgAmount === '' || Number.isNaN(amt) || amt < 0) {
      setCfgError('Amount must be zero or greater.');
      return;
    }
    if (!cfgChargeTypeId) {
      setCfgError('Select a charge type.');
      return;
    }
    if (!cfgApplyAll && !cfgRoomId) {
      setCfgError('Select a room or choose Apply to all rooms.');
      return;
    }

    setSavingCfg(true);
    try {
      if (cfgApplyAll) {
        await applyBulkFixedCharge({
          chargeTypeId: Number(cfgChargeTypeId),
          fixedAmount: amt,
          active: true
        });
        showToast('Charge applied to all rooms.', 'success');
      } else {
        await saveRoomChargeConfig({
          roomId: Number(cfgRoomId),
          chargeTypeId: Number(cfgChargeTypeId),
          fixedAmount: amt,
          active: true
        });
        showToast('Room charge configuration saved.', 'success');
      }
      setCfgAmount('');
      await loadAll();
    } catch (err) {
      setCfgError(err.message);
    } finally {
      setSavingCfg(false);
    }
  };

  const handleToggleConfigActive = async (cfg) => {
    try {
      await saveRoomChargeConfig({
        roomId: cfg.roomId,
        chargeTypeId: cfg.chargeTypeId,
        fixedAmount: cfg.fixedAmount,
        perUnitCharge: cfg.perUnitCharge,
        active: !cfg.active
      });
      showToast(`${cfg.chargeName} for Room ${cfg.roomNo} updated.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateChargeType = async (e) => {
    e.preventDefault();
    setCtError('');
    if (!ctName.trim()) {
      setCtError('Charge name is required.');
      return;
    }
    setSavingCt(true);
    try {
      const created = await createChargeType({
        chargeName: ctName.trim(),
        calculationType: ctCalcType
      });
      showToast(`Charge type ${created.chargeName} added.`, 'success');
      setCtName('');
      setCtOpen(false);
      await loadAll();
    } catch (err) {
      setCtError(err.message);
    } finally {
      setSavingCt(false);
    }
  };

  const waterAndGarbageConfigs = useMemo(
    () => configs.filter((c) => c.chargeName === 'WATER' || c.chargeName === 'GARBAGE'),
    [configs]
  );

  const otherConfigs = useMemo(
    () => configs.filter((c) => c.chargeName !== 'WATER' && c.chargeName !== 'GARBAGE' && c.chargeName !== 'ELECTRICITY'),
    [configs]
  );

  const meterColumns = [
    { key: 'roomNo', label: t('dashboard.colRoom'), render: (m) => <strong>{m.roomNo}</strong> },
    { key: 'billingMonth', label: t('profile.billingMonth'), render: (m) => formatMonthYear(m.billingMonth) },
    { key: 'readingDate', label: t('paymentModal.paymentDate'), render: (m) => formatDate(m.readingDate) },
    { key: 'previousReading', label: t('utilitiesPage.previousReading') },
    { key: 'readingValue', label: t('utilitiesPage.currentReading') },
    { key: 'unitsConsumed', label: t('utilitiesPage.unitsConsumed'), render: (m) => <strong>{m.unitsConsumed}</strong> },
    { key: 'ratePerUnit', label: t('utilitiesPage.ratePerUnit'), render: (m) => formatCurrency(m.ratePerUnit) },
    { key: 'totalCharge', label: t('utilitiesPage.totalCharge'), render: (m) => <strong>{formatCurrency(m.totalCharge)}</strong> }
  ];

  const configColumns = [
    { key: 'roomNo', label: t('dashboard.colRoom'), render: (c) => <strong>{c.roomNo}</strong> },
    { key: 'chargeName', label: t('profile.chargeName') },
    {
      key: 'amount',
      label: t('rooms.monthlyCharge'),
      render: (c) => formatCurrency(c.fixedAmount)
    },
    {
      key: 'active',
      label: t('common.status'),
      render: (c) => <StatusBadge status={c.active ? 'ACTIVE' : 'INACTIVE'} />
    },
    {
      key: 'actions',
      label: t('common.actions'),
      render: (c) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => handleToggleConfigActive(c)}
        >
          {c.active ? 'Disable' : 'Enable'}
        </button>
      )
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('utilitiesPage.title')}</h2>
          <p className="page-subtitle">{t('utilitiesPage.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => { setCtError(''); setCtOpen(true); }}
          >
            <Plus size={16} /> {t('rooms.addCustomCharge')}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'ELECTRICITY' ? 'active' : ''}`}
          onClick={() => setTab('ELECTRICITY')}
        >
          <Zap size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('utilitiesPage.electricityTab')}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'WATER_GARBAGE' ? 'active' : ''}`}
          onClick={() => setTab('WATER_GARBAGE')}
        >
          <Droplets size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('utilitiesPage.configsTab')}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'OTHER' ? 'active' : ''}`}
          onClick={() => setTab('OTHER')}
        >
          <Settings2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('rooms.chargesConfigTitle')}
        </button>
      </div>

      {tab === 'ELECTRICITY' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Record Electricity Meter Reading</h3>
            </div>
            <div className="card-body">
              <form className="form-grid" onSubmit={handleRecordMeter} noValidate>
                {mrError && <div className="alert alert-error form-field full">{mrError}</div>}

                <div className="form-field">
                  <label className="form-label" htmlFor="mr-room">Room *</label>
                  <select
                    id="mr-room"
                    className="select"
                    value={mrRoomId}
                    onChange={(e) => setMrRoomId(e.target.value)}
                  >
                    {rooms.length === 0 && <option value="">No rooms available</option>}
                    {rooms.map((r) => (
                      <option key={r.roomId} value={r.roomId}>Room {r.roomNo}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="mr-month">Billing Month *</label>
                  <input
                    id="mr-month"
                    type="month"
                    className="input"
                    value={mrBillingMonth}
                    onChange={(e) => setMrBillingMonth(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="mr-prev">Previous Reading</label>
                  <input
                    id="mr-prev"
                    type="number"
                    min="0"
                    step="0.001"
                    className="input"
                    value={mrPrev}
                    onChange={(e) => setMrPrev(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="mr-cur">Current Reading *</label>
                  <input
                    id="mr-cur"
                    type="number"
                    min="0"
                    step="0.001"
                    className="input"
                    value={mrCurrent}
                    onChange={(e) => setMrCurrent(e.target.value)}
                    placeholder="e.g. 1250"
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="mr-rate">Rate per Unit (₹) *</label>
                  <input
                    id="mr-rate"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input"
                    value={mrRate}
                    onChange={(e) => setMrRate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="mr-date">Reading Date</label>
                  <input
                    id="mr-date"
                    type="date"
                    className="input"
                    value={mrDate}
                    onChange={(e) => setMrDate(e.target.value)}
                  />
                </div>

                {previewUnits !== null && (
                  <div className="alert alert-info form-field full">
                    <span>
                      Calculated preview: <strong>{previewUnits.toFixed(3)} units</strong>
                      {previewCharge !== null ? ` × ${formatCurrency(mrRate)} = ` : ' — '}
                      {previewCharge !== null && <strong>{formatCurrency(previewCharge)}</strong>}
                      {' '}(authoritative total is computed on the server).
                    </span>
                  </div>
                )}

                <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={savingMr || rooms.length === 0}>
                    {savingMr ? 'Saving...' : 'Save Meter Reading'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Meter Reading History</h3>
            </div>
            <DataTable
              columns={meterColumns}
              data={readings}
              rowKey="readingId"
              loading={loading}
              emptyTitle="No meter readings recorded"
              emptyDescription="Record your first meter reading above; readings are automatically included in monthly invoices."
            />
          </div>
        </div>
      )}

      {(tab === 'WATER_GARBAGE' || tab === 'OTHER') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Configure Fixed Monthly Room Charges</h3>
            </div>
            <div className="card-body">
              <form className="form-grid" onSubmit={handleSaveConfig} noValidate>
                {cfgError && <div className="alert alert-error form-field full">{cfgError}</div>}

                <div className="form-field">
                  <label className="form-label" htmlFor="cfg-type">Charge Type *</label>
                  <select
                    id="cfg-type"
                    className="select"
                    value={cfgChargeTypeId}
                    onChange={(e) => setCfgChargeTypeId(e.target.value)}
                  >
                    {fixedChargeTypes.map((ct) => (
                      <option key={ct.chargeTypeId} value={ct.chargeTypeId}>
                        {ct.chargeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="cfg-amt">Monthly Amount (₹) *</label>
                  <input
                    id="cfg-amt"
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    value={cfgAmount}
                    onChange={(e) => setCfgAmount(e.target.value)}
                    placeholder="e.g. 200"
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="cfg-room">Room</label>
                  <select
                    id="cfg-room"
                    className="select"
                    value={cfgRoomId}
                    onChange={(e) => setCfgRoomId(e.target.value)}
                    disabled={cfgApplyAll}
                  >
                    {rooms.map((r) => (
                      <option key={r.roomId} value={r.roomId}>Room {r.roomNo}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                  <label className="checkbox-row" style={{ marginBottom: 6 }}>
                    <input
                      type="checkbox"
                      checked={cfgApplyAll}
                      onChange={(e) => setCfgApplyAll(e.target.checked)}
                    />
                    <span>Apply fixed amount to all my rooms</span>
                  </label>
                </div>

                <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={savingCfg || rooms.length === 0}>
                    {savingCfg ? 'Saving...' : 'Save Charge Config'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                {tab === 'WATER_GARBAGE' ? 'Water & Garbage Room Configurations' : 'Other Room Charge Configurations'}
              </h3>
            </div>
            <DataTable
              columns={configColumns}
              data={tab === 'WATER_GARBAGE' ? waterAndGarbageConfigs : otherConfigs}
              rowKey="configId"
              loading={loading}
              emptyTitle="No charge configurations yet"
              emptyDescription="Configure recurring monthly water, garbage, maintenance, cleaning, or parking charges above."
            />
          </div>
        </div>
      )}

      {/* Custom Charge Type Modal */}
      <Modal
        open={ctOpen}
        onClose={() => !savingCt && setCtOpen(false)}
        title="Add Custom Charge Type"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCtOpen(false)} disabled={savingCt}>
              Cancel
            </button>
            <button type="submit" form="ct-form" className="btn btn-primary" disabled={savingCt}>
              {savingCt ? 'Adding...' : 'Add Charge Type'}
            </button>
          </>
        }
      >
        <form id="ct-form" className="form-grid" onSubmit={handleCreateChargeType} noValidate>
          {ctError && <div className="alert alert-error form-field full">{ctError}</div>}
          <div className="form-field full">
            <label className="form-label" htmlFor="ct-name">Charge Name *</label>
            <input
              id="ct-name"
              type="text"
              className="input"
              maxLength={80}
              value={ctName}
              onChange={(e) => setCtName(e.target.value)}
              placeholder="e.g. WIFI, LAUNDRY, GENERATOR"
              required
            />
          </div>
          <div className="form-field full">
            <label className="form-label" htmlFor="ct-calc">Calculation Type *</label>
            <select
              id="ct-calc"
              className="select"
              value={ctCalcType}
              onChange={(e) => setCtCalcType(e.target.value)}
            >
              <option value="FIXED">FIXED (Monthly fixed fee)</option>
              <option value="METERED">METERED (Meter reading units × rate)</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
