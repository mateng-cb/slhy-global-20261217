import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SectionRenderer } from '@/components/SectionRenderer';
import { LandingChrome } from '@/components/chrome/LandingChrome';
import type { LandingPageData, SectionData } from '@/types/strapi';
import whitepaper from '../../content-seed/content/whitepaper.json';

/**
 * 专题落地页测试缝（模板形态）：fixture 单一源 =
 * content-seed/content/whitepaper.json（最小示例 landing）。
 * 覆盖：hero theme=cover 封面形态（CSS 书封 + metaRows 键值行）、stat-strip
 * 指标、navSimple 极简导航（brand + 锚点 + 获取按钮，无主导航下拉）、
 * 锚点目标（card-grid/stat-strip anchor）、返回顶部锚点、零第三方外链依赖。
 * 模板 ctaUrl 为「#」占位；外链 CTA 行为用内联 ctaUrl 覆盖补测。
 */
const landing = whitepaper.landingPages[0] as unknown as LandingPageData;
const CTA_URL = landing.ctaUrl ?? '';

/** SectionRenderer 注册表支持的 8 个区块（纯拼装：landing 不得出现注册外组件） */
const KNOWN_SECTIONS = new Set([
  'sections.hero',
  'sections.card-grid',
  'sections.signal-band',
  'sections.process-flow',
  'sections.split-media',
  'sections.content-grid',
  'sections.stat-strip',
  'sections.cta-band',
]);

function renderLanding() {
  render(
    <LandingChrome page={landing} formUrl="https://forms.example.com/fallback-form">
      <SectionRenderer sections={landing.sections as SectionData[]} formUrl={CTA_URL} />
    </LandingChrome>,
  );
}

describe('seed 骨架：landing-page 字段与纯拼装', () => {
  it('slug=whitepaper / site=main / navSimple 开启，锚点链接 2 条指向页内区块', () => {
    expect(landing.slug).toBe('whitepaper');
    expect(landing.site).toBe('main');
    expect(landing.navSimple).toBe(true);
    expect(landing.navLinks?.map((l) => `${l.label}:${l.url}`)).toEqual([
      '示例锚点一:#overview',
      '示例锚点二:#cta',
    ]);
  });

  it('sections 全部为既有 8 区块组件（无专用 hero 字段组，纯拼装）', () => {
    for (const section of landing.sections) {
      expect(
        KNOWN_SECTIONS.has(section.__component),
        `${section.__component} 应为注册表内组件`,
      ).toBe(true);
    }
  });
});

describe('/whitepaper 渲染：封面 hero + 键值行 + 指标', () => {
  it('hero theme=cover：cover-hero 形态 + CSS 书封（眉题/书名/年份/署名/缎带）', () => {
    renderLanding();
    const hero = document.querySelector('section.hero');
    expect(hero?.className).toContain('cover-hero');
    const cover = document.querySelector('.landing .cover');
    expect(cover).toBeTruthy();
    expect(cover?.querySelector('.c-top')?.textContent).toContain('EXAMPLE 2026');
    // 书名两行（seed \n → <br>）+ 年份 span 拼合后的完整文本
    expect(cover?.querySelector('.c-title')?.textContent).toBe('示例专题资料封面（2026）');
    expect(cover?.querySelector('.c-title span')?.textContent).toBe('（2026）');
    const foot = cover?.querySelectorAll('.c-foot span');
    expect(foot?.[0]?.textContent).toBe('示例出品方');
    expect(foot?.[1]?.textContent).toBe('示例站点');
    expect(cover?.querySelector('.c-tag')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('hero metaRows 键值行 + CTA 按钮三入口同指 ctaUrl（模板占位 #，不开新窗）', () => {
    renderLanding();
    const meta = document.querySelector('.hero-meta');
    expect(meta?.querySelector('dt')?.textContent).toBe('发布时间');
    expect(meta?.querySelector('dd')?.textContent).toBe('2026 年 9 月');
    const ctas = screen.getAllByRole('link', { name: '获取示例资料' });
    expect(ctas).toHaveLength(3); // nav CTA + hero 按钮 + cta 带按钮
    for (const cta of ctas) {
      expect(cta.getAttribute('href')).toBe(CTA_URL);
      expect(cta.getAttribute('target')).toBeNull();
    }
  });

  it('stat-strip 三格指标（100+ / 50 万 / 30 城）', () => {
    renderLanding();
    const cells = document.querySelectorAll('.stat-grid > div');
    expect(cells).toHaveLength(3);
    expect(cells[0]?.querySelector('b')?.textContent).toBe('100+');
    expect(cells[1]?.querySelector('b')?.textContent).toBe('50 万');
    expect(cells[2]?.querySelector('b')?.textContent).toBe('30 城');
  });

  it('锚点目标：card-grid 渲染 section id=overview 三章卡；cta 带渲染 id=cta', () => {
    renderLanding();
    expect(document.querySelector('.landing .stat-grid')).toBeTruthy();
    const overview = document.querySelector('section#overview .detail-grid');
    expect(overview).toBeTruthy();
    expect(overview?.querySelectorAll('.detail-card')).toHaveLength(3);
    expect(overview?.querySelector('.detail-card span')?.textContent).toBe('CH.1');
    expect(screen.getByText('示例章节一').tagName).toBe('H3');
    expect(document.querySelector('.landing section#cta')).toBeTruthy();
  });

  it('CTA 带双按钮（获取 + 返回顶部）与 tip 渲染', () => {
    renderLanding();
    const cta = document.querySelector('.landing .cta');
    expect(cta?.querySelectorAll('a')).toHaveLength(2);
    expect(cta?.id).toBe('cta');
    expect(cta?.querySelector('.cta-tip')?.textContent).toContain('跳转页面级 ctaUrl');
  });
});

describe('navSimple 极简导航（无主导航下拉）', () => {
  it('brand 示例 logo + 锚点跳转 + 获取按钮（占位 # 无 target）', () => {
    renderLanding();
    const brand = document.querySelector('.landing-brand img');
    expect(brand?.getAttribute('src')).toBe('/logo/logo-sample.svg');
    const anchor = screen.getByRole('link', { name: '示例锚点二' });
    expect(anchor.getAttribute('href')).toBe('#cta');
    const navCta = document.querySelector('.landing-nav-cta');
    expect(navCta?.getAttribute('href')).toBe(CTA_URL);
    expect(navCta?.getAttribute('target')).toBeNull();
  });

  it('外链 ctaUrl 形态（内联覆盖）：nav 与 cta 带按钮同指外链并开新窗', () => {
    const EXTERNAL = 'https://forms.example.com/whitepaper-demo';
    render(
      <LandingChrome page={{ ...landing, ctaUrl: EXTERNAL } as LandingPageData}>
        <SectionRenderer sections={landing.sections as SectionData[]} formUrl={EXTERNAL} />
      </LandingChrome>,
    );
    const navCta = document.querySelector('.landing-nav-cta');
    expect(navCta?.getAttribute('href')).toBe(EXTERNAL);
    expect(navCta?.getAttribute('target')).toBe('_blank');
    // 三入口：nav CTA + hero 按钮（seed 固定 '#' 占位）+ cta 带按钮（走 formUrl）
    const ctas = screen.getAllByRole('link', { name: '获取示例资料' });
    expect(ctas).toHaveLength(3);
    const external = ctas.filter((a) => a.getAttribute('href') === EXTERNAL);
    expect(external).toHaveLength(2);
    for (const a of external) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('无主导航下拉（无 details 菜单）与页脚 disclaimer 渲染', () => {
    renderLanding();
    expect(document.querySelector('details')).toBeNull();
    expect(document.querySelector('.hq-menu')).toBeNull();
    const foot = document.querySelector('.landing-foot');
    expect(foot?.textContent).toContain('示例免责声明占位');
    expect(foot?.querySelector('img')?.getAttribute('src')).toBe('/logo/logo-sample.svg');
  });

  it('navSimple=false 关闭极简导航（.landing-nav 不渲染，页脚仍在）', () => {
    render(
      <LandingChrome page={{ ...landing, navSimple: false }}>
        <SectionRenderer sections={landing.sections as SectionData[]} />
      </LandingChrome>,
    );
    expect(document.querySelector('.landing-nav')).toBeNull();
    expect(document.querySelector('.landing-foot')).toBeTruthy();
  });

  it('ctaUrl 缺失时获取按钮回退 site-config-main.formUrl', () => {
    const FALLBACK = 'https://forms.example.com/fallback-form';
    render(
      <LandingChrome page={{ ...landing, ctaUrl: null }} formUrl={FALLBACK}>
        <SectionRenderer sections={landing.sections as SectionData[]} />
      </LandingChrome>,
    );
    const navCta = document.querySelector('.landing-nav-cta');
    expect(navCta?.getAttribute('href')).toBe(FALLBACK);
  });

  it('返回顶部锚点：landing 根挂显式 id=top 落点，按钮指向 #top', () => {
    renderLanding();
    expect(document.querySelector('.landing')?.id).toBe('top');
    const backTop = screen.getByRole('link', { name: '返回顶部' });
    expect(backTop.getAttribute('href')).toBe('#top');
  });
});

describe('零第三方外链依赖（模板示例自包含）', () => {
  const webRoot = process.cwd();

  it('渲染输出与 seed 均无外域 http(s) 引用（占位形态完全自包含）', () => {
    const { container } = render(
      <LandingChrome page={landing}>
        <SectionRenderer sections={landing.sections as SectionData[]} />
      </LandingChrome>,
    );
    const html = container.innerHTML;
    expect(html.includes('https://')).toBe(false);

    const seed = JSON.stringify(whitepaper);
    expect(seed.includes('http')).toBe(false);
  });

  it('样式未引入外域字体/CDN（无 @import、无 url(http）', () => {
    const css = readFileSync(path.join(webRoot, 'src/app/globals.css'), 'utf-8');
    expect(css.includes('@import')).toBe(false);
    expect(css.toLowerCase().includes('url(http')).toBe(false);
  });
});
