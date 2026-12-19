import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Building2, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';

export default function Register() {
  const { isAuthenticated, register } = useAuth();
  const { showToast } = useToast();
  const { language, setLanguage, languages, t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    address: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError(t('auth.errNameRequired'));
      return;
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError(t('auth.errEmail'));
      return;
    }
    if (form.password.length < 8) {
      setError(t('auth.errPasswordLength'));
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(t('auth.errPasswordMatch'));
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        address: form.address.trim() || null,
        password: form.password
      });
      showToast(t('auth.registerSuccess'), 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <div className="lang-switcher">
            {languages.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`lang-btn ${language === lang.code ? 'active' : ''}`}
                onClick={() => setLanguage(lang.code)}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        <div className="auth-header">
          <div className="brand" style={{ marginBottom: 4 }}>
            <span className="brand-mark">
              <Building2 size={18} />
            </span>
            <span>{t('app.name')}</span>
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{t('auth.createTitle')}</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            {t('auth.registerSubtitle')}
          </p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label className="form-label" htmlFor="reg-name">{t('auth.fullName')} *</label>
            <input
              id="reg-name"
              type="text"
              className="input"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Amit Sharma"
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="reg-email">{t('auth.email')} *</label>
            <input
              id="reg-email"
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="amit@example.com"
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="reg-address">{t('auth.address')}</label>
            <input
              id="reg-address"
              type="text"
              className="input"
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Indore, MP"
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="reg-password">{t('auth.passwordMin')} *</label>
            <div className="input-with-icon">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                className="input-icon-btn"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="reg-confirm">{t('auth.confirmPassword')} *</label>
            <input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              className="input"
              value={form.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            <UserPlus size={17} />
            {submitting ? t('auth.creatingAccount') : t('auth.createAccount')}
          </button>
        </form>

        <div className="auth-footer">
          {t('auth.alreadyRegistered')}{' '}
          <Link to="/login" className="auth-link">
            {t('auth.signIn')}
          </Link>
        </div>
      </div>
    </div>
  );
}
