import { Mail, MapPin, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatDate } from '../utils/formatters';

export default function Profile() {
  const { user } = useAuth();
  const { t } = useLanguage();

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('ownerProfilePage.title')}</h2>
          <p className="page-subtitle">{t('ownerProfilePage.subtitle')}</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: 680 }}>
        <div className="card-header">
          <h3 className="card-title">{t('profile.personalInfo')}</h3>
          <span className="badge badge-success">ROLE_OWNER</span>
        </div>
        <div className="card-body">
          <div className="form-grid">
            <div className="form-field">
              <span className="form-label">Owner ID</span>
              <div style={{ fontWeight: 600 }}>#{user?.userId ?? '—'}</div>
            </div>
            <div className="form-field">
              <span className="form-label">{t('rooms.createdDate')}</span>
              <div style={{ fontWeight: 600 }}>{formatDate(user?.createdAt)}</div>
            </div>
            <div className="form-field">
              <span className="form-label">
                <User size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {t('auth.fullName')}
              </span>
              <div style={{ fontWeight: 600 }}>{user?.name || '—'}</div>
            </div>
            <div className="form-field">
              <span className="form-label">
                <Mail size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {t('auth.email')}
              </span>
              <div style={{ fontWeight: 600 }}>{user?.email || '—'}</div>
            </div>
            <div className="form-field full">
              <span className="form-label">
                <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {t('auth.address')}
              </span>
              <div style={{ fontWeight: 500 }}>{user?.address || '—'}</div>
            </div>
          </div>

          <div className="alert alert-info" style={{ marginTop: 20 }}>
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              All rooms, tenants, invoices, and payments are isolated to your authenticated owner account.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
