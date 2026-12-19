import { useState } from 'react';
import { Bell, Globe, LogOut, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { updateOwnerSettings } from '../services/authService';

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { logout, user, refreshProfile } = useAuth();
  const { language, setLanguage, languages, t } = useLanguage();
  const { showToast } = useToast();

  const [warningDays, setWarningDays] = useState(String(user?.expiryWarningDays ?? 7));
  const [savingWarning, setSavingWarning] = useState(false);

  const handleSaveWarningDays = async (e) => {
    e.preventDefault();
    const val = Number(warningDays);
    if (!Number.isInteger(val) || val < 1 || val > 90) {
      showToast('Warning period must be a whole number between 1 and 90 days.', 'error');
      return;
    }
    setSavingWarning(true);
    try {
      await updateOwnerSettings({ expiryWarningDays: val });
      await refreshProfile();
      showToast(`Expiring Soon warning period updated to ${val} days.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingWarning(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('settingsPage.title')}</h2>
          <p className="page-subtitle">{t('settingsPage.subtitle')}</p>
        </div>
      </div>

      <div className="grid-2" style={{ maxWidth: 920 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Bell size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Subscription Expiry Alert
            </h3>
          </div>
          <form className="card-body" onSubmit={handleSaveWarningDays} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Number of days before subscription expiry to mark a tenancy as <strong>Expiring Soon</strong> on your dashboard (default: 7 days).
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input
                type="number"
                min="1"
                max="90"
                className="input"
                style={{ width: 120 }}
                value={warningDays}
                onChange={(e) => setWarningDays(e.target.value)}
                required
              />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>days</span>
              <button type="submit" className="btn btn-primary" disabled={savingWarning}>
                {savingWarning ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t('settingsPage.appearance')}</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className={`btn btn-lg ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTheme('light')}
              >
                <Sun size={16} />
                {t('settingsPage.lightTheme')}
              </button>
              <button
                type="button"
                className={`btn btn-lg ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTheme('dark')}
              >
                <Moon size={16} />
                {t('settingsPage.darkTheme')}
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Globe size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {t('settingsPage.languageTitle')}
            </h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              {t('settingsPage.languageHint')}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`btn btn-lg ${language === lang.code ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t('settingsPage.sessionTitle')}</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              <strong>{user?.email}</strong>
            </p>
            <div>
              <button type="button" className="btn btn-danger btn-lg" onClick={logout}>
                <LogOut size={16} />
                {t('app.logout')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
