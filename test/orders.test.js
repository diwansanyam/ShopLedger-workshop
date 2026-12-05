'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');

const db = {
  orders: [
    { id: 1001, date: '28/12/2021', customer: 'Meera', status: 'completed' },
    { id: 1004, date: '30/01/2022', customer: 'Meera', status: 'pending' },
    { id: 1008, date: '15/03/2022', customer: 'Meera', status: 'completed' },
  ],
};

function ids(filters) {
  return orders.list(db, filters).map(({ id }) => id);
}

test('CURRENT BEHAVIOUR: order history sorts newest first across months and years', () => {
  assert.deepEqual(ids(), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: date range includes orders from each month inside the range', () => {
  assert.deepEqual(ids({ from: '2022-01-01', to: '15/03/2022' }), [1008, 1004]);
});

test('CURRENT BEHAVIOUR: a start date includes later dates with a smaller day', () => {
  assert.deepEqual(ids({ from: '2022-01-30' }), [1008, 1004]);
});

test('CURRENT BEHAVIOUR: search and status filters can be combined', () => {
  assert.deepEqual(ids({ search: ' MEERA ', status: 'pending' }), [1004]);
});

test('order history includes both boundaries across months and accepts both date formats', () => {
  const mixedDates = {
    orders: [...db.orders, { id: 1009, date: '2022-03-15' }],
  };
  const result = orders.list(mixedDates, { from: '2022-01-30', to: '15/03/2022' });

  assert.deepEqual(result.map(({ id }) => id), [1009, 1008, 1004]);
});

test('fiscal-year labels work on both sides of April in either date format', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});
