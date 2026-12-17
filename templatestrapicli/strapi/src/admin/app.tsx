import type { StrapiApp } from '@strapi/strapi/admin';
import { sortCollectionTypeLinks } from './collection-types-menu-order';

/**
 * 写入各 CT 的 menuOrder 数字；需配合 @strapi/content-manager LeftMenu patch
 *（按 menuOrder 排序，而不是按标题字母序）。
 */
const CM_MUTATE_COLLECTION_TYPES_LINKS = 'Admin/CM/pages/App/mutate-collection-types-links';

/** 字段改名/删除后，列表页 localStorage 里残留的 sort 会导致 400（如 sortOrder 已删） */
function clearStaleContentManagerListSort() {
  if (typeof window === 'undefined') return;

  const staleSortFields = ['sortOrder'];
  const prefix = 'STRAPI_LIST_VIEW_SETTINGS:';

  for (const key of Object.keys(window.localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;

    try {
      const parsed = JSON.parse(raw) as { sort?: string };
      if (typeof parsed.sort !== 'string') continue;

      const cleaned = parsed.sort
        .split(',')
        .map((part) => part.trim())
        .filter((part) => {
          const field = part.split(':')[0]?.trim();
          return field && !staleSortFields.includes(field);
        })
        .join(',');

      if (cleaned === parsed.sort) continue;

      if (!cleaned) {
        delete parsed.sort;
      } else {
        parsed.sort = cleaned;
      }

      if (Object.keys(parsed).length === 0) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, JSON.stringify(parsed));
      }
    } catch {
      // ignore malformed entries
    }
  }
}

const EXAMPLE_AUTH_TRANSLATIONS = {
  en: {
    'Auth.form.welcome.title': 'Example Admin',
    'Auth.form.welcome.subtitle': 'Sign in with Unified Portal',
    'Auth.form.button.login.strapi': 'Log in with email',
    'app.components.LeftMenu.navbrand.title': '示例站',
    'app.components.LeftMenu.navbrand.workplace': 'CMS',
    // 5.49.0 官方包缺失/上游以 displayName 作 id 的 key——补齐以消 MISSING_TRANSLATION 噪音
    'content-manager.plugin.name': 'Content Manager',
    'review-workflows.plugin.name': 'Review Workflows',
    'Settings.application.header': 'Application',
    'apiError.Forbidden': 'Forbidden',
    'search.placeholder': 'Search',
    页面: '页面',
    新闻动态: '新闻动态',
    专题落地页: '专题落地页',
    洞察内容: '洞察内容',
    '全局配置-主站': '全局配置-主站',
    '全局配置-子站': '全局配置-子站',
  },
  'zh-Hans': {
    'Auth.form.welcome.title': '示例站管理端',
    'Auth.form.welcome.subtitle': '请使用统一门户登录',
    'Auth.form.button.login.strapi': '使用邮箱登录',
    'app.components.LeftMenu.navbrand.title': '示例站',
    'app.components.LeftMenu.navbrand.workplace': '内容管理',
    // 5.49.0 官方 zh-Hans 包缺失/上游以 displayName 作 id 的 key——补齐以消 MISSING_TRANSLATION 噪音
    'content-manager.plugin.name': '内容管理',
    'review-workflows.plugin.name': '审阅工作流',
    'Settings.application.header': '应用程序',
    'apiError.Forbidden': '无权限',
    'search.placeholder': '搜索',
    页面: '页面',
    新闻动态: '新闻动态',
    专题落地页: '专题落地页',
    洞察内容: '洞察内容',
    '全局配置-主站': '全局配置-主站',
    '全局配置-子站': '全局配置-子站',
  },
} as const;

export default {
  config: {
    locales: ['zh-Hans', 'en'],
    defaultLocale: 'zh-Hans',
    translations: EXAMPLE_AUTH_TRANSLATIONS,
    notifications: { releases: false },
  },
  bootstrap(app: StrapiApp) {
    if (typeof window !== 'undefined') {
      const savedLocale = localStorage.getItem('strapi-admin-language');
      if (!savedLocale) {
        localStorage.setItem('strapi-admin-language', 'zh-Hans');
      }
    }

    clearStaleContentManagerListSort();

    app.registerHook(CM_MUTATE_COLLECTION_TYPES_LINKS, ({ ctLinks }) => ({
      ctLinks: sortCollectionTypeLinks(ctLinks),
    }));
  },
};
