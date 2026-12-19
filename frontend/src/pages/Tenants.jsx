import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DoorOpen,
  Edit2,
  Eye,
  Home,
  Plus,
  RefreshCw,
  Search,
  Trash2
} from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  assignRoomToTenant,
  createTenant,
  deleteTenant,
  getTenants,
  renewTenancy,
  updateTenant,
  vacateTenancy
} from '../services/tenantService';
import { getRooms } from '../services/roomService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { currentDateInput, formatCurrency, formatDate } from '../utils/formatters';

const PAGE_SIZE = 10;

const INITIAL_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  emergencyContact: '',
  idProofType: '',
  idProofNumber: '',
  status: 'ACTIVE',
  assignNow: true,
  roomId: '',
  moveInDate: currentDateInput(),
  durationMonths: '1',
  expiryDate: '',
  monthlyRent: '',
  generateInitialInvoice: true
};

function addMonthsToDate(dateStr, months) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + Number(months || 1));
  return d.toISOString().slice(0, 10);
}

export default function Tenants() {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expiryFilter, setExpiryFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Add / Edit Tenant Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Assign Room Modal (for unassigned existing tenants)
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignRoomId, setAssignRoomId] = useState('');
  const [assignStartDate, setAssignStartDate] = useState(currentDateInput());
  const [assignDuration, setAssignDuration] = useState('1');
  const [assignExpiry, setAssignExpiry] = useState(addMonthsToDate(currentDateInput(), 1));
  const [assignRent, setAssignRent] = useState('');
  const [assignGenBill, setAssignGenBill] = useState(true);
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Renew Tenancy Modal
  const [renewTarget, setRenewTarget] = useState(null);
  const [renewStart, setRenewStart] = useState(currentDateInput());
  const [renewDuration, setRenewDuration] = useState('1');
  const [renewExpiry, setRenewExpiry] = useState('');
  const [renewRent, setRenewRent] = useState('');
  const [renewGenBill, setRenewGenBill] = useState(true);
  const [renewError, setRenewError] = useState('');
  const [renewing, setRenewing] = useState(false);

  // Vacate & Delete Modals
  const [vacateTarget, setVacateTarget] = useState(null);
  const [vacateDate, setVacateDate] = useState(currentDateInput());
  const [vacating, setVacating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tenantList, roomList] = await Promise.all([getTenants(), getRooms()]);
      setTenants(Array.isArray(tenantList) ? tenantList : []);
      setRooms(Array.isArray(roomList) ? roomList : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableRooms = useMemo(
    () => rooms.filter((r) => r.status === 'AVAILABLE'),
    [rooms]
  );

  const selectedCreateRoom = useMemo(
    () => availableRooms.find((r) => String(r.roomId) === String(form.roomId)),
    [availableRooms, form.roomId]
  );

  const selectedAssignRoom = useMemo(
    () => availableRooms.find((r) => String(r.roomId) === String(assignRoomId)),
    [availableRooms, assignRoomId]
  );

  const openCreateModal = () => {
    const firstRoom = availableRooms[0];
    const today = currentDateInput();
    setEditingTenant(null);
    setForm({
      ...INITIAL_FORM,
      assignNow: availableRooms.length > 0,
      roomId: firstRoom ? String(firstRoom.roomId) : '',
      monthlyRent: firstRoom ? String(firstRoom.rent) : '',
      moveInDate: today,
      durationMonths: '1',
      expiryDate: addMonthsToDate(today, 1),
      generateInitialInvoice: true
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (tenant) => {
    setEditingTenant(tenant);
    setForm({
      ...INITIAL_FORM,
      name: tenant.name || '',
      phone: tenant.phone || '',
      email: tenant.email || '',
      address: tenant.address || '',
      emergencyContact: tenant.emergencyContact || '',
      idProofType: tenant.idProofType || '',
      idProofNumber: tenant.idProofNumber || '',
      status: tenant.status || 'ACTIVE',
      assignNow: false
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleCreateRoomChange = (roomId) => {
    const found = availableRooms.find((r) => String(r.roomId) === String(roomId));
    setForm((prev) => ({
      ...prev,
      roomId,
      monthlyRent: found ? String(found.rent) : prev.monthlyRent
    }));
  };

  const handleCreateMoveInOrDuration = (moveIn, duration) => {
    setForm((prev) => ({
      ...prev,
      moveInDate: moveIn,
      durationMonths: duration,
      expiryDate: addMonthsToDate(moveIn, duration)
    }));
  };

  const openAssignModal = (tenant) => {
    const firstAvailable = availableRooms[0];
    const today = currentDateInput();
    setAssignTarget(tenant);
    setAssignRoomId(firstAvailable ? String(firstAvailable.roomId) : '');
    setAssignRent(firstAvailable ? String(firstAvailable.rent) : '');
    setAssignStartDate(today);
    setAssignDuration('1');
    setAssignExpiry(addMonthsToDate(today, 1));
    setAssignGenBill(true);
    setAssignError('');
  };

  const openRenewModal = (tenant) => {
    const start = tenant.expiryDate && tenant.expiryDate >= currentDateInput()
      ? tenant.expiryDate
      : currentDateInput();
    const dur = String(tenant.durationMonths || 1);
    setRenewTarget(tenant);
    setRenewStart(start);
    setRenewDuration(dur);
    setRenewExpiry(addMonthsToDate(start, dur));
    setRenewRent(tenant.currentRent ? String(tenant.currentRent) : '');
    setRenewGenBill(true);
    setRenewError('');
  };

  const handleSaveTenant = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.name.trim()) {
      setFormError('Tenant full name is required.');
      return;
    }
    if (!form.phone.trim()) {
      setFormError('Phone number is required.');
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError(t('auth.errEmail'));
      return;
    }

    if (!editingTenant && form.assignNow) {
      if (!form.roomId) {
        setFormError('Please select an available room or uncheck room assignment.');
        return;
      }
      const parsedRent = Number(form.monthlyRent);
      if (form.monthlyRent && (Number.isNaN(parsedRent) || parsedRent <= 0)) {
        setFormError('Monthly rent must be greater than zero.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        emergencyContact: form.emergencyContact.trim() || null,
        idProofType: form.idProofType.trim() || null,
        idProofNumber: form.idProofNumber.trim() || null,
        status: editingTenant ? form.status : 'ACTIVE'
      };

      if (!editingTenant && form.assignNow && form.roomId) {
        payload.roomId = Number(form.roomId);
        payload.moveInDate = form.moveInDate || currentDateInput();
        payload.durationMonths = Number(form.durationMonths || 1);
        payload.expiryDate = form.expiryDate || null;
        payload.monthlyRent = form.monthlyRent ? Number(form.monthlyRent) : null;
        payload.generateInitialInvoice = form.generateInitialInvoice;
      }

      if (editingTenant) {
        await updateTenant(editingTenant.tenantId, payload);
        showToast(t('tenants.tenantUpdated', { name: payload.name }), 'success');
      } else {
        await createTenant(payload);
        showToast(t('tenants.tenantCreated', { name: payload.name }), 'success');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAssignRoom = async (e) => {
    e.preventDefault();
    setAssignError('');

    if (!assignRoomId) {
      setAssignError('Please select an available room.');
      return;
    }
    const parsedRent = Number(assignRent);
    if (assignRent && (Number.isNaN(parsedRent) || parsedRent <= 0)) {
      setAssignError('Monthly rent must be greater than zero.');
      return;
    }

    setAssigning(true);
    try {
      await assignRoomToTenant({
        roomId: Number(assignRoomId),
        tenantId: assignTarget.tenantId,
        startDate: assignStartDate || currentDateInput(),
        durationMonths: Number(assignDuration || 1),
        expiryDate: assignExpiry || null,
        monthlyRent: assignRent ? parsedRent : null,
        generateInitialInvoice: assignGenBill
      });
      showToast(t('tenants.roomAssigned', { name: assignTarget.name }), 'success');
      setAssignTarget(null);
      await loadData();
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleRenew = async (e) => {
    e.preventDefault();
    if (!renewTarget?.activeTenancyId) return;
    setRenewError('');
    setRenewing(true);
    try {
      await renewTenancy(renewTarget.activeTenancyId, {
        startDate: renewStart || currentDateInput(),
        durationMonths: Number(renewDuration || 1),
        expiryDate: renewExpiry || null,
        monthlyRent: renewRent ? Number(renewRent) : null,
        generateInitialInvoice: renewGenBill
      });
      showToast(t('tenants.renewedSuccess', { name: renewTarget.name }), 'success');
      setRenewTarget(null);
      await loadData();
    } catch (err) {
      setRenewError(err.message);
    } finally {
      setRenewing(false);
    }
  };

  const handleVacate = async () => {
    if (!vacateTarget?.activeTenancyId) return;
    setVacating(true);
    try {
      await vacateTenancy(vacateTarget.activeTenancyId, {
        endDate: vacateDate || currentDateInput()
      });
      showToast(
        t('tenants.vacatedSuccess', { name: vacateTarget.name, roomNo: vacateTarget.currentRoomNo }),
        'success'
      );
      setVacateTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVacating(false);
    }
  };

  const handleConfirmDeleteTenant = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteTenant(deleteTarget.tenantId);
      showToast(res?.message || 'Tenant deleted safely. Room and financial history preserved.', 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((tItem) => {
      const matchesSearch =
        !q ||
        String(tItem.name || '').toLowerCase().includes(q) ||
        String(tItem.phone || '').toLowerCase().includes(q) ||
        String(tItem.currentRoomNo || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || tItem.status === statusFilter;
      const matchesExpiry =
        expiryFilter === 'ALL' || tItem.expiryStatus === expiryFilter;
      return matchesSearch && matchesStatus && matchesExpiry;
    });
  }, [tenants, search, statusFilter, expiryFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, expiryFilter]);

  const columns = [
    {
      key: 'name',
      label: t('dashboard.colTenant'),
      render: (row) => (
        <div>
          <div style={{ fontWeight: 700 }}>{row.name}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{row.phone}</div>
        </div>
      )
    },
    {
      key: 'currentRoomNo',
      label: t('dashboard.colRoom'),
      render: (row) =>
        row.currentRoomNo ? (
          <span className="badge badge-info">
            {row.currentRoomNo} · {formatCurrency(row.currentRent)}
          </span>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>{t('status.UNASSIGNED')}</span>
        )
    },
    {
      key: 'dueRent',
      label: t('dashboard.colDueRent'),
      render: (row) => (
        <span style={{ fontWeight: 600, color: Number(row.dueRent) > 0 ? 'var(--warning-text)' : 'var(--success-text)' }}>
          {formatCurrency(row.dueRent)}
        </span>
      )
    },
    {
      key: 'totalDue',
      label: t('dashboard.colTotalDue'),
      render: (row) => (
        <span style={{ fontWeight: 700, color: Number(row.totalDue) > 0 ? 'var(--danger-text)' : 'var(--success-text)' }}>
          {formatCurrency(row.totalDue)}
        </span>
      )
    },
    {
      key: 'expiryDate',
      label: t('dashboard.colExpiry'),
      render: (row) =>
        row.expiryDate ? (
          <div>
            <div>{formatDate(row.expiryDate)}</div>
            {row.expiryStatus && <StatusBadge status={row.expiryStatus} />}
          </div>
        ) : (
          '—'
        )
    },
    {
      key: 'actions',
      label: t('common.actions'),
      render: (row) => (
        <div className="table-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => navigate(`/tenants/${row.tenantId}`)}
            title={t('tenants.profileBtn')}
          >
            <Eye size={14} /> {t('common.viewDetails')}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => openEditModal(row)}
            title={t('common.edit')}
          >
            <Edit2 size={15} />
          </button>
          {!row.activeTenancyId && row.status === 'ACTIVE' && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openAssignModal(row)}
            >
              <Home size={14} /> {t('tenants.assignBtn')}
            </button>
          )}
          {row.activeTenancyId && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openRenewModal(row)}
                title={t('tenants.renewBtn')}
              >
                <RefreshCw size={14} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ color: 'var(--danger-text)' }}
                onClick={() => {
                  setVacateDate(currentDateInput());
                  setVacateTarget(row);
                }}
                title={t('tenants.vacateBtn')}
              >
                <DoorOpen size={14} />
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'var(--danger-text)' }}
            onClick={() => setDeleteTarget(row)}
            title="Delete Tenant (keeps Room intact)"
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
          <h2 className="page-title">{t('tenants.title')}</h2>
          <p className="page-subtitle">{t('tenants.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={openCreateModal}>
            <Plus size={18} />
            {t('tenants.addTenant')}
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
                placeholder={t('dashboard.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="select filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">{t('common.allStatuses')}</option>
              <option value="ACTIVE">{t('status.ACTIVE')}</option>
              <option value="INACTIVE">{t('status.INACTIVE')}</option>
            </select>
            <select
              className="select filter-select"
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value)}
            >
              <option value="ALL">{t('tenants.filterExpiry')}</option>
              <option value="ACTIVE">{t('status.ACTIVE')}</option>
              <option value="EXPIRING_SOON">{t('status.EXPIRING_SOON')}</option>
              <option value="EXPIRED">{t('status.EXPIRED')}</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey="tenantId"
          loading={loading}
          onRowClick={(row) => navigate(`/tenants/${row.tenantId}`)}
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          onPageChange={setPage}
          emptyTitle={t('dashboard.emptyTenants')}
          emptyDescription={t('dashboard.emptyTenantsHint')}
          emptyAction={
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={16} /> {t('tenants.addTenant')}
            </button>
          }
        />
      </div>

      {/* Add / Edit Tenant Modal (with direct Room Assignment!) */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingTenant ? t('tenants.editTenant') : t('tenants.addTenant')}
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
            <button type="submit" form="tenant-form" className="btn btn-primary btn-lg" disabled={saving}>
              {saving ? t('common.processing') : t('common.save')}
            </button>
          </>
        }
      >
        <form id="tenant-form" className="form-grid" onSubmit={handleSaveTenant} noValidate>
          {formError && <div className="alert alert-error form-field full">{formError}</div>}

          <div className="form-field">
            <label className="form-label" htmlFor="t-name">{t('tenants.fullName')} *</label>
            <input
              id="t-name"
              type="text"
              className="input"
              maxLength={150}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="t-phone">{t('tenants.phone')} *</label>
            <input
              id="t-phone"
              type="text"
              className="input"
              maxLength={30}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="t-email">{t('tenants.email')}</label>
            <input
              id="t-email"
              type="email"
              className="input"
              maxLength={150}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="t-emergency">{t('tenants.emergencyContact')}</label>
            <input
              id="t-emergency"
              type="text"
              className="input"
              maxLength={150}
              value={form.emergencyContact}
              onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="t-id-type">{t('tenants.idType')}</label>
            <select
              id="t-id-type"
              className="select"
              value={form.idProofType}
              onChange={(e) => setForm({ ...form, idProofType: e.target.value })}
            >
              <option value="">—</option>
              <option value="Aadhaar">Aadhaar</option>
              <option value="PAN">PAN</option>
              <option value="Passport">Passport</option>
              <option value="Driving License">Driving License</option>
              <option value="Voter ID">Voter ID</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="t-id-num">{t('tenants.idNumber')}</label>
            <input
              id="t-id-num"
              type="text"
              className="input"
              maxLength={100}
              value={form.idProofNumber}
              onChange={(e) => setForm({ ...form, idProofNumber: e.target.value })}
            />
          </div>

          <div className="form-field full">
            <label className="form-label" htmlFor="t-address">{t('tenants.address')}</label>
            <textarea
              id="t-address"
              className="textarea"
              rows={2}
              maxLength={500}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          {editingTenant && (
            <div className="form-field full">
              <label className="form-label" htmlFor="t-status">{t('common.status')}</label>
              <select
                id="t-status"
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="ACTIVE">{t('status.ACTIVE')}</option>
                <option value="INACTIVE">{t('status.INACTIVE')}</option>
              </select>
            </div>
          )}

          {/* Direct Room Assignment Section inside Add Tenant */}
          {!editingTenant && (
            <div
              className="form-field full"
              style={{
                marginTop: 6,
                padding: 16,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
                background: 'var(--bg-subtle)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  {t('tenants.roomAssignmentSection')}
                </span>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.assignNow}
                    disabled={availableRooms.length === 0}
                    onChange={(e) => setForm({ ...form, assignNow: e.target.checked })}
                  />
                  <span>{t('tenants.assignRoomNow')}</span>
                </label>
              </div>

              {availableRooms.length === 0 ? (
                <div className="alert alert-info">{t('tenants.noAvailableRooms')}</div>
              ) : form.assignNow ? (
                <div className="form-grid">
                  <div className="form-field full">
                    <label className="form-label" htmlFor="t-assign-room">{t('tenants.selectRoom')} *</label>
                    <select
                      id="t-assign-room"
                      className="select"
                      value={form.roomId}
                      onChange={(e) => handleCreateRoomChange(e.target.value)}
                    >
                      {availableRooms.map((r) => (
                        <option key={r.roomId} value={r.roomId}>
                          Room {r.roomNo} — {formatCurrency(r.rent)} ({t('status.AVAILABLE')})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="t-movein">{t('tenants.moveInDate')} *</label>
                    <input
                      id="t-movein"
                      type="date"
                      className="input"
                      value={form.moveInDate}
                      onChange={(e) => handleCreateMoveInOrDuration(e.target.value, form.durationMonths)}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="t-dur">{t('tenants.durationMonths')}</label>
                    <select
                      id="t-dur"
                      className="select"
                      value={form.durationMonths}
                      onChange={(e) => handleCreateMoveInOrDuration(form.moveInDate, e.target.value)}
                    >
                      <option value="1">1</option>
                      <option value="3">3</option>
                      <option value="6">6</option>
                      <option value="11">11</option>
                      <option value="12">12</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="t-expiry">{t('tenants.expiryDate')}</label>
                    <input
                      id="t-expiry"
                      type="date"
                      className="input"
                      value={form.expiryDate}
                      onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="t-rent">{t('tenants.agreedRent')} *</label>
                    <input
                      id="t-rent"
                      type="number"
                      min="0.01"
                      step="0.01"
                      className="input"
                      value={form.monthlyRent}
                      onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                      required
                    />
                  </div>

                  {selectedCreateRoom && (
                    <div className="form-field full">
                      <span className="form-label">{t('tenants.applicableChargesPreview')}</span>
                      {(!selectedCreateRoom.charges ||
                        selectedCreateRoom.charges.filter((c) => c.active).length === 0) ? (
                        <span className="form-hint">{t('tenants.noRoomCharges')}</span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                          {selectedCreateRoom.charges.filter((c) => c.active).map((c) => (
                            <span key={c.configId} className="badge badge-info">
                              {c.chargeName}:{' '}
                              {c.calculationType === 'METERED'
                                ? `₹${c.perUnitCharge}/${t('common.perUnit')}`
                                : `${formatCurrency(c.fixedAmount)} (${c.billingFrequency})`}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="form-field full">
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={form.generateInitialInvoice}
                        onChange={(e) => setForm({ ...form, generateInitialInvoice: e.target.checked })}
                      />
                      <span>{t('tenants.generateFirstBill')}</span>
                    </label>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </form>
      </Modal>

      {/* Assign Room Modal for Unassigned Tenants */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => !assigning && setAssignTarget(null)}
        title={assignTarget ? `${t('tenants.assignBtn')} — ${assignTarget.name}` : t('tenants.assignBtn')}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAssignTarget(null)}
              disabled={assigning}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              form="assign-room-form"
              className="btn btn-primary"
              disabled={assigning || availableRooms.length === 0}
            >
              {assigning ? t('common.processing') : t('tenants.assignBtn')}
            </button>
          </>
        }
      >
        <form id="assign-room-form" className="form-grid" onSubmit={handleAssignRoom} noValidate>
          {assignError && <div className="alert alert-error form-field full">{assignError}</div>}

          {availableRooms.length === 0 ? (
            <div className="alert alert-info form-field full">{t('tenants.noAvailableRooms')}</div>
          ) : (
            <>
              <div className="form-field full">
                <label className="form-label">{t('tenants.selectRoom')} *</label>
                <select
                  className="select"
                  value={assignRoomId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setAssignRoomId(id);
                    const f = availableRooms.find((r) => String(r.roomId) === String(id));
                    if (f) setAssignRent(String(f.rent));
                  }}
                >
                  {availableRooms.map((r) => (
                    <option key={r.roomId} value={r.roomId}>
                      Room {r.roomNo} — {formatCurrency(r.rent)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">{t('tenants.moveInDate')} *</label>
                <input
                  type="date"
                  className="input"
                  value={assignStartDate}
                  onChange={(e) => {
                    setAssignStartDate(e.target.value);
                    setAssignExpiry(addMonthsToDate(e.target.value, assignDuration));
                  }}
                />
              </div>
              <div className="form-field">
                <label className="form-label">{t('tenants.durationMonths')}</label>
                <select
                  className="select"
                  value={assignDuration}
                  onChange={(e) => {
                    setAssignDuration(e.target.value);
                    setAssignExpiry(addMonthsToDate(assignStartDate, e.target.value));
                  }}
                >
                  <option value="1">1</option>
                  <option value="3">3</option>
                  <option value="6">6</option>
                  <option value="11">11</option>
                  <option value="12">12</option>
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">{t('tenants.expiryDate')}</label>
                <input
                  type="date"
                  className="input"
                  value={assignExpiry}
                  onChange={(e) => setAssignExpiry(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label">{t('tenants.agreedRent')} *</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="input"
                  value={assignRent}
                  onChange={(e) => setAssignRent(e.target.value)}
                  required
                />
              </div>
              {selectedAssignRoom?.charges?.filter((c) => c.active).length > 0 && (
                <div className="form-field full">
                  <span className="form-label">{t('tenants.applicableChargesPreview')}</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {selectedAssignRoom.charges.filter((c) => c.active).map((c) => (
                      <span key={c.configId} className="badge badge-info">
                        {c.chargeName}: {c.calculationType === 'METERED' ? `₹${c.perUnitCharge}/u` : formatCurrency(c.fixedAmount)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="form-field full">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={assignGenBill}
                    onChange={(e) => setAssignGenBill(e.target.checked)}
                  />
                  <span>{t('tenants.generateFirstBill')}</span>
                </label>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Renew Tenancy Modal */}
      <Modal
        open={Boolean(renewTarget)}
        onClose={() => !renewing && setRenewTarget(null)}
        title={renewTarget ? `${t('tenants.renewTitle')} — ${renewTarget.name}` : t('tenants.renewTitle')}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRenewTarget(null)} disabled={renewing}>
              {t('common.cancel')}
            </button>
            <button type="submit" form="renew-form" className="btn btn-primary" disabled={renewing}>
              {renewing ? t('common.processing') : t('tenants.confirmRenew')}
            </button>
          </>
        }
      >
        <form id="renew-form" className="form-grid" onSubmit={handleRenew}>
          {renewError && <div className="alert alert-error form-field full">{renewError}</div>}
          <div className="alert alert-info form-field full">{t('tenants.renewHint')}</div>

          <div className="form-field">
            <label className="form-label">{t('tenants.moveInDate')}</label>
            <input
              type="date"
              className="input"
              value={renewStart}
              onChange={(e) => {
                setRenewStart(e.target.value);
                setRenewExpiry(addMonthsToDate(e.target.value, renewDuration));
              }}
            />
          </div>
          <div className="form-field">
            <label className="form-label">{t('tenants.durationMonths')}</label>
            <select
              className="select"
              value={renewDuration}
              onChange={(e) => {
                setRenewDuration(e.target.value);
                setRenewExpiry(addMonthsToDate(renewStart, e.target.value));
              }}
            >
              <option value="1">1</option>
              <option value="3">3</option>
              <option value="6">6</option>
              <option value="11">11</option>
              <option value="12">12</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">{t('tenants.expiryDate')}</label>
            <input
              type="date"
              className="input"
              value={renewExpiry}
              onChange={(e) => setRenewExpiry(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="form-label">{t('tenants.agreedRent')}</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="input"
              value={renewRent}
              onChange={(e) => setRenewRent(e.target.value)}
            />
          </div>
          <div className="form-field full">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={renewGenBill}
                onChange={(e) => setRenewGenBill(e.target.checked)}
              />
              <span>{t('tenants.generateFirstBill')}</span>
            </label>
          </div>
        </form>
      </Modal>

      {/* Vacate Modal */}
      <Modal
        open={Boolean(vacateTarget)}
        onClose={() => !vacating && setVacateTarget(null)}
        title={t('tenants.vacateTitle')}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setVacateTarget(null)} disabled={vacating}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger" onClick={handleVacate} disabled={vacating}>
              {vacating ? t('common.processing') : t('tenants.confirmVacate')}
            </button>
          </>
        }
      >
        {vacateTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
              {t('tenants.vacateConfirm', {
                name: vacateTarget.name,
                roomNo: vacateTarget.currentRoomNo
              })}
            </p>
            <div className="form-field">
              <label className="form-label" htmlFor="vacate-date">{t('tenants.moveOutDate')}</label>
              <input
                id="vacate-date"
                type="date"
                className="input"
                value={vacateDate}
                onChange={(e) => setVacateDate(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>
      {/* Safe Delete Tenant Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Tenant Safely"
        message={
          deleteTarget
            ? `Delete tenant "${deleteTarget.name}"? Their personal data & Aadhaar document will be removed/anonymized and any active tenancy ended. ${
                deleteTarget.currentRoomNo
                  ? `Room ${deleteTarget.currentRoomNo} will become AVAILABLE again — the room, its configuration, and all historical payment records will NEVER be deleted.`
                  : 'All historical payment records will be preserved.'
              }`
            : ''
        }
        confirmLabel="Delete Tenant"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteTenant}
      />
    </div>
  );
}
