'use strict';

const { factories } = require('@strapi/strapi');

module.exports = factories.createCoreController('api::landing-page.landing-page', ({ strapi }) => ({
  /**
   * POST /api/landing-pages/:documentId/publish?locale=zh-Hans
   * seed 导入脚本用：显式发布（content-manager 的 actions/publish 需 admin JWT，
   * API token 无法调用，故在此暴露 Document Service 的 publish——同 page 控制器）。
   * 权限：走 api::landing-page.landing-page.publish 权限点（full-access token 可调，匿名不可）。
   */
  async publish(ctx) {
    const { documentId } = ctx.params;
    const result = await strapi.documents('api::landing-page.landing-page').publish({
      documentId,
      locale: ctx.query.locale ?? 'zh-Hans',
    });
    return { data: result };
  },
}));
