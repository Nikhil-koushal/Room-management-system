export default function Loader({ rows = 5, label = 'Loading...' }) {
  return (
    <div style={{ padding: 20 }} aria-label={label}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="skeleton" style={{ height: 36, width: '100%' }} />
        ))}
      </div>
    </div>
  );
}
