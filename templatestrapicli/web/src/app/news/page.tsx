import type { Metadata } from 'next';
import { getLatestNews, getMainNavPages, getSiteConfigMain } from '@/lib/strapi';
import { buildMetadata } from '@/lib/seo';
import { MainChrome } from '@/components/chrome/MainChrome';
import { ContentGrid } from '@/components/sections/ContentGrid';
import type { ContentGridData } from '@/types/strapi';

/**
 * 新闻动态列表页（「查看全部动态」承接页）：
 * 全量 News 按 publishDate 倒序（getLatestNews(100) 首版上限，现量远低于此）；
 * 卡片形态复用 content-grid kind=news（externalUrl 二态直跳外链/进详情），
 * newsLayout=rows——一行一条行式列表（CMS 预览区块缺省三卡不变）。
 * 不传 currentSlug：动态与洞察是两个独立栏目，本页不高亮任何主导航项；
 * /insights 的 news 区块仅是预览入口。
 * /news 固定进 sitemap；metadata 走 buildMetadata 全要素
 * （canonical/og/twitter + 站点默认图回退）；本页无 hero，区块标题升 H1
 * （headLevel）。
 */
export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfigMain();
  return buildMetadata({
    path: '/news',
    title: '新闻动态与资讯｜示例站点',
    description:
      '新闻动态与产业资讯全量列表：平台合作、活动发布、研究成果与媒体报道，按发布时间倒序排列。',
    defaultOgImage: config?.ogImageDefault,
  });
}

export default async function NewsListPage() {
  const [news, config, nav] = await Promise.all([
    getLatestNews(100),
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
            kind: 'news',
            newsLayout: 'rows',
            news,
            head: { eyebrow: 'NEWS', heading: '新闻动态' },
          } as ContentGridData
        }
      />
    </MainChrome>
  );
}
