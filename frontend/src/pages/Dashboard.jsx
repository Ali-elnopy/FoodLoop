import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorNote, fmtDate, StatusBadge, useLoad } from '../components/ui.jsx';
import { distributionPct, PriorityBadge, priorityOf } from './Predictions.jsx';

const DONATION_ORDER = ['AVAILABLE', 'RESERVED', 'COLLECTED', 'EXPIRED', 'CANCELLED'];
const REQUEST_ORDER = ['PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED', 'CANCELLED'];

function Distribution({ title, total, counts, order }) {
  return (
    <section className="panel">
      <header><h3>{title}</h3><span className="big">{total}</span></header>
      <div className="stack-bar" aria-hidden="true">
        {order.map((s) => (counts[s] ? <i key={s} className={`s-${s.toLowerCase()}`} style={{ flex: counts[s] }} /> : null))}
      </div>
      <ul className="dist">
        {order.map((s) => (
          <li key={s}><StatusBadge status={s} /><b>{counts[s] || 0}</b></li>
        ))}
      </ul>
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading } = useLoad(() => api.overview());

  return (
    <>
      <h1>Hello, {user.fullName}</h1>
      {user.role === 'FOOD_PROVIDER' && <p className="lead">Your donations and the requests waiting on you. <Link to="/donations/new">Add a donation</Link></p>}
      {user.role === 'CHARITY' && <p className="lead">Your requests so far. <Link to="/listings">Browse available food</Link></p>}
      {user.role === 'ADMIN' && <p className="lead">Platform-wide activity (read only).</p>}
      <ErrorNote error={error} />
      {loading && <p className="muted">Loading…</p>}
      {data && (
        <>
          <div className="grid2">
            <Distribution title="Donations" total={data.totalDonations} counts={data.donationsByStatus} order={DONATION_ORDER} />
            <Distribution title="Collection requests" total={data.totalRequests} counts={data.requestsByStatus} order={REQUEST_ORDER} />
          </div>
          {user.role === 'ADMIN' && (
            <section className="panel">
              <header><h3>Latest AI predictions</h3><Link to="/predictions">See all</Link></header>
              {data.recentPredictions?.length ? (
                <table className="table">
                  <thead><tr><th>Donation</th><th>Expected distribution</th><th>Priority</th><th>Generated</th></tr></thead>
                  <tbody>
                    {data.recentPredictions.map((p) => (
                      <tr key={p.id}>
                        <td><Link to={`/listings/${p.donationId}`}>#{p.donationId} {p.donation?.foodType || ''}</Link></td>
                        <td>{distributionPct(p).toFixed(2)}%</td>
                        <td><PriorityBadge priority={priorityOf(p)} /></td>
                        <td>{fmtDate(p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="muted">No predictions yet. Providers and admins can run one from a donation page.</p>}
            </section>
          )}
        </>
      )}
    </>
  );
}
