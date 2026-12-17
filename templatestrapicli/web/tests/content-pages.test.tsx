import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SectionRenderer } from '@/components/SectionRenderer';
import { CardGrid } from '@/components/sections/CardGrid';
import { STRAPI_URL } from '@/lib/strapi';
import type { CardGridData, SectionData, StrapiPage } from '@/types/strapi';
import home from '../../content-seed/content/home.json';

// generateMetadata 用例只替换 getPage/getSiteConfigMain（09 号起 metadata 层
// 需站点默认 OG 图回退）；strapiMediaUrl 等保持真实实现供渲染用例使用
vi.mock('@/lib/strapi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/strapi')>();
  return { ...actual, getPage: vi.fn(), getSiteConfigMain: vi.fn() };
});

/**
 * 内容页测试缝（模板形态）：seed 内 about 栏目页覆盖 content-hero/showcase/
 * detail 卡/cta override 主链路；layer/numbered/deliverable/research 等
 * 主站布局轴不在最小 seed 中，用内联占位 fixture 补测（stat-strip 先例），
 * 断言语义强度对齐净化前版本。
 */
const about = home.pages[1] as unknown as StrapiPage;

const GLOBAL_FORM_URL = 'https://forms.example.com/main-demo';

/** seed 形状 → API 返回形状变换：媒体文件名串 → 媒体对象（右栏 image + research 卡 icon） */
function seedSectionsToApi(): SectionData[] {
  const toMedia = (fileName: string, alt: unknown) => ({
    url: `/uploads/${fileName}`,
    alternativeText: alt as string,
    mime: 'image/svg+xml',
  });
  return (about.sections as unknown as SectionData[]).map((section) => {
    const raw = section as unknown as Record<string, unknown>;
    const panel = raw.rightPanel as Record<string, unknown> | undefined;
    const rightPanel =
      panel && typeof panel.image === 'string'
        ? { ...panel, image: toMedia(panel.image, panel.imageAlt) }
        : panel;
    const cards = Array.isArray(raw.cards)
      ? (raw.cards as Record<string, unknown>[]).map((card) =>
          typeof card.icon === 'string' ? { ...card, icon: toMedia(card.icon, card.iconAlt) } : card,
        )
      : raw.cards;
    return { ...raw, rightPanel, cards } as unknown as SectionData;
  });
}

function renderAbout() {
  render(<SectionRenderer sections={seedSectionsToApi()} formUrl={GLOBAL_FORM_URL} />);
}

describe('SEO 字段（seed 搬运，主接缝断言）', () => {
  it('about：title 与 description 非空且为示例占位文案', () => {
    expect(about.seo?.title).toBe('示例栏目页｜示例站点');
    expect(about.seo?.description).toContain('示例栏目页 SEO 描述占位');
  });
});

describe('/about：hero content 变体 + showcase 右栏 + detail 卡 + cta override', () => {
  it('content-hero 类与 showcase 单图右栏（媒体对象变换后 src/alt 就位）', () => {
    renderAbout();
    expect(document.querySelector('section.hero')?.className).toContain('content-hero');
    const showcase = document.querySelector('.resource-showcase img');
    expect(showcase?.getAttribute('src')).toBe(`${STRAPI_URL}/uploads/placeholder-panel.svg`);
    expect(showcase?.getAttribute('alt')).toBe('示例栏目配图占位');
  });

  it('hero 按钮：返回首页（secondary 内链）', () => {
    renderAbout();
    const link = screen.getByRole('link', { name: '返回首页' });
    expect(link.getAttribute('href')).toBe('/');
    expect(link.className).toBe('secondary');
  });

  it('detail-grid 三卡：label 标签渲染为 SPAN，无链接裸卡', () => {
    renderAbout();
    const grid = document.querySelector('.detail-grid');
    expect(grid).toBeTruthy();
    expect(grid?.querySelectorAll('article.detail-card')).toHaveLength(3);
    expect(screen.getByText('EXAMPLE 01').tagName).toBe('SPAN');
    expect(screen.getByText('示例详情卡一').tagName).toBe('H3');
    expect(grid?.querySelector('a')).toBeNull();
  });

  it('detail 卡 list（populate 深度示例）：check 样式渲染 ul.checks 三条', () => {
    renderAbout();
    const card = screen.getByText('示例详情卡一').closest('article.detail-card');
    const list = card?.querySelector('ul.checks');
    expect(list?.querySelectorAll('li')).toHaveLength(3);
    expect(list?.querySelector('li')?.textContent).toBe('示例清单要点占位一');
  });

  it('页尾 cta anchor=contact，formUrlOverride 覆写全局表单（模板占位为 #）', () => {
    renderAbout();
    expect(document.getElementById('contact')).toBeTruthy();
    const button = screen.getByRole('link', { name: '联系我们' });
    expect(button.getAttribute('href')).toBe('#');
  });
});

describe('populate 深度示例区块（seed 驱动：research icon 媒体 / dark split screen 面板）', () => {
  it('research 卡：navy 研究区 + icon 媒体对象渲染 + 前端序号', () => {
    renderAbout();
    const section = document.querySelector('section.research-section');
    expect(section?.className).toBe('section navy research-section');
    const cards = section?.querySelectorAll('article.research-card');
    expect(cards).toHaveLength(2);
    const icon = cards?.[0]?.querySelector('img');
    expect(icon?.getAttribute('src')).toBe(`${STRAPI_URL}/uploads/placeholder-icon.svg`);
    expect(icon?.getAttribute('alt')).toBe(''); // 图标装饰性：alt 固定为空
    expect(cards?.[0]?.querySelector('.research-index')?.textContent).toBe('01');
    expect(cards?.[1]?.querySelector('.research-index')?.textContent).toBe('02');
    expect(screen.getByText('示例方向卡一').tagName).toBe('H3');
  });

  it('dark split：agent-visual 独立结构 + screen 面板 miniItems 应用格', () => {
    renderAbout();
    const visual = document.querySelector('section.agent-visual');
    expect(visual).toBeTruthy();
    expect(visual?.querySelector('.split')).toBeNull();
    const head = visual?.querySelector('.agent-screen-head span');
    expect(head?.textContent).toBe('示例应用面板');
    const apps = visual?.querySelectorAll('.agent-apps article');
    expect(apps).toHaveLength(3);
    expect(apps?.[0]?.querySelector('b')?.textContent).toBe('示例应用一');
    expect(apps?.[2]?.querySelector('span')?.textContent).toBe('占位说明三');
  });
});

describe('card-grid 其余布局轴（内联占位 fixture，注册表能力面不缩水）', () => {
  const base = { __component: 'sections.card-grid', theme: 'default' } as CardGridData;

  it('layer 卡：序号「01 / label」由前端渲染，footnote 结论行在卡尾（b）', () => {
    const data = {
      ...base,
      layout: 'layer',
      cards: [
        { label: '基础承载', heading: '示例层一', body: '占位说明。', footnote: '结论：稳定承载' },
        { label: '客户市场', heading: '示例层二', body: '占位说明。', footnote: '结论：贴近客户' },
      ],
    } as unknown as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    expect(container.querySelector('.layer-stack')).toBeTruthy();
    expect(screen.getByText('01 / 基础承载')).toBeTruthy();
    expect(screen.getByText('02 / 客户市场')).toBeTruthy();
    const card = screen.getByText('示例层一').closest('article');
    expect(card?.querySelector('b')?.textContent).toBe('结论：稳定承载');
  });

  it('numbered 卡：序号 01-06 由前端渲染（不入库），配 tint 主题', () => {
    const data = {
      ...base,
      layout: 'numbered',
      theme: 'tint',
      cards: Array.from({ length: 6 }, (_, i) => ({
        heading: `示例合作方向${i + 1}`,
        body: '占位说明。',
      })),
    } as unknown as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    const cards = container.querySelectorAll('.cooperation-six article');
    expect(cards).toHaveLength(6);
    expect(cards[0].querySelector('b')?.textContent).toBe('01');
    expect(cards[5].querySelector('b')?.textContent).toBe('06');
    expect(cards[0].closest('section')?.className).toBe('section tint');
  });

  it('deliverable 行：b 标题 + p 说明（白卡蓝顶条轴）', () => {
    const data = {
      ...base,
      layout: 'deliverable',
      cards: [
        { heading: '示例交付物一', body: '占位说明。' },
        { heading: '示例交付物二', body: '占位说明。' },
        { heading: '示例交付物三', body: '占位说明。' },
        { heading: '示例交付物四', body: '占位说明。' },
      ],
    } as unknown as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    const row = container.querySelector('.deliverable-row');
    expect(row?.querySelectorAll('article')).toHaveLength(4);
    expect(row?.querySelector('article b')?.textContent).toBe('示例交付物一');
  });

  it('research 布局：navy 背景区 + 大序号 aria-hidden 前端渲染 + icon 图', () => {
    const data = {
      ...base,
      layout: 'research',
      theme: 'navy',
      cards: Array.from({ length: 6 }, (_, i) => ({
        heading: `示例方向${i + 1}`,
        body: '占位说明。',
        icon: { url: `/uploads/example-icon-${i + 1}.png`, mime: 'image/png' },
      })),
    } as unknown as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    const section = container.querySelector('section.research-section');
    expect(section?.className).toBe('section navy research-section');
    const cards = section?.querySelectorAll('article.research-card');
    expect(cards).toHaveLength(6);
    const first = cards?.[0];
    expect(first?.querySelector('.research-index')?.getAttribute('aria-hidden')).toBe('true');
    expect(first?.querySelector('.research-index')?.textContent).toBe('01');
    expect(cards?.[5]?.querySelector('.research-index')?.textContent).toBe('06');
    expect(first?.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(screen.getByText('示例方向1').tagName).toBe('H3');
  });

  it('detail 卡 list：check 样式渲染 ul.checks，plain 渲染裸 ul', () => {
    const data = {
      ...base,
      layout: 'detail',
      cards: [
        {
          label: 'EXAMPLE A',
          heading: '示例清单卡一',
          list: { style: 'check', items: [{ text: '示例要点一' }, { text: '示例要点二' }] },
        },
        {
          label: 'EXAMPLE B',
          heading: '示例清单卡二',
          list: { items: [{ term: '词条甲', text: '占位说明一' }] },
        },
      ],
    } as unknown as CardGridData;
    render(<CardGrid data={data} />);
    const checks = screen.getByText('示例要点一').closest('ul');
    expect(checks?.className).toBe('checks');
    const plain = screen.getByText('占位说明一').closest('ul');
    expect(plain?.className).toBe(''); // 裸 ul：detail-card 内缩进圆点
    expect(screen.getByText('词条甲').tagName).toBe('B');
  });
});

describe('generateMetadata（[slug] 路由 SEO 管道）', () => {
  it('从 Page.seo 派生 title 与 description', async () => {
    const { getPage } = await import('@/lib/strapi');
    vi.mocked(getPage).mockResolvedValue(about);
    const { generateMetadata } = await import('@/app/[slug]/page');
    const meta = await generateMetadata({ params: Promise.resolve({ slug: 'about' }) });
    expect(meta.title).toBe('示例栏目页｜示例站点');
    expect(meta.description).toBe(about.seo?.description);
  });

  it('页面不存在时返回空 meta（配合 notFound）', async () => {
    const { getPage } = await import('@/lib/strapi');
    vi.mocked(getPage).mockResolvedValue(null);
    const { generateMetadata } = await import('@/app/[slug]/page');
    const meta = await generateMetadata({ params: Promise.resolve({ slug: 'nope' }) });
    expect(meta).toEqual({});
  });
});
