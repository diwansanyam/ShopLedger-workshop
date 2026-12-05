'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../lib/ledger');

function makeDb(totalSettled = 1200) {
  return {
    nextSettlementId: 501,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 0, totalBilled: 2432.01, totalSettled }],
    settlements: [],
  };
}

test('CURRENT BEHAVIOUR: a string settlement updates the running total numerically', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: a numeric settlement decreases the outstanding balance', () => {
  const result = ledger.recordSettlement(makeDb(), 1, 500, 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('CURRENT BEHAVIOUR: zero and negative settlements leave the ledger unchanged', () => {
  const db = makeDb();
  for (const amount of [0, -1]) {
    assert.equal(ledger.recordSettlement(db, 1, amount, 'upi').ok, false);
    assert.deepEqual(db, makeDb());
  }
});

test('decimal string settlements work with an existing numeric-string total', () => {
  const db = makeDb('1200');
  const result = ledger.recordSettlement(db, 1, '500.25', 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700.25);
  assert.equal(ledger.listCustomers(db)[0].balance, 731.76);
  assert.equal(result.settlement.amount, 500.25);
});

test('invalid settlement amounts leave the ledger and receipt counter unchanged', () => {
  const db = makeDb();
  for (const amount of ['abc', Infinity, true, [500], '0.001']) {
    assert.equal(ledger.recordSettlement(db, 1, amount, 'upi').ok, false, String(amount));
    assert.deepEqual(db, makeDb());
  }
});
