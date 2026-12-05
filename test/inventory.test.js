'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function productsWithOneSellable() {
  return [
    { id: 1, name: 'A2 Gir Cow Ghee', stock: 1, reserved: 0 },
    { id: 2, name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 },
  ];
}

function pendingOrderDb() {
  return {
    products: productsWithOneSellable(),
    orders: [{
      id: 1007,
      status: 'pending',
      items: [{ id: 1, qty: 1 }, { id: 2, qty: 2 }],
    }],
  };
}

test('CURRENT BEHAVIOUR: checkout accepts the last sellable unit', () => {
  const products = productsWithOneSellable();
  for (const product of products) {
    assert.equal(inventory.getSellableStock(product), 1);
    assert.deepEqual(inventory.check(products, [{ id: product.id, qty: 1 }]), { ok: true });
  }
});

test('CURRENT BEHAVIOUR: checkout accepts stock below the limit and rejects requests above it', () => {
  const products = [{ id: 2, name: 'Chilli', stock: 6, reserved: 3 }];
  assert.deepEqual(inventory.check(products, [{ id: 2, qty: 2 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 2, qty: 4 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 99, qty: 1 }]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores its physical stock', () => {
  const db = pendingOrderDb();
  const result = orders.cancel(db, 1007, 'Customer changed their mind');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Customer changed their mind');
  assert.deepEqual(db.products.map(({ stock }) => stock), [2, 6]);
  assert.deepEqual(db.products.map(({ reserved }) => reserved), [0, 3]);
});

test('CURRENT BEHAVIOUR: a repeat cancellation is rejected without changing stock', () => {
  const db = pendingOrderDb();
  assert.equal(orders.cancel(db, 1007).ok, true);
  const snapshot = structuredClone(db);

  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(db, snapshot);
});

test('the last sellable unit can be booked and restored without changing wholesale reserves', () => {
  const products = productsWithOneSellable();
  const items = [{ id: 2, qty: 1 }];
  assert.deepEqual(inventory.check(products, items), { ok: true });

  inventory.reserve(products, items);
  assert.equal(inventory.getSellableStock(products[1]), 0);
  assert.equal(inventory.check(products, items).ok, false);

  const db = { products, orders: [{ id: 1007, status: 'pending', items }] };
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(products, productsWithOneSellable());
});

test('repeated lines for one product share its sellable stock limit', () => {
  const products = [{ id: 2, name: 'Chilli', stock: 5, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 2, qty: 1 }, { id: 2, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 2, qty: 1 }, { id: 2, qty: 1 }, { id: 2, qty: 1 }]).ok, false);
});

test('a legacy pending Khata order restores physical stock and reverses its debit', () => {
  const db = {
    products: [{ id: 2, stock: 4, reserved: 3 }],
    customers: [{ id: 7, totalBilled: 100, balance: 100 }],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 7,
      total: 100,
      items: [{ productId: 2, qty: '2' }],
    }],
  };

  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products, [{ id: 2, stock: 6, reserved: 3 }]);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(db.customers[0].balance, 0);
});

test('cancelling a completed order leaves physical stock as recorded', () => {
  const db = pendingOrderDb();
  db.orders[0].status = 'completed';

  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products, productsWithOneSellable());
});
