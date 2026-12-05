'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Order lines store the HSN. These workshop fixtures omit an explicit GST override.
const cases = [
  {
    name: '#1001 uses the 5% and 12% HSN rates',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', price: 100, qty: 1, hsn: '1006' },
        { name: 'Ghee', price: 200, qty: 1, hsn: '0405' },
      ],
    },
    checkout: { subtotal: 300, discount: 0, tax: 29, total: 329 },
    expectedInvoice: { subtotal: 300, discount: 0, tax: 29, total: 329 },
    expectedRows: [{ gstPercent: 5, lineTax: 5 }, { gstPercent: 12, lineTax: 24 }],
  },
  {
    name: '#1002 applies SAVE10 before computing 5% GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
        { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' },
      ],
    },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    expectedRows: [{ gstPercent: 5, lineTax: 28.8 }, { gstPercent: 5, lineTax: 17.1 }],
  },
  {
    name: '#1004 caps SAVE10 at 150 before computing GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
        { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' },
      ],
    },
    checkout: { subtotal: 2240, discount: 150, tax: 177.65, total: 2267.65 },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 177.65, total: 2267.65 },
    expectedRows: [{ gstPercent: 5, lineTax: 52.25 }, { gstPercent: 12, lineTax: 125.4 }],
  },
  {
    name: '#1008 matches checkout for 18% items without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', price: 250, qty: 2, hsn: '0902' },
        { name: 'Coffee', price: 100, qty: 1, hsn: '0901' },
      ],
    },
    checkout: { subtotal: 600, discount: 0, tax: 108, total: 708 },
    expectedInvoice: { subtotal: 600, discount: 0, tax: 108, total: 708 },
    expectedRows: [{ gstPercent: 18, lineTax: 90 }, { gstPercent: 18, lineTax: 18 }],
  },
];

function billedFigures({ subtotal, discount, tax, total }) {
  return { subtotal, discount, tax, total };
}

for (const example of cases) {
  test('CURRENT BEHAVIOUR: ' + example.name, () => {
    const checkout = pricing.computeTotals(example.order.items, example.order.coupon);
    const figures = invoice.computeInvoiceFigures(example.order);

    assert.deepEqual(billedFigures(checkout), example.checkout);
    assert.deepEqual(billedFigures(figures), example.expectedInvoice);
    assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
      example.expectedRows);
  });
}

test('printable invoice shows the capped SAVE10 discount and checkout GST', () => {
  const { order, checkout } = cases.find(({ order }) => order.id === 1004);
  const html = invoice.render({ ...order, total: checkout.total });
  const shown = {
    subtotal: html.match(/Gross Subtotal<\/td><td class="r">₹([\d.]+)/)?.[1],
    discount: html.match(/Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹([\d.]+)/)?.[1],
    tax: html.match(/Total GST\)<\/td><td class="r">₹([\d.]+)/)?.[1],
    total: html.match(/Invoice Total<\/td><td class="r">₹([\d.]+)/)?.[1],
  };

  assert.deepEqual(shown, {
    subtotal: '2240.00',
    discount: '150.00',
    tax: '177.65',
    total: '2267.65',
  });
  assert.ok(!html.includes('Accountant Reconciliation Notice:'));
});
