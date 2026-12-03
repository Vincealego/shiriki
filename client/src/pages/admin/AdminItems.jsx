import { useState } from 'react';
import PageHeader from '../../components/PageHeader';
import Spinner from '../../components/Spinner';
import Alert from '../../components/Alert';
import SearchBar from '../../components/SearchBar';
import Pagination from '../../components/Pagination';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';

const EMPTY = { name: '', brand: '', assetTag: '', description: '', imageUrl: '', condition: 'GOOD', replacementValue: '', co2PerLoanKg: '', totalUnits: 1, categoryId: '' };

export default function AdminItems() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null); // null = closed; {id?} = editing
  const [msg, setMsg] = useState({ text: '' });
  const items = useAsync(() => api(`/items?limit=15&page=${page}${search ? `&search=${encodeURIComponent(search)}` : ''}`), [search, page]);
  const categories = useAsync(() => api('/categories'), []);

  const save = async (e) => {
    e.preventDefault();
    const body = {
      name: form.name, assetTag: form.assetTag.toUpperCase(), condition: form.condition,
      totalUnits: Number(form.totalUnits),
      ...(form.brand && { brand: form.brand }),
      ...(form.replacementValue !== '' && { replacementValue: Number(form.replacementValue) }),
      ...(form.co2PerLoanKg !== '' && { co2PerLoanKg: Number(form.co2PerLoanKg) }),
      ...(form.description && { description: form.description }),
      ...(form.imageUrl && { imageUrl: form.imageUrl }),
      ...(form.categoryId && { categoryId: Number(form.categoryId) }),
    };
    try {
      await api(form.id ? `/items/${form.id}` : '/items', { method: form.id ? 'PATCH' : 'POST', body });
      setMsg({ type: 'success', text: `“${form.name}” ${form.id ? 'updated' : 'added'}.` });
      setForm(null);
      items.reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete “${b.name}”? This also removes its loan history.`)) return;
    try {
      await api(`/items/${b.id}`, { method: 'DELETE' });
      items.reload();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const edit = (b) => setForm({ ...EMPTY, ...b, description: b.description ?? '', imageUrl: b.imageUrl ?? '', brand: b.brand ?? '', categoryId: b.categoryId ?? '' });
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <>
      <PageHeader title="Manage the shelf" actions={<button className="btn btn-primary" onClick={() => setForm({ ...EMPTY })}>+ Add item</button>} />
      <Alert type={msg.type} onClose={() => setMsg({ text: '' })}>{msg.text}</Alert>

      {form && (
        <form className="card form form-grid" onSubmit={save}>
          <h2 className="card-title full">{form.id ? 'Edit item' : 'New item'}</h2>
          <label>Name<input required {...f('name')} /></label>
          <label>Brand<input {...f('brand')} /></label>
          <label>Asset tag<input required {...f('assetTag')} placeholder="SHR-PWR-001" pattern="[A-Za-z]{3}-[A-Za-z]{3}-[0-9]{3}" /></label>
          <label>Category
            <select {...f('categoryId')}>
              <option value="">—</option>
              {categories.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <label>Total units<input type="number" min="1" required {...f('totalUnits')} /></label>
          <label>Condition
            <select {...f('condition')}>
              <option value="NEW">Like new</option>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
            </select>
          </label>
          <label>Replacement value (KES)<input type="number" min="0" {...f('replacementValue')} />
            <span className="hint">What it would cost to buy new, used for &quot;money saved&quot;</span>
          </label>
          <label>CO₂e saved per loan (kg)<input type="number" min="0" step="0.1" {...f('co2PerLoanKg')} />
            <span className="hint">Estimated emissions avoided by not buying one</span>
          </label>
          <label className="full">Photo URL (optional)<input type="url" {...f('imageUrl')} /></label>
          <label className="full">Description<textarea rows="3" {...f('description')} /></label>
          <div className="full actions">
            <button className="btn btn-primary">Save</button>
            <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <SearchBar value={search} onSearch={(s) => { setSearch(s); setPage(1); }} />
      {items.loading && !items.data ? <Spinner /> : items.data && (
        <>
          <div className="table-wrap card">
            <table className="table">
              <thead><tr><th>Item</th><th>Brand</th><th>Category</th><th className="num">Available</th><th /></tr></thead>
              <tbody>
                {items.data.data.map((b) => (
                  <tr key={b.id}>
                    <td data-label="Item"><strong>{b.name}</strong><div className="muted small">{b.assetTag}</div></td>
                    <td data-label="Brand">{b.brand ?? '—'}</td>
                    <td data-label="Category">{b.category ? `${b.category.icon ?? ''} ${b.category.name}` : '—'}</td>
                    <td data-label="Available" className="num">{b.availableUnits} / {b.totalUnits}</td>
                    <td className="row-actions">
                      <button className="btn btn-ghost btn-sm" onClick={() => edit(b)}>Edit</button>
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => remove(b)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={items.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}
