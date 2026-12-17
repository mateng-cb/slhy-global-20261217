import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Hero } from '@/components/sections/Hero';
import { STRAPI_URL } from '@/lib/strapi';
import seed from '../../content-seed/content/home.json';
import type { HeroData } from '@/types/strapi';

/**
 * 主测试缝：页面渲染（模板示例内容）。
 * fixture 单一源 = content-seed/content/home.json（导入脚本的同一份输入），
 * 仅做 seed 形状 → Strapi API 返回形状的变换（image 文件名 → 媒体对象）。
 */
function seedHeroToApi(): HeroData {
  const raw = seed.pages[0].sections[0] as Record<string, unknown>;
  const panel = raw.rightPanel as Record<string, unknown>;
  return {
    ...(raw as unknown as HeroData),
    rightPanel: {
      ...(panel as unknown as HeroData['rightPanel']),
      image: {
        // 真实 API 返回 /uploads/<文件名>（含后缀，带内容 hash）
        url: `/uploads/${panel.image}`,
        alternativeText: panel.imageAlt as string,
        mime: 'image/svg+xml',
      },
    },
  } as HeroData;
}

describe('Hero 渲染（fixture 复用 seed JSON）', () => {
  it('渲染 eyebrow / heading 富文本（含 <em> 强调）/ lead / detail', () => {
    render(<Hero data={seedHeroToApi()} />);
    expect(screen.getByText('示例平台定位')).toBeTruthy();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.innerHTML).toContain('示例主标题占位');
    expect(heading.innerHTML).toContain('<em>示例渐变副题占位</em>');

    expect(screen.getByText(/示例导语占位/)).toBeTruthy();
    expect(screen.getByText(/示例补充说明占位/)).toBeTruthy();
  });

  it('渲染两个行动按钮（primary 内链 / secondary 子站链接），类名恰为 type 值', () => {
    render(<Hero data={seedHeroToApi()} />);
    const cta1 = screen.getByRole('link', { name: '查看示例栏目' });
    expect(cta1.getAttribute('href')).toBe('/about');
    // v0.3 class 契约：按钮类名恰为 type 值（primary/secondary），无前缀
    expect(cta1.className).toBe('primary');

    const cta2 = screen.getByRole('link', { name: '前往子站示例' });
    expect(cta2.getAttribute('href')).toBe('/huaqiao');
    expect(cta2.className).toBe('secondary');
  });

  it('渲染 4 枚信任徽标', () => {
    render(<Hero data={seedHeroToApi()} />);
    for (const text of ['示例能力一', '示例能力二', '示例能力三', '示例能力四']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('渲染右侧图卡：图片 src/alt、标题与副文案', () => {
    render(<Hero data={seedHeroToApi()} />);
    const img = screen.getByRole('img');
    expect(img.getAttribute('src')).toBe(`${STRAPI_URL}/uploads/placeholder-panel.svg`);
    expect(img.getAttribute('alt')).toBe('示例配图占位');
    expect(screen.getByText('示例图卡标题')).toBeTruthy();
    expect(screen.getByText('示例图注 · 占位说明文字')).toBeTruthy();
  });

  it('缺省字段安全降级：空 hero 不渲染对应节点', () => {
    const { container } = render(
      <Hero data={{ __component: 'sections.hero' }} />,
    );
    expect(container.querySelector('.eyebrow')).toBeNull();
    expect(container.querySelector('h1')).toBeNull();
    expect(container.querySelector('.actions')).toBeNull();
    expect(container.querySelector('.trust')).toBeNull();
    expect(container.querySelector('.hero-image-card')).toBeNull();
  });
});
