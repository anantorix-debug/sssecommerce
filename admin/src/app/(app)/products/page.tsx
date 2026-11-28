'use client';

import { Box, Download, Plus, Search, Star, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCan } from '@/components/staff';
import { Badge, Button, Card, ErrorBox, FilterTabs, Input, Loading, Modal, PageHeader, Pager, Select, StatusBadge, Table, btn, useToast } from '@/components/ui';
import { api, date, inr, message, useApi } from '@/lib/api';
import { BulkBar, ImportProducts, type Scope } from './BulkTools';

interface Row {
  id: string;
  name: string;
  slug: string;
  status: string;
  category: string;
  minPrice: number;
  variantCount: number;
  available: number;
  image: string | null;
  has3d: boolean;
  featured: boolean;
  ratingAvg: number;
  updatedAt: string;
}

export default function ProductsPage() {
  const router = useRouter();
  const can = useCan();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = `${status ? `&status=${status}` : ''}${search ? `&q=${encodeURIComponent(search)}` : ''}`;
  const { data, error, reload } = useApi<{ items: Row[]; page: number; pageCount: number; total: number }>(`/products?page=${page}${query}`);
  const { data: categories } = useApi<{ id: string; name: string; parentId: string | null }[]>('/categories');
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [draft, setDraft] = useState({ name: '', categoryId: '' });
  const [busy, setBusy] = useState(false);
  // Ticked products on this page, or "every product matching the filter".
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const clearSelection = () => { setSelected(new Set()); setAllMatching(false); };
  const refilter = (fn: () => void) => { fn(); setPage(1); clearSelection(); };

  const catOptions = (categories ?? []).flatMap((c) => (c.parentId ? [] : [c, ...(categories ?? []).filter((x) => x.parentId === c.id)])).map((c) => ({ value: c.id, label: c.parentId ? `— ${c.name}` : c.name }));
  const editable = can('catalog.write');
  const pageIds = data?.items.map((r) => r.id) ?? [];
  const pageAll = pageIds.length > 0 && pageIds.every((x) => selected.has(x));
  const scope: Scope = allMatching ? { filter: { ...(status ? { status } : {}), ...(search ? { q: search } : {}) } } : { ids: [...selected] };
  const count = allMatching ? data?.total ?? 0 : selected.size;
  const toggle = (rowId: string) => setSelected((s) => { const n = new Set(s); if (n.has(rowId)) n.delete(rowId); else n.add(rowId); setAllMatching(false); return n; });

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything in the catalogue. Drafts are hidden from the store until published."
        actions={
          <>
            <a href={`/api/admin/product-bulk/export.csv?${query.slice(1)}`} className={btn('secondary')}>
              <Download className="h-4 w-4" /> Export CSV
            </a>
            {editable && (
              <>
                <Button onClick={() => setImporting(true)}><Upload className="h-4 w-4" /> Import CSV</Button>
                <Button variant="primary" onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" /> New product
                </Button>
              </>
            )}
          </>
        }
      />
      <div className="mb-4">
        <FilterTabs value={status} onChange={(v) => refilter(() => setStatus(v))} options={[{ value: '', label: 'All' }, { value: 'ACTIVE', label: 'Live' }, { value: 'DRAFT', label: 'Drafts' }, { value: 'ARCHIVED', label: 'Archived' }]} />
      </div>
      <Card padded={false}>
        <form className="relative border-b border-line p-4" onSubmit={(e) => { e.preventDefault(); refilter(() => setSearch(q)); }}>
          <Search className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product name or SKU" aria-label="Search products" className="h-10 w-full max-w-md rounded-lg border border-line-strong pl-9 pr-3 text-[0.86rem]" />
        </form>
        <ErrorBox message={error} />
        {editable && count > 0 && <BulkBar scope={scope} count={count} categories={catOptions} onDone={() => { clearSelection(); void reload(); }} onClear={clearSelection} />}
        {editable && pageAll && !allMatching && data && data.total > pageIds.length && (
          <div className="border-b border-line px-4 py-2 text-[0.8rem] text-muted">
            All {pageIds.length} on this page are selected.{' '}
            <button className="font-medium text-accent hover:underline" onClick={() => setAllMatching(true)}>Select all {data.total} matching products</button>
          </div>
        )}
        {!data ? (
          <Loading />
        ) : (
          <>
            <Table
              rows={data.items}
              rowHref={(r) => `/products/${r.id}`}
              columns={[
                ...(editable
                  ? [{
                      key: 'sel',
                      className: 'w-10',
                      label: <input type="checkbox" aria-label="Select all on this page" className="h-4 w-4 accent-accent" checked={pageAll || allMatching} onChange={() => { setAllMatching(false); setSelected(pageAll ? new Set() : new Set(pageIds)); }} />,
                      render: (r: Row) => <input type="checkbox" aria-label={`Select ${r.name}`} className="h-4 w-4 accent-accent" checked={allMatching || selected.has(r.id)} onChange={() => toggle(r.id)} />,
                    }]
                  : []),
                {
                  key: 'p',
                  label: 'Product',
                  render: (r) => (
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-10 shrink-0 overflow-hidden rounded-md bg-canvas">{r.image && <img src={r.image} alt="" className="h-full w-full object-cover" />}</div>
                      <div>
                        <Link href={`/products/${r.id}`} className="flex items-center gap-1.5 font-medium hover:text-accent">
                          {r.name} {r.featured && <Star className="h-3.5 w-3.5 fill-current text-clay" aria-label="Featured" />} {r.has3d && <Box className="h-3.5 w-3.5 text-accent" aria-label="Has 3D model" />}
                        </Link>
                        <p className="text-[0.76rem] text-muted">{r.category} · {r.variantCount} variant{r.variantCount === 1 ? '' : 's'}</p>
                      </div>
                    </div>
                  ),
                },
                { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} label={r.status === 'ACTIVE' ? 'Live' : undefined} /> },
                { key: 'st', label: 'Available', className: 'text-right', render: (r) => (r.available <= 0 ? <Badge tone="danger">Out of stock</Badge> : r.available <= 3 ? <Badge tone="warning">{r.available} left</Badge> : <span className="tabular">{r.available}</span>) },
                { key: 'pr', label: 'From', className: 'text-right', render: (r) => <span className="tabular">{inr(r.minPrice)}</span> },
                { key: 'u', label: 'Updated', render: (r) => <span className="text-muted">{date(r.updatedAt)}</span> },
              ]}
              empty={<p className="p-10 text-center text-muted">No products match.</p>}
            />
            <Pager page={data.page} pageCount={data.pageCount} total={data.total} onPage={(p) => { setPage(p); if (!allMatching) setSelected(new Set()); }} />
          </>
        )}
      </Card>
      <ImportProducts open={importing} onClose={() => setImporting(false)} onDone={() => void reload()} />
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New product"
        footer={
          <>
            <Button onClick={() => setCreating(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={draft.name.trim().length < 2 || !draft.categoryId}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api<{ id: string }>('/products', { method: 'POST', json: draft });
                  router.push(`/products/${r.id}`);
                } catch (err) {
                  toast(message(err), 'error');
                  setBusy(false);
                }
              }}
            >
              Create draft
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Input label="Product name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Kerala Teak Bench" autoFocus />
          <Select label="Category" value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })} options={[{ value: '', label: 'Choose a category' }, ...catOptions]} />
          <p className="text-[0.8rem] text-muted">The product starts as a hidden draft. Add images, finishes, prices and stock, then publish.</p>
        </div>
      </Modal>
    </>
  );
}
