import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { User } from '../src/user.model.js';

const endpoint = `http://127.0.0.1:${process.env.WALLET_PORT ?? 3000}/graphql`;
const query = `
  query Wallet($name: String!) {
    user(name: $name) {
      name
      accounts { id currency balance available }
    }
  }
`;

async function checkUser(name: string, accounts: User['accounts'] | null) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { name } }),
  });
  assert.equal(response.status, 200);
  const user = accounts === null ? null : { name, accounts };
  assert.deepEqual(await response.json(), { data: { user } });
}

await test('only open outgoing holds reduce available funds', async () => {
  await checkUser('Alice', [
    { id: 101, currency: 'USD', balance: '5723.68', available: '5423.68' },
    { id: 102, currency: 'USD', balance: '501.23', available: '301.23' },
    { id: 103, currency: 'EUR', balance: '972.62', available: '972.62' },
    { id: 104, currency: 'GBP', balance: '0.00', available: '0.00' },
  ]);
});

await test('refunds, reversals and same-currency transfers post per account', async () => {
  await checkUser('Bob', [
    { id: 201, currency: 'USD', balance: '620.57', available: '560.57' },
    { id: 202, currency: 'EUR', balance: '309.40', available: '309.40' },
    { id: 203, currency: 'EUR', balance: '150.00', available: '116.67' },
  ]);
});

await test('failed withdrawals and incoming holds do not change balances', async () => {
  await checkUser('Charlie', [
    { id: 301, currency: 'USD', balance: '1047.23', available: '1047.23' },
    { id: 302, currency: 'GBP', balance: '0.00', available: '0.00' },
  ]);
});

await test('names match exactly and are case-sensitive', async () => {
  await checkUser('alice', [
    { id: 401, currency: 'USD', balance: '139.99', available: '139.99' },
  ]);
  await checkUser('Ali', null);
});

await test('a user without accounts has an empty list', async () => {
  await checkUser('Dave', []);
});

await test('an unknown name is a literal value and returns null', async () => {
  await checkUser("Alice' OR 1=1 --", null);
});
