import assert from 'node:assert/strict';
import test from 'node:test';
import type { Core } from '@strapi/strapi';
import { PortalSsoError } from '../errors';
import { TABLE } from '../bindings';
import {
  bindOrCheckLogtoUserId,
  findLocalUserByPhone,
  normalizePhone,
  resolveOrCreate,
} from '../sso-resolve';

const originalFetch = globalThis.fetch;
const originalLogtoEnv = {
  LOGTO_ENDPOINT: process.env.LOGTO_ENDPOINT,
  LOGTO_MANAGEMENT_CLIENT_ID: process.env.LOGTO_MANAGEMENT_CLIENT_ID,
  LOGTO_MANAGEMENT_CLIENT_SECRET: process.env.LOGTO_MANAGEMENT_CLIENT_SECRET,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installLogtoFetch(handlers: {
  profile: unknown | null;
  customData?: unknown;
}) {
  process.env.LOGTO_ENDPOINT = 'https://logto.test';
  process.env.LOGTO_MANAGEMENT_CLIENT_ID = 'mgmt-id';
  process.env.LOGTO_MANAGEMENT_CLIENT_SECRET = 'mgmt-secret';

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/oidc/token')) {
      return jsonResponse({ access_token: 'tok', expires_in: 3600 });
    }
    if (url.includes('/custom-data')) {
      return jsonResponse(handlers.customData ?? {});
    }
    if (url.includes('/api/users/')) {
      if (handlers.profile === null) {
        return new Response('', { status: 404 });
      }
      return jsonResponse(handlers.profile);
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
}

type BindingRow = {
  id: number;
  logto_user_id: string;
  admin_user_id: number;
  phone: string | null;
};

type AdminUserRow = {
  id: number;
  username?: string;
  email?: string;
  isActive?: boolean;
  roles?: Array<{ name?: string }>;
};

function createStrapiMock(opts: {
  bindings?: BindingRow[];
  users?: AdminUserRow[];
  findUserById?: (id: number) => AdminUserRow | null;
} = {}) {
  const bindings = [...(opts.bindings ?? [])];
  const users = [...(opts.users ?? [])];
  const calls = {
    update: [] as Array<{ where: unknown; data: unknown }>,
    invalidateRefreshToken: [] as Array<{ userId: string; deviceId?: string }>,
    inserts: [] as BindingRow[],
  };

  const originManager = {
    invalidateRefreshToken: async (userId: string, deviceId?: string) => {
      calls.invalidateRefreshToken.push({ userId, deviceId });
    },
  };

  const sessionManager = Object.assign(
    (origin: string) => {
      assert.equal(origin, 'admin');
      return originManager;
    },
    { hasOrigin: (origin: string) => origin === 'admin' },
  );

  const connection = Object.assign(
    (table: string) => {
      assert.equal(table, TABLE);
      return {
        where(criteria: Record<string, unknown>) {
          return {
            first: async () => {
              if ('phone' in criteria) {
                return bindings.find((b) => b.phone === criteria.phone);
              }
              if ('logto_user_id' in criteria) {
                return bindings.find((b) => b.logto_user_id === criteria.logto_user_id);
              }
              if ('admin_user_id' in criteria) {
                return bindings.find((b) => b.admin_user_id === Number(criteria.admin_user_id));
              }
              if ('id' in criteria) {
                return bindings.find((b) => b.id === criteria.id);
              }
              return undefined;
            },
            update: async (payload: Record<string, unknown>) => {
              const row = bindings.find((b) => {
                if ('id' in criteria) return b.id === criteria.id;
                if ('admin_user_id' in criteria) {
                  return b.admin_user_id === Number(criteria.admin_user_id);
                }
                return false;
              });
              if (row) Object.assign(row, payload);
            },
          };
        },
        insert: async (payload: {
          logto_user_id: string;
          admin_user_id: number;
          phone: string | null;
        }) => {
          const row: BindingRow = {
            id: bindings.length + 1,
            logto_user_id: payload.logto_user_id,
            admin_user_id: payload.admin_user_id,
            phone: payload.phone,
          };
          bindings.push(row);
          calls.inserts.push(row);
        },
      };
    },
    { fn: { now: () => 'NOW' } },
  );

  const strapi = {
    sessionManager,
    config: {
      get: () => ({ OIDC_CLIENT_ID: 'cms-client' }),
    },
    db: {
      connection,
      query: (uid: string) => {
        assert.equal(uid, 'admin::user');
        return {
          findOne: async ({ where }: { where: Record<string, unknown> }) => {
            if ('id' in where) {
              if (opts.findUserById) {
                return opts.findUserById(Number(where.id));
              }
              return users.find((u) => u.id === where.id) ?? null;
            }
            if ('username' in where) {
              return users.find((u) => u.username === where.username) ?? null;
            }
            if ('email' in where) {
              return users.find((u) => u.email === where.email) ?? null;
            }
            return null;
          },
          update: async (args: { where: unknown; data: unknown }) => {
            calls.update.push(args);
            const where = args.where as { id?: number };
            const user = users.find((u) => u.id === where.id);
            if (user && args.data && typeof args.data === 'object') {
              Object.assign(user, args.data);
            }
          },
        };
      },
    },
    log: { info() {}, warn() {}, error() {} },
  } as unknown as Core.Strapi;

  return { strapi, calls, bindings, users };
}

test.after(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalLogtoEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('sso-resolve re-exports normalizePhone', () => {
  assert.equal(normalizePhone('8613800138000'), '13800138000');
});

test('findLocalUserByPhone returns admin user from binding.phone', async () => {
  const user = { id: 9, username: '13800138000', isActive: true, roles: [] };
  const { strapi } = createStrapiMock({
    bindings: [
      { id: 1, logto_user_id: 'lt-1', admin_user_id: 9, phone: '13800138000' },
    ],
    users: [user],
  });

  const found = await findLocalUserByPhone(strapi, '13800138000');
  assert.equal(found?.id, 9);
});

test('findLocalUserByPhone falls back to username === phone', async () => {
  const user = { id: 4, username: '13900001111', isActive: true, roles: [] };
  const { strapi } = createStrapiMock({ users: [user] });

  const found = await findLocalUserByPhone(strapi, '13900001111');
  assert.equal(found?.id, 4);
});

test('bindOrCheckLogtoUserId throws logto_user_mismatch when logto id is taken', async () => {
  const localUser = { id: 2, username: '13800138000' };
  const { strapi } = createStrapiMock({
    bindings: [
      { id: 1, logto_user_id: 'lt-other', admin_user_id: 99, phone: '13900000000' },
    ],
    users: [localUser],
  });

  await assert.rejects(
    () => bindOrCheckLogtoUserId(strapi, localUser, 'lt-other', '13800138000'),
    (err: unknown) => {
      assert.ok(err instanceof PortalSsoError);
      assert.equal(err.code, 'logto_user_mismatch');
      return true;
    },
  );
});

test('resolveOrCreate throws phone_missing when Logto profile has no phone and no email', async () => {
  installLogtoFetch({
    profile: { primaryPhone: null, primaryEmail: null, isSuspended: false },
  });
  const { strapi, calls } = createStrapiMock();

  await assert.rejects(
    () => resolveOrCreate(strapi, 'lt-user-1'),
    (err: unknown) => {
      assert.ok(err instanceof PortalSsoError);
      assert.equal(err.code, 'phone_missing');
      return true;
    },
  );
  assert.equal(calls.update.length, 0);
});

test('resolveOrCreate matches existing admin by email when phone is missing', async () => {
  installLogtoFetch({
    profile: {
      primaryPhone: null,
      primaryEmail: 'stella@idcquan.com',
      isSuspended: false,
    },
    customData: { authorized_apps: ['cms-client'] },
  });

  const localUser = {
    id: 5,
    username: 'Stella',
    email: 'stella@idcquan.com',
    isActive: true,
    roles: [{ name: 'Editor' }],
  };
  const { strapi, calls, bindings } = createStrapiMock({
    users: [localUser],
  });

  const result = await resolveOrCreate(strapi, 'lt-stella');
  assert.equal(result.userCreated, false);
  assert.equal(result.user.id, 5);
  assert.equal(bindings.length, 1);
  assert.equal(bindings[0].logto_user_id, 'lt-stella');
  assert.equal(bindings[0].admin_user_id, 5);
  assert.equal(bindings[0].phone, null);
  assert.equal(calls.invalidateRefreshToken.length, 0);
});

test('resolveOrCreate matches existing admin by email when phone does not match username', async () => {
  installLogtoFetch({
    profile: {
      primaryPhone: '13900001111',
      primaryEmail: 'stella@idcquan.com',
      isSuspended: false,
    },
    customData: { authorized_apps: ['cms-client'] },
  });

  const localUser = {
    id: 5,
    username: 'Stella',
    email: 'stella@idcquan.com',
    isActive: true,
    roles: [{ name: 'Editor' }],
  };
  const { strapi, bindings } = createStrapiMock({
    users: [localUser],
  });

  const result = await resolveOrCreate(strapi, 'lt-stella-2');
  assert.equal(result.user.id, 5);
  assert.equal(bindings[0].phone, '13900001111');
});

test('resolveOrCreate disables local user then throws account_disabled when suspended', async () => {
  installLogtoFetch({
    profile: {
      primaryPhone: '13800138000',
      isSuspended: true,
    },
    customData: {},
  });

  const localUser = {
    id: 7,
    username: '13800138000',
    isActive: true,
    roles: [{ name: 'Editor' }],
  };
  const { strapi, calls } = createStrapiMock({
    users: [localUser],
  });

  await assert.rejects(
    () => resolveOrCreate(strapi, 'lt-user-2'),
    (err: unknown) => {
      assert.ok(err instanceof PortalSsoError);
      assert.equal(err.code, 'account_disabled');
      return true;
    },
  );

  assert.equal(calls.update.length >= 1, true);
  assert.deepEqual(calls.update[0].data, { isActive: false });
  assert.deepEqual(calls.invalidateRefreshToken, [{ userId: '7', deviceId: undefined }]);
});

test('resolveOrCreate throws oauth2_failed when existing local user cannot be reloaded', async () => {
  installLogtoFetch({
    profile: {
      primaryPhone: '13800138000',
      isSuspended: false,
    },
    customData: { authorized_apps: ['cms-client'] },
  });

  const localUser = {
    id: 11,
    username: '13800138000',
    isActive: true,
    roles: [{ name: 'Editor' }],
  };
  const { strapi } = createStrapiMock({
    users: [localUser],
    findUserById: () => null,
  });

  await assert.rejects(
    () => resolveOrCreate(strapi, 'lt-user-3'),
    (err: unknown) => {
      assert.ok(err instanceof PortalSsoError);
      assert.equal(err.code, 'oauth2_failed');
      return true;
    },
  );
});
