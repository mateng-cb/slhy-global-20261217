'use strict';

const { writeFileSync } = require('node:fs');
const path = require('node:path');

/**
 * 站点内容模型配套自动化（dev/bootstrap 幂等执行）：
 * 1. 确保 zh-Hans locale 存在（i18n 首期唯一 locale；未配置 defaultLocale 时
 *    Strapi 默认 en，会导致 content API 的 locale 路由偏移）
 * 2. 确保 seed-import API token 存在（full-access，写项目根 .seed-token
 *    供 content-seed 脚本读取；仅非 production 创建）
 * 2b. 确保 preview-reader API token 存在（read-only，07 号工单 draft 预览
 *    取数用，写项目根 .preview-token 供 web 侧 dev 读取；仅非 production 创建）
 * 3. 确保 next-revalidate webhook 存在（entry.publish 等 → NEXT_URL/api/revalidate）
 * 4. public 角色开放前台只读权限（web 匿名取数）
 *
 * 已知缺陷：token 已在库但 .seed-token/.preview-token 文件丢失时不会重写
 * （accessKey 仅创建时返回一次），此时需在后台删除 token 后重启由本逻辑重建。
 */
module.exports = {
  async bootstrap({ strapi }) {
    // 1. locale + defaultLocale
    //    defaultLocale 必须双保险写库：i18n 的 config.defaultLocale 只在库
    //    首次初始化时生效，若首启发生在无配置的代码上（如对方 main 分支），
    //    core_store 固化 en 且配置不再覆盖 → 无 locale 参数的 content API 全空
    const localeService = strapi.plugin('i18n').service('locales');
    const existing = await localeService.findByCode('zh-Hans');
    if (!existing) {
      await localeService.create({ code: 'zh-Hans', name: '简体中文' });
      strapi.log.info('[site-bootstrap] locale zh-Hans created');
    }
    const currentDefault = await strapi.store.get({
      type: 'plugin',
      name: 'i18n',
      key: 'default_locale',
    });
    if (currentDefault !== 'zh-Hans') {
      // v5 签名：set(params) 单参数、value 在 params.value 内（v4 的
      // set(params, value) 双参会把 value 静默丢成 undefined——core_store 落
      // type:"undefined"/空串，getDefaultLocale 永远 null，admin 新建条目
      // locale 成 null 后被 locales 权限条件拒绝 → 编辑页/发布 403）
      await strapi.store.set({
        type: 'plugin',
        name: 'i18n',
        key: 'default_locale',
        value: 'zh-Hans',
      });
      strapi.log.info(`[site-bootstrap] default_locale ${currentDefault} → zh-Hans`);
    }

    // 2. seed token（full access，仅本地 dev 使用；生产容器不创建，
    //    生产初始化数据走 transfer 或手动建受限 token）
    if (process.env.NODE_ENV !== 'production') {
      const tokenName = 'seed-import';
      const tokenService = strapi.service('admin::api-token');
      const found = await strapi.db
        .query('admin::api-token')
        .findOne({ where: { name: tokenName } });
      if (!found) {
        const created = await tokenService.create({
          name: tokenName,
          description: 'content-seed 导入脚本用（bootstrap 自动创建）',
          type: 'full-access',
          lifespan: null,
        });
        // accessKey 仅创建时返回一次，写本地文件（gitignored）。
        // 注意落点必须是项目根（strapi.dirs.app.root）：dist.root = dist/
        // 会被 develop/build 的 clean 清空，token 将随重启丢失。
        writeFileSync(
          path.join(strapi.dirs.app.root ?? strapi.dirs.dist.root, '.seed-token'),
          created.accessKey,
          'utf8'
        );
        strapi.log.info(`[site-bootstrap] API token "${tokenName}" created → .seed-token`);
      }
    }

    // 2b. preview-reader token（read-only，web draft 预览取数用；仅本地 dev 创建，
    //     生产走 env 注入 STRAPI_PREVIEW_TOKEN 的受限 token）
    //     read-only 类型自动获得全部 content-api 读权限（含 status=draft），
    //     写接口一律 403——预览链路最小权限。
    if (process.env.NODE_ENV !== 'production') {
      const previewTokenName = 'preview-reader';
      const previewFound = await strapi.db
        .query('admin::api-token')
        .findOne({ where: { name: previewTokenName } });
      if (!previewFound) {
        const created = await strapi.service('admin::api-token').create({
          name: previewTokenName,
          description: 'web 预览草稿取数用（bootstrap 自动创建，只读）',
          type: 'read-only',
          lifespan: null,
        });
        writeFileSync(
          path.join(strapi.dirs.app.root ?? strapi.dirs.dist.root, '.preview-token'),
          created.accessKey,
          'utf8'
        );
        strapi.log.info(
          `[site-bootstrap] API token "${previewTokenName}" created → .preview-token`
        );
      }
    }

    // 3. revalidate webhook（按 name 幂等；url/headers/events 变化时同步更新）
    //    WEBHOOK_TOKEN 默认值与 web 侧 REVALIDATE_TOKEN 的 dev 默认保持一致
    //    events 含 entry.update/entry.create（10 号复审）：news-item 为
    //    draftAndPublish:false（保存/新建只发这两个事件且内容已生效），web 侧
    //    按 payload.uid 区分——news-item 执行失效，page/landing-page 的草稿
    //    保存仍跳过；多投无害（发布类事件不受影响）
    const webhookUrl = `${process.env.NEXT_URL ?? 'http://localhost:3001'}/api/revalidate`;
    const webhookConfig = {
      name: 'next-revalidate',
      url: webhookUrl,
      events: [
        'entry.publish',
        'entry.unpublish',
        'entry.delete',
        'entry.create',
        'entry.update',
        'media.create',
        'media.update',
        'media.delete',
      ],
      headers: {
        Authorization: `Bearer ${process.env.WEBHOOK_TOKEN ?? 'dev-webhook-shared-token'}`,
      },
    };
    const webhookStore = strapi.get('webhookStore');
    const hooks = await webhookStore.findWebhooks();
    const hook = (hooks ?? []).find((h) => h.name === webhookConfig.name);
    const headersChanged =
      hook && hook.headers?.Authorization !== webhookConfig.headers.Authorization;
    // events 清单漂移也要触发更新：已部署库的 webhook 拿不到新增事件（幂等同步）
    const eventsChanged =
      hook && JSON.stringify(hook.events ?? []) !== JSON.stringify(webhookConfig.events);
    if (!hook) {
      const created = await webhookStore.createWebhook(webhookConfig);
      // webhookRunner 为内存态：provider 的 bootstrap 只装载「启动前已入库」的
      // webhook，本进程新建的记录必须同步 add——否则全新库首启（bootstrap 建
      // webhook 的那次）发布事件全部哑火，重启后 provider 装载才生效
      strapi.get('webhookRunner').add(created);
      strapi.log.info(`[site-bootstrap] webhook next-revalidate → ${webhookUrl}`);
    } else if (hook.url !== webhookUrl || headersChanged || eventsChanged) {
      const updated = await webhookStore.updateWebhook(hook.id, webhookConfig);
      // 同步内存 runner（url/headers/events 变更对当前进程即时生效，同上）
      strapi.get('webhookRunner').update(updated);
      strapi.log.info(`[site-bootstrap] webhook next-revalidate updated → ${webhookUrl}`);
    }

    // 4. public 角色开放前台只读权限
    const publicRole = await strapi
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'public' } });
    if (publicRole) {
      const perms = await strapi
        .query('plugin::users-permissions.permission')
        .findMany({ where: { role: publicRole.id } });
      const have = new Set((perms ?? []).map((p) => p.action));
      const needed = [
        'api::page.page.find',
        'api::page.page.findOne',
        'api::site-config-main.site-config-main.find',
        'api::site-config-hq.site-config-hq.find',
        'api::news-item.news-item.find',
        'api::news-item.news-item.findOne',
        'api::insight-entry.insight-entry.find',
        'api::insight-entry.insight-entry.findOne',
        'api::landing-page.landing-page.find',
        'api::landing-page.landing-page.findOne',
      ];
      for (const action of needed) {
        if (!have.has(action)) {
          await strapi.query('plugin::users-permissions.permission').create({
            data: { action, role: publicRole.id },
          });
        }
      }
    }
  },
};
