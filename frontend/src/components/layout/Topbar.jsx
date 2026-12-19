import { Globe, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const ROUTE_TITLE_KEYS = {
  '/dashboard': 'nav.dashboard',
  '/rooms': 'nav.rooms',
  '/tenants': 'nav.tenants',
  '/activities': 'nav.activities',
  '/rent': 'nav.rent',
  '/utilities': 'nav.utilities',
  '/invoices': 'nav.invoices',
  '/payments': 'nav.payments',
  '/reports': 'nav.reports',
  '/profile': 'nav.profile',
  '/settings': 'nav.settings'
};

export default function Topbar({ onOpenMobileMenu }) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const { language, setLanguage, languages, t } = useLanguage();

  let title = t('app.name');
  if (pathname.startsWith('/tenants/')) {
    title = t('profile.personalInfo');
  } else if (ROUTE_TITLE_KEYS[pathname]) {
    title = t(ROUTE_TITLE_KEYS[pathname]);
  }

  return (
    <header className="topbar no-print">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn mobile-only"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>
        <h1 className="topbar-title">{title}</h1>
      </div>

      <div className="topbar-actions">
        <div className="lang-switcher" role="group" aria-label={t('app.language')}>
          <Globe size={14} style={{ marginLeft: 6, color: 'var(--text-muted)' }} className="desktop-only" />
          {languages.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className={`lang-btn ${language === lang.code ? 'active' : ''}`}
              onClick={() => setLanguage(lang.code)}
              title={lang.label}
              aria-label={lang.label}
            >
              <span className="desktop-only">{lang.label}</span>
              <span className="mobile-only">{lang.short}</span>
            </button>
          ))}
        </div>

        <span className="topbar-user desktop-only">
          {user?.name || user?.email}
        </span>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          aria-label={t('app.themeToggle')}
          title={t('app.themeToggle')}
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>

        <button
          type="button"
          className="icon-btn mobile-only"
          onClick={logout}
          aria-label={t('app.logout')}
          title={t('app.logout')}
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}
