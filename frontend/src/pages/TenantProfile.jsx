import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  DoorClosed,
  DoorOpen,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  History,
  IndianRupee,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  UserCheck
} from 'lucide-react';
import Loader from '../components/common/Loader';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EditRoomModal from '../components/rooms/EditRoomModal';
import {
  ReceiveAdditionalChargeModal,
  ReceiveChargeSummaryModal,
  ReceiveRentModal,
  ReceiveTotalPaymentModal
} from '../components/payments/PaymentModals';
import {
  addTenantCharge,
  deleteTenant,
  fetchTenantAadhaarDocument,
  getTenantProfile,
  renewTenancy,
  revealTenantAadhaar,
  updateTenant,
  uploadTenantAadhaarDocument,
  vacateTenancy
} from '../services/tenantService';
import { getChargeTypes } from '../services/utilityService';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  currentDateInput,
  currentMonthInput,
  formatCurrency,
  formatDate,
  formatMonthYear
} from '../utils/formatters';

function addMonthsToDate(dateStr, months) {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1 + Number(months || 1), parts[2]);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function TenantProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [profile, setProfile] = useState(null);
  const [chargeTypes, setChargeTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Aadhaar reveal & document preview
  const [revealedAadhaar, setRevealedAadhaar] = useState(null);
  const [revealing, setRevealing] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Payment modals
  const [totalPayModalOpen, setTotalPayModalOpen] = useState(false);
  const [chargeSummaryTarget, setChargeSummaryTarget] = useState(null);
  const [rentModalOpen, setRentModalOpen] = useState(false);
  const [rentTargetRow, setRentTargetRow] = useState(null);
  const [itemTarget, setItemTarget] = useState(null);

  // Edit Tenant & Edit Room modals
  const [editTenantOpen, setEditTenantOpen] = useState(false);
  const [editRoomOpen, setEditRoomOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    emergencyContact: '',
    idProofType: 'Aadhaar',
    idProofNumber: '',
    status: 'ACTIVE'
  });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Add Ad-hoc Charge modal
  const [addChargeOpen, setAddChargeOpen] = useState(false);
  const [chargeTypeId, setChargeTypeId] = useState('');
  const [chargeMonth, setChargeMonth] = useState(currentMonthInput());
  const [chargeAmount, setChargeAmount] = useState('');
  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeError, setChargeError] = useState('');
  const [savingCharge, setSavingCharge] = useState(false);

  // Renew, Vacate, Delete Tenant
  const [renewOpen, setRenewOpen] = useState(false);
  const [renewStart, setRenewStart] = useState(currentDateInput());
  const [renewDuration, setRenewDuration] = useState('1');
  const [renewExpiry, setRenewExpiry] = useState('');
  const [renewRent, setRenewRent] = useState('');
  const [renewing, setRenewing] = useState(false);

  const [vacateOpen, setVacateOpen] = useState(false);
  const [vacateDate, setVacateDate] = useState(currentDateInput());
  const [vacating, setVacating] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // History tab toggle
  const [historyTab, setHistoryTab] = useState('bills'); // bills | payments | tenancies

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, ctList] = await Promise.all([
        getTenantProfile(id),
        getChargeTypes()
      ]);
      setProfile(data);
      const nonRent = (Array.isArray(ctList) ? ctList : []).filter((c) => c.chargeName !== 'RENT');
      setChargeTypes(nonRent);
      if (nonRent.length > 0 && !chargeTypeId) {
        setChargeTypeId(String(nonRent[0].chargeTypeId));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, chargeTypeId]);

  useEffect(() => {
    setRevealedAadhaar(null);
    loadProfile();
  }, [loadProfile]);

  const dueItems = useMemo(() => {
    if (!profile?.allBillItems) return [];
    return profile.allBillItems.filter((item) => Number(item.dueAmount) > 0);
  }, [profile]);

  const handleToggleRevealAadhaar = async () => {
    if (revealedAadhaar !== null) {
      setRevealedAadhaar(null);
      return;
    }
    setRevealing(true);
    try {
      const data = await revealTenantAadhaar(profile.tenantId);
      setRevealedAadhaar(data?.idProofNumber || 'Not provided');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRevealing(false);
    }
  };

  const handleUploadAadhaar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      await uploadTenantAadhaarDocument(profile.tenantId, file);
      showToast('Aadhaar document uploaded securely.', 'success');
      await loadProfile();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleViewAadhaarDoc = async () => {
    try {
      const { blob } = await fetchTenantAadhaarDocument(profile.tenantId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openEditTenant = () => {
    if (!profile) return;
    setEditForm({
      name: profile.name || '',
      phone: profile.phone || '',
      email: profile.email || '',
      address: profile.address || '',
      emergencyContact: profile.emergencyContact || '',
      idProofType: profile.idProofType || 'Aadhaar',
      idProofNumber: profile.idProofNumber || '',
      status: profile.status || 'ACTIVE'
    });
    setEditError('');
    setEditTenantOpen(true);
  };

  const handleSaveEditTenant = async (e) => {
    e.preventDefault();
    setEditError('');
    if (!editForm.name.trim() || !editForm.phone.trim()) {
      setEditError('Tenant name and mobile number are required.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateTenant(profile.tenantId, {
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
        email: editForm.email.trim() || null,
        address: editForm.address.trim() || null,
        emergencyContact: editForm.emergencyContact.trim() || null,
        idProofType: editForm.idProofType || 'Aadhaar',
        idProofNumber: editForm.idProofNumber.trim() || null,
        status: editForm.status
      });
      showToast('Tenant details updated.', 'success');
      setEditTenantOpen(false);
      setRevealedAadhaar(null);
      await loadProfile();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddCharge = async (e) => {
    e.preventDefault();
    setChargeError('');
    const amt = Number(chargeAmount);
    if (!amt || Number.isNaN(amt) || amt <= 0) {
      setChargeError(t('paymentModal.errInvalidAmount'));
      return;
    }
    setSavingCharge(true);
    try {
      await addTenantCharge(profile.tenantId, {
        chargeTypeId: Number(chargeTypeId),
        billingMonth: chargeMonth,
        amount: amt,
        description: chargeDesc.trim() || null
      });
      showToast('Additional charge added to bill.', 'success');
      setAddChargeOpen(false);
      setChargeAmount('');
      setChargeDesc('');
      await loadProfile();
    } catch (err) {
      setChargeError(err.message);
    } finally {
      setSavingCharge(false);
    }
  };

  const handleOpenRenew = () => {
    const start = profile.expiryDate && profile.expiryDate >= currentDateInput()
      ? profile.expiryDate
      : currentDateInput();
    const dur = String(profile.durationMonths || 1);
    setRenewStart(start);
    setRenewDuration(dur);
    setRenewExpiry(addMonthsToDate(start, dur));
    setRenewRent(profile.monthlyRent ? String(profile.monthlyRent) : '');
    setRenewOpen(true);
  };

  const handleRenewSubmit = async (e) => {
    e.preventDefault();
    if (!profile?.activeTenancyId) return;
    setRenewing(true);
    try {
      await renewTenancy(profile.activeTenancyId, {
        startDate: renewStart || currentDateInput(),
        durationMonths: Number(renewDuration || 1),
        expiryDate: renewExpiry || null,
        monthlyRent: renewRent ? Number(renewRent) : null,
        generateInitialInvoice: true
      });
      showToast(`Subscription renewed for ${profile.name}. Previous history preserved.`, 'success');
      setRenewOpen(false);
      await loadProfile();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRenewing(false);
    }
  };

  const handleVacateSubmit = async () => {
    if (!profile?.activeTenancyId) return;
    setVacating(true);
    try {
      await vacateTenancy(profile.activeTenancyId, {
        endDate: vacateDate || currentDateInput()
      });
      showToast(`${profile.name} vacated Room ${profile.roomNo}. Room is now AVAILABLE.`, 'success');
      setVacateOpen(false);
      await loadProfile();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVacating(false);
    }
  };

  const handleDeleteTenant = async () => {
    setDeleting(true);
    try {
      const res = await deleteTenant(profile.tenantId);
      showToast(res?.message || 'Tenant deleted safely. Room and financial history preserved.', 'success');
      setDeleteOpen(false);
      navigate('/dashboard');
    } catch (err) {
      showToast(err.message, 'error');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <Loader rows={8} />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Link to="/dashboard" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <div className="alert alert-error">{error || 'Tenant not found'}</div>
      </div>
    );
  }

  const isDeletedTenant = profile.status === 'DELETED';
  const rentDiffers =
    profile.activeTenancyId &&
    profile.roomDefaultRent !== null &&
    profile.monthlyRent !== null &&
    Number(profile.roomDefaultRent) !== Number(profile.monthlyRent);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Top Bar */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/dashboard" className="btn btn-secondary">
            <ArrowLeft size={16} /> Back to Dashboard
          </Link>
          <div>
            <h2 className="page-title">
              {profile.name} {profile.roomNo ? `— Room ${profile.roomNo}` : ''}
            </h2>
            <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
              <StatusBadge status={profile.status} />
              {profile.expiryStatus && <StatusBadge status={profile.expiryStatus} />}
            </div>
          </div>
        </div>

        <div className="page-actions">
          {profile.activeTenancyId && !isDeletedTenant && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setChargeAmount('');
                setChargeDesc('');
                setChargeError('');
                setAddChargeOpen(true);
              }}
            >
              <Plus size={16} /> Add Charge
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={dueItems.length === 0}
            onClick={() => setTotalPayModalOpen(true)}
          >
            <CheckCircle2 size={18} /> Receive Grand Total Payment
          </button>
        </div>
      </div>

      {/* SECTION A & SECTION B — TENANT DETAILS + ROOM DETAILS (Master Req Section 6) */}
      <div className="grid-2">
        {/* Section A: Tenant Details */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3 className="card-title">
              <UserCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Section A: Tenant Details
            </h3>
            {!isDeletedTenant && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={openEditTenant}>
                  <Edit2 size={14} /> Edit Tenant Details
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--danger-text)' }}
                  onClick={() => setDeleteOpen(true)}
                  title="Delete Tenant safely (keeps room)"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            )}
          </div>
          <div className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <span className="form-label">Tenant Name</span>
                <div style={{ fontWeight: 700 }}>{profile.name}</div>
              </div>
              <div className="form-field">
                <span className="form-label">Mobile Number</span>
                <div style={{ fontWeight: 600 }}>{profile.phone}</div>
              </div>
              <div className="form-field full">
                <span className="form-label">Aadhaar Card Details</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontFamily: 'monospace', fontSize: '0.95rem' }}>
                    {revealedAadhaar !== null
                      ? revealedAadhaar
                      : profile.idProofNumber || 'Not provided'}
                  </strong>
                  {!isDeletedTenant && profile.idProofNumber && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleToggleRevealAadhaar}
                      disabled={revealing}
                    >
                      {revealedAadhaar !== null ? <EyeOff size={14} /> : <Eye size={14} />}
                      {revealedAadhaar !== null ? 'Hide' : 'Reveal'}
                    </button>
                  )}
                  {!isDeletedTenant && profile.hasAadhaarDocument && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleViewAadhaarDoc}>
                      <FileText size={14} /> View Document
                    </button>
                  )}
                  {!isDeletedTenant && (
                    <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> {uploadingDoc ? 'Uploading...' : profile.hasAadhaarDocument ? 'Replace Doc' : 'Upload Doc'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        style={{ display: 'none' }}
                        onChange={handleUploadAadhaar}
                        disabled={uploadingDoc}
                      />
                    </label>
                  )}
                </div>
              </div>
              <div className="form-field">
                <span className="form-label">Permanent Address</span>
                <div>{profile.address || '—'}</div>
              </div>
              <div className="form-field">
                <span className="form-label">Emergency Contact Number</span>
                <div>{profile.emergencyContact || '—'}</div>
              </div>
              <div className="form-field">
                <span className="form-label">Subscription Start Date</span>
                <div style={{ fontWeight: 600 }}>{formatDate(profile.moveInDate)}</div>
              </div>
              <div className="form-field">
                <span className="form-label">Subscription End / Expiry Date</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <strong>{formatDate(profile.expiryDate)}</strong>
                  {profile.expiryStatus && <StatusBadge status={profile.expiryStatus} />}
                </div>
              </div>
              <div className="form-field">
                <span className="form-label">Subscription Status</span>
                <div>{profile.expiryStatus ? <StatusBadge status={profile.expiryStatus} /> : <span className="badge badge-neutral">Unassigned</span>}</div>
              </div>
                <div className="form-field">
                <span className="form-label">Agreed Monthly Rent (Tenancy)</span>
                <div style={{ fontWeight: 700, color: 'var(--primary-text)' }}>
                  {profile.monthlyRent ? formatCurrency(profile.monthlyRent) : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section B: Room Details */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3 className="card-title">
              <DoorClosed size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Section B: Room Details
            </h3>
            {profile.activeTenancyId && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditRoomOpen(true)}>
                  <Edit2 size={14} /> Edit Room Details
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleOpenRenew}>
                  <RefreshCw size={14} /> Renew
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ color: 'var(--danger-text)' }}
                  onClick={() => { setVacateDate(currentDateInput()); setVacateOpen(true); }}
                >
                  <DoorOpen size={14} /> Vacate
                </button>
              </div>
            )}
          </div>
          <div className="card-body">
            {!profile.activeTenancyId ? (
              <div style={{ color: 'var(--text-muted)', padding: '12px 0' }}>
                This tenant is not currently assigned to an active room.
              </div>
            ) : (
              <div className="form-grid">
                <div className="form-field">
                  <span className="form-label">Room Number</span>
                  <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>Room {profile.roomNo}</div>
                </div>
                <div className="form-field">
                  <span className="form-label">Room Status</span>
                  <div><StatusBadge status={profile.roomStatus} /></div>
                </div>
                <div className="form-field">
                  <span className="form-label">Room Default Monthly Rent</span>
                  <div style={{ fontWeight: 700 }}>{formatCurrency(profile.roomDefaultRent)}</div>
                  {rentDiffers && (
                    <span className="form-hint">
                      Different from tenant&apos;s agreed rent ({formatCurrency(profile.monthlyRent)}).
                    </span>
                  )}
                </div>
                <div className="form-field">
                  <span className="form-label">Tenant Agreed Rent</span>
                  <div style={{ fontWeight: 700, color: 'var(--primary-text)' }}>
                    {formatCurrency(profile.monthlyRent)}
                  </div>
                </div>
                <div className="form-field full">
                  <span className="form-label">Room Description</span>
                  <div>{profile.roomDescription || '—'}</div>
                </div>
                <div className="form-field full">
                  <span className="form-label">Additional Charges Configuration</span>
                  {!profile.allRoomCharges || profile.allRoomCharges.length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                      No additional charges configured for this room.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                      {profile.allRoomCharges.map((c) => (
                        <span
                          key={c.configId}
                          className={`badge ${c.active ? 'badge-info' : 'badge-neutral'}`}
                        >
                          {c.chargeName}:{' '}
                          {c.calculationType === 'METERED'
                            ? `₹${c.perUnitCharge}/unit`
                            : `${formatCurrency(c.fixedAmount)} (${c.billingFrequency})`}
                          {!c.active ? ' · Disabled' : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 7 & 8 — CHARGE AND PAYMENT TABLE + GRAND TOTAL */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 className="card-title">Charge &amp; Payment Summary</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Includes all unpaid previous months and current month rent. Click Receive Payment to record full or partial payments.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={dueItems.length === 0}
            onClick={() => setTotalPayModalOpen(true)}
          >
            <CheckCircle2 size={18} /> Receive Grand Total Payment
          </button>
        </div>

        {/* Desktop Table */}
        <div className="data-table-desktop">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Type of Charge</th>
                  <th style={{ textAlign: 'right' }}>Total Amount</th>
                  <th style={{ textAlign: 'right' }}>Due Amount</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {(!profile.chargeSummaries || profile.chargeSummaries.length === 0) ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                      No charges or bills recorded yet.
                    </td>
                  </tr>
                ) : (
                  profile.chargeSummaries.map((cs) => (
                    <tr key={cs.chargeName}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{cs.chargeName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          Paid: {formatCurrency(cs.totalPaid)}
                          {cs.unpaidItemCount > 1 ? ` · ${cs.unpaidItemCount} unpaid periods` : ''}
                        </div>
                      </td>
                      <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatCurrency(cs.totalBilled)}
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: Number(cs.totalDue) > 0 ? 'var(--status-expired-text)' : 'var(--status-available-text)'
                        }}
                      >
                        {formatCurrency(cs.totalDue)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {Number(cs.totalDue) > 0 ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setChargeSummaryTarget(cs)}
                          >
                            <CreditCard size={14} /> Receive Payment
                          </button>
                        ) : Number(cs.totalBilled) > 0 ? (
                          <StatusBadge status="PAID" />
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>Not billed yet</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="data-cards-mobile">
          {(!profile.chargeSummaries || profile.chargeSummaries.length === 0) ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
              No charges or bills recorded yet.
            </div>
          ) : (
            <div className="mobile-card-list">
              {profile.chargeSummaries.map((cs) => (
                <div
                  key={cs.chargeName}
                  className={`mobile-record-card ${Number(cs.totalDue) > 0 ? 'row-status-expired' : Number(cs.totalBilled) > 0 ? 'row-status-available' : 'row-status-occupied'}`}
                >
                  <div className="mobile-record-header">
                    <div>
                      <div className="mobile-record-title">{cs.chargeName}</div>
                      <div className="mobile-record-subtitle">
                        Paid: {formatCurrency(cs.totalPaid)}
                        {cs.unpaidItemCount > 1 ? ` · ${cs.unpaidItemCount} unpaid periods` : ''}
                      </div>
                    </div>
                    {Number(cs.totalDue) === 0 && Number(cs.totalBilled) > 0 && <StatusBadge status="PAID" />}
                  </div>
                  <div className="mobile-record-grid">
                    <div className="mobile-record-field">
                      <span className="mobile-record-label">Total Amount</span>
                      <span className="mobile-record-value tabular-nums">{formatCurrency(cs.totalBilled)}</span>
                    </div>
                    <div className="mobile-record-field">
                      <span className="mobile-record-label">Due Amount</span>
                      <span
                        className="mobile-record-value tabular-nums"
                        style={{ color: Number(cs.totalDue) > 0 ? 'var(--status-expired-text)' : 'var(--status-available-text)' }}
                      >
                        {formatCurrency(cs.totalDue)}
                      </span>
                    </div>
                  </div>
                  {Number(cs.totalDue) > 0 && (
                    <div className="mobile-record-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setChargeSummaryTarget(cs)}
                      >
                        <CreditCard size={16} /> Receive Payment
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Grand Total Footer Banner (Section 8) */}
        <div className="grand-total-banner">
          <div className="grand-total-metrics">
            <div>
              <div className="grand-total-metric-label">Grand Total Amount</div>
              <div className="grand-total-metric-value">{formatCurrency(profile.totalBilled)}</div>
            </div>
            <div>
              <div className="grand-total-metric-label">Grand Total Paid</div>
              <div className="grand-total-metric-value" style={{ color: 'var(--status-available-text)' }}>
                {formatCurrency(profile.totalPaid)}
              </div>
            </div>
            <div>
              <div className="grand-total-metric-label">Grand Total Due</div>
              <div
                className="grand-total-metric-value"
                style={{
                  fontSize: '1.5rem',
                  color: Number(profile.grandTotalDue) > 0 ? 'var(--status-expired-text)' : 'var(--status-available-text)'
                }}
              >
                {formatCurrency(profile.grandTotalDue)}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={dueItems.length === 0}
            onClick={() => setTotalPayModalOpen(true)}
          >
            <CheckCircle2 size={18} /> Receive Grand Total Payment
          </button>
        </div>
      </div>

      {/* DETAILED HISTORY TABS (Bill-by-bill, Payment History, Tenancy History) */}
      <div className="card">
        <div className="card-header">
          <div className="filter-pills">
            <button
              type="button"
              className={`btn btn-sm ${historyTab === 'bills' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setHistoryTab('bills')}
            >
              <IndianRupee size={14} /> Monthly Bills ({profile.allBillItems?.length || 0})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${historyTab === 'payments' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setHistoryTab('payments')}
            >
              <CreditCard size={14} /> Payments ({profile.payments?.length || 0})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${historyTab === 'tenancies' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setHistoryTab('tenancies')}
            >
              <History size={14} /> Tenancies ({profile.tenancyHistory?.length || 0})
            </button>
          </div>
        </div>

        {historyTab === 'bills' && (
          !profile.allBillItems || profile.allBillItems.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--text-muted)' }}>No bills generated yet.</div>
          ) : (
            <>
              <div className="data-table-desktop">
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Charge</th>
                        <th>Billing Period</th>
                        <th style={{ textAlign: 'right' }}>Total Billed</th>
                        <th style={{ textAlign: 'right' }}>Paid</th>
                        <th style={{ textAlign: 'right' }}>Due</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.allBillItems.map((item) => (
                        <tr key={item.itemId}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{item.chargeName}</div>
                            {item.description && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{item.description}</div>
                            )}
                          </td>
                          <td>{formatMonthYear(item.billingMonth)}</td>
                          <td className="tabular-nums" style={{ textAlign: 'right' }}>{formatCurrency(item.amount)}</td>
                          <td className="tabular-nums" style={{ textAlign: 'right', color: 'var(--status-available-text)', fontWeight: 600 }}>{formatCurrency(item.paidAmount)}</td>
                          <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700, color: Number(item.dueAmount) > 0 ? 'var(--status-expired-text)' : 'var(--status-available-text)' }}>
                            {formatCurrency(item.dueAmount)}
                          </td>
                          <td><StatusBadge status={item.status} /></td>
                          <td style={{ textAlign: 'right' }}>
                            {Number(item.dueAmount) > 0 && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setItemTarget(item)}
                              >
                                <CreditCard size={13} /> Receive
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="data-cards-mobile">
                <div className="mobile-card-list">
                  {profile.allBillItems.map((item) => (
                    <div key={item.itemId} className={`mobile-record-card ${Number(item.dueAmount) > 0 ? 'row-status-expired' : 'row-status-available'}`}>
                      <div className="mobile-record-header">
                        <div>
                          <div className="mobile-record-title">{item.chargeName}</div>
                          <div className="mobile-record-subtitle">{formatMonthYear(item.billingMonth)}</div>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>
                      <div className="mobile-record-grid">
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Total</span>
                          <span className="mobile-record-value tabular-nums">{formatCurrency(item.amount)}</span>
                        </div>
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Paid</span>
                          <span className="mobile-record-value tabular-nums" style={{ color: 'var(--status-available-text)' }}>{formatCurrency(item.paidAmount)}</span>
                        </div>
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Due</span>
                          <span className="mobile-record-value tabular-nums" style={{ color: Number(item.dueAmount) > 0 ? 'var(--status-expired-text)' : 'var(--status-available-text)' }}>{formatCurrency(item.dueAmount)}</span>
                        </div>
                      </div>
                      {Number(item.dueAmount) > 0 && (
                        <div className="mobile-record-actions">
                          <button type="button" className="btn btn-primary" onClick={() => setItemTarget(item)}>
                            <CreditCard size={16} /> Receive Payment
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )
        )}

        {historyTab === 'payments' && (
          !profile.payments || profile.payments.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--text-muted)' }}>No payments recorded yet.</div>
          ) : (
            <>
              <div className="data-table-desktop">
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Payment Date</th>
                        <th>Charge</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th style={{ textAlign: 'right' }}>Amount Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.payments.map((p) => (
                        <tr key={p.paymentId}>
                          <td>{formatDate(p.paymentDate)}</td>
                          <td><span className="badge badge-neutral">{p.chargeName || p.paymentCategory || 'PAYMENT'}</span></td>
                          <td>{p.paymentMethod}</td>
                          <td>{p.referenceNo || '—'}</td>
                          <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--status-available-text)' }}>
                            {formatCurrency(p.amountPaid)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="data-cards-mobile">
                <div className="mobile-card-list">
                  {profile.payments.map((p) => (
                    <div key={p.paymentId} className="mobile-record-card row-status-available">
                      <div className="mobile-record-header">
                        <div>
                          <div className="mobile-record-title tabular-nums" style={{ color: 'var(--status-available-text)' }}>
                            {formatCurrency(p.amountPaid)}
                          </div>
                          <div className="mobile-record-subtitle">{formatDate(p.paymentDate)}</div>
                        </div>
                        <span className="badge badge-neutral">{p.chargeName || p.paymentCategory || 'PAYMENT'}</span>
                      </div>
                      <div className="mobile-record-grid">
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Method</span>
                          <span className="mobile-record-value">{p.paymentMethod}</span>
                        </div>
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Reference</span>
                          <span className="mobile-record-value">{p.referenceNo || '—'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )
        )}

        {historyTab === 'tenancies' && (
          !profile.tenancyHistory || profile.tenancyHistory.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--text-muted)' }}>No tenancy history.</div>
          ) : (
            <>
              <div className="data-table-desktop">
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Room</th>
                        <th>Agreed Rent</th>
                        <th>Start Date</th>
                        <th>Expiry Date</th>
                        <th>End Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.tenancyHistory.map((h) => (
                        <tr key={h.tenancyId}>
                          <td style={{ fontWeight: 600 }}>Room {h.roomNo}</td>
                          <td className="tabular-nums">{formatCurrency(h.monthlyRent)}</td>
                          <td>{formatDate(h.startDate)}</td>
                          <td>{formatDate(h.expiryDate)}</td>
                          <td>{formatDate(h.endDate)}</td>
                          <td><StatusBadge status={h.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="data-cards-mobile">
                <div className="mobile-card-list">
                  {profile.tenancyHistory.map((h) => (
                    <div key={h.tenancyId} className="mobile-record-card">
                      <div className="mobile-record-header">
                        <div className="mobile-record-title">Room {h.roomNo}</div>
                        <StatusBadge status={h.status} />
                      </div>
                      <div className="mobile-record-grid">
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Agreed Rent</span>
                          <span className="mobile-record-value tabular-nums">{formatCurrency(h.monthlyRent)}</span>
                        </div>
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Start Date</span>
                          <span className="mobile-record-value">{formatDate(h.startDate)}</span>
                        </div>
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">Expiry Date</span>
                          <span className="mobile-record-value">{formatDate(h.expiryDate)}</span>
                        </div>
                        <div className="mobile-record-field">
                          <span className="mobile-record-label">End Date</span>
                          <span className="mobile-record-value">{formatDate(h.endDate)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )
        )}
      </div>

      {/* PAYMENT MODALS */}
      <ReceiveTotalPaymentModal
        open={totalPayModalOpen}
        onClose={() => setTotalPayModalOpen(false)}
        tenantId={profile.tenantId}
        tenantName={profile.name}
        dueItems={dueItems}
        onSuccess={loadProfile}
      />

      <ReceiveChargeSummaryModal
        open={Boolean(chargeSummaryTarget)}
        onClose={() => setChargeSummaryTarget(null)}
        tenantId={profile.tenantId}
        tenantName={profile.name}
        chargeSummary={chargeSummaryTarget}
        onSuccess={loadProfile}
      />

      <ReceiveRentModal
        open={rentModalOpen}
        onClose={() => setRentModalOpen(false)}
        tenantId={profile.tenantId}
        tenantName={profile.name}
        roomNo={profile.roomNo}
        outstandingRent={rentTargetRow ? rentTargetRow.dueAmount : profile.totalRentDue}
        billingMonth={rentTargetRow ? rentTargetRow.billingMonth : null}
        invoiceId={rentTargetRow ? rentTargetRow.invoiceId : null}
        onSuccess={loadProfile}
      />

      <ReceiveAdditionalChargeModal
        open={Boolean(itemTarget)}
        onClose={() => setItemTarget(null)}
        tenantName={profile.name}
        chargeItem={itemTarget}
        useUnifiedItemEndpoint={true}
        onSuccess={loadProfile}
      />

      {/* EDIT ROOM MODAL (from Section B) */}
      <EditRoomModal
        open={editRoomOpen}
        room={profile}
        chargeTypes={chargeTypes}
        onClose={() => setEditRoomOpen(false)}
        onSuccess={loadProfile}
      />

      {/* EDIT TENANT MODAL (from Section A) */}
      <Modal
        open={editTenantOpen}
        onClose={() => !savingEdit && setEditTenantOpen(false)}
        title="Edit Tenant Details"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditTenantOpen(false)} disabled={savingEdit}>
              Cancel
            </button>
            <button type="submit" form="profile-edit-form" className="btn btn-primary" disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="profile-edit-form" className="form-grid" onSubmit={handleSaveEditTenant}>
          {editError && <div className="alert alert-error form-field full">{editError}</div>}
          <div className="form-field">
            <label className="form-label">Tenant Full Name *</label>
            <input type="text" className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
          </div>
          <div className="form-field">
            <label className="form-label">Mobile Number *</label>
            <input type="text" className="input" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} required />
          </div>
          <div className="form-field">
            <label className="form-label">Aadhaar Number (leave masked to keep existing)</label>
            <input
              type="text"
              className="input"
              value={editForm.idProofNumber}
              onChange={(e) => setEditForm({ ...editForm, idProofNumber: e.target.value })}
              placeholder="12-digit Aadhaar number"
            />
          </div>
          <div className="form-field">
            <label className="form-label">Emergency Contact</label>
            <input type="text" className="input" value={editForm.emergencyContact} onChange={(e) => setEditForm({ ...editForm, emergencyContact: e.target.value })} />
          </div>
          <div className="form-field full">
            <label className="form-label">Permanent Address</label>
            <input type="text" className="input" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* ADD CHARGE MODAL */}
      <Modal
        open={addChargeOpen}
        onClose={() => !savingCharge && setAddChargeOpen(false)}
        title="Add Additional Charge"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAddChargeOpen(false)} disabled={savingCharge}>
              Cancel
            </button>
            <button type="submit" form="add-charge-form" className="btn btn-primary" disabled={savingCharge}>
              {savingCharge ? 'Adding...' : 'Add Charge'}
            </button>
          </>
        }
      >
        <form id="add-charge-form" className="form-grid" onSubmit={handleAddCharge}>
          {chargeError && <div className="alert alert-error form-field full">{chargeError}</div>}
          <div className="form-field">
            <label className="form-label">Charge Type *</label>
            <select className="select" value={chargeTypeId} onChange={(e) => setChargeTypeId(e.target.value)}>
              {chargeTypes.map((ct) => (
                <option key={ct.chargeTypeId} value={ct.chargeTypeId}>{ct.chargeName}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Billing Month *</label>
            <input type="month" className="input" value={chargeMonth} onChange={(e) => setChargeMonth(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">Amount (₹) *</label>
            <input type="number" min="0.01" step="0.01" className="input" value={chargeAmount} onChange={(e) => setChargeAmount(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">Description / Notes</label>
            <input type="text" className="input" value={chargeDesc} onChange={(e) => setChargeDesc(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* RENEW SUBSCRIPTION MODAL */}
      <Modal
        open={renewOpen}
        onClose={() => !renewing && setRenewOpen(false)}
        title="Renew Subscription"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRenewOpen(false)} disabled={renewing}>Cancel</button>
            <button type="submit" form="profile-renew-form" className="btn btn-primary" disabled={renewing}>
              {renewing ? 'Renewing...' : 'Confirm Renewal'}
            </button>
          </>
        }
      >
        <form id="profile-renew-form" className="form-grid" onSubmit={handleRenewSubmit}>
          <div className="alert alert-info form-field full">
            Previous tenancy, invoices, and payment history are always preserved.
          </div>
          <div className="form-field">
            <label className="form-label">New Start Date</label>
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
            <label className="form-label">Duration (Months)</label>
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
            <label className="form-label">New Expiry Date</label>
            <input type="date" className="input" value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">Agreed Monthly Rent (₹)</label>
            <input type="number" min="0.01" step="0.01" className="input" value={renewRent} onChange={(e) => setRenewRent(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* VACATE MODAL */}
      <Modal
        open={vacateOpen}
        onClose={() => !vacating && setVacateOpen(false)}
        title="Vacate Room"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setVacateOpen(false)} disabled={vacating}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={handleVacateSubmit} disabled={vacating}>
              {vacating ? 'Processing...' : 'Confirm Vacate'}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p>Mark <strong>{profile.name}</strong> as vacated from Room <strong>{profile.roomNo}</strong>? The room will become AVAILABLE again and historical bills/payments will remain intact.</p>
          <div className="form-field">
            <label className="form-label">Vacate Date</label>
            <input type="date" className="input" value={vacateDate} onChange={(e) => setVacateDate(e.target.value)} />
          </div>
        </div>
      </Modal>

      {/* SAFE DELETE TENANT CONFIRM DIALOG (Section 10) */}
      <ConfirmDialog
        open={deleteOpen}
        title="Delete Tenant Safely"
        message={`Delete tenant "${profile.name}"? Their personal data & Aadhaar document will be removed/anonymized and any active tenancy ended. ${
          profile.roomNo
            ? `Room ${profile.roomNo} will become AVAILABLE again — the room, its configuration, and all historical payment records will NEVER be deleted.`
            : 'All historical payment records will be preserved.'
        }`}
        confirmLabel="Delete Tenant"
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDeleteTenant}
      />
    </div>
  );
}
