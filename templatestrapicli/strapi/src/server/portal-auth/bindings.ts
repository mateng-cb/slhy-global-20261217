import type { Core } from '@strapi/strapi';

export const TABLE = 'admin_logto_bindings';

export type AdminLogtoBindingRow = {
  id: number;
  logto_user_id: string;
  admin_user_id: number;
  phone: string | null;
  created_at: Date;
  updated_at: Date;
};

export async function ensureBindingsTable(strapi: Core.Strapi): Promise<void> {
  const knex = strapi.db.connection;
  const exists = await knex.schema.hasTable(TABLE);
  if (exists) {
    return;
  }

  await knex.schema.createTable(TABLE, (t) => {
    t.increments('id').primary();
    t.string('logto_user_id', 64).notNullable();
    t.integer('admin_user_id').unsigned().notNullable();
    t.string('phone', 32).nullable();
    t.timestamp('created_at').defaultTo(knex.fn.now());
    t.timestamp('updated_at').defaultTo(knex.fn.now());
    t.unique(['logto_user_id'], { indexName: 'uk_admin_logto_user_id' });
    t.unique(['admin_user_id'], { indexName: 'uk_admin_logto_admin_user_id' });
    t.index(['phone'], 'idx_admin_logto_phone');
  });

  strapi.log.info(`[portal-app-auth] Created table ${TABLE}`);
}

export async function findBindingByLogtoUserId(
  strapi: Core.Strapi,
  logtoUserId: string,
): Promise<AdminLogtoBindingRow | undefined> {
  const knex = strapi.db.connection;
  return knex(TABLE).where({ logto_user_id: logtoUserId }).first();
}

export async function findBindingByAdminUserId(
  strapi: Core.Strapi,
  adminUserId: number | string,
): Promise<AdminLogtoBindingRow | undefined> {
  const knex = strapi.db.connection;
  return knex(TABLE).where({ admin_user_id: Number(adminUserId) }).first();
}

export async function findBindingByPhone(
  strapi: Core.Strapi,
  phone: string,
): Promise<AdminLogtoBindingRow | undefined> {
  const knex = strapi.db.connection;
  return knex(TABLE).where({ phone }).first();
}

export async function upsertBinding(
  strapi: Core.Strapi,
  data: { logtoUserId: string; adminUserId: number | string; phone: string | null },
): Promise<AdminLogtoBindingRow | undefined> {
  const knex = strapi.db.connection;
  const adminUserId = Number(data.adminUserId);
  const existingByAdmin = await findBindingByAdminUserId(strapi, adminUserId);
  const now = knex.fn.now();

  if (existingByAdmin) {
    await knex(TABLE)
      .where({ id: existingByAdmin.id })
      .update({
        logto_user_id: data.logtoUserId,
        phone: data.phone,
        updated_at: now,
      });
    return findBindingByAdminUserId(strapi, adminUserId);
  }

  await knex(TABLE).insert({
    logto_user_id: data.logtoUserId,
    admin_user_id: adminUserId,
    phone: data.phone,
    created_at: now,
    updated_at: now,
  });
  return findBindingByLogtoUserId(strapi, data.logtoUserId);
}
