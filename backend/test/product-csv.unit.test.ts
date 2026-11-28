/** Product CSV reading and writing (no database or API needed). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { csvCell, headerKey, paiseToRupees, readProductCsv, rupeesToPaise, toCsv } from '../src/admin/product-csv';

describe('product CSV: money', () => {
  it('reads rupee amounts as paise', () => {
    assert.equal(rupeesToPaise('12999'), 1299900);
    assert.equal(rupeesToPaise('₹12,999.50'), 1299950);
    assert.equal(rupeesToPaise('Rs. 499'), 49900);
    assert.equal(rupeesToPaise('12.345'), undefined);
    assert.equal(rupeesToPaise('abc'), undefined);
    assert.equal(rupeesToPaise('-5'), undefined);
  });
  it('writes paise as rupees', () => {
    assert.equal(paiseToRupees(1299900), '12999');
    assert.equal(paiseToRupees(1299950), '12999.50');
    assert.equal(paiseToRupees(null), '');
  });
});

describe('product CSV: reading', () => {
  it('maps friendly column names', () => {
    assert.equal(headerKey('Product Name'), 'product_name');
    assert.equal(headerKey('Selling price'), 'price');
    assert.equal(headerKey('QTY'), 'stock');
    assert.equal(headerKey('nonsense'), undefined);
  });

  it('needs an sku column', () => {
    assert.match(readProductCsv('name,price\nSofa,100\n').error ?? '', /sku/);
  });

  it('reads values, treats empty cells as "no change", and reports bad cells per row', () => {
    const { rows, columns } = readProductCsv(
      [
        'sku,product_name,category,status,price,mrp,stock,gst_rate,variant_active,description',
        'sofa-1,Teak Sofa,Sofas,Live,"45,999",59999,4,18,yes,"Solid teak, three seats"',
        'SOFA-2,,,,,,,,,',
        'bad sku!,X,Sofas,maybe,abc,10,-1,7,perhaps,',
        'SOFA-1,Again,Sofas,Draft,100,,,,,',
      ].join('\n'),
    );
    assert.ok(columns.includes('price') && columns.includes('stock'));
    assert.deepEqual(rows[0].errors, []);
    assert.deepEqual(rows[0].values, { sku: 'SOFA-1', productName: 'Teak Sofa', category: 'Sofas', status: 'ACTIVE', price: 4599900, mrp: 5999900, stock: 4, gstRate: 18, active: true, description: 'Solid teak, three seats' });
    assert.deepEqual(rows[1].values, { sku: 'SOFA-2' }, 'empty cells are left out');
    const bad = rows[2].errors.join(' ');
    for (const part of ['SKU can only', 'Status must', 'Price must', 'Stock must', 'GST rate', 'variant_active']) assert.ok(bad.includes(part), part);
    assert.match(rows[3].errors.join(' '), /SKU also on line 2/);
    assert.equal(rows[3].rowNumber, 5, 'row numbers match spreadsheet lines');
  });

  it('refuses price above MRP', () => {
    assert.match(readProductCsv('sku,price,mrp\nA-1,500,400\n').rows[0].errors.join(' '), /above MRP/);
  });
});

describe('product CSV: writing', () => {
  it('quotes commas, quotes and line breaks, and defuses spreadsheet formulas', () => {
    assert.equal(csvCell('plain'), 'plain');
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
    assert.equal(toCsv([['a', 1], [null, 'b']]), 'a,1\r\n,b\r\n');
  });
  it('round-trips through the reader', () => {
    const text = toCsv([['sku', 'product_name', 'description', 'price'], ['RT-1', 'Bench, oak', 'Line one\nline two', '1999.50']]);
    const { rows } = readProductCsv(text);
    assert.deepEqual(rows[0].values, { sku: 'RT-1', productName: 'Bench, oak', description: 'Line one\nline two', price: 199950 });
  });
});
