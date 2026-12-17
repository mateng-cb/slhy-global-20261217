/**
 * Content Manager → Collection Types 左侧菜单排序（数字越小越靠前）。
 *
 * 改数字后需重建 admin（或重启 `strapi develop`）再硬刷新浏览器。
 * 未配置的类型默认 500，会排在内容区之后、广告组（900+）之前。
 */
export const COLLECTION_TYPES_MENU_ORDER: Record<string, number> = {
  'api::page.page': 10,
  'api::news-item.news-item': 20,
  'api::landing-page.landing-page': 30,
  'api::insight-entry.insight-entry': 40,
};

/** 未在表中配置时的默认排序值（介于内容与广告之间） */
export const DEFAULT_COLLECTION_TYPE_MENU_ORDER = 500;

type CtLink = { uid: string; title: string; menuOrder?: number; [key: string]: unknown };

/** 为每个链接写入 menuOrder，并按数字排序（供 hook 写入 Redux）。 */
export function sortCollectionTypeLinks<T extends CtLink>(ctLinks: T[]): T[] {
  return ctLinks
    .map((link) => ({
      ...link,
      menuOrder: COLLECTION_TYPES_MENU_ORDER[link.uid] ?? DEFAULT_COLLECTION_TYPE_MENU_ORDER,
    }))
    .sort((a, b) => (a.menuOrder ?? DEFAULT_COLLECTION_TYPE_MENU_ORDER) - (b.menuOrder ?? DEFAULT_COLLECTION_TYPE_MENU_ORDER));
}
