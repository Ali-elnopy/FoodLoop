import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { DonationImage, ErrorNote, ExpiryMeter, fmtQty, Pager, StatusBadge, useLoad } from '../components/ui.jsx';

const FILTERS = ['', 'AVAILABLE', 'RESERVED', 'COLLECTED', 'EXPIRED', 'CANCELLED'];

export default function Listings() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, error, loading } = useLoad(
    () => api.donations({ page, limit: 12, ...(status && user.role !== 'CHARITY' ? { status } : {}) }),
    [page, status],
  );

  return (
    <>
      <div className="title-row">
        <h1>{user.role === 'FOOD_PROVIDER' ? 'My donations' : user.role === 'CHARITY' ? 'Available food' : 'All donations'}</h1>
        {user.role !== 'CHARITY' && (
          <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            {FILTERS.map((s) => <option key={s} value={s}>{s ? s.charAt(0) + s.slice(1).toLowerCase() : 'All statuses'}</option>)}
          </select>
        )}
      </div>
      <ErrorNote error={error} />
      {loading && <p className="muted">Loading…</p>}
      {data && data.items.length === 0 && (
        <div className="empty">
          <p>{user.role === 'CHARITY' ? 'Nothing is available right now. New donations appear here as providers post them.' : 'No donations match this view.'}</p>
          {user.role === 'FOOD_PROVIDER' && <Link className="btn primary" to="/donations/new">Add a donation</Link>}
        </div>
      )}
      {data && data.items.length > 0 && (
        <>
          <div className="tiles">
            {data.items.map((d) => (
              <Link key={d.id} to={`/listings/${d.id}`} className="tile">
                <div className="tile-img"><DonationImage id={d.id} hasImage={!!d.imageKey} alt={d.foodType} /></div>
                <div className="tile-body">
                  <div className="tile-top"><h3>{d.foodType}</h3><StatusBadge status={d.status} /></div>
                  <p className="qty">{fmtQty(d.quantity, d.quantityUnit)}</p>
                  {user.role !== 'FOOD_PROVIDER' && <p className="muted small">from {d.provider?.fullName}</p>}
                  <ExpiryMeter expiration={d.expirationDate} />
                </div>
              </Link>
            ))}
          </div>
          <Pager page={data.page} limit={data.limit} total={data.total} onChange={setPage} />
        </>
      )}
    </>
  );
}
