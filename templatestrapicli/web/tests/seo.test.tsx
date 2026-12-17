import { describe, it, expect, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NewsData, StrapiMedia } from '@/types/strapi';
import home from '../../content-seed/content/home.json';
import huaqiao from '../../content-seed/content/huaqiao.json';
import newsSeed from '../../content-seed/content/news.json';
import whitepaper from '../../content-seed/content/whitepaper.json';

/**
 * SEO 生成层测试缝（模板形态）：lib/seo.ts + app/sitemap.ts + app/robots.ts
 * + 三处 JSON-LD 注入 + favicon 文件约定。fixture 单一源 =
 * content-seed/content/*.json（最小示例）；外链态 news 用内联 fixture 补测。
 * 期望值统一以导出的 SITE_URL 拼（环境无关，断言与实现同基准）。
 */
vi.mock('@/lib/strapi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/strapi')>();
  return {
    ...actual,
    getPage: vi.fn(),
    getLandingPage: vi.fn(),
    getNews: vi.fn(),
    getSiteConfigMain: vi.fn(),
    getSiteConfigHq: vi.fn(),
    getMainNavPages: vi.fn(),
    getHqNavPages: vi.fn(),
    getLatestNews: vi.fn(),
    getPublishedPages: vi.fn(),
    getPublishedLandingPages: vi.fn(),
    getPublishedNews: vi.fn(),
  };
});

import {
  SITE_URL,
  absoluteUrl,
  buildMetadata,
  buildHomeJsonLd,
  buildHqPortalJsonLd,
  buildNewsArticleJsonLd,
  buildSitemapEntries,
  pagePath,
  resolveOgImageUrl,
} from '@/lib/seo';

const mainOg = { url: '/uploads/placeholder-og.png', mime: 'image/png' } as StrapiMedia;
const hqOg = { url: '/uploads/placeholder-og-hq.png', mime: 'image/png' } as StrapiMedia;
const pageOg = { url: '/uploads/page-specific.png', mime: 'image/png' } as StrapiMedia;

/** Next Metadata 的 openGraph/twitter 是判别联合，测试侧按需收窄取值 */
type OgLike = {
  type?: string;
  locale?: string;
  siteName?: string;
  url?: string;
  title?: string;
  description?: string;
  images?: { url: string }[];
};
const ogOf = (meta: { openGraph?: unknown }) => meta.openGraph as OgLike;
const imagesOf = (meta: { openGraph?: unknown }) => ogOf(meta).images ?? [];
const twImagesOf = (meta: { twitter?: unknown }) =>
  (meta.twitter as { images?: string[] }).images ?? [];

/** sitemap 投影 fixture：3 页（2 main + 1 hq）+ 白皮书 landing + 站内/外链 news */
const sitemapPages = [
  ...home.pages.map((p) => ({
    slug: p.slug,
    site: p.site as 'main' | 'hq',
    publishedAt: '2026-09-01T00:00:00.000Z',
  })),
  ...huaqiao.pages.map((p) => ({
    slug: p.slug,
    site: 'hq' as const,
    publishedAt: '2026-09-02T00:00:00.000Z',
  })),
];
const sitemapLandings = [
  {
    slug: whitepaper.landingPages[0].slug,
    site: whitepaper.landingPages[0].site as 'main' | 'hq',
    publishedAt: '2026-09-03T00:00:00.000Z',
  },
];
const sitemapNews = [
  ...newsSeed.news.map((n) => ({
    slug: n.slug,
    externalUrl: n.externalUrl || null,
    publishDate: n.publishDate ?? null,
  })),
  {
    slug: 'external-demo-news',
    externalUrl: 'https://press.example.com/demo-release',
    publishDate: '2026-09-10T00:00:00.000Z',
  },
];

describe('canonical / og:url 自动生成（干净 URL 自引用绝对地址）', () => {
  it('根路径拼站点根、内页拼路径（无尾斜杠、无 .html）', () => {
    expect(absoluteUrl('/')).toBe(`${SITE_URL}/`);
    expect(absoluteUrl('/about')).toBe(`${SITE_URL}/about`);
    expect(absoluteUrl('/huaqiao')).toBe(`${SITE_URL}/huaqiao`);
    expect(absoluteUrl('/news/slug')).toBe(`${SITE_URL}/news/slug`);
  });

  it('buildMetadata 产出 canonical 与 og:url 同值自引用 + og/twitter 全要素', () => {
    const meta = buildMetadata({
      path: '/about',
      title: '示例栏目页｜示例站点',
      description: '示例描述占位',
      defaultOgImage: mainOg,
    });
    const url = `${SITE_URL}/about`;
    const og = ogOf(meta);
    expect(meta.alternates?.canonical).toBe(url);
    expect(og.url).toBe(url);
    expect(og.type).toBe('website');
    expect(og.locale).toBe('zh_CN');
    expect(og.siteName).toBe('示例站点');
    expect(og.title).toBe('示例栏目页｜示例站点');
    expect(og.description).toBe('示例描述占位');
    expect((meta.twitter as { card?: string }).card).toBe('summary_large_image');
    expect((meta.twitter as { title?: string }).title).toBe('示例栏目页｜示例站点');
  });

  it('noindex 透传：置位输出 robots noindex，缺省不输出 robots', () => {
    const noindex = buildMetadata({ path: '/', title: 't', noindex: true });
    expect(noindex.robots).toEqual({ index: false, follow: false });
    const normal = buildMetadata({ path: '/', title: 't' });
    expect(normal.robots).toBeUndefined();
  });
});

describe('og:image 回退链（页面配图 → 站点默认图 main/hq 各一张）', () => {
  it('页面配图优先，绝对 URL（Strapi 相对路径拼 STRAPI_URL）', () => {
    const url = resolveOgImageUrl(pageOg, mainOg);
    expect(url).toContain('/uploads/page-specific.png');
    const meta = buildMetadata({ path: '/about', title: 't', ogImage: pageOg, defaultOgImage: mainOg });
    expect(imagesOf(meta)[0].url).toBe(url);
    expect(twImagesOf(meta)[0]).toBe(url);
  });

  it('未配页面图回退站点默认图（main 与 hq 两张各自生效）', () => {
    const main = buildMetadata({ path: '/about', title: 't', defaultOgImage: mainOg });
    expect(imagesOf(main)[0].url).toContain('/uploads/placeholder-og.png');
    const hq = buildMetadata({ path: '/huaqiao', title: 't', defaultOgImage: hqOg });
    expect(imagesOf(hq)[0].url).toContain('/uploads/placeholder-og-hq.png');
  });

  it('两级皆空不输出 images（不造假 URL）', () => {
    const meta = buildMetadata({ path: '/', title: 't' });
    expect(ogOf(meta).images).toBeUndefined();
    expect(twImagesOf(meta)).toEqual([]);
  });
});

describe('sitemap（3 页 + hq 前缀 + 白皮书不在 + 站内态规则 + lastmod 语义）', () => {
  const entries = buildSitemapEntries(sitemapPages, sitemapLandings, sitemapNews);
  const urls = entries.map((e) => e.url);

  it('收录 3 页：main 2 页直根（home 即 /）+ hq 首页带 /huaqiao 前缀', () => {
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE_URL}/`,
        `${SITE_URL}/about`,
        `${SITE_URL}/huaqiao`,
        `${SITE_URL}/news/example-news`,
      ]),
    );
    expect(entries).toHaveLength(4); // 3 页 + 1 条站内态 news
  });

  it('白皮书页不进 sitemap（外投落地页不主动提交，约定沿用）', () => {
    expect(urls.some((u) => u.includes('whitepaper'))).toBe(false);
  });

  it('外链态 news 排除；站内态 news 收录为 /news/[slug]', () => {
    expect(urls.some((u) => u.endsWith('/news/external-demo-news'))).toBe(false);
    expect(urls).toContain(`${SITE_URL}/news/example-news`);
  });

  it('lastmod：Page 用 publishedAt、News 用 publishDate（内容日期语义）', () => {
    const page = entries.find((e) => e.url === `${SITE_URL}/about`);
    expect(page?.lastModified).toBe('2026-09-01T00:00:00.000Z');
    const hq = entries.find((e) => e.url === `${SITE_URL}/huaqiao`);
    expect(hq?.lastModified).toBe('2026-09-02T00:00:00.000Z');
    const news = entries.find((e) => e.url === `${SITE_URL}/news/example-news`);
    expect(news?.lastModified).toBe('2026-09-01T10:00:00.000Z');
  });

  it('pagePath：home 双站映射站点根，其余按站加前缀', () => {
    expect(pagePath('main', 'home')).toBe('/');
    expect(pagePath('main', 'about')).toBe('/about');
    expect(pagePath('hq', 'home')).toBe('/huaqiao');
    expect(pagePath('hq', 'cloud')).toBe('/huaqiao/cloud');
  });

  it('app/sitemap.ts 路由：三路取数后走同一拼装管道', async () => {
    const { getPublishedPages, getPublishedLandingPages, getPublishedNews } = await import(
      '@/lib/strapi'
    );
    vi.mocked(getPublishedPages).mockResolvedValue(sitemapPages as never);
    vi.mocked(getPublishedLandingPages).mockResolvedValue(sitemapLandings as never);
    vi.mocked(getPublishedNews).mockResolvedValue(sitemapNews as never);
    const { default: sitemap } = await import('@/app/sitemap');
    const out = await sitemap();
    // 路由层在投影条目前追加两个常驻列表页（/insights/all 与 /news）
    expect(out.map((e) => e.url)).toEqual([`${SITE_URL}/insights/all`, `${SITE_URL}/news`, ...urls]);
  });
});

describe('robots（Allow / + Disallow /api/ + sitemap 绝对 URL）', () => {
  it('规则与 sitemap 指引齐备', async () => {
    const { default: robots } = await import('@/app/robots');
    const out = robots();
    expect(out.rules).toEqual([{ userAgent: '*', allow: '/', disallow: ['/api/'] }]);
    expect(out.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});

describe('JSON-LD 两段结构', () => {
  it('jsonLdScript 转义：<（含 </script> 序列）不逃出 script 标签体', async () => {
    const { jsonLdScript } = await import('@/lib/seo');
    const out = jsonLdScript({ name: 'x</script><img src=x onerror=alert(1)>' });
    expect(out).not.toContain('</script>');
    expect(out).not.toContain('<img');
    // JSON 合法性保持：转义是 JSON 字符串内的 <，parse 还原原值
    expect(JSON.parse(out).name).toBe('x</script><img src=x onerror=alert(1)>');
  });

  it('首页 @graph：Organization（site-config-main 数据）+ WebSite（publisher 回指）', () => {
    const config = home.siteConfigMain as unknown as Parameters<typeof buildHomeJsonLd>[0];
    const ld = buildHomeJsonLd(config) as { '@graph': Record<string, unknown>[] };
    const [org, website] = ld['@graph'];
    expect(org['@type']).toBe('Organization');
    expect(org.name).toBe('示例站点');
    expect(org.alternateName).toBe('Example Site');
    expect(org.url).toBe(`${SITE_URL}/`);
    expect(org.logo).toBe(`${SITE_URL}/logo/logo-sample.svg`);
    expect(org.email).toBe('contact@example.com');
    expect(org.description).toBe('示例站点副标题占位');
    expect(website['@type']).toBe('WebSite');
    expect((website.publisher as Record<string, unknown>)['@id']).toBe(org['@id']);
  });

  it('子站门户：Organization + parentOrganization 父子关系（常量桥接主站站名）', () => {
    const ld = buildHqPortalJsonLd(huaqiao.siteConfigHq as never) as Record<string, any>;
    expect(ld['@type']).toBe('Organization');
    expect(ld.name).toBe('示例子站');
    expect(ld.url).toBe(`${SITE_URL}/huaqiao`);
    expect(ld.parentOrganization.name).toBe('示例站点');
    expect(ld.parentOrganization.url).toBe(`${SITE_URL}/`);
    expect(ld.description).toBe('政务风格子站示例');
  });

  it('News 详情 Article：title/excerpt/cover/date 四要素 + 自引用', () => {
    const news = {
      id: 99,
      documentId: 'd',
      title: '站内新闻测试',
      slug: 'internal-news',
      excerpt: '站内新闻摘要',
      cover: { url: '/uploads/cover.png', mime: 'image/png' } as StrapiMedia,
      externalUrl: null,
      publishDate: '2026-05-01T00:00:00.000Z',
    } as NewsData;
    const ld = buildNewsArticleJsonLd(news);
    expect(ld['@type']).toBe('Article');
    expect(ld.headline).toBe('站内新闻测试');
    expect(ld.description).toBe('站内新闻摘要');
    expect(ld.image).toContain('/uploads/cover.png');
    expect(ld.datePublished).toBe('2026-05-01T00:00:00.000Z');
    expect(ld.mainEntityOfPage).toBe(`${SITE_URL}/news/internal-news`);
  });

  it('页面渲染注入：首页 @graph / 子站门户 parentOrganization / 新闻 Article', async () => {
    const strapi = await import('@/lib/strapi');
    const readLd = () => {
      const el = document.querySelector('script[type="application/ld+json"]');
      return el ? JSON.parse(el.textContent ?? '{}') : null;
    };

    vi.mocked(strapi.getPage).mockResolvedValue(home.pages[0] as never);
    vi.mocked(strapi.getSiteConfigMain).mockResolvedValue(home.siteConfigMain as never);
    vi.mocked(strapi.getMainNavPages).mockResolvedValue([]);
    const { default: HomePage } = await import('@/app/page');
    render(await HomePage());
    const homeLd = readLd();
    expect(homeLd['@graph'].map((n: { '@type': string }) => n['@type'])).toEqual([
      'Organization',
      'WebSite',
    ]);

    cleanup(); // 同一用例内三页连渲，逐页清场避免 JSON-LD 节点串扰
    vi.mocked(strapi.getPage).mockResolvedValue(huaqiao.pages[0] as never);
    vi.mocked(strapi.getSiteConfigHq).mockResolvedValue(huaqiao.siteConfigHq as never);
    vi.mocked(strapi.getHqNavPages).mockResolvedValue([]);
    const { default: HqHomePage } = await import('@/app/huaqiao/page');
    // HqPageView 是 async Server Component（内部 await enrichSections），jsdom 的
    // client 渲染不可 await 异步子树（gov-pages 先例：只测同步子组件）——此处
    // 退一步断言页面元素树上的 script 装配（buildHqPortalJsonLd 序列化产物）
    const tree = (await HqHomePage()) as { props: { children: unknown[] } };
    const script = tree.props.children.find(
      (c) => typeof c === 'object' && c !== null && (c as { type?: unknown }).type === 'script',
    ) as { props: { dangerouslySetInnerHTML: { __html: string } } };
    expect(JSON.parse(script.props.dangerouslySetInnerHTML.__html).parentOrganization.name).toBe(
      '示例站点',
    );

    cleanup();
    vi.mocked(strapi.getNews).mockResolvedValue({
      id: 99,
      documentId: 'd',
      title: '站内新闻测试',
      slug: 'internal-news',
      excerpt: '站内新闻摘要',
      body: '<p>正文。</p>',
      externalUrl: null,
      publishDate: '2026-05-01T00:00:00.000Z',
    } as never);
    const { default: NewsDetailPage } = await import('@/app/news/[slug]/page');
    render(await NewsDetailPage({ params: Promise.resolve({ slug: 'internal-news' }) }));
    expect(readLd()?.['@type']).toBe('Article');
  });

  it('generateMetadata 集成：/whitepaper 全套（description seed 已配 + canonical + OG 回退）', async () => {
    const strapi = await import('@/lib/strapi');
    vi.mocked(strapi.getLandingPage).mockResolvedValue(whitepaper.landingPages[0] as never);
    vi.mocked(strapi.getSiteConfigMain).mockResolvedValue({
      ogImageDefault: mainOg,
    } as never);
    const { generateMetadata } = await import('@/app/whitepaper/page');
    const meta = await generateMetadata();
    expect(meta.description).toBe(whitepaper.landingPages[0].seo.description);
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/whitepaper`);
    expect(imagesOf(meta)[0].url).toContain('/uploads/placeholder-og.png');
  });
});

describe('favicon 组（Next 15 文件约定：svg 主图标 + apple-icon）', () => {
  // 模板最小形态两件：icon.svg 主图标 + apple-icon.png；favicon.ico 与
  // png qualifier（icon2.png）随业务资产删除，新项目按需补（同文件约定）。
  it('app/ 两件齐全：icon.svg / apple-icon.png', () => {
    const appDir = path.resolve(__dirname, '../src/app');
    for (const f of ['icon.svg', 'apple-icon.png']) {
      expect(existsSync(path.join(appDir, f)), f).toBe(true);
    }
  });
});
