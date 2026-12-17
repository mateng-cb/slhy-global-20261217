import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SectionRenderer } from '@/components/SectionRenderer';
import { CardGrid } from '@/components/sections/CardGrid';
import { SignalBand } from '@/components/sections/SignalBand';
import { ProcessFlow } from '@/components/sections/ProcessFlow';
import { SplitMedia } from '@/components/sections/SplitMedia';
import { ContentGrid } from '@/components/sections/ContentGrid';
import type {
  CardGridData,
  ContentGridData,
  ProcessFlowData,
  SectionData,
  SignalBandData,
  SplitMediaData,
} from '@/types/strapi';
import seed from '../../content-seed/content/home.json';

/**
 * 主测试缝：首页 8 区块（fixture 单一源 = content-seed/content/home.json，
 * seed 即 API 形状，仅 hero 含媒体变换——见 hero.test）。
 * 首页只覆盖每区块的默认形态；columns=4 / 层叠 / 序号等变体不在首页 seed
 * 出现的，用内联占位 fixture 补测（stat-strip 先例），断言语义不降。
 */
const sections = seed.pages[0].sections as unknown as SectionData[];
const find = <T extends SectionData>(component: string) =>
  sections.find((s) => s.__component === component) as T;

describe('SignalBand 渲染（v0.3 section.signal）', () => {
  it('四格标语：label 主词 + text 副词', () => {
    const { container } = render(<SignalBand data={find<SignalBandData>('sections.signal-band')} />);
    expect(container.querySelector('section.signal')).toBeTruthy();
    const cells = container.querySelectorAll('section.signal > div');
    expect(cells.length).toBe(4);
    expect(screen.getByText('示例指标一')).toBeTruthy();
    expect(screen.getByText('占位说明一')).toBeTruthy();
    expect(screen.getByText('示例指标四')).toBeTruthy();
  });
});

describe('CardGrid 渲染（columns 变体）', () => {
  const cardGrid = find<CardGridData>('sections.card-grid');

  it('columns=3：.three + article.feature，序号由前端渲染（01/02/03 不入库）', () => {
    const { container } = render(<CardGrid data={cardGrid} />);
    const grid = container.querySelector('div.three');
    expect(grid).toBeTruthy();
    const features = grid!.querySelectorAll('article.feature');
    expect(features.length).toBe(3);

    // 序号不入库：seed 卡片无 label，渲染层补 01/02/03
    expect(features[0].querySelector('span')!.textContent).toBe('01');
    expect(features[2].querySelector('span')!.textContent).toBe('03');
    expect(features[0].querySelector('h3')!.textContent).toBe('示例卡片一');

    // 卡尾链接（v0.3 feature a）
    const link = features[0].querySelector('a');
    expect(link?.getAttribute('href')).toBe('/about');
    expect(link?.textContent).toBe('查看示例 →');
  });

  it('columns=3 的 section-head：eyebrow + h2 + lead，居中', () => {
    const { container } = render(<CardGrid data={cardGrid} />);
    const head = container.querySelector('div.section-head');
    expect(head?.className).toBe('section-head');
    expect(head?.querySelector('p.eyebrow')?.textContent).toBe('EXAMPLE GRID');
    expect(head?.querySelector('h2')?.textContent).toBe('示例卡片网格标题');
    expect(head?.querySelector('h2 + p')?.textContent).toContain('示例分组导语占位');
  });

  it('columns=4：.four + article > b 标题 + p 正文（无序号无链接，内联 fixture）', () => {
    const data = {
      ...cardGrid,
      columns: '4',
      cards: [
        { heading: '示例四列卡一', body: '占位正文一' },
        { heading: '示例四列卡二', body: '占位正文二' },
        { heading: '示例四列卡三', body: '占位正文三' },
        { heading: '示例四列卡四', body: '占位正文四' },
      ],
    } as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    const grid = container.querySelector('div.four');
    expect(grid).toBeTruthy();
    const cards = grid!.querySelectorAll('article');
    expect(cards.length).toBe(4);
    expect(cards[0].querySelector('b')?.textContent).toBe('示例四列卡一');
    expect(cards[0].querySelector('p')?.textContent).toContain('占位正文一');
    expect(cards[0].querySelector('span')).toBeNull();
  });

  it('theme=tint 渲染 .section.tint 类名', () => {
    const data = { ...cardGrid, theme: 'tint' } as CardGridData;
    const { container } = render(<CardGrid data={data} />);
    expect(container.querySelector('section.section.tint')).toBeTruthy();
  });
});

describe('ProcessFlow 渲染（v0.3 .method-flow）', () => {
  it('横向五步：阿拉伯序号 01-05 由前端渲染，footnote 承载交付行', () => {
    const { container } = render(
      <ProcessFlow data={find<ProcessFlowData>('sections.process-flow')} />,
    );
    expect(container.querySelector('section.section.service-method')).toBeTruthy();
    const steps = container.querySelectorAll('.method-flow > article');
    expect(steps.length).toBe(5);

    expect(steps[0].querySelector('b')?.textContent).toBe('01');
    expect(steps[4].querySelector('b')?.textContent).toBe('05');
    expect(steps[0].querySelector('h3')?.textContent).toBe('示例步骤一');
    expect(steps[0].querySelector('span')?.textContent).toBe('产出：示例成果一');
    expect(steps[4].querySelector('span')?.textContent).toBe('产出：示例成果五');
  });

  it('纵向变体：中文数字序号', () => {
    const data = {
      ...find<ProcessFlowData>('sections.process-flow'),
      orientation: 'vertical',
    } as ProcessFlowData;
    const { container } = render(<ProcessFlow data={data} />);
    const steps = container.querySelectorAll('.method-flow > article');
    expect(steps[0].querySelector('b')?.textContent).toBe('一');
    expect(steps[2].querySelector('b')?.textContent).toBe('三');
  });
});

describe('SplitMedia 渲染（v0.3 .section.tint > .split + .gov-card）', () => {
  it('左栏：eyebrow + 含换行 h2 + lead + 双按钮', () => {
    const { container } = render(<SplitMedia data={find<SplitMediaData>('sections.split-media')} />);
    expect(container.querySelector('section.section.tint')).toBeTruthy();

    const left = container.querySelector('.split > div')!;
    expect(left.querySelector('p.eyebrow')?.textContent).toBe('EXAMPLE SPLIT');
    const h2 = left.querySelector('h2')!;
    // seed 以 \n 表达 v0.3 的 <br /> 换行
    expect(h2.innerHTML).toContain('<br>');
    expect(h2.textContent).toBe('示例分栏标题第二行占位');
    expect(left.querySelector('h2 + p')?.textContent).toContain('示例分栏导语占位');

    const primary = left.querySelector('.actions a.primary')!;
    expect(primary.getAttribute('href')).toBe('/huaqiao');
    expect(primary.textContent).toBe('进入子站示例');
    expect(left.querySelector('.actions a.secondary')?.getAttribute('href')).toBe('/about');

    // 左栏顶层 checks（populate 深度示例）：check 样式渲染 ul.checks
    const checks = left.querySelector('ul.checks');
    expect(checks?.querySelectorAll('li')).toHaveLength(3);
    expect(checks?.querySelector('li')?.textContent).toBe('示例分栏要点占位一');
  });

  it('右栏 govCard：span 标签 + h3 + p + 四条列表', () => {
    const { container } = render(<SplitMedia data={find<SplitMediaData>('sections.split-media')} />);
    const card = container.querySelector('.gov-card')!;
    expect(card.querySelector('span')?.textContent).toBe('示例子站名称');
    expect(card.querySelector('h3')?.textContent).toBe('示例子站卡片');
    expect(card.querySelector('p')?.textContent).toBe('子站定位 · 能力一 · 能力二 · 能力三');
    expect(card.querySelectorAll('ul li').length).toBe(4);
    expect(card.querySelector('ul li')?.textContent).toBe('示例要点占位一');
  });

  it('theme=dark 渲染独立 agent-visual 结构（非 .section>.split 包裹，内联 fixture）', () => {
    const data = {
      __component: 'sections.split-media',
      theme: 'dark',
      head: { eyebrow: 'EXAMPLE DARK', heading: '深色分栏示例', lead: '占位导语。' },
      rightPanel: {
        kind: 'screen',
        title: '示例面板',
        caption: '占位说明 · 一行',
        miniItems: [
          { label: '示例应用一', text: '占位说明' },
          { label: '示例应用二', text: '占位说明' },
          { label: '示例应用三', text: '占位说明' },
        ],
      },
    } as unknown as SplitMediaData;
    const { container } = render(<SplitMedia data={data} />);
    const visual = container.querySelector('section.agent-visual');
    expect(visual).toBeTruthy();
    expect(visual?.querySelector('.split')).toBeNull();
    // screen 面板：标题条双 span + miniItems 应用格
    const head = visual?.querySelector('.agent-screen-head');
    expect(head?.querySelectorAll('span')[0]?.textContent).toBe('示例面板');
    expect(head?.querySelectorAll('span')[1]?.textContent).toBe('占位说明 · 一行');
    expect(visual?.querySelectorAll('.agent-apps article')).toHaveLength(3);
    expect(visual?.querySelector('.agent-apps article b')?.textContent).toBe('示例应用一');
  });
});

describe('ContentGrid 渲染（v0.3 .insights-preview）', () => {
  it('linkCards=true：三卡整体为链接，tag/heading/body/ctaText 齐备', () => {
    const { container } = render(
      <ContentGrid data={find<ContentGridData>('sections.content-grid')} />,
    );
    expect(container.querySelector('section.section.insights-preview')).toBeTruthy();
    expect(container.querySelector('div.section-head.left')).toBeTruthy();

    const cards = container.querySelectorAll('a.insight-card');
    expect(cards.length).toBe(3);
    expect(cards[0].querySelector('span')?.textContent).toBe('EXAMPLE');
    expect(cards[0].querySelector('h3')?.textContent).toBe('示例内容卡一');
    expect(cards[0].querySelector('b')?.textContent).toBe('查看详情 →');
    expect(cards[0].getAttribute('href')).toBe('/news/example-news');
  });
});

describe('SectionRenderer 注册表（9 区块齐备）', () => {
  it('seed 全部 9 个区块均有注册组件，逐个渲染出 section', () => {
    const { container } = render(
      <SectionRenderer sections={sections} formUrl="https://form.example" />,
    );
    // hero + signal + card-grid + process-flow + split + stat-strip + logo-wall + content-grid + cta = 9 个 section 级节点
    const rendered = container.querySelectorAll('section');
    expect(rendered.length).toBe(9);
  });
});
