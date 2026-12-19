import Modal from './Modal';
import { useLanguage } from '../../context/LanguageContext';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel
}) {
  const { t } = useLanguage();
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title || t('common.confirm')}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel || t('common.cancel')}
          </button>
          <button
            type="button"
            className={`btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? t('common.processing') : (confirmLabel || t('common.confirm'))}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>{message}</p>
    </Modal>
  );
}
