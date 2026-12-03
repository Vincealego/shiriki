import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import SearchBar from '../components/SearchBar';
import ItemGrid from '../components/ItemGrid';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import ImpactStats from '../components/ImpactStats';
import { api } from '../lib/api';
import { useAsync } from '../lib/useAsync';

export default function HomePage() {
  // Filters live in the URL, so searches are shareable and survive refresh/back.
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const categoryId = params.get('categoryId') ?? '';
  const available = params.get('available') === 'true';
  const page = Number(params.get('page') ?? 1);

  const update = useCallback(
    (changes) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(changes).forEach(([k, v]) => (v === '' || v === false || v == null ? next.delete(k) : next.set(k, String(v))));
        if (!('page' in changes)) next.delete('page');
        return next;
      });
    },
    [setParams],
  );
  const onSearch = useCallback((text) => update({ search: text }), [update]);

  const impact = useAsync(() => api('/impact'), []);
  const categories = useAsync(() => api('/categories'), []);
  const items = useAsync(() => {
    const q = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) q.set('search', search);
    if (categoryId) q.set('categoryId', categoryId);
    if (available) q.set('available', 'true');
    return api(`/items?${q}`);
  }, [search, categoryId, available, page]);

  return (
    <>
      <section className="hero">
        <span className="sdg-badge">UN SDG 12 · Responsible Consumption &amp; Production</span>
        <h1>Borrow it. Don&apos;t buy it.</h1>
        <p className="muted">
          Shiriki is our neighbourhood&apos;s shared shelf of tools and equipment. Most of these things sit idle for
          months, so we share them, which means less waste, less money spent and fewer emissions.
        </p>
        <SearchBar value={search} onSearch={onSearch} />
        <div className="filters">
          <select aria-label="Filter by category" value={categoryId} onChange={(e) => update({ categoryId: e.target.value })}>
            <option value="">All categories</option>
            {categories.data?.map((g) => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
          </select>
          <label className="checkbox">
            <input type="checkbox" checked={available} onChange={(e) => update({ available: e.target.checked })} />
            Available now
          </label>
          {items.data && <span className="muted result-count">{items.data.meta.total} items</span>}
        </div>
      </section>

      {impact.data && (
        <section className="impact-band" aria-label="Community impact">
          <h2 className="impact-heading">Our community&apos;s impact so far</h2>
          <ImpactStats impact={impact.data} extra={[{ value: impact.data.members, label: 'neighbours sharing' }]} />
        </section>
      )}

      <Alert>{items.error?.message}</Alert>
      {items.loading && !items.data ? (
        <Spinner />
      ) : items.data?.data.length === 0 ? (
        <EmptyState icon="🔎" title="Nothing matches your search">Try another name, brand or category, or ask a steward to add it.</EmptyState>
      ) : (
        items.data && (
          <>
            <ItemGrid items={items.data.data} />
            <Pagination page={page} totalPages={items.data.meta.totalPages} onChange={(p) => update({ page: p })} />
          </>
        )
      )}
    </>
  );
}
