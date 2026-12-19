import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  DoorClosed,
  DoorOpen,
  Eye,
  IndianRupee,
  Plus,
  Search,
  UserPlus
} from 'lucide-react';
import DataTable from '../components/common/DataTable';
import Loader from '../components/common/Loader';
import StatusBadge from '../components/common/StatusBadge';
import AssignTenantModal from '../components/tenants/AssignTenantModal';
import { getDashboardRooms, getDashboardSummary } from '../services/dashboardService';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency, formatDate } from '../utils/formatters';

const PAGE_SIZE = 12;

/**
 * Standardized status indicator helper:
 * AVAILABLE -> Green, OCCUPIED -> Grey, EXPIRING_SOON -> Yellow, EXPIRED -> Red
 */
function getRowStripeClass(row) {
  if (!row.occupied) {
    return row.roomStatus === 'INACTIVE' ? 'row-status-occupied' : 'row-status-available';
  }
  if (row.expiryStatus === 'EXPIRED') return 'row-status-expired';
  if (row.expiryStatus === 'EXPIRING_SOON') return 'row-status-expiring';
  return 'row-status-occupied';
}

export default function Dashboard() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [roomRows, setRoomRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Assign Tenant Modal for available room rows
  const [assignRoomTarget, setAssignRoomTarget] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumData, rowsData] = await Promise.all([
        getDashboardSummary(),
        getDashboardRooms()
      ]);
      setSummary(sumData);
      setRoomRows(Array.isArray(rowsData) ? rowsData : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roomRows.filter((row) => {
      const matchesSearch =
        !q ||
        String(row.roomNo || '').toLowerCase().includes(q) ||
        String(row.tenantName || '').toLowerCase().includes(q) ||
        String(row.tenantPhone || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'AVAILABLE') return !row.occupied && row.roomStatus !== 'INACTIVE';
      if (statusFilter === 'OCCUPIED') return row.occupied;
      if (statusFilter === 'EXPIRED') return row.occupied && row.expiryStatus === 'EXPIRED';
      if (statusFilter === 'EXPIRING_SOON') return row.occupied && row.expiryStatus === 'EXPIRING_SOON';
      return true;
    });
  }, [roomRows, search, statusFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  if (loading && !summary) {
    return (
      <div className="card">
        <Loader rows={7} />
      </div>
    );
  }

  const s = summary || {
    totalDueAmount: 0,
    totalDueRent: 0,
    totalAdditionalChargesDue: 0,
    totalRooms: 0,
    availableRooms: 0,
    occupiedRooms: 0,
    expiredTenants: 0,
    expiringSoonTenants: 0,
    expiryWarningDays: 7
  };

  const columns = [
    {
      key: 'roomNo',
      label: 'Room Number',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>Room {row.roomNo}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {row.occupied
              ? `Agreed: ${formatCurrency(row.agreedRent)}`
              : `Rent: ${formatCurrency(row.defaultRent)}`}
          </div>
        </div>
      )
    },
    {
      key: 'tenantName',
      label: 'Tenant Name',
      render: (row) =>
        row.occupied ? (
          <div>
            <div style={{ fontWeight: 700 }}>{row.tenantName}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{row.tenantPhone}</div>
          </div>
        ) : (
          <span style={{ color: 'var(--status-available-text)', fontWeight: 700 }}>
            {row.roomStatus === 'INACTIVE' ? 'Inactive' : 'Available'}
          </span>
        )
    },
    {
      key: 'totalDue',
      label: 'Total Due',
      align: 'right',
      render: (row) => (
        <div className="tabular-nums">
          <div
            style={{
              fontWeight: 700,
              color:
                row.occupied && Number(row.totalDue) > 0
                  ? 'var(--status-expired-text)'
                  : 'var(--status-available-text)'
            }}
          >
            {formatCurrency(row.occupied ? row.totalDue : 0)}
          </div>
          {row.occupied && Number(row.totalDue) > 0 && (
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Rent: {formatCurrency(row.dueRent)}
              {Number(row.additionalChargesDue) > 0
                ? ` · Extras: ${formatCurrency(row.additionalChargesDue)}`
                : ''}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'startDate',
      label: 'Subscription Date',
      render: (row) =>
        row.occupied ? (
          <div>
            <div style={{ fontWeight: 600 }}>{formatDate(row.startDate)}</div>
            {row.expiryDate && (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Ends: {formatDate(row.expiryDate)}
              </div>
            )}
          </div>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>—</span>
        )
    },
    {
      key: 'roomStatus',
      label: 'Room Status',
      render: (row) => {
        if (!row.occupied) {
          return <StatusBadge status={row.roomStatus === 'INACTIVE' ? 'INACTIVE' : 'AVAILABLE'} />;
        }
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
            <StatusBadge status="OCCUPIED" />
            {row.expiryStatus && row.expiryStatus !== 'ACTIVE' && (
              <StatusBadge status={row.expiryStatus} />
            )}
          </div>
        );
      }
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <div className="table-actions" style={{ justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
          {row.occupied ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate(`/tenants/${row.tenantId}`)}
            >
              <Eye size={14} /> View Profile
            </button>
          ) : row.roomStatus === 'INACTIVE' ? (
            <Link to="/rooms" className="btn btn-secondary btn-sm">
              Manage Room
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setAssignRoomTarget(row)}
            >
              <UserPlus size={14} /> Assign Tenant
            </button>
          )}
        </div>
      )
    }
  ];

  const renderMobileCard = (row) => (
    <>
      <div className="mobile-record-header">
        <div>
          <div className="mobile-record-title">Room {row.roomNo}</div>
          <div className="mobile-record-subtitle">
            {row.occupied ? row.tenantName : 'Ready for a new tenant'}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          <StatusBadge
            status={row.occupied ? 'OCCUPIED' : row.roomStatus === 'INACTIVE' ? 'INACTIVE' : 'AVAILABLE'}
          />
          {row.occupied && row.expiryStatus && row.expiryStatus !== 'ACTIVE' && (
            <StatusBadge status={row.expiryStatus} />
          )}
        </div>
      </div>

      <div className="mobile-record-grid">
        <div className="mobile-record-field">
          <span className="mobile-record-label">Total Due</span>
          <span
            className="mobile-record-value tabular-nums"
            style={{
              color:
                row.occupied && Number(row.totalDue) > 0
                  ? 'var(--status-expired-text)'
                  : 'var(--status-available-text)'
            }}
          >
            {formatCurrency(row.occupied ? row.totalDue : 0)}
          </span>
        </div>

        <div className="mobile-record-field">
          <span className="mobile-record-label">Monthly Rent</span>
          <span className="mobile-record-value tabular-nums">
            {formatCurrency(row.occupied ? row.agreedRent : row.defaultRent)}
          </span>
        </div>

        {row.occupied && (
          <>
            <div className="mobile-record-field">
              <span className="mobile-record-label">Subscription Start</span>
              <span className="mobile-record-value">{formatDate(row.startDate)}</span>
            </div>
            <div className="mobile-record-field">
              <span className="mobile-record-label">Expiry Date</span>
              <span className="mobile-record-value">{formatDate(row.expiryDate)}</span>
            </div>
          </>
        )}
      </div>

      <div className="mobile-record-actions" onClick={(e) => e.stopPropagation()}>
        {row.occupied ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(`/tenants/${row.tenantId}`)}
          >
            <Eye size={16} /> View Profile
          </button>
        ) : row.roomStatus === 'INACTIVE' ? (
          <Link to="/rooms" className="btn btn-secondary">
            Manage Room
          </Link>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAssignRoomTarget(row)}
          >
            <UserPlus size={16} /> Assign Tenant
          </button>
        )}
      </div>
    </>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="page-title">{t('dashboard.title')}</h2>
          <p className="page-subtitle">
            Room-wise overview of availability, tenants, subscriptions, and outstanding payments.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/rooms" className="btn btn-primary btn-lg">
            <Plus size={18} /> Add / Manage Rooms
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* SECTION 1 — HEADER: 5 CONSISTENT SUMMARY CARDS */}
      <div className="dashboard-summary-grid">
        <div className="stat-card tone-due">
          <div className="stat-card-top">
            <span className="stat-label">Total Due Amount</span>
            <span className="stat-icon danger">
              <IndianRupee size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value text-danger">
            {formatCurrency(s.totalDueAmount)}
          </div>
          <div className="stat-hint">
            Rent {formatCurrency(s.totalDueRent)} + Charges {formatCurrency(s.totalAdditionalChargesDue)}
          </div>
        </div>

        <button
          type="button"
          className={`stat-card tone-total ${statusFilter === 'ALL' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter('ALL')}
        >
          <div className="stat-card-top">
            <span className="stat-label">Total Rooms</span>
            <span className="stat-icon">
              <DoorClosed size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{s.totalRooms}</div>
          <div className="stat-hint">{s.occupiedRooms} occupied (excl. archived)</div>
        </button>

        <button
          type="button"
          className={`stat-card tone-available ${statusFilter === 'AVAILABLE' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter('AVAILABLE')}
        >
          <div className="stat-card-top">
            <span className="stat-label">Available Rooms</span>
            <span className="stat-icon available">
              <DoorOpen size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value text-success">{s.availableRooms}</div>
          <div className="stat-hint">Ready to rent out</div>
        </button>

        <button
          type="button"
          className={`stat-card tone-expired ${statusFilter === 'EXPIRED' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter('EXPIRED')}
        >
          <div className="stat-card-top">
            <span className="stat-label">Expired Subscriptions</span>
            <span className="stat-icon expired">
              <AlertCircle size={18} aria-hidden="true" />
            </span>
          </div>
          <div className={`stat-value ${s.expiredTenants > 0 ? 'text-danger' : ''}`}>
            {s.expiredTenants}
          </div>
          <div className="stat-hint">Occupied past expiry date</div>
        </button>

        <button
          type="button"
          className={`stat-card tone-expiring ${statusFilter === 'EXPIRING_SOON' ? 'is-selected' : ''}`}
          onClick={() => setStatusFilter('EXPIRING_SOON')}
        >
          <div className="stat-card-top">
            <span className="stat-label">Expiring Soon</span>
            <span className="stat-icon expiring">
              <Clock size={18} aria-hidden="true" />
            </span>
          </div>
          <div className={`stat-value ${s.expiringSoonTenants > 0 ? 'text-warning' : ''}`}>
            {s.expiringSoonTenants}
          </div>
          <div className="stat-hint">
            Within {s.expiryWarningDays || 7} days (
            <Link
              to="/settings"
              className="text-link"
              onClick={(e) => e.stopPropagation()}
            >
              configure
            </Link>
            )
          </div>
        </button>
      </div>

      {/* SECTION 2 — BODY: ROOM-WISE TABLE (1 row = 1 room; stacked cards on mobile) */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Room-wise Tenant List</h3>
            <p className="stat-hint" style={{ marginTop: 2 }}>
              One row per room. Open an occupied room to view profile &amp; payments, or assign a tenant to an available room.
            </p>
          </div>
          <div className="filter-pills">
            {[
              { id: 'ALL', label: `All (${roomRows.length})` },
              { id: 'AVAILABLE', label: `Available (${s.availableRooms})` },
              { id: 'OCCUPIED', label: `Occupied (${s.occupiedRooms})` },
              { id: 'EXPIRING_SOON', label: `Expiring (${s.expiringSoonTenants})` },
              { id: 'EXPIRED', label: `Expired (${s.expiredTenants})` }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn btn-sm ${statusFilter === item.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search room number, tenant name, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey="roomId"
          rowClassName={getRowStripeClass}
          mobileCardRender={renderMobileCard}
          loading={loading}
          onRowClick={(row) => {
            if (row.occupied) {
              navigate(`/tenants/${row.tenantId}`);
            } else if (row.roomStatus !== 'INACTIVE') {
              setAssignRoomTarget(row);
            }
          }}
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filteredRows.length}
          onPageChange={setPage}
          emptyTitle="No rooms found"
          emptyDescription="Add your first room to start managing tenants and rent."
          emptyAction={
            <Link to="/rooms" className="btn btn-primary btn-lg">
              <Plus size={16} /> Add Room
            </Link>
          }
        />
      </div>

      {/* Assign Tenant Modal (from available room row) */}
      <AssignTenantModal
        open={Boolean(assignRoomTarget)}
        room={assignRoomTarget}
        onClose={() => setAssignRoomTarget(null)}
        onSuccess={loadDashboard}
      />
    </div>
  );
}
