'use client';

import { Archive, CheckCircle2, Download, EyeOff, FolderTree, IndianRupee, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, ErrorBox, Input, Modal, Select, Table, Toggle, useToast } from '@/components/ui';
import { api, message, useApi } from '@/lib/api';

export type Scope = { ids: string[] } | { filter: { q?: string; status?: string } };
type Skipped = { id: string; name: string; reason: string };
type ActionResult = { matched: number; changed: number; skipped: Skipped[] };

const COLUMNS = 'sku,product_name,variant_title,category,status,price,mrp,stock,brand,tagline,description,materials,length_cm,width_cm,height_cm,weight_kg,lead_time_days,hsn_code,gst_rate,warranty_months,variant_active';

/** A two-row example so staff see how variants of one product and plain products look. */
export function downloadProductTemplate() {
  const csv = [
    COLUMNS,
    'SOFA-001-GRY,Teak Three-Seater Sofa,Grey fabric,Sofas,Draft,45999,59999,5,SSS Furniture,Solid teak frame,"Three-seater sofa with a solid teak frame and removable covers.",Teak wood; cotton blend,210,90,85,48,7,9401,18,12,yes',
    'SOFA-001-BLU,Teak Three-Seater Sofa,Blue fabric,Sofas,Draft,45999,59999,3,,,,,,,,,,,,,yes',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: 'product-import-template.csv' }).click();
  URL.revokeObjectURL(url);
}

// ── Bulk actions bar ──

export function BulkBar({ scope, count, categories, onDone, onClear }: { scope: Scope; count: number; categories: { value: string; label: string }[]; onDone: () => void; onClear: () => void }) {
  const toast = useToast();
  const [dialog, setDialog] = useState<null | 'category' | 'price' | 'delete'>(null);
  const [categoryId, setCategoryId] = useState('');
  const [mode, setMode] = useState<'percent' | 'amount'>('percent');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ title: string; r: ActionResult } | null>(null);

  const run = async (title: string, action: object) => {
    setBusy(true);
    try {
      const r = await api<ActionResult>('/product-bulk/actions', { method: 'POST', json: { ...scope, action } });
      setDialog(null);
      if (r.skipped.length) setResult({ title, r });
      else toast(`${title}: ${r.changed} product${r.changed === 1 ? '' : 's'} done.`);
      onDone();
    } catch (err) {
      toast(message(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const n = `${count} product${count === 1 ? '' : 's'}`;
  const amount = Number(value);
  const priceOk = value.trim() !== '' && Number.isFinite(amount) && amount !== 0 && (mode === 'amount' || amount > -100);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft/40 px-4 py-2.5">
        <span className="text-[0.82rem] font-medium">{n} selected</span>
        <button className="text-[0.8rem] text-muted underline hover:text-ink" onClick={onClear}>Clear</button>
        <span className="mx-1 h-5 w-px bg-line" />
        <Button size="sm" loading={busy && !dialog} onClick={() => run('Set live', { type: 'status', status: 'ACTIVE' })}><CheckCircle2 className="h-4 w-4" /> Set live</Button>
        <Button size="sm" onClick={() => run('Set to draft', { type: 'status', status: 'DRAFT' })}><EyeOff className="h-4 w-4" /> Draft</Button>
        <Button size="sm" onClick={() => run('Archive', { type: 'status', status: 'ARCHIVED' })}><Archive className="h-4 w-4" /> Archive</Button>
        <Button size="sm" onClick={() => setDialog('category')}><FolderTree className="h-4 w-4" /> Category</Button>
        <Button size="sm" onClick={() => setDialog('price')}><IndianRupee className="h-4 w-4" /> Price</Button>
        <Button size="sm" variant="danger" onClick={() => setDialog('delete')}><Trash2 className="h-4 w-4" /> Delete</Button>
      </div>

      <Modal open={dialog === 'category'} onClose={() => setDialog(null)} title={`Move ${n} to a category`} footer={<><Button onClick={() => setDialog(null)}>Cancel</Button><Button variant="primary" loading={busy} disabled={!categoryId} onClick={() => run('Category changed', { type: 'category', categoryId })}>Move</Button></>}>
        <Select label="New category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={[{ value: '', label: 'Choose a category' }, ...categories]} />
      </Modal>

      <Modal open={dialog === 'price'} onClose={() => setDialog(null)} title={`Change prices of ${n}`} footer={<><Button onClick={() => setDialog(null)}>Cancel</Button><Button variant="primary" loading={busy} disabled={!priceOk} onClick={() => run('Prices changed', { type: 'price', mode, value: amount })}>Change prices</Button></>}>
        <div className="grid gap-4">
          <Select label="Change by" value={mode} onChange={(e) => setMode(e.target.value as 'percent' | 'amount')} options={[{ value: 'percent', label: 'Percent (%)' }, { value: 'amount', label: 'Amount (₹)' }]} />
          <Input label={mode === 'percent' ? 'Percent' : 'Rupees'} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.-]/g, ''))} placeholder={mode === 'percent' ? 'e.g. 10 or -15' : 'e.g. 500 or -1000'} hint="Use a minus sign to lower prices. Every variant changes, rounded to whole rupees. A product is skipped if a price would go above its MRP or below ₹1." />
        </div>
      </Modal>

      <Modal open={dialog === 'delete'} onClose={() => setDialog(null)} title={`Delete ${n}?`} footer={<><Button onClick={() => setDialog(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={() => run('Deleted', { type: 'delete' })}>Delete for good</Button></>}>
        <div className="grid gap-2 text-[0.86rem]">
          <p>This removes the products, their variants and stock records. It cannot be undone.</p>
          <p className="text-muted">Live products, and products with orders or reviews, are kept and listed afterwards. Set those to Draft or Archive instead.</p>
        </div>
      </Modal>

      <Modal open={result !== null} onClose={() => setResult(null)} title={result?.title ?? ''} wide footer={<Button variant="primary" onClick={() => setResult(null)}>Done</Button>}>
        {result && (
          <div className="grid gap-4">
            <p className="text-[0.86rem]"><b>{result.r.changed}</b> of {result.r.matched} done. <b>{result.r.skipped.length}</b> skipped:</p>
            <Table rows={result.r.skipped} columns={[{ key: 'n', label: 'Product', render: (s) => s.name }, { key: 'r', label: 'Why', render: (s) => <span className="text-[0.82rem] text-muted">{s.reason}</span> }]} />
          </div>
        )}
      </Modal>
    </>
  );
}

// ── CSV import ──

type ImportRow = { rowNumber: number; sku: string; action: 'create' | 'add-variant' | 'update' | 'unchanged' | 'error'; product: string; changes: string[]; errors: string[]; warnings: string[] };
type ImportResult = { dryRun: boolean; summary: { rows: number; newProducts: number; newVariants: number; updated: number; unchanged: number; errors: number; newCategories: string[] }; rows: ImportRow[] };
const ACTION: Record<ImportRow['action'], { label: string; tone: 'success' | 'info' | 'danger' | 'neutral' | 'accent' }> = {
  create: { label: 'New', tone: 'success' }, 'add-variant': { label: 'New variant', tone: 'success' }, update: { label: 'Update', tone: 'info' }, unchanged: { label: 'No change', tone: 'neutral' }, error: { label: 'Error', tone: 'danger' },
};

export function ImportProducts({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { data: locations } = useApi<{ id: string; name: string; city: string; isActive: boolean }[]>(open ? '/locations' : null);
  const [file, setFile] = useState<File | null>(null);
  const [locationId, setLocationId] = useState('');
  const [createCategories, setCreateCategories] = useState(false);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => { setFile(null); setPreview(null); setError(null); };
  const close = () => { reset(); onClose(); };

  const send = async (dryRun: boolean) => {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    body.append('dryRun', String(dryRun));
    body.append('createCategories', String(createCategories));
    if (locationId) body.append('locationId', locationId);
    setBusy(true);
    setError(null);
    try {
      const r = await api<ImportResult>('/product-bulk/import', { method: 'POST', body });
      if (dryRun) setPreview(r);
      else {
        toast(`Imported: ${r.summary.newProducts} new products, ${r.summary.newVariants} new SKUs, ${r.summary.updated} updated.`);
        onDone();
        close();
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const s = preview?.summary;
  return (
    <Modal
      open={open}
      onClose={close}
      title="Import products from CSV"
      wide
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          {preview && !s?.errors && (s!.newVariants + s!.updated > 0) ? (
            <Button variant="primary" loading={busy} onClick={() => send(false)}>Import {s!.newVariants + s!.updated} rows</Button>
          ) : (
            <Button variant="primary" loading={busy} disabled={!file} onClick={() => send(true)}><Upload className="h-4 w-4" /> Check file</Button>
          )}
        </>
      }
    >
      <div className="grid gap-5">
        <div className="grid gap-1 text-[0.84rem] text-muted">
          <p>One row per SKU. A new SKU creates a product (rows with the same product name become its variants). An existing SKU is updated, and empty cells are left as they are.</p>
          <p>New products start as <b>Draft</b>. Add images, then publish. Prices are in rupees.</p>
          <p><button type="button" className="text-accent hover:underline" onClick={downloadProductTemplate}><Download className="mr-1 inline h-3.5 w-3.5" />Download the template</button>, or export your products and edit that file.</p>
        </div>

        <div className="grid gap-1.5">
          <label className="text-[0.78rem] font-medium text-ink-soft" htmlFor="product-csv">CSV file</label>
          <input id="product-csv" type="file" accept=".csv,text/csv" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); setError(null); }} className="text-[0.84rem] file:mr-3 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:py-2 file:text-[0.82rem]" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Stock location (for the stock column)" value={locationId} onChange={(e) => { setLocationId(e.target.value); setPreview(null); }} options={[{ value: '', label: 'Only location / none' }, ...(locations ?? []).filter((l) => l.isActive).map((l) => ({ value: l.id, label: `${l.name}, ${l.city}` }))]} />
          <div className="pt-6"><Toggle checked={createCategories} onChange={(v) => { setCreateCategories(v); setPreview(null); }} label="Create missing categories" hint="Otherwise unknown categories are errors." /></div>
        </div>

        <ErrorBox message={error} />

        {s && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2 text-[0.82rem]">
              <Badge tone="success">{s.newProducts} new products</Badge>
              <Badge tone="success">{s.newVariants} new SKUs</Badge>
              <Badge tone="info">{s.updated} updates</Badge>
              <Badge>{s.unchanged} no change</Badge>
              {s.errors > 0 && <Badge tone="danger">{s.errors} errors</Badge>}
              {s.newCategories.length > 0 && <Badge tone="accent">New categories: {s.newCategories.join(', ')}</Badge>}
            </div>
            {s.errors > 0 && <p className="text-[0.84rem] text-danger">Fix the rows marked Error in your file and check it again. Nothing has been saved.</p>}
            {preview!.rows.length > 0 && (
              <div className="max-h-[45vh] overflow-y-auto rounded-lg border border-line">
                <Table
                  rows={preview!.rows}
                  columns={[
                    { key: 'r', label: 'Line', className: 'tabular', render: (r) => r.rowNumber },
                    { key: 's', label: 'SKU', render: (r) => <span className="font-mono text-[0.78rem]">{r.sku || '—'}</span> },
                    { key: 'a', label: '', render: (r) => <Badge tone={ACTION[r.action].tone}>{ACTION[r.action].label}</Badge> },
                    {
                      key: 'd',
                      label: 'Details',
                      render: (r) => (
                        <div className="grid gap-0.5 text-[0.8rem]">
                          {r.product && <span className="font-medium">{r.product}</span>}
                          {r.errors.map((e) => <span key={e} className="text-danger">{e}</span>)}
                          {r.warnings.map((w) => <span key={w} className="text-warning">{w}</span>)}
                          {!r.errors.length && r.changes.length > 0 && <span className="text-muted">{r.changes.join(', ')}</span>}
                        </div>
                      ),
                    },
                  ]}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
