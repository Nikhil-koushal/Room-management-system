import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, DoorClosed, Edit2, Eye, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import AssignTenantModal from '../components/tenants/AssignTenantModal';
import { createRoom, deleteRoom, getRooms, updateRoom } from '../services/roomService';
import { getChargeTypes } from '../services/utilityService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { currentDateInput, formatCurrency, formatDate } from '../utils/formatters';

const PAGE_SIZE = 10;

const STANDARD_CHARGES = [
  { chargeName: 'ELECTRICITY', calculationType: 'METERED', defaultAmount: '10', billingFrequency: 'MONTHLY' },
  { chargeName: 'WATER', calculationType: 'FIXED', defaultAmount: '200', billingFrequency: 'MONTHLY' },
  { chargeName: 'GARBAGE', calculationType: 'FIXED', defaultAmount: '50', billingFrequency: 'MONTHLY' },
  { chargeName: 'CLEANING', calculationType: 'FIXED', defaultAmount: '150', billingFrequency: 'MONTHLY' },
  { chargeName: 'MAINTENANCE', calculationType: 'FIXED', defaultAmount: '300', billingFrequency: 'MONTHLY' },
  { chargeName: 'PARKING', calculationType: 'FIXED', defaultAmount: '300', billingFrequency: 'MONTHLY' }
];

export default function Rooms() {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [chargeTypes, setChargeTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters, sorting, pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('roomId');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  // Add / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomNo, setRoomNo] = useState('');
  const [rent, setRent] = useState('');
  const [rentEffectiveDate, setRentEffectiveDate] = useState(currentDateInput());
  const [createdDate, setCreatedDate] = useState(currentDateInput());
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('AVAILABLE');
  const [copyLatest, setCopyLatest] = useState(false);

  // Selected interactive charges for this room
  const [selectedCharges, setSelectedCharges] = useState([]);
  const [chargePickerOpen, setChargePickerOpen] = useState(false);
  const [pickerChecked, setPickerChecked] = useState({});
  const [customChargeChecked, setCustomChargeChecked] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCalcType, setCustomCalcType] = useState('FIXED');
  const [customFreq, setCustomFreq] = useState('MONTHLY');
  const [customAmt, setCustomAmt] = useState('');

  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);

  // Details, Assign Tenant & Delete
  const [detailRoom, setDetailRoom] = useState(null);
  const [assignRoomTarget, setAssignRoomTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, ctList] = await Promise.all([getRooms(), getChargeTypes()]);
      setRooms(Array.isArray(data) ? data : []);
      setChargeTypes((Array.isArray(ctList) ? ctList : []).filter((c) => c.chargeName !== 'RENT'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  // Merge built-in charge choices + any owner custom charge types from DB
  const selectablePool = useMemo(() => {
    const map = new Map();
    STANDARD_CHARGES.forEach((sc) => map.set(sc.chargeName, { ...sc, chargeTypeId: null }));
    chargeTypes.forEach((ct) => {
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

  const openCreateModal = () => {
    const today = currentDateInput();
    setEditingRoom(null);
    setRoomNo('');
    setRent('');
    setRentEffectiveDate(today);
    setCreatedDate(today);
    setDescription('');
    setStatus('AVAILABLE');
    setCopyLatest(false);
    setSelectedCharges([]);
    setChargePickerOpen(false);
    setPickerChecked({});
    setCustomChargeChecked(false);
    setCustomName('');
    setCustomAmt('');
    setFormError('');
    setPendingPayload(null);
    setFormOpen(true);
  };

  const openEditModal = (room) => {
    const today = currentDateInput();
    setEditingRoom(room);
    setRoomNo(room.roomNo || '');
    setRent(room.rent !== undefined && room.rent !== null ? String(room.rent) : '');
    setRentEffectiveDate(room.rentEffectiveDate || today);
    setCreatedDate(room.createdAt ? String(room.createdAt).slice(0, 10) : today);
    setDescription(room.description || '');
    setStatus(room.status || 'AVAILABLE');
    setCopyLatest(false);
    setSelectedCharges(
      (room.charges || []).map((c) => ({
        uid: `${c.chargeTypeId || c.chargeName}-${Math.random().toString(36).slice(2, 6)}`,
        chargeTypeId: c.chargeTypeId,
        chargeName: c.chargeName,
        calculationType: c.calculationType,
        billingFrequency: c.billingFrequency || 'MONTHLY',
        active: Boolean(c.active),
        amount: String(
          c.calculationType === 'METERED' ? c.perUnitCharge ?? '' : c.fixedAmount ?? ''
        )
      }))
    );
    setChargePickerOpen(false);
    setPickerChecked({});
    setCustomChargeChecked(false);
    setCustomName('');
    setCustomAmt('');
    setFormError('');
    setPendingPayload(null);
    setFormOpen(true);
  };

  const openChargePicker = () => {
    const init = {};
    selectablePool.forEach((p) => {
      init[p.chargeName] = false;
    });
    setPickerChecked(init);
    setCustomChargeChecked(false);
    setCustomName('');
    setCustomCalcType('FIXED');
    setCustomFreq('MONTHLY');
    setCustomAmt('');
    setFormError('');
    setChargePickerOpen(true);
  };

  const handleApplySelectedCharges = () => {
    const additions = [];
    for (const item of selectablePool) {
      if (pickerChecked[item.chargeName]) {
        const alreadyExists = selectedCharges.some(
          (sc) => sc.chargeName.toUpperCase() === item.chargeName.toUpperCase()
        );
        if (!alreadyExists) {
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

    if (customChargeChecked) {
      const cleanName = customName.trim().toUpperCase();
      if (!cleanName) {
        setFormError('Please enter a custom charge name.');
        return;
      }
      if (
        selectedCharges.some((sc) => sc.chargeName.toUpperCase() === cleanName) ||
        additions.some((ad) => ad.chargeName.toUpperCase() === cleanName)
      ) {
        setFormError('A charge with this name is already added to the room.');
        return;
      }
      const amtVal = customAmt.trim() === '' ? '0' : customAmt.trim();
      if (Number.isNaN(Number(amtVal)) || Number(amtVal) < 0) {
        setFormError('Custom charge amount cannot be negative.');
        return;
      }
      additions.push({
        uid: `custom-${Date.now()}`,
        chargeTypeId: null,
        chargeName: cleanName,
        calculationType: customCalcType,
        billingFrequency: customCalcType === 'METERED' ? 'MONTHLY' : customFreq,
        active: true,
        amount: amtVal
      });
    }

    if (additions.length === 0 && !customChargeChecked) {
      setFormError('Select at least one charge to add.');
      return;
    }

    setSelectedCharges((prev) => [...prev, ...additions]);
    setChargePickerOpen(false);
    setFormError('');
  };

  const updateSelectedCharge = (uid, patch) => {
    setSelectedCharges((prev) =>
      prev.map((row) => (row.uid === uid ? { ...row, ...patch } : row))
    );
  };

  const removeSelectedCharge = (uid) => {
    setSelectedCharges((prev) => prev.filter((row) => row.uid !== uid));
  };

  const validateAndBuildPayload = () => {
    const trimmedRoomNo = roomNo.trim();
    if (!trimmedRoomNo) {
      setFormError('Room number is required.');
      return null;
    }
    if (trimmedRoomNo.length > 50) {
      setFormError('Room number cannot exceed 50 characters.');
      return null;
    }
    if (description.length > 1000) {
      setFormError('Description cannot exceed 1000 characters.');
      return null;
    }

    const hasRentInput = rent.trim() !== '';
    const parsedRent = hasRentInput ? Number(rent) : null;

    if (editingRoom) {
      if (!hasRentInput || Number.isNaN(parsedRent) || parsedRent <= 0) {
        setFormError('Monthly rent must be greater than zero.');
        return null;
      }
      const duplicate = rooms.some(
        (r) =>
          r.roomId !== editingRoom.roomId &&
          String(r.roomNo || '').trim().toLowerCase() === trimmedRoomNo.toLowerCase()
      );
      if (duplicate) {
        setFormError('Room number already exists for this owner.');
        return null;
      }
    } else {
      if (!copyLatest && (!hasRentInput || Number.isNaN(parsedRent) || parsedRent <= 0)) {
        setFormError('Monthly rent must be greater than zero unless copying from latest room.');
        return null;
      }
      if (hasRentInput && (Number.isNaN(parsedRent) || parsedRent <= 0)) {
        setFormError('Monthly rent must be greater than zero.');
        return null;
      }
    }

    const chargeInputs = [];
    const seenNames = new Set();
    for (const row of selectedCharges) {
      const cleanName = row.chargeName.trim().toUpperCase();
      if (!cleanName) {
        setFormError('Charge name cannot be blank.');
        return null;
      }
      if (seenNames.has(cleanName)) {
        setFormError(`Duplicate charge name: ${cleanName}`);
        return null;
      }
      seenNames.add(cleanName);

      const amtNum = row.amount === '' ? 0 : Number(row.amount);
      if (row.active) {
        if (row.calculationType === 'METERED' && (Number.isNaN(amtNum) || amtNum <= 0)) {
          setFormError(`${cleanName}: rate per unit must be greater than zero.`);
          return null;
        }
        if (row.calculationType === 'FIXED' && (Number.isNaN(amtNum) || amtNum < 0)) {
          setFormError(`${cleanName}: amount cannot be negative.`);
          return null;
        }
      }
      chargeInputs.push({
        chargeTypeId: null,
        chargeName: cleanName,
        calculationType: row.calculationType,
        fixedAmount: row.calculationType === 'FIXED' ? amtNum : null,
        perUnitCharge: row.calculationType === 'METERED' ? amtNum : null,
        billingFrequency: row.calculationType === 'METERED' ? 'MONTHLY' : row.billingFrequency,
        active: row.active
      });
    }

    return {
      roomNo: trimmedRoomNo,
      rent: hasRentInput ? parsedRent : null,
      rentEffectiveDate: rentEffectiveDate || null,
      createdDate: createdDate || null,
      description: description.trim() ? description.trim() : null,
      status: editingRoom ? status : 'AVAILABLE',
      charges: chargeInputs
    };
  };

  const handleSaveSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const payload = validateAndBuildPayload();
    if (!payload) return;

    if (editingRoom) {
      // Show confirmation dialog before updating existing room details / roomNo / rent
      setPendingPayload(payload);
      return;
    }

    await executeSave(payload);
  };

  const executeSave = async (payload) => {
    setSaving(true);
    try {
      if (editingRoom) {
        await updateRoom(editingRoom.roomId, payload);
        showToast(t('rooms.roomUpdated', { roomNo: payload.roomNo }), 'success');
      } else {
        await createRoom(payload, copyLatest);
        showToast(t('rooms.roomCreated', { roomNo: payload.roomNo }), 'success');
      }
      setPendingPayload(null);
      setFormOpen(false);
      await loadRooms();
    } catch (err) {
      setPendingPayload(null);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteRoom(deleteTarget.roomId);
      showToast(res?.message || t('rooms.roomDeleted', { roomNo: deleteTarget.roomNo }), 'success');
      setDeleteTarget(null);
      await loadRooms();
    } catch (err) {
      showToast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleSort = (key) => {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rooms.filter((r) => {
      const matchesQuery =
        !q ||
        String(r.roomNo || '').toLowerCase().includes(q) ||
        String(r.description || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchesQuery && matchesStatus;
    });

    return [...list].sort((a, b) => {
      let va = a[sortBy];
      let vb = b[sortBy];
      if (sortBy === 'rent' || sortBy === 'roomId') {
        va = Number(va || 0);
        vb = Number(vb || 0);
      } else {
        va = String(va || '').toLowerCase();
        vb = String(vb || '').toLowerCase();
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [rooms, search, statusFilter, sortBy, sortDir]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const columns = [
    { key: 'roomId', label: 'ID', sortable: true, render: (r) => `#${r.roomId}` },
    {
      key: 'roomNo',
      label: t('rooms.roomNo'),
      sortable: true,
      render: (r) => <span style={{ fontWeight: 700 }}>{r.roomNo}</span>
    },
    {
      key: 'rent',
      label: t('rooms.monthlyRent'),
      sortable: true,
      render: (r) => (
        <div>
          <strong>{formatCurrency(r.rent)}</strong>
          {r.rentEffectiveDate && (
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              {formatDate(r.rentEffectiveDate)}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'charges',
      label: t('rooms.chargesConfigTitle'),
      render: (r) => {
        const activeCharges = (r.charges || []).filter((c) => c.active);
        if (activeCharges.length === 0) {
          return <span style={{ color: 'var(--text-muted)' }}>—</span>;
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {activeCharges.map((c) => (
              <span key={c.configId} className="badge badge-neutral">
                {c.chargeName}:{' '}
                {c.calculationType === 'METERED'
                  ? `₹${c.perUnitCharge}/u`
                  : `₹${c.fixedAmount}`}
              </span>
            ))}
          </div>
        );
      }
    },
    {
      key: 'status',
      label: t('common.status'),
      sortable: true,
      render: (r) => <StatusBadge status={r.status} />
    },
    {
      key: 'currentTenantName',
      label: t('rooms.currentTenant'),
      render: (r) =>
        r.currentTenantName ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '2px 6px', fontWeight: 600, color: 'var(--primary-text)' }}
            onClick={() => navigate(`/tenants/${r.currentTenantId}`)}
          >
            {r.currentTenantName}
          </button>
        ) : (
          <span style={{ color: 'var(--success-text)', fontWeight: 600, fontSize: '0.84rem' }}>
            Available
          </span>
        )
    },
    {
      key: 'actions',
      label: t('common.actions'),
      render: (r) => (
        <div className="table-actions">
          {r.status === 'AVAILABLE' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setAssignRoomTarget(r)}
              title="Assign Tenant / Rent This Room"
            >
              <UserPlus size={14} /> Assign Tenant
            </button>
          )}
          {r.currentTenantId && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate(`/tenants/${r.currentTenantId}`)}
              title="View Tenant Profile"
            >
              <Eye size={14} /> Profile
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setDetailRoom(r)}
            title={t('common.viewDetails')}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => openEditModal(r)}
            title={t('common.edit')}
          >
            <Edit2 size={15} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'var(--danger-text)' }}
            onClick={() => setDeleteTarget(r)}
            title={t('common.delete')}
          >
            <Trash2 size={15} />
          </button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('rooms.title')}</h2>
          <p className="page-subtitle">{t('rooms.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={openCreateModal}>
            <Plus size={18} />
            {t('rooms.addRoom')}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="search-box">
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder={`${t('common.search')}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="select filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={t('common.status')}
            >
              <option value="ALL">{t('common.allStatuses')}</option>
              <option value="AVAILABLE">{t('status.AVAILABLE')}</option>
              <option value="OCCUPIED">{t('status.OCCUPIED')}</option>
              <option value="INACTIVE">{t('status.INACTIVE')}</option>
            </select>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            {rooms.length}
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey="roomId"
          loading={loading}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={handleSort}
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filteredAndSorted.length}
          onPageChange={setPage}
          emptyTitle={t('rooms.noRooms')}
          emptyDescription={t('rooms.noRoomsHint')}
          emptyAction={
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={16} /> {t('rooms.addRoom')}
            </button>
          }
        />
      </div>

      {/* Add / Edit Room Modal */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingRoom ? t('rooms.editRoom', { roomNo: editingRoom.roomNo }) : t('rooms.addRoom')}
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              form="room-form"
              className="btn btn-primary btn-lg"
              disabled={saving}
            >
              {saving ? t('common.processing') : t('common.save')}
            </button>
          </>
        }
      >
        <form id="room-form" className="form-grid" onSubmit={handleSaveSubmit} noValidate>
          {formError && (
            <div className="alert alert-error form-field full">{formError}</div>
          )}

          <div className="form-field">
            <label className="form-label" htmlFor="room-no">
              {t('rooms.roomNo')} *
            </label>
            <input
              id="room-no"
              type="text"
              className="input"
              maxLength={50}
              value={roomNo}
              onChange={(e) => setRoomNo(e.target.value)}
              placeholder="101"
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="room-rent">
              {t('rooms.monthlyRent')} {editingRoom || !copyLatest ? '*' : `(${t('common.optional')})`}
            </label>
            <input
              id="room-rent"
              type="number"
              min="0.01"
              step="0.01"
              className="input"
              value={rent}
              onChange={(e) => setRent(e.target.value)}
              placeholder="5000"
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="room-effective-date">
              {t('rooms.rentEffectiveDate')}
            </label>
            <input
              id="room-effective-date"
              type="date"
              className="input"
              value={rentEffectiveDate}
              onChange={(e) => setRentEffectiveDate(e.target.value)}
            />
            <span className="form-hint">{t('rooms.effectiveDateHint')}</span>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="room-created-date">
              {t('rooms.createdDate')}
            </label>
            <input
              id="room-created-date"
              type="date"
              className="input"
              value={createdDate}
              onChange={(e) => setCreatedDate(e.target.value)}
            />
          </div>

          {!editingRoom && (
            <div className="form-field full">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={copyLatest}
                  onChange={(e) => setCopyLatest(e.target.checked)}
                />
                <span>{t('rooms.copyLatestLabel')}</span>
              </label>
            </div>
          )}

          {editingRoom && (
            <div className="form-field full">
              <label className="form-label" htmlFor="room-status">{t('common.status')}</label>
              <select
                id="room-status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="AVAILABLE">{t('status.AVAILABLE')}</option>
                <option value="OCCUPIED">{t('status.OCCUPIED')}</option>
                <option value="INACTIVE">{t('status.INACTIVE')}</option>
              </select>
            </div>
          )}

          <div className="form-field full">
            <label className="form-label" htmlFor="room-desc">{t('rooms.description')}</label>
            <textarea
              id="room-desc"
              className="textarea"
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Interactive Additional Charges Section */}
          <div className="form-field full" style={{ marginTop: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
              <div>
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  {t('rooms.chargesConfigTitle')}
                </span>
                <div className="form-hint">{t('rooms.chargesConfigHint')}</div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openChargePicker}
              >
                <Plus size={15} /> {t('rooms.addAdditionalChargeBtn')}
              </button>
            </div>

            {/* Selectable Multi-Charge Picker Panel */}
            {chargePickerOpen && (
              <div className="charge-picker-panel" style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  {t('rooms.selectChargesPrompt')}
                </div>

                <div className="charge-picker-chips">
                  {selectablePool.map((item) => {
                    const alreadyAdded = selectedCharges.some(
                      (sc) => sc.chargeName.toUpperCase() === item.chargeName.toUpperCase()
                    );
                    const checked = Boolean(pickerChecked[item.chargeName]);
                    return (
                      <label
                        key={item.chargeName}
                        className="checkbox-row"
                        style={{
                          padding: '6px 12px',
                          borderRadius: 'var(--radius-sm)',
                          border: `1px solid ${checked ? 'var(--primary)' : 'var(--border)'}`,
                          background: 'var(--surface)',
                          opacity: alreadyAdded ? 0.5 : 1
                        }}
                      >
                        <input
                          type="checkbox"
                          disabled={alreadyAdded}
                          checked={checked}
                          onChange={(e) =>
                            setPickerChecked((prev) => ({
                              ...prev,
                              [item.chargeName]: e.target.checked
                            }))
                          }
                        />
                        <span>{item.chargeName}</span>
                      </label>
                    );
                  })}

                  <label
                    className="checkbox-row"
                    style={{
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${customChargeChecked ? 'var(--primary)' : 'var(--border)'}`,
                      background: 'var(--surface)'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customChargeChecked}
                      onChange={(e) => setCustomChargeChecked(e.target.checked)}
                    />
                    <span>Other / Custom Charge</span>
                  </label>
                </div>

                {customChargeChecked && (
                  <div className="form-grid" style={{ marginTop: 4 }}>
                    <div className="form-field">
                      <label className="form-label">{t('rooms.customChargeName')} *</label>
                      <input
                        type="text"
                        className="input"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="e.g. WIFI"
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">{t('rooms.customChargeType')}</label>
                      <select
                        className="select"
                        value={customCalcType}
                        onChange={(e) => setCustomCalcType(e.target.value)}
                      >
                        <option value="FIXED">{t('common.fixed')}</option>
                        <option value="METERED">{t('common.metered')}</option>
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">{t('rooms.customChargeFreq')}</label>
                      <select
                        className="select"
                        value={customFreq}
                        disabled={customCalcType === 'METERED'}
                        onChange={(e) => setCustomFreq(e.target.value)}
                      >
                        <option value="MONTHLY">{t('common.monthly')}</option>
                        <option value="ONE_TIME">{t('common.oneTime')}</option>
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">{t('rooms.customChargeAmt')}</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input"
                        value={customAmt}
                        onChange={(e) => setCustomAmt(e.target.value)}
                        placeholder="200"
                      />
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setChargePickerOpen(false)}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleApplySelectedCharges}
                  >
                    <Check size={14} /> Add Selected Charges
                  </button>
                </div>
              </div>
            )}

            {/* Selected Editable Charge Cards */}
            {selectedCharges.length === 0 ? (
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  border: '1px dashed var(--border)',
                  color: 'var(--text-muted)',
                  fontSize: '0.86rem',
                  textAlign: 'center'
                }}
              >
                No additional charges added yet. Click &ldquo;{t('rooms.addAdditionalChargeBtn')}&rdquo; to add Electricity, Water, Garbage, or Custom charges.
              </div>
            ) : (
              <div className="charge-list">
                {selectedCharges.map((row) => (
                  <div key={row.uid} className={`charge-editor-card ${!row.active ? 'disabled-card' : ''}`}>
                    <div className="charge-editor-grid">
                      <div className="form-field">
                        <label className="form-label">{t('profile.chargeName')}</label>
                        <input
                          type="text"
                          className="input"
                          value={row.chargeName}
                          onChange={(e) =>
                            updateSelectedCharge(row.uid, { chargeName: e.target.value })
                          }
                        />
                      </div>

                      <div className="form-field">
                        <label className="form-label">{t('rooms.customChargeType')}</label>
                        <select
                          className="select"
                          value={row.calculationType}
                          onChange={(e) =>
                            updateSelectedCharge(row.uid, {
                              calculationType: e.target.value,
                              billingFrequency:
                                e.target.value === 'METERED' ? 'MONTHLY' : row.billingFrequency
                            })
                          }
                        >
                          <option value="FIXED">{t('common.fixed')}</option>
                          <option value="METERED">{t('common.metered')}</option>
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label">{t('rooms.customChargeFreq')}</label>
                        <select
                          className="select"
                          value={row.billingFrequency}
                          disabled={row.calculationType === 'METERED'}
                          onChange={(e) =>
                            updateSelectedCharge(row.uid, { billingFrequency: e.target.value })
                          }
                        >
                          <option value="MONTHLY">{t('common.monthly')}</option>
                          {row.calculationType === 'FIXED' && (
                            <option value="ONE_TIME">{t('common.oneTime')}</option>
                          )}
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label">
                          {row.calculationType === 'METERED'
                            ? t('rooms.ratePerUnit')
                            : t('rooms.customChargeAmt')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="input"
                          value={row.amount}
                          onChange={(e) =>
                            updateSelectedCharge(row.uid, { amount: e.target.value })
                          }
                        />
                      </div>

                      <div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger-text)' }}
                          onClick={() => removeSelectedCharge(row.uid)}
                          title={t('rooms.removeCharge')}
                        >
                          <X size={15} /> {t('rooms.removeCharge')}
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <label className="checkbox-row" style={{ fontSize: '0.84rem' }}>
                        <input
                          type="checkbox"
                          checked={row.active}
                          onChange={(e) =>
                            updateSelectedCharge(row.uid, { active: e.target.checked })
                          }
                        />
                        <span>
                          {row.active ? t('rooms.applicable') : t('rooms.notApplicable')}
                        </span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Confirm Room Update Modal */}
      <ConfirmDialog
        open={Boolean(pendingPayload)}
        title={t('rooms.confirmUpdateTitle')}
        message={
          pendingPayload
            ? t('rooms.confirmUpdateMsg', {
                roomNo: pendingPayload.roomNo,
                rent: formatCurrency(pendingPayload.rent)
              })
            : ''
        }
        confirmLabel={t('common.save')}
        variant="primary"
        loading={saving}
        onCancel={() => setPendingPayload(null)}
        onConfirm={() => executeSave(pendingPayload)}
      />

      {/* Room Details Modal */}
      <Modal
        open={Boolean(detailRoom)}
        onClose={() => setDetailRoom(null)}
        title={detailRoom ? `Room ${detailRoom.roomNo}` : t('common.viewDetails')}
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailRoom(null)}>
            {t('common.close')}
          </button>
        }
      >
        {detailRoom && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="stat-icon">
                  <DoorClosed size={18} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    Room {detailRoom.roomNo}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    ID #{detailRoom.roomId}
                  </div>
                </div>
              </div>
              <StatusBadge status={detailRoom.status} />
            </div>

            <div className="form-grid">
              <div className="form-field">
                <span className="form-label">{t('rooms.monthlyRent')}</span>
                <div style={{ fontWeight: 600 }}>{formatCurrency(detailRoom.rent)}</div>
              </div>
              <div className="form-field">
                <span className="form-label">{t('rooms.rentEffectiveDate')}</span>
                <div style={{ fontWeight: 600 }}>{formatDate(detailRoom.rentEffectiveDate)}</div>
              </div>
              <div className="form-field">
                <span className="form-label">{t('rooms.currentTenant')}</span>
                <div style={{ fontWeight: 600 }}>
                  {detailRoom.currentTenantName || '—'}
                </div>
              </div>
              <div className="form-field">
                <span className="form-label">{t('rooms.createdDate')}</span>
                <div style={{ fontWeight: 600 }}>{formatDate(detailRoom.createdAt)}</div>
              </div>
              <div className="form-field full">
                <span className="form-label">{t('rooms.description')}</span>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {detailRoom.description || '—'}
                </div>
              </div>
              <div className="form-field full">
                <span className="form-label">{t('rooms.chargesConfigTitle')}</span>
                {(!detailRoom.charges || detailRoom.charges.length === 0) ? (
                  <div style={{ color: 'var(--text-muted)' }}>—</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {detailRoom.charges.map((c) => (
                      <span
                        key={c.configId}
                        className={`badge ${c.active ? 'badge-info' : 'badge-neutral'}`}
                      >
                        {c.chargeName}:{' '}
                        {c.calculationType === 'METERED'
                          ? `₹${c.perUnitCharge}/${t('common.perUnit')}`
                          : `${formatCurrency(c.fixedAmount)} (${c.billingFrequency})`}
                        {!c.active ? ` · ${t('rooms.notApplicable')}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Tenant / Rent This Room Modal */}
      <AssignTenantModal
        open={Boolean(assignRoomTarget)}
        room={assignRoomTarget}
        onClose={() => setAssignRoomTarget(null)}
        onSuccess={loadRooms}
      />

      {/* Delete / Archive Room Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('rooms.deleteTitle')}
        message={deleteTarget ? t('rooms.deleteConfirm', { roomNo: deleteTarget.roomNo }) : ''}
        confirmLabel={t('common.delete')}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
