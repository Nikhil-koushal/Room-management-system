import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CreditCard,
  DoorClosed,
  FileText,
  LayoutDashboard,
  LogOut,
  Receipt,
  Settings,
  UserCircle,
  Users,
  Zap,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const MAIN_NAV = [
  { to: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/rooms', key: 'nav.rooms', icon: DoorClosed },
  { to: '/tenants', key: 'nav.tenants', icon: Users },
  { to: '/activities', key: 'nav.activities', icon: Activity },
  { to: '/rent', key: 'nav.rent', icon: Receipt },
  { to: '/utilities', key: 'nav.utilities', icon: Zap },
  { to: '/invoices', key: 'nav.invoices', icon: FileText },
  { to: '/payments', key: 'nav.payments', icon: CreditCard },
  { to: '/reports', key: 'nav.reports', icon: BarChart3 }
];

const ACCOUNT_NAV = [
  { to: '/profile', key: 'nav.profile', icon: UserCircle },
  { to: '/settings', key: 'nav.settings', icon: Settings }
];

export default function Sidebar({ collapsed, mobileOpen, onToggleCollapse, onCloseMobile }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const initials = (user?.name || user?.email || 'O')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
      />
      <aside
        className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
      >
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-mark">
              <Building2 size={18} />
            </span>
            <span className="brand-text">{t('app.name')}</span>
          </div>
          <button
            type="button"
            className="icon-btn desktop-only"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">{t('app.management')}</div>
          {MAIN_NAV.map(({ to, key, icon: Icon }) => {
            const label = t(key);
            return (
              <NavLink
                key={to}
                to={to}
                onClick={onCloseMobile}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                title={label}
              >
                <Icon size={18} />
                <span className="nav-label">{label}</span>
              </NavLink>
            );
          })}

          <div className="nav-section-label" style={{ marginTop: 8 }}>
            {t('app.account')}
          </div>
          {ACCOUNT_NAV.map(({ to, key, icon: Icon }) => {
            const label = t(key);
            return (
              <NavLink
                key={to}
                to={to}
                onClick={onCloseMobile}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                title={label}
              >
                <Icon size={18} />
                <span className="nav-label">{label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-owner">
            <div className="avatar-circle">{initials}</div>
            <div className="sidebar-owner-meta">
              <div className="sidebar-owner-name">{user?.name || t('app.ownerFallback')}</div>
              <div className="sidebar-owner-email">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={logout}
            title={t('app.logout')}
          >
            <LogOut size={15} />
            {!collapsed && <span>{t('app.logout')}</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
