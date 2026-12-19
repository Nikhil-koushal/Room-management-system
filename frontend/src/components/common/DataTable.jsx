import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import Loader from './Loader';
import EmptyState from './EmptyState';
import { useLanguage } from '../../context/LanguageContext';

export default function DataTable({
  columns,
  data,
  rowKey,
  rowClassName,
  mobileCardRender,
  loading = false,
  emptyTitle,
  emptyDescription,
  emptyAction = null,
  sortBy,
  sortDir,
  onSort,
  onRowClick,
  page = 1,
  pageSize = 10,
  totalItems,
  onPageChange
}) {
  const { t } = useLanguage();

  if (loading) {
    return <Loader rows={6} label={t('common.loading')} />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle || t('common.noRecords')}
        description={emptyDescription || t('common.noRecordsHint')}
        action={emptyAction}
      />
    );
  }

  const total = totalItems ?? data.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const getKey = (row, idx) =>
    typeof rowKey === 'function' ? rowKey(row, idx) : row[rowKey];

  return (
    <>
      {/* Desktop Table View */}
      <div className="data-table-desktop">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {columns.map((col) => {
                  const sortable = Boolean(col.sortable && onSort);
                  const isSorted = sortable && sortBy === col.key;
                  return (
                    <th
                      key={col.key}
                      className={sortable ? 'sortable' : ''}
                      style={col.align ? { textAlign: col.align } : undefined}
                      onClick={sortable ? () => onSort(col.key) : undefined}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {col.label}
                        {sortable && (
                          isSorted ? (
                            sortDir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                          ) : (
                            <ArrowUpDown size={13} style={{ opacity: 0.55 }} />
                          )
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => {
                const extraCls = rowClassName ? rowClassName(row, idx) : '';
                return (
                  <tr
                    key={getKey(row, idx)}
                    className={`${onRowClick ? 'clickable-row' : ''} ${extraCls}`.trim()}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        style={col.align ? { textAlign: col.align } : undefined}
                      >
                        {col.render ? col.render(row) : row[col.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Card View (≤768px) */}
      <div className="data-cards-mobile">
        <div className="mobile-card-list">
          {data.map((row, idx) => {
            const extraCls = rowClassName ? rowClassName(row, idx) : '';
            if (mobileCardRender) {
              return (
                <div
                  key={getKey(row, idx)}
                  className={`mobile-record-card ${extraCls}`.trim()}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {mobileCardRender(row)}
                </div>
              );
            }

            // Automatic accessible mobile card fallback for all other tables
            const actionCol = columns.find((c) => c.key === 'actions');
            const dataCols = columns.filter((c) => c.key !== 'actions');
            const titleCol = dataCols[0];
            const restCols = dataCols.slice(1);

            return (
              <div
                key={getKey(row, idx)}
                className={`mobile-record-card ${extraCls}`.trim()}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                style={onRowClick ? { cursor: 'pointer' } : undefined}
              >
                {titleCol && (
                  <div className="mobile-record-header">
                    <div className="mobile-record-title">
                      {titleCol.render ? titleCol.render(row) : row[titleCol.key] ?? '—'}
                    </div>
                  </div>
                )}
                <div className="mobile-record-grid">
                  {restCols.map((col) => (
                    <div key={col.key} className="mobile-record-field">
                      <span className="mobile-record-label">{col.label}</span>
                      <div className="mobile-record-value">
                        {col.render ? col.render(row) : row[col.key] ?? '—'}
                      </div>
                    </div>
                  ))}
                </div>
                {actionCol && (
                  <div className="mobile-record-actions" onClick={(e) => e.stopPropagation()}>
                    {actionCol.render ? actionCol.render(row) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {onPageChange && total > 0 && (
        <div className="pagination">
          <span>
            {t('common.showingRange', {
              from: (safePage - 1) * pageSize + 1,
              to: Math.min(safePage * pageSize, total),
              total
            })}
          </span>
          <div className="toolbar-group">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
            >
              {t('common.previous')}
            </button>
            <span style={{ fontSize: '0.84rem', fontWeight: 500 }}>
              {t('common.pageOf', { page: safePage, total: totalPages })}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
            >
              {t('common.next')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
