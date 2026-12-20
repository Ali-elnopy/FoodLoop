import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { DonationImage, ErrorNote, ExpiryMeter, fmtDate, fmtQty, StatusBadge, useLoad } from '../components/ui.jsx';
import { PredictionPanel } from './Predictions.jsx';
import { useToast } from '../components/Toast.jsx';

export default function DonationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const { data: d, error, loading, reload } = useLoad(() => api.donation(id), [id]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const act = async (fn, okMsg, after) => {
    setBusy(true); setActionError(null);
    try { await fn(); toast(okMsg); after(); } catch (e) { setActionError(e); } finally { setBusy(false); }
  };

  if (loading) return <p className="muted">Loading…</p>;
  if (error) return <><ErrorNote error={error} /><Link to="/listings">Back to listings</Link></>;

  const isOwner = user.role === 'FOOD_PROVIDER' && d.providerId === user.id;
  const canPredict = user.role === 'ADMIN' || isOwner;

  return (
    <>
      <p className="crumb"><Link to="/listings">Food listings</Link> / #{d.id}</p>
      <div className="detail">
        <div className="detail-img"><DonationImage id={d.id} hasImage={!!d.imageKey} alt={d.foodType} /></div>
        <div>
          <div className="tile-top"><h1>{d.foodType}</h1><StatusBadge status={d.status} /></div>
          <dl className="facts">
            <dt>Quantity</dt><dd>{fmtQty(d.quantity, d.quantityUnit)}</dd>
            <dt>Category</dt><dd>{d.itemCategory?.replace(/_/g, ' ') || '—'}</dd>
            <dt>Storage</dt><dd>{d.itemStorage || '—'}</dd>
            <dt>Shelf life</dt><dd>{d.itemShelfLifeDays ? `${d.itemShelfLifeDays} days` : '—'}</dd>
            <dt>Value / unit</dt><dd>{d.itemValuePerUnit != null ? `$${Number(d.itemValuePerUnit).toFixed(2)}` : '—'}</dd>
            <dt>Donor type</dt><dd>{d.donorType?.replace(/_/g, ' ') || '—'}</dd>
            <dt>Expires</dt><dd>{fmtDate(d.expirationDate)}<ExpiryMeter expiration={d.expirationDate} /></dd>
            <dt>Provider</dt><dd>{d.provider?.fullName}</dd>
            <dt>Posted</dt><dd>{fmtDate(d.createdAt)}</dd>
          </dl>
          <ErrorNote error={actionError} />
          <div className="actions">
            {user.role === 'CHARITY' && d.status === 'AVAILABLE' && (
              <button className="btn primary" disabled={busy} onClick={() => act(() => api.createRequest(d.id), 'Request sent', () => nav('/requests'))}>
                Request collection
              </button>
            )}
            {isOwner && d.status === 'AVAILABLE' && (
              <button className="btn danger" disabled={busy}
                onClick={() => window.confirm('Cancel this donation? Pending requests will be rejected.') && act(() => api.cancelDonation(d.id), 'Donation cancelled', reload)}>
                Cancel donation
              </button>
            )}
            {(isOwner || user.role === 'ADMIN') && <Link className="btn ghost" to="/requests">View requests</Link>}
          </div>
        </div>
      </div>
      {canPredict && <PredictionPanel donationId={d.id} />}
    </>
  );
}
