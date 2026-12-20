import { useEffect, useState } from 'react';
import { api } from '../api';

export const ROLE_LABEL = { FOOD_PROVIDER: 'Food provider', CHARITY: 'Charity', ADMIN: 'Administrator' };

export const fmtDate = (d) =>
  new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const fmtQty = (q, unit) => `${Number(q).toLocaleString()} ${unit}`;

export function timeLeft(expiration) {
  const ms = new Date(expiration).getTime() - Date.now();
  if (ms <= 0) return { text: 'Expired', hours: 0, urgent: true };
  const h = ms / 3_600_000;
  if (h < 1) return { text: `${Math.max(1, Math.round(ms / 60000))} min left`, hours: h, urgent: true };
  if (h < 48) return { text: `${Math.floor(h)} h left`, hours: h, urgent: h < 12 };
  return { text: `${Math.floor(h / 24)} days left`, hours: h, urgent: false };
}

export function StatusBadge({ status }) {
  return <span className={`badge s-${status.toLowerCase()}`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>;
}

// Shows how much shelf life remains, relative to a 72h window.
export function ExpiryMeter({ expiration }) {
  const t = timeLeft(expiration);
  const pct = Math.min(100, Math.round((t.hours / 72) * 100));
  return (
    <div className={`expiry ${t.urgent ? 'urgent' : ''}`}>
      <div className="expiry-bar"><i style={{ width: `${pct}%` }} /></div>
      <span>{t.text}</span>
    </div>
  );
}

// Images live in a private bucket; the API hands out a short-lived signed URL.
export function DonationImage({ id, hasImage, alt }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    if (!hasImage) return;
    api.donationImage(id).then((d) => live && setUrl(d.url)).catch(() => {});
    return () => { live = false; };
  }, [id, hasImage]);
  if (!hasImage || !url) return <div className="img-empty" aria-hidden="true">{hasImage ? '' : 'No photo'}</div>;
  return <img src={url} alt={alt} loading="lazy" />;
}

export function Pager({ page, limit, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}

export const ErrorNote = ({ error }) =>
  error ? <p className="error-note" role="alert">{error.message}{error.errors?.length ? `: ${error.errors.map((e) => e.message).join(', ')}` : ''}</p> : null;

// Small data-loading hook: { data, error, loading, reload }
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then((data) => live && setState({ data, error: null, loading: false }))
        .catch((error) => live && setState({ data: null, error, loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}
