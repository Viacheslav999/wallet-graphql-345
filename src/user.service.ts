import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';
import type { User } from './user.model.js';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async getUser(name: string): Promise<User | null> {
    const [user] = await this.prisma.$queryRaw<User[]>`
      WITH target AS (
        SELECT id, name
        FROM users
        WHERE name = ${name}
        ORDER BY id
        LIMIT 1
      ), totals AS (
        SELECT a.id, a.currency,
          COALESCE(SUM(t.amount) FILTER (
            WHERE t.status = 'COMPLETED' AND t.account_to = a.id
          ), 0.00) - COALESCE(SUM(t.amount) FILTER (
            WHERE t.status = 'COMPLETED' AND t.account_from = a.id
          ), 0.00) AS balance,
          COALESCE(SUM(t.amount) FILTER (
            WHERE t.status = 'HELD' AND t.account_from = a.id
              AND NOT EXISTS (
                SELECT 1 FROM transactions child
                -- Keep parentless rows out of a hashed subplan.
                WHERE child.parent_id IS NOT NULL
                  AND child.parent_id = t.id
                  AND child.status IN ('COMPLETED', 'FAILED')
              )
          ), 0.00) AS held
        FROM accounts a
        LEFT JOIN transactions t ON t.account_from = a.id OR t.account_to = a.id
        WHERE a.user_id = (SELECT id FROM target)
        GROUP BY a.id
      )
      SELECT name, COALESCE((
        SELECT json_agg(json_build_object(
          'id', id,
          'currency', currency,
          'balance', balance::text,
          'available', (balance - held)::text
        ) ORDER BY id)
        FROM totals
      ), '[]'::json) AS accounts
      FROM target
    `;

    return user ?? null;
  }
}
