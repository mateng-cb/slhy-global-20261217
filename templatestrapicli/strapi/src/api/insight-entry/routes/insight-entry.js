'use strict';

const { factories } = require('@strapi/strapi');

const coreRouter = factories.createCoreRouter('api::insight-entry.insight-entry');

module.exports = {
  // 惰性求值：watch 热重载单独 require 本模块时 contentTypes 可能尚未注册，
  // 延迟到路由注册阶段再展开 coreRouter.routes
  get routes() {
    return [...coreRouter.routes];
  },
};
