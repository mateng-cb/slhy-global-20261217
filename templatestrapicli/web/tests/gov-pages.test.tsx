import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { SectionRenderer } from '@/components/SectionRenderer';
import { CardGrid } from '@/components/sections/CardGrid';
import { HqChrome } from '@/components/chrome/HqChrome';
import type {
  CardGridData,
  HqNavItem,
  SectionData,
  SiteConfigHqData,
  StrapiPage,
} from '@/types/strapi';
import huaqiao from '../../content-seed/content/huaqiao.json';

/**
 * 子站（data-skin=gov）测试缝（模板形态）：
 * fixture 单一源 = content-seed/content/huaqiao.json 最小示例（单页门户：
 * hero/signal/benefit/cta）+ catalog/partner/compliance/panel 等子站布局轴
 * 内联占位补测；site-config-hq 驱动的全局件（政务顶条返回主站、页脚
 * 免责按页渲染、nav active）、皮肤零分支与遗留样式缺席。
 */
const bySlug = Object.fromEntries(
  huaqiao.pages.map((p) => [p.slug, p]),
) as unknown as Record<string, StrapiPage>;

const config = huaqiao.siteConfigHq as unknown as SiteConfigHqData;
const nav: HqNavItem[] = [...huaqiao.pages]
  .sort((a, b) => a.navOrder - b.navOrder)
  .map((p) => ({ slug: p.slug, navTitle: p.navTitle ?? p.title }));

/** 模板 seed 的 formUrl 为「#」；外链行为用示例外链表单地址验证 */
const GLOBAL_FORM_URL = 'https://forms.example.com/hq-demo';

function renderSections(slug: string, formUrl = GLOBAL_FORM_URL) {
  render(
    <SectionRenderer sections={bySlug[slug].sections as SectionData[]} formUrl={formUrl} />,
  );
}

function renderChrome(slug: string) {
  render(
    <HqChrome config={config} page={bySlug[slug]} nav={nav}>
      <SectionRenderer sections={bySlug[slug].sections as SectionData[]} formUrl={GLOBAL_FORM_URL} />
    </HqChrome>,
  );
}

describe('seed 骨架：单页门户的 slug/site/navOrder', () => {
  it('1 页 slug=home、site=hq、navOrder 起于 0', () => {
    expect(huaqiao.pages.map((p) => p.slug)).toEqual(['home']);
    for (const p of huaqiao.pages) {
      expect(p.site).toBe('hq');
    }
    expect(huaqiao.pages.map((p) => p.navOrder)).toEqual([0]);
  });

  it('门户 hero heading 富文本含 em 副题（gov 皮肤块级渐变渲染源）', () => {
    const hero = bySlug.home.sections[0] as { heading?: string };
    expect(hero.heading).toContain('<br />');
    expect(hero.heading).toContain('<em>示例渐变副题占位</em>');
  });
});

describe('/huaqiao 门户：hero + signal + benefit + cta', () => {
  it('service-hero 形态：home-hero 类、胶囊徽章 3 枚、锚点主按钮 + 返回主站副按钮', () => {
    renderSections('home');
    const hero = document.querySelector('section.hero');
    expect(hero?.className).toContain('home-hero');
    expect(document.querySelectorAll('.trust span')).toHaveLength(3);
    expect(screen.getByRole('link', { name: '查看子站服务' }).getAttribute('href')).toBe(
      '#services',
    );
    expect(screen.getByRole('link', { name: '返回主站' }).getAttribute('href')).toBe('/');
  });

  it('signal-band 三联要点 + benefit 三卡（结果行 strong + anchor 落点）', () => {
    renderSections('home');
    expect(document.querySelectorAll('.signal div')).toHaveLength(3);
    const benefit = document.querySelector('section#services .benefit-grid');
    expect(benefit?.querySelectorAll('article')).toHaveLength(3);
    // 三卡 footnote 相同：按 strong 节点断言（序号不入库）
    const strongs = benefit?.querySelectorAll('strong');
    expect(strongs).toHaveLength(3);
    expect(strongs?.[0]?.textContent).toBe('示例结果行占位');
    expect(benefit?.querySelector('article h3')?.textContent).toBe('示例服务一');
  });

  it('compliance / panel 右栏（populate 深度示例，seed 驱动）：term 词条清单与 kvRows 键值行', () => {
    renderSections('home');
    const card = document.querySelector('.compliance-card');
    expect(card?.querySelector('span')?.textContent).toBe('示例合规说明');
    expect(card?.querySelector('h3')?.textContent).toBe('示例合规卡');
    const terms = card?.querySelectorAll('ul li b');
    expect(terms).toHaveLength(3);
    expect(terms?.[0]?.textContent).toBe('示例词条一');
    expect(card?.querySelector('p')?.textContent).toBe('合规脚注占位：一句话说明适用范围。');

    const panel = document.querySelector('.resource-panel');
    expect(panel?.querySelector('h3')?.textContent).toBe('示例键值面板');
    const rows = panel?.querySelectorAll('div span');
    expect(rows).toHaveLength(3);
    expect(rows?.[0]?.textContent).toBe('示例键一');
    expect(panel?.querySelector('div b')?.textContent).toBe('示例值占位一');
  });

  it('cta 按钮：走全局表单（外链新窗）', () => {
    renderSections('home');
    const link = screen.getByRole('link', { name: '联系我们' });
    expect(link.getAttribute('href')).toBe(GLOBAL_FORM_URL);
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('cta 按钮：seed 原生 formUrl=# 时降级内链（无 target）', () => {
    renderSections('home', config.formUrl ?? '#');
    const link = screen.getByRole('link', { name: '联系我们' });
    expect(link.getAttribute('href')).toBe('#');
    expect(link.getAttribute('target')).toBeNull();
  });

  it('benefit 卡其余轴（内联）：单字图标 i + 卡尾链接（外链新窗）', () => {
    const data = {
      __component: 'sections.card-grid',
      layout: 'benefit',
      columns: '3',
      cards: [
        {
          label: '示',
          heading: '示例收益卡',
          body: '占位说明。',
          footnote: '结果：示例产出',
          link: 'https://partner.example.com/demo',
          ctaText: '了解详情 →',
        },
      ],
    } as unknown as CardGridData;
    render(<CardGrid data={data} />);
    expect(screen.getByText('示').tagName).toBe('I');
    expect(screen.getByText('结果：示例产出').tagName).toBe('STRONG');
    const link = screen.getByRole('link', { name: '了解详情 →' });
    expect(link.getAttribute('href')).toBe('https://partner.example.com/demo');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('catalog 布局（内联）：label 留空渲染占位 b（aria-hidden），有值渲染短标签', () => {
    const data = {
      __component: 'sections.card-grid',
      layout: 'catalog',
      cards: [
        { heading: '示例服务甲', body: '占位说明。' },
        { heading: '示例服务乙', body: '占位说明。' },
        { label: '亚太 / 东盟', heading: '示例区域卡', body: '占位说明。' },
      ],
    } as unknown as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    const catalog = container.querySelector('.service-catalog');
    expect(catalog?.querySelectorAll('article')).toHaveLength(3);
    // label 留空 → 组件渲染占位 b（CSS counter 补 01 起序号，序号不入库）
    expect(catalog?.querySelector('article b')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('亚太 / 东盟').tagName).toBe('B');
  });

  it('partner 布局（内联）：h3+p 最简卡（无图标/序号/链接）', () => {
    const data = {
      __component: 'sections.card-grid',
      layout: 'partner',
      cards: [
        { heading: '示例伙伴类型一', body: '占位说明。' },
        { heading: '示例伙伴类型二', body: '占位说明。' },
        { heading: '示例伙伴类型三', body: '占位说明。' },
      ],
    } as unknown as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    const partners = container.querySelectorAll('.partner-types article');
    expect(partners).toHaveLength(3);
    expect(partners[0]?.querySelector('h3')?.textContent).toBe('示例伙伴类型一');
    expect(partners[0]?.querySelector('i')).toBeNull();
  });

  it('compliance / panel 右栏面板（内联）：词条粗体清单与键值行', () => {
    const sections: SectionData[] = [
      {
        __component: 'sections.split-media',
        head: { eyebrow: 'EXAMPLE', heading: '示例分栏' },
        rightPanel: {
          kind: 'compliance',
          eyebrow: '示例合规说明',
          title: '示例合规卡',
          checks: { style: 'check', items: [{ term: '词条甲', text: '占位说明一' }] },
          caption: '合规脚注占位。',
        },
      } as SectionData,
      {
        __component: 'sections.split-media',
        head: { eyebrow: 'EXAMPLE', heading: '示例分栏二' },
        rightPanel: {
          kind: 'panel',
          title: '示例键值面板',
          kvRows: [{ key: '示例键', value: '示例值' }],
          link: 'https://forms.example.com/hq-demo',
          ctaText: '申请评估',
        },
      } as SectionData,
    ];
    render(<SectionRenderer sections={sections} formUrl={GLOBAL_FORM_URL} />);

    const card = document.querySelector('.compliance-card');
    expect(card?.querySelector('span')?.textContent).toBe('示例合规说明');
    expect(card?.querySelector('h3')?.textContent).toBe('示例合规卡');
    expect(screen.getByText('词条甲').tagName).toBe('B');
    expect(card?.querySelector('p')?.textContent).toBe('合规脚注占位。');

    const panel = document.querySelector('.resource-panel');
    expect(panel?.querySelector('h3')?.textContent).toBe('示例键值面板');
    expect(panel?.querySelector('div span')?.textContent).toBe('示例键');
    expect(panel?.querySelector('div b')?.textContent).toBe('示例值');
    const panelLink = screen.getByRole('link', { name: '申请评估' });
    expect(panelLink.getAttribute('target')).toBe('_blank');
  });
});

describe('全局件（site-config-hq 驱动）', () => {
  it('皮肤壳挂 data-skin=gov；政务顶条「站名 · 标语」与返回主站链接', () => {
    renderChrome('home');
    expect(document.querySelector('[data-skin="gov"]')).toBeTruthy();
    // hero 内也有「返回主站」按钮，顶条链接按容器限定取
    const back = document.querySelector('.official-bar a');
    expect(back?.getAttribute('href')).toBe('/');
    expect(back?.textContent).toBe('返回主站');
    expect(document.querySelector('.official-bar span')?.textContent).toBe(
      '示例子站 · 政务风格子站示例',
    );
  });

  it('nav 派生自 Page 集合（1 项，当前页 active）；顶条 CTA 回退 config 表单（# 无 target）', () => {
    renderChrome('home');
    const links = document.querySelectorAll('.hq-menu nav a');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/huaqiao');
    expect(links[0].className).toBe('active');
    const cta = document.querySelector('.hq-action');
    expect(cta?.textContent).toBe('联系我们');
    expect(cta?.getAttribute('href')).toBe('#');
    expect(cta?.getAttribute('target')).toBeNull();
  });

  it('顶条 CTA 外链形态：config.formUrl 为外链时新窗打开（内联 config 覆盖）', () => {
    render(
      <HqChrome config={{ ...config, formUrl: GLOBAL_FORM_URL } as SiteConfigHqData} page={bySlug.home} nav={nav}>
        <p>content</p>
      </HqChrome>,
    );
    const cta = document.querySelector('.hq-action');
    expect(cta?.getAttribute('href')).toBe(GLOBAL_FORM_URL);
    expect(cta?.getAttribute('target')).toBe('_blank');
  });

  it('页脚：免责按页回退 config 默认 + 公司全称署名 + 链接组', () => {
    renderChrome('home');
    const notice = screen.getByText('重要说明').closest('div')?.querySelector('p');
    expect(notice?.textContent).toBe('子站页脚免责声明占位：内容仅供参考。');
    expect(document.querySelector('.hq-footer > small')?.textContent).toBe(
      '示例子站运营主体占位',
    );
    const footer = document.querySelector('.hq-footer') as HTMLElement;
    expect(within(footer).getByRole('link', { name: '子站首页' }).getAttribute('href')).toBe(
      '/huaqiao',
    );
    expect(within(footer).getByRole('link', { name: '主站' }).getAttribute('href')).toBe('/');
  });

  it('页面级 disclaimer 优先于 config 默认（按页渲染语义不降级）', () => {
    render(
      <HqChrome config={config} page={{ ...bySlug.home, disclaimer: '页面级免责占位。' }} nav={nav}>
        <p>content</p>
      </HqChrome>,
    );
    expect(screen.getByText('重要说明').closest('div')?.querySelector('p')?.textContent).toBe(
      '页面级免责占位。',
    );
  });
});

describe('皮肤零分支与遗留样式缺席', () => {
  // vitest 运行 cwd = web/（jsdom 环境 import.meta.url 非 file 协议，故用 cwd 相对）
  const webRoot = process.cwd();

  it('内容区块/元素组件源码无皮肤感知（无 data-skin / gov 字样）', () => {
    for (const dir of ['sections', 'elements']) {
      for (const f of readdirSync(path.join(webRoot, 'src/components', dir))) {
        const source = readFileSync(path.join(webRoot, 'src/components', dir, f), 'utf-8');
        expect(source.includes('data-skin'), `${dir}/${f} 不应感知皮肤属性`).toBe(false);
        expect(source.includes("'gov'"), `${dir}/${f} 不应有 gov 分支`).toBe(false);
      }
    }
  });

  it('globals.css 未迁入 12 组 v0.1/v0.2 遗留政务样式', () => {
    const css = readFileSync(path.join(webRoot, 'src/app/globals.css'), 'utf-8');
    const legacyClasses = [
      'form-section',
      'policy-grid',
      'policy-main',
      'policy-label',
      'duty-grid',
      'process-panel',
      'hq-hero',
      'hq-copy',
      'hq-visual',
      'hq-authority',
      'image-note',
      'hq-contact',
      'conversion',
    ];
    for (const cls of legacyClasses) {
      expect(css.includes(cls), `遗留类 .${cls} 不应出现在新仓样式`).toBe(false);
    }
  });
});
