'use strict';

const descriptions = require('./field-descriptions');

/**
 * 后台编辑表单字段说明注入（admin-field-help 工单，幂等执行）。
 *
 * 机制（调研定论，勿走回头路）：编辑表单字段下方的说明小字来自
 * content-manager 持久化 configuration 的 metadatas.<field>.edit.description
 * （core_store 表 plugin_content_manager_configuration_* 键）；仅写
 * schema.json 的 attributes.<field>.description 不会显示（createDefaultMetadata
 * 不读它，admin 前端亦无回退——实证 news-item.cover 空串）。
 *
 * 策略：
 * - 文案表 field-descriptions.js 为唯一事实源，每次启动**始终覆盖**
 *   （改文案重启即生效；不做「空才写」，避免与 admin 手改形成两处事实源）
 * - 仅覆盖列出的字段的 edit.description；label/placeholder/visible、
 *   settings、layouts 与其余 metadatas 原样保留
 * - metadatas 缺字段时按 createDefaultMetadata 默认值镜像造骨架
 *   （label=字段名/visible/editable；新组件尚无持久化配置时走此分支，
 *   layouts 留空由 admin 前端按 schema 顺序兜底——新组件现状即如此）
 * - 后续 Strapi 内部 syncMetadatas 的 merge 规则为已存值优先，注入值不会被清
 */
async function applyDescriptions({ strapi, schema, fields, find, update }) {
  const conf = await find(schema);
  const metadatas = { ...(conf.metadatas ?? {}) };
  for (const [field, description] of Object.entries(fields)) {
    const meta = metadatas[field] ?? {
      // 镜像 @strapi/content-manager createDefaultMetadata 默认值
      edit: { label: field, description: '', placeholder: '', visible: true, editable: true },
      list: { label: field, searchable: true, sortable: true },
    };
    metadatas[field] = {
      ...meta,
      edit: { ...(meta.edit ?? {}), description },
    };
  }
  await update(schema, { ...conf, metadatas });
}

/**
 * bootstrap 入口：遍历文案表注入。content-type uid 含 '::'
 * （api::xxx.xxx）走 content-types service，组件 uid（elements.card 等）
 * 走 components service；单类型失败记警告不阻断启动。
 */
module.exports = {
  async bootstrap({ strapi }) {
    const ctService = strapi.plugin('content-manager').service('content-types');
    const compService = strapi.plugin('content-manager').service('components');
    if (!ctService?.findConfiguration || !compService?.findConfiguration) {
      strapi.log.warn('[field-descriptions] content-manager service 不可用，跳过注入');
      return;
    }

    let ctCount = 0;
    let compCount = 0;
    for (const [uid, fields] of Object.entries(descriptions)) {
      try {
        if (uid.includes('::')) {
          const schema = strapi.contentTypes[uid];
          if (!schema) throw new Error('content-type 不存在');
          await applyDescriptions({
            strapi,
            schema,
            fields,
            find: (s) => ctService.findConfiguration(s),
            update: (s, c) => ctService.updateConfiguration(s, c),
          });
          ctCount += 1;
        } else {
          const schema = strapi.components[uid];
          if (!schema) throw new Error('component 不存在');
          await applyDescriptions({
            strapi,
            schema,
            fields,
            find: (s) => compService.findConfiguration(s),
            update: (s, c) => compService.updateConfiguration(s, c),
          });
          compCount += 1;
        }
      } catch (error) {
        strapi.log.warn(`[field-descriptions] ${uid} 注入失败：${error.message}`);
      }
    }
    strapi.log.info(
      `[field-descriptions] 字段说明注入完成：${ctCount} content-types + ${compCount} components`,
    );
  },
};
