import { useCallback, useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import { getActivities } from '../services/activityService';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/formatters';

const ACTIVITY_TYPES = [
  'ALL',
  'ROOM_ADDED',
  'TENANT_ADDED',
  'ROOM_ASSIGNED',
  'TENANCY_RENEWED',
  'TENANT_VACATED',
  'INVOICE_GENERATED',
  'RENT_RECEIVED',
  'ADDITIONAL_PAYMENT_RECEIVED',
  'METER_READING'
];

function formatTimestamp(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function Activities() {
  const { t } = useLanguage();

  const [activities, setActivities] = useState([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getActivities(typeFilter);
      setActivities(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const paginated = activities.slice((page - 1) * 15, page * 15);

  const columns = [
    {
      key: 'timestamp',
      label: t('activities.colTime'),
      render: (a) => formatTimestamp(a.timestamp)
    },
    {
      key: 'type',
      label: t('activities.colType'),
      render: (a) => (
        <span className="badge badge-info">
          {t(`activities.${a.type}`) !== `activities.${a.type}` ? t(`activities.${a.type}`) : a.type}
        </span>
      )
    },
    {
      key: 'tenantName',
      label: t('activities.colTenant'),
      render: (a) => a.tenantName || '—'
    },
    {
      key: 'roomNo',
      label: t('activities.colRoom'),
      render: (a) => a.roomNo || '—'
    },
    {
      key: 'description',
      label: t('activities.colDetails'),
      render: (a) => (
        <div>
          <div style={{ fontWeight: 600 }}>{a.title}</div>
          {a.description && (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{a.description}</div>
          )}
        </div>
      )
    },
    {
      key: 'amount',
      label: t('activities.colAmount'),
      render: (a) =>
        a.amount !== null && a.amount !== undefined ? (
          <strong>{formatCurrency(a.amount)}</strong>
        ) : (
          '—'
        )
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">
            <Activity size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            {t('activities.title')}
          </h2>
          <p className="page-subtitle">{t('activities.subtitle')}</p>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <select
              className="select"
              style={{ width: 240 }}
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t('activities.filterType')}
            >
              {ACTIVITY_TYPES.map((typeKey) => (
                <option key={typeKey} value={typeKey}>
                  {typeKey === 'ALL' ? t('activities.allTypes') : t(`activities.${typeKey}`)}
                </option>
              ))}
            </select>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            {activities.length}
          </div>
        </div>

        <DataTable
          columns={columns}
          data={paginated}
          rowKey={(_, idx) => idx}
          loading={loading}
          page={page}
          pageSize={15}
          totalItems={activities.length}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
