import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SectionRenderer } from '@/components/SectionRenderer';
import type { SectionData, StrapiPage } from '@/types/strapi';
import home from '../../content-seed/content/home.json';

vi.mock('@/lib/strapi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/strapi')>();
  return { ...actual, getPage: vi.fn(), getSiteConfigMain: vi.fn() };
});

/**
 * 生态伙伴 Logo 分组卡（fixture = home.json seed 单一源）：
 * 四张彩色卡片（上方小字 label + 主标题 title + Logo 格），无区块大标题；
 * image 空渲染公司名文字卡不出 img 节点——占位先行口径的组件契约。
 */
const page = home.pages[0] as unknown as StrapiPage;

describe('首页：生态伙伴 Logo 分组卡', () => {
  it('四张分组卡：上方小字 + 主标题 + 12 个 Logo 格', () => {
    render(<SectionRenderer sections={page.sections as SectionData[]} />);
    const wall = document.querySelector('section.logo-wall');
    expect(wall).toBeTruthy();
    expect(wall?.querySelectorAll('.logo-wall-label')).toHaveLength(4);
    // 四组主标题（四色卡横排）
    const titles = Array.from(wall?.querySelectorAll('h3.logo-wall-title') ?? []).map(
      (t) => t.textContent,
    );
    expect(titles).toEqual(['示例伙伴组一', '示例伙伴组二', '示例伙伴组三', '示例伙伴组四']);
    expect(wall?.querySelectorAll('.logo-cell')).toHaveLength(12);
  });

  it('image 空渲染公司名文字卡（零 img 节点，占位先行）', () => {
    render(<SectionRenderer sections={page.sections as SectionData[]} />);
    const wall = document.querySelector('section.logo-wall');
    expect(wall?.querySelectorAll('img')).toHaveLength(0);
    expect(wall?.querySelectorAll('.logo-cell-name')).toHaveLength(12);
    expect(screen.getByText('示例伙伴甲').className).toBe('logo-cell-name');
    expect(screen.getByText('示例伙伴子')).toBeTruthy();
  });

  it('组简介：前三组主标题下渲染 summary，末组缺省回落', () => {
    render(<SectionRenderer sections={page.sections as SectionData[]} />);
    const wall = document.querySelector('section.logo-wall');
    const summaries = Array.from(wall?.querySelectorAll('.logo-wall-summary') ?? []).map(
      (s) => s.textContent,
    );
    expect(summaries).toHaveLength(3);
    expect(summaries[0]).toBe('示例组简介占位：一句话说明该组伙伴的合作方向。');
    // summary 紧跟主标题（标题 → 简介 → Logo 格 的卡片序）
    expect(wall?.querySelector('.logo-wall-title + .logo-wall-summary')).toBeTruthy();
  });
});
