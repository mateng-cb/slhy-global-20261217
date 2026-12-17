import assert from 'node:assert/strict';
import test from 'node:test';
import type { Core } from '@strapi/strapi';
import { invalidateAdminSessions, setAdminActive } from '../sso-resolve';

function createStrapiMock({ hasOrigin = true }: { hasOrigin?: boolean } = {}) {
  const calls = {
    update: [] as Array<{ where: unknown; data: unknown }>,
    invalidateRefreshToken: [] as Array<{ userId: string; deviceId?: string }>,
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
    {
      hasOrigin: (origin: string) => origin === 'admin' && hasOrigin,
    },
  );

  const strapi = {
    sessionManager,
    db: {
      query: () => ({
        update: async (args: { where: unknown; data: unknown }) => {
          calls.update.push(args);
        },
      }),
    },
    log: { info() {}, warn() {}, error() {} },
  } as unknown as Core.Strapi;

  return { calls, strapi };
}

test('invalidateAdminSessions calls sessionManager invalidateRefreshToken', async () => {
  const { strapi, calls } = createStrapiMock();
  await invalidateAdminSessions(strapi, 3);
  assert.deepEqual(calls.invalidateRefreshToken, [{ userId: '3', deviceId: undefined }]);
});

test('invalidateAdminSessions no-ops when sessionManager missing', async () => {
  await invalidateAdminSessions({ sessionManager: null } as unknown as Core.Strapi, 3);
});

test('setAdminActive(false) updates isActive and invalidates sessions', async () => {
  const { strapi, calls } = createStrapiMock();
  await setAdminActive(strapi, 3, false);
  assert.equal(calls.update.length, 1);
  assert.deepEqual(calls.update[0].data, { isActive: false });
  assert.deepEqual(calls.invalidateRefreshToken, [{ userId: '3', deviceId: undefined }]);
});

test('setAdminActive(true) updates isActive without invalidating sessions', async () => {
  const { strapi, calls } = createStrapiMock();
  await setAdminActive(strapi, 3, true);
  assert.deepEqual(calls.update[0].data, { isActive: true });
  assert.equal(calls.invalidateRefreshToken.length, 0);
});
