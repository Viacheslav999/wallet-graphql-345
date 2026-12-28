Wallet
======

## Getting started

```sh
docker compose up
```

Open [GraphQL](http://127.0.0.1:3000/graphql). Set `WALLET_PORT` to change the host port.
Use `make up` to rebuild, or `make up background=yes` to start in the background.

PostgreSQL must pass its health check before the migration job runs.
Prisma applies the seed as a versioned migration. Both NestJS replicas start
after the job succeeds. nginx waits for both replicas and routes requests
round-robin. Only nginx publishes a host port.

Both replicas reload changes in `src/`. Use `make logs` to follow their logs.
`make down` removes the containers and preserves the database volume.

## Tests

With Node.js 24 and the seeded stack running, run the following locally.
The tests send HTTP requests to the GraphQL endpoint and respect `WALLET_PORT`.

```sh
npm ci
npm run build
npm run lint
npm test
```

## User query

```graphql
query {
  user(name: "Alice") {
    name
    accounts {
      id
      currency
      balance
      available
    }
  }
}
```

Names match exactly, including case. If several users share a name, the lowest
user ID wins. A missing user returns `null`. A user without accounts returns
`accounts: []`.

One parameterized SQL statement reads all accounts from the same PostgreSQL
snapshot. Amounts use `NUMERIC(38, 2)` and leave the API as decimal strings.
Each account is calculated independently in its own currency.

- `balance` is completed credits minus completed debits. Refunds and reversals
  count in their recorded direction. Failed operations move no money.
- `available` is the balance minus open outgoing holds. Incoming holds do
  not credit the recipient. An account without operations starts at `0.00`.

The seed suggests that a direct `COMPLETED` or `FAILED` child closes the
entire hold. Transaction 24 posts 64.50 against hold 23 for 80.00, releasing
the remaining 15.50. Transaction 26 releases hold 25 without a debit.

## Seed responses

### Alice

```json
{
  "data": {
    "user": {
      "name": "Alice",
      "accounts": [
        {"id": 101, "currency": "USD", "balance": "5723.68", "available": "5423.68"},
        {"id": 102, "currency": "USD", "balance": "501.23", "available": "301.23"},
        {"id": 103, "currency": "EUR", "balance": "972.62", "available": "972.62"},
        {"id": 104, "currency": "GBP", "balance": "0.00", "available": "0.00"}
      ]
    }
  }
}
```

### Bob

```json
{
  "data": {
    "user": {
      "name": "Bob",
      "accounts": [
        {"id": 201, "currency": "USD", "balance": "620.57", "available": "560.57"},
        {"id": 202, "currency": "EUR", "balance": "309.40", "available": "309.40"},
        {"id": 203, "currency": "EUR", "balance": "150.00", "available": "116.67"}
      ]
    }
  }
}
```

### Charlie

```json
{
  "data": {
    "user": {
      "name": "Charlie",
      "accounts": [
        {"id": 301, "currency": "USD", "balance": "1047.23", "available": "1047.23"},
        {"id": 302, "currency": "GBP", "balance": "0.00", "available": "0.00"}
      ]
    }
  }
}
```
