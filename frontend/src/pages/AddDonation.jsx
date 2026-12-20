import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ErrorNote } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';

const UNITS = ['kg', 'g', 'L', 'portions', 'boxes', 'items'];
const CATEGORIES = [
  { value: 'produce', label: 'Produce' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'protein', label: 'Protein' },
  { value: 'canned', label: 'Canned' },
  { value: 'dry_goods', label: 'Dry goods' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'baby', label: 'Baby food' },
];
const STORAGES = [
  { value: 'ambient', label: 'Ambient (room temp)' },
  { value: 'chilled', label: 'Chilled (refrigerated)' },
  { value: 'frozen', label: 'Frozen' },
];
const DONOR_TYPES = [
  { value: 'grocery_partner', label: 'Grocery partner' },
  { value: 'food_drive', label: 'Food drive' },
  { value: 'farm', label: 'Farm' },
  { value: 'manufacturer', label: 'Manufacturer' },
];
const MAX_IMG = 5 * 1024 * 1024;

// datetime-local value, 24h from now by default
const defaultExpiry = () => {
  const d = new Date(Date.now() + 24 * 3_600_000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function AddDonation() {
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({
    foodType: '',
    quantity: '',
    quantityUnit: 'kg',
    expirationDate: defaultExpiry(),
    itemCategory: 'produce',
    itemStorage: 'ambient',
    itemShelfLifeDays: '7',
    itemValuePerUnit: '2.50',
    donorType: 'grocery_partner',
  });
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const pick = (e) => {
    const file = e.target.files[0];
    setError(null);
    if (!file) { setImage(null); setPreview(null); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError({ message: 'Use a JPEG, PNG or WebP image' }); e.target.value = ''; return; }
    if (file.size > MAX_IMG) { setError({ message: 'Image must be 5 MB or smaller' }); e.target.value = ''; return; }
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (new Date(f.expirationDate) <= new Date()) return setError({ message: 'Expiration must be in the future' });
    const fd = new FormData();
    fd.append('foodType', f.foodType);
    fd.append('quantity', f.quantity);
    fd.append('quantityUnit', f.quantityUnit);
    fd.append('expirationDate', new Date(f.expirationDate).toISOString());
    fd.append('itemCategory', f.itemCategory);
    fd.append('itemStorage', f.itemStorage);
    fd.append('itemShelfLifeDays', f.itemShelfLifeDays);
    fd.append('itemValuePerUnit', f.itemValuePerUnit);
    fd.append('donorType', f.donorType);
    if (image) fd.append('image', image);
    setBusy(true);
    try {
      const d = await api.createDonation(fd);
      toast('Donation published');
      nav(`/listings/${d.id}`);
    } catch (err) { setError(err); setBusy(false); }
  };

  return (
    <>
      <h1>Add a donation</h1>
      <p className="lead">Charities see it as soon as you publish.</p>
      <form className="form" onSubmit={submit}>
        <label>Food type<input value={f.foodType} onChange={set('foodType')} maxLength={100} placeholder="e.g. Fresh vegetables" required /></label>
        <div className="row2">
          <label>Quantity<input type="number" min="0.01" step="any" value={f.quantity} onChange={set('quantity')} required /></label>
          <label>Unit<select value={f.quantityUnit} onChange={set('quantityUnit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
        </div>
        <div className="row-even">
          <label>Category
            <select value={f.itemCategory} onChange={set('itemCategory')}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label>Storage condition
            <select value={f.itemStorage} onChange={set('itemStorage')}>
              {STORAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <div className="row-even">
          <label>Original shelf life (days)
            <input type="number" min="1" max="3650" step="1" value={f.itemShelfLifeDays} onChange={set('itemShelfLifeDays')} required />
          </label>
          <label>Est. value per unit ($)
            <input type="number" min="0.01" step="0.01" value={f.itemValuePerUnit} onChange={set('itemValuePerUnit')} required />
          </label>
        </div>
        <div className="row-even">
          <label>Donor type
            <select value={f.donorType} onChange={set('donorType')}>
              {DONOR_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
          <label>Expires<input type="datetime-local" value={f.expirationDate} onChange={set('expirationDate')} required /></label>
        </div>
        <label>Photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} /></label>
        {preview && <img className="preview" src={preview} alt="Selected donation" />}
        <ErrorNote error={error} />
        <div className="actions">
          <button className="btn primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish donation'}</button>
          <button type="button" className="btn ghost" onClick={() => nav(-1)}>Cancel</button>
        </div>
      </form>
    </>
  );
}
