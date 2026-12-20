import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorNote, fmtDate, fmtQty, StatusBadge, useLoad } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';

const FILTERS = ['', 'PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED', 'CANCELLED'];

export default function Requests() {
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useLoad(() => api.requests(status ? { status } : {}), [status]);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  const run = async (r, action, msg) => {
    setBusyId(r.id); setActionError(null);
    try { await api.requestAction(r.id, action); toast(msg); reload(); }
    catch (e) { setActionError(e); reload(); } finally { setBusyId(null); }
  };

  const actions = (r) => {
    const dis = busyId === r.id;
    if (user.role === 'FOOD_PROVIDER') {
      if (r.status === 'PENDING') return (<>
        <button className="btn primary sm" disabled={dis} onClick={() => run(r, 'accept', 'Request accepted')}>Accept</button>
        <button className="btn ghost sm" disabled={dis} onClick={() => run(r, 'reject', 'Request rejected')}>Reject</button>
      </>);
      if (r.status === 'ACCEPTED') return <button className="btn primary sm" disabled={dis} onClick={() => run(r, 'complete', 'Marked as collected')}>Mark collected</button>;
    }
    if (user.role === 'CHARITY' && ['PENDING', 'ACCEPTED'].includes(r.status))
      return <button className="btn ghost sm" disabled={dis} onClick={() => window.confirm('Cancel this request?') && run(r, 'cancel', 'Request cancelled')}>Cancel</button>;
    return null;
  };

  return (
    <>
      <div className="title-row">
        <h1>{user.role === 'CHARITY' ? 'My requests' : user.role === 'FOOD_PROVIDER' ? 'Requests for my donations' : 'All requests'}</h1>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {FILTERS.map((s) => <option key={s} value={s}>{s ? s.charAt(0) + s.slice(1).toLowerCase() : 'All statuses'}</option>)}
        </select>
      </div>
      <ErrorNote error={error || actionError} />
      {loading && <p className="muted">Loading…</p>}
      {data && data.length === 0 && (
        <div className="empty">
          <p>{user.role === 'CHARITY' ? 'You haven’t requested anything yet.' : 'No requests here yet.'}</p>
          {user.role === 'CHARITY' && <Link className="btn primary" to="/listings">Browse available food</Link>}
        </div>
      )}
      {data && data.length > 0 && (
        <div className="scroll">
          <table className="table">
            <thead><tr><th>Donation</th><th>Quantity</th>{user.role !== 'CHARITY' && <th>Charity</th>}<th>Requested</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/listings/${r.donationId}`}>{r.donation.foodType}</Link></td>
                  <td>{fmtQty(r.donation.quantity, r.donation.quantityUnit)}</td>
                  {user.role !== 'CHARITY' && <td>{r.charity.fullName}</td>}
                  <td>{fmtDate(r.requestedAt)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="row-actions">{actions(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
