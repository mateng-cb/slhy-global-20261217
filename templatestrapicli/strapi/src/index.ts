import type { Core } from '@strapi/strapi';
import { patchUploadImageManipulationForWebp } from './bootstrap/upload-webp';
import { registerAdminPermDebug } from './bootstrap/debug-admin-permissions';
import { syncEditorContentManagerFieldPermissions } from './bootstrap/sync-editor-field-permissions';
import { registerPortalApplicationAuth } from './bootstrap/portal-application-auth';
import siteBootstrap from './bootstrap/site-bootstrap';
import fieldDescriptions from './bootstrap/sync-field-descriptions';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    void strapi;
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    registerPortalApplicationAuth(strapi);
    registerAdminPermDebug(strapi);
    patchUploadImageManipulationForWebp(strapi);
    await siteBootstrap.bootstrap({ strapi });
    await fieldDescriptions.bootstrap({ strapi });
    await syncEditorContentManagerFieldPermissions(strapi);
  },
};
