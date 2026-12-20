import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorNote, fmtDate, useLoad } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';

export const distributionPct = (p) => {
  const raw = p?.predictionOutput?.predicted_distribution_pct;
  if (raw !== undefined && raw !== null && Number.isFinite(Number(raw))) return Number(raw);
  return Math.round(Number(p?.predictionScore || 0) * 10000) / 100;
};

export const priorityOf = (p) => {
  const pr = p?.predictionOutput?.priority;
  if (pr === 'urgent' || pr === 'normal') return pr;
  return distributionPct(p) < 20 ? 'urgent' : 'normal';
};

const level = (pctVal) => (pctVal < 20 ? 'urgent' : pctVal < 50 ? 'mid' : 'good');

export function PriorityBadge({ priority }) {
  const isUrgent = priority === 'urgent';
  return (
    <span className={`badge p-${isUrgent ? 'urgent' : 'normal'}`}>
      {isUrgent ? 'Urgent' : 'Normal'}
    </span>
  );
}

export function ScoreMeter({ prediction }) {
  const pctVal = distributionPct(prediction);
  return (
    <div className={`score ${level(pctVal)}`} title="Expected percentage of donation distributed before expiry">
      <div className="expiry-bar"><i style={{ width: `${Math.min(100, Math.max(0, pctVal))}%` }} /></div>
      <b>{pctVal.toFixed(2)}%</b>
    </div>
  );
}

export const Disclaimer = () => (
  <p className="muted small">Predictions estimate expected distribution before expiry to help prioritise donations. They never determine food safety.</p>
);

// Run + history for one donation (provider owner or admin).
export function PredictionPanel({ donationId }) {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api.donationPredictions(donationId), [donationId]);
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState(null);

  const run = async () => {
    setBusy(true); setRunError(null);
    try { await api.predict(donationId); toast('Prediction generated'); reload(); }
    catch (e) { setRunError(e); } finally { setBusy(false); }
  };

  return (
    <section className="panel">
      <header><h3>AI prediction</h3><button className="btn ghost" onClick={run} disabled={busy}>{busy ? 'Running…' : 'Run prediction'}</button></header>
      <ErrorNote error={runError || error} />
      {loading && <p className="muted">Loading…</p>}
      {data && data.length === 0 && <p className="muted">No predictions yet for this donation.</p>}
      {data && data.length > 0 && (
        <table className="table">
          <thead><tr><th>Expected distribution</th><th>Priority</th><th>Model</th><th>Generated</th></tr></thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id}>
                <td><ScoreMeter prediction={p} /></td>
                <td><PriorityBadge priority={priorityOf(p)} /></td>
                <td>{p.modelVersion || '—'}</td>
                <td>{fmtDate(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Disclaimer />
    </section>
  );
}

export default function Predictions() {
  const { user } = useAuth();
  // Admin: all predictions. Provider: pick one of own donations (API has no provider-wide list).
  return user.role === 'ADMIN' ? <AdminList /> : <ProviderPicker />;
}

function AdminList() {
  const { data, error, loading } = useLoad(() => api.allPredictions());
  return (
    <>
      <h1>AI predictions</h1>
      <p className="lead">Latest 100 expected distribution predictions across the platform.</p>
      <ErrorNote error={error} />
      {loading && <p className="muted">Loading…</p>}
      {data && data.length === 0 && <div className="empty"><p>No predictions yet. Open a donation and choose “Run prediction”.</p><Link className="btn primary" to="/listings">Go to donations</Link></div>}
      {data && data.length > 0 && (
        <table className="table">
          <thead><tr><th>Donation</th><th>Expected distribution</th><th>Priority</th><th>Model</th><th>Generated</th></tr></thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id}>
                <td><Link to={`/listings/${p.donationId}`}>#{p.donationId} {p.donation?.foodType}</Link></td>
                <td><ScoreMeter prediction={p} /></td>
                <td><PriorityBadge priority={priorityOf(p)} /></td>
                <td>{p.modelVersion || '—'}</td>
                <td>{fmtDate(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Disclaimer />
    </>
  );
}

function ProviderPicker() {
  const { data, error, loading } = useLoad(() => api.donations({ limit: 50 }));
  const [id, setId] = useState('');
  return (
    <>
      <h1>AI predictions</h1>
      <p className="lead">Pick one of your donations to estimate its expected distribution before expiry.</p>
      <ErrorNote error={error} />
      {loading && <p className="muted">Loading…</p>}
      {data && data.items.length === 0 && <div className="empty"><p>Add a donation first, then come back to run a prediction.</p><Link className="btn primary" to="/donations/new">Add a donation</Link></div>}
      {data && data.items.length > 0 && (
        <>
          <select aria-label="Donation" value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">Choose a donation…</option>
            {data.items.map((d) => <option key={d.id} value={d.id}>#{d.id} {d.foodType} ({d.status.toLowerCase()})</option>)}
          </select>
          {id && <PredictionPanel key={id} donationId={Number(id)} />}
        </>
      )}
    </>
  );
}
