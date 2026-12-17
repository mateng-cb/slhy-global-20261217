import assert from 'node:assert/strict';
import test from 'node:test';
import type { Core } from '@strapi/strapi';
import {
  TABLE,
  ensureBindingsTable,
  findBindingByAdminUserId,
  findBindingByLogtoUserId,
  findBindingByPhone,
  upsertBinding,
} from '../bindings';

test('exports TABLE and binding helpers', () => {
  assert.equal(TABLE, 'admin_logto_bindings');
  assert.equal(typeof ensureBindingsTable, 'function');
  assert.equal(typeof findBindingByLogtoUserId, 'function');
  assert.equal(typeof findBindingByAdminUserId, 'function');
  assert.equal(typeof findBindingByPhone, 'function');
  assert.equal(typeof upsertBinding, 'function');
});

test('ensureBindingsTable skips createTable when table exists', async () => {
  let createTableCalled = false;
  const connection = {
    fn: { now: () => 'NOW' },
    schema: {
      hasTable: async (name: string) => {
        assert.equal(name, TABLE);
        return true;
      },
      createTable: async () => {
        createTableCalled = true;
      },
    },
  };

  const strapi = {
    db: { connection },
    log: { info: () => {} },
  } as unknown as Core.Strapi;

  await ensureBindingsTable(strapi);
  assert.equal(createTableCalled, false);
});

test('ensureBindingsTable calls createTable when hasTable is false', async () => {
  let createTableCalled = false;
  const uniqueIndexes: string[] = [];
  const indexes: string[] = [];

  const mockTable = {
    increments: () => mockTable,
    primary: () => mockTable,
    string: () => mockTable,
    notNullable: () => mockTable,
    integer: () => mockTable,
    unsigned: () => mockTable,
    nullable: () => mockTable,
    timestamp: () => mockTable,
    defaultTo: () => mockTable,
    unique: (cols: string[], opts?: { indexName?: string }) => {
      uniqueIndexes.push(opts?.indexName ?? cols.join(','));
      return mockTable;
    },
    index: (cols: string[], name?: string) => {
      indexes.push(name ?? cols.join(','));
      return mockTable;
    },
  };

  const connection = {
    fn: { now: () => 'NOW' },
    schema: {
      hasTable: async () => false,
      createTable: async (name: string, cb: (t: typeof mockTable) => void) => {
        createTableCalled = true;
        assert.equal(name, TABLE);
        cb(mockTable);
      },
    },
  };

  const logMessages: string[] = [];
  const strapi = {
    db: { connection },
    log: {
      info: (msg: string) => {
        logMessages.push(msg);
      },
    },
  } as unknown as Core.Strapi;

  await ensureBindingsTable(strapi);
  assert.equal(createTableCalled, true);
  assert.deepEqual(uniqueIndexes, ['uk_admin_logto_user_id', 'uk_admin_logto_admin_user_id']);
  assert.deepEqual(indexes, ['idx_admin_logto_phone']);
  assert.match(logMessages[0] ?? '', /Created table admin_logto_bindings/);
});

test('upsertBinding updates existing row by admin_user_id', async () => {
  const existingRow = {
    id: 7,
    logto_user_id: 'logto-old',
    admin_user_id: 42,
    phone: null,
    created_at: new Date(),
    updated_at: new Date(),
  };
  const updatedRow = {
    ...existingRow,
    logto_user_id: 'logto-new',
    phone: '13800138000',
  };

  const updatePayloads: unknown[] = [];
  let adminLookupCount = 0;

  const connection = Object.assign(
    (table: string) => {
      assert.equal(table, TABLE);
      return {
        where(criteria: Record<string, unknown>) {
          if ('admin_user_id' in criteria) {
            return {
              first: async () => {
                adminLookupCount += 1;
                return adminLookupCount === 1 ? existingRow : updatedRow;
              },
            };
          }
          if ('id' in criteria) {
            return {
              update: async (payload: unknown) => {
                updatePayloads.push(payload);
              },
            };
          }
          throw new Error(`unexpected where: ${JSON.stringify(criteria)}`);
        },
        insert: async () => {
          throw new Error('insert should not run when admin binding exists');
        },
      };
    },
    { fn: { now: () => 'NOW' } },
  );

  const strapi = { db: { connection } } as unknown as Core.Strapi;

  const result = await upsertBinding(strapi, {
    logtoUserId: 'logto-new',
    adminUserId: 42,
    phone: '13800138000',
  });

  assert.equal(updatePayloads.length, 1);
  assert.deepEqual(updatePayloads[0], {
    logto_user_id: 'logto-new',
    phone: '13800138000',
    updated_at: 'NOW',
  });
  assert.deepEqual(result, updatedRow);
});

test('upsertBinding inserts when no admin binding exists', async () => {
  const insertedRow = {
    id: 1,
    logto_user_id: 'logto-new',
    admin_user_id: 99,
    phone: null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  const insertPayloads: unknown[] = [];

  const connection = Object.assign(
    (table: string) => {
      assert.equal(table, TABLE);
      return {
        where(criteria: Record<string, unknown>) {
          if ('admin_user_id' in criteria) {
            return { first: async () => undefined };
          }
          if ('logto_user_id' in criteria) {
            return { first: async () => insertedRow };
          }
          throw new Error(`unexpected where: ${JSON.stringify(criteria)}`);
        },
        insert: async (payload: unknown) => {
          insertPayloads.push(payload);
        },
      };
    },
    { fn: { now: () => 'NOW' } },
  );

  const strapi = { db: { connection } } as unknown as Core.Strapi;

  const result = await upsertBinding(strapi, {
    logtoUserId: 'logto-new',
    adminUserId: '99',
    phone: null,
  });

  assert.equal(insertPayloads.length, 1);
  assert.deepEqual(insertPayloads[0], {
    logto_user_id: 'logto-new',
    admin_user_id: 99,
    phone: null,
    created_at: 'NOW',
    updated_at: 'NOW',
  });
  assert.deepEqual(result, insertedRow);
});

test('findBindingByPhone queries by phone column', async () => {
  const row = { id: 1, phone: '13800138000' };
  let whereArg: unknown;

  const connection = (table: string) => {
    assert.equal(table, TABLE);
    return {
      where(criteria: unknown) {
        whereArg = criteria;
        return { first: async () => row };
      },
    };
  };

  const strapi = { db: { connection } } as unknown as Core.Strapi;
  const result = await findBindingByPhone(strapi, '13800138000');

  assert.deepEqual(whereArg, { phone: '13800138000' });
  assert.deepEqual(result, row);
});

test('findBindingByLogtoUserId queries logto_user_id', async () => {
  let whereArg: unknown;
  const connection = (table: string) => ({
    where(criteria: unknown) {
      whereArg = criteria;
      return { first: async () => undefined };
    },
  });

  const strapi = { db: { connection } } as unknown as Core.Strapi;
  await findBindingByLogtoUserId(strapi, 'abc');
  assert.deepEqual(whereArg, { logto_user_id: 'abc' });
});

test('findBindingByAdminUserId coerces admin id to number', async () => {
  let whereArg: unknown;
  const connection = (table: string) => ({
    where(criteria: unknown) {
      whereArg = criteria;
      return { first: async () => undefined };
    },
  });

  const strapi = { db: { connection } } as unknown as Core.Strapi;
  await findBindingByAdminUserId(strapi, '12');
  assert.deepEqual(whereArg, { admin_user_id: 12 });
});
