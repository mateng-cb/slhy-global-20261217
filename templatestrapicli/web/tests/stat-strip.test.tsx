import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatStrip } from '@/components/sections/StatStrip';
import type { StatStripData } from '@/types/strapi';
import seed from '../../content-seed/content/home.json';

/**
 * stat-strip 现已进首页 seed（8 区块之一），主断言直接吃 seed（单一源）；
 * 带 head 的形态与空值降级用内联占位 fixture 补测。
 */
const homeSections = seed.pages[0].sections as unknown as StatStripData[];
const statSeed = homeSections.find((s) => s.__component === 'sections.stat-strip')!;

describe('StatStrip 渲染（main 皮肤基础样式）', () => {
  it('数字指标按 value/label 原样渲染（格式化留给皮肤层）', () => {
    const { container } = render(<StatStrip data={statSeed} />);
    expect(container.querySelector('section.stat-strip')).toBeTruthy();

    const cells = container.querySelectorAll('.stat-grid > div');
    expect(cells.length).toBe(4);
    expect(cells[0].querySelector('b')?.textContent).toBe('100+');
    expect(cells[0].querySelector('span')?.textContent).toBe('示例指标一（占位）');
    expect(screen.getByText('50 万')).toBeTruthy();
    expect(screen.getByText('99.9%')).toBeTruthy();
  });

  it('head 渲染 section-head（eyebrow + h2 + lead，内联 fixture）', () => {
    const fixture: StatStripData = {
      __component: 'sections.stat-strip',
      head: {
        eyebrow: 'EXAMPLE STATS',
        heading: '示例指标标题',
        lead: '指标口径占位说明。',
        align: 'center',
      },
      stats: [
        { id: 1, value: '100+', label: '示例指标（占位）' },
        { id: 2, value: '50 万', label: '示例指标（占位）' },
        { id: 3, value: '30 城', label: '示例指标（占位）' },
      ],
    };
    const { container } = render(<StatStrip data={fixture} />);
    const head = container.querySelector('div.section-head');
    expect(head?.querySelector('p.eyebrow')?.textContent).toBe('EXAMPLE STATS');
    expect(head?.querySelector('h2')?.textContent).toBe('示例指标标题');
    expect(container.querySelectorAll('.stat-grid > div')).toHaveLength(3);
  });

  it('空 stats 安全降级：不渲染格子', () => {
    const { container } = render(
      <StatStrip data={{ __component: 'sections.stat-strip' }} />,
    );
    expect(container.querySelector('.stat-grid')).toBeNull();
  });
});
