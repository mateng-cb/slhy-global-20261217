import type { Metadata } from 'next';
import { getInsightEntries, getMainNavPages, getSiteConfigMain } from '@/lib/strapi';
import { buildMetadata } from '@/lib/seo';
import { MainChrome } from '@/components/chrome/MainChrome';
import { ContentGrid } from '@/components/sections/ContentGrid';
import type { ContentGridData } from '@/types/strapi';

/**
 * 洞察内容全量列表页（/news「查看全部动态」承接页的对等先例）：
 * 全量 insight-entry 按 publishDate 倒序（getInsightEntries(100) 首版上限，
 * 现量远低于此）；行式列表参考 /news（newsLayout=rows 运行时开关注入，
 * CMS schema 不加字段）。条目「点击查看 →」仍直跳自身 link（专题/
 * 外链），无站内详情页（既有设计）。
 * 代码固定路由不建 CMS Page 条目：不占导航派生；/insights/all 静态段
 * 优先于 [slug] 动态段，与 /insights 栏目门户页共存；常驻进 sitemap
 * （对齐 /news 的处理）。
 * 不传 currentSlug：承接页与洞察栏目是两个入口，不高亮主导航。
 */
export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfigMain();
  return buildMetadata({
    path: '/insights/all',
    title: '洞察内容全览｜示例站点',
    description:
      '洞察内容全量列表：汇集白皮书、市场研究等各类洞察条目，按发布时间倒序排列，点击直达原文链接。',
    defaultOgImage: config?.ogImageDefault,
  });
}

export default async function InsightListPage() {
  const [insights, config, nav] = await Promise.all([
    getInsightEntries(100),
    getSiteConfigMain(),
    getMainNavPages(),
  ]);
  return (
    <MainChrome config={config} nav={nav}>
      <ContentGrid
        headLevel="h1"
        data={
          {
            __component: 'sections.content-grid',
            kind: 'insightList',
            newsLayout: 'rows',
            insights,
            head: { eyebrow: 'INSIGHTS', heading: '洞察内容' },
          } as ContentGridData
        }
      />
    </MainChrome>
  );
}
