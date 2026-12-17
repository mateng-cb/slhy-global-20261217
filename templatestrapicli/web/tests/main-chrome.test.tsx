import { describe, it, expect } from 'vitest';
import { render, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MainChrome } from '@/components/chrome/MainChrome';
import { HqChrome } from '@/components/chrome/HqChrome';
import { SectionRenderer } from '@/components/SectionRenderer';
import { buildMainNavTree, mainPageUrl } from '@/lib/nav';
import type {
  MainNavItem,
  SectionData,
  SiteConfigHqData,
  SiteConfigMainData,
  StrapiPage,
} from '@/types/strapi';
import home from '../../content-seed/content/home.json';
import huaqiao from '../../content-seed/content/huaqiao.json';

/**
 * 主站全局件测试缝（模板形态）：MainChrome = 导航 + 逐页 CTA + 页脚，
 * 与导航派生纯函数 buildMainNavTree。
 * fixture 双源：content-seed 主站 2 页（home/about）+ 内联 navParent/
 * navHidden/多页场景（最小 seed 不覆盖二级与降级，内联驱动保持断言强度）。
 */
const mainSeedPages = home.pages as unknown as Array<{
  slug: string;
  navTitle?: string;
  title: string;
  navOrder: number;
  ctaLabel?: string;
  ctaUrl?: string;
}>;

/** seed → getMainNavPages 返回形态（navTitle 回退 title 的映射源） */
function navFromSeed(): MainNavItem[] {
  return [...mainSeedPages]
    .sort((a, b) => a.navOrder - b.navOrder)
    .map((p) => ({ slug: p.slug, navTitle: p.navTitle || p.title, navOrder: p.navOrder }));
}

const config = home.siteConfigMain as unknown as SiteConfigMainData;

function renderChrome(opts?: {
  config?: SiteConfigMainData | null;
  nav?: MainNavItem[];
  currentSlug?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  return render(
    <MainChrome
      config={opts?.config ?? config}
      nav={opts?.nav ?? navFromSeed()}
      currentSlug={opts?.currentSlug ?? 'home'}
      ctaLabel={opts?.ctaLabel}
      ctaUrl={opts?.ctaUrl}
    >
      <p>content</p>
    </MainChrome>,
  );
}

describe('buildMainNavTree：排序 / 分组 / 孤儿降级', () => {
  it('seed 主站 2 页按 navOrder 排序，home 即根路径', () => {
    const tree = buildMainNavTree(navFromSeed());
    expect(tree.map((n) => n.slug)).toEqual(['home', 'about']);
    expect(tree[0].url).toBe('/');
    expect(tree[1].url).toBe('/about');
    expect(mainPageUrl('home')).toBe('/');
  });

  it('navParent 指向可见页 → 挂二级；一级顺序保持、二级按 navOrder', () => {
    const items: MainNavItem[] = [
      { slug: 'home', navTitle: '首页', navOrder: 0 },
      { slug: 'services', navTitle: '示例栏目', navOrder: 1 },
      { slug: 'idc', navTitle: '二级项甲', navOrder: 5, navParentSlug: 'services' },
      { slug: 'cloud', navTitle: '二级项乙', navOrder: 4, navParentSlug: 'services' },
    ];
    const tree = buildMainNavTree(items);
    expect(tree.map((n) => n.slug)).toEqual(['home', 'services']);
    expect(tree[1].children.map((n) => n.slug)).toEqual(['cloud', 'idc']);
  });

  it('父页被删 / navHidden / 未发布（不在可见集合）→ 子项降级一级', () => {
    const items: MainNavItem[] = [
      { slug: 'home', navTitle: '首页', navOrder: 0 },
      { slug: 'orphan', navTitle: '孤儿', navOrder: 3, navParentSlug: 'deleted-parent' },
      { slug: 'hidden-parent-child', navTitle: '隐父子项', navOrder: 4, navParentSlug: 'hidden' },
    ];
    const tree = buildMainNavTree(items);
    // 查询层已过滤 navHidden（本函数入参即可见集合），父不在集合统一降级
    expect(tree.map((n) => n.slug)).toEqual(['home', 'orphan', 'hidden-parent-child']);
    expect(tree.every((n) => n.children.length === 0)).toBe(true);
  });

  it('降级子项并入一级后按自身 navOrder 重排（不坠队尾）', () => {
    const items: MainNavItem[] = [
      { slug: 'home', navTitle: '首页', navOrder: 0 },
      { slug: 'last', navTitle: '末位', navOrder: 9 },
      { slug: 'demoted', navTitle: '降级项', navOrder: 1, navParentSlug: 'gone' },
    ];
    expect(buildMainNavTree(items).map((n) => n.slug)).toEqual(['home', 'demoted', 'last']);
  });

  it('自引用 navParent 按一级处理（schema 无环约束的防御）', () => {
    const items: MainNavItem[] = [
      { slug: 'self', navTitle: '自环', navOrder: 0, navParentSlug: 'self' },
    ];
    const tree = buildMainNavTree(items);
    expect(tree).toHaveLength(1);
    expect(tree[0].children).toHaveLength(0);
  });

  it('互指环（A.navParent=B 且 B.navParent=A）：环成员均降级一级，不静默消失', () => {
    const items: MainNavItem[] = [
      { slug: 'home', navTitle: '首页', navOrder: 0 },
      { slug: 'a', navTitle: '甲', navOrder: 1, navParentSlug: 'b' },
      { slug: 'b', navTitle: '乙', navOrder: 2, navParentSlug: 'a' },
    ];
    const tree = buildMainNavTree(items);
    expect(tree.map((n) => n.slug)).toEqual(['home', 'a', 'b']);
    expect(tree.every((n) => n.children.length === 0)).toBe(true);
  });

  it('三元环 + 挂环成员的页：环成员全降一级，挂载页正常作二级', () => {
    const items: MainNavItem[] = [
      { slug: 'x', navTitle: 'X', navOrder: 0, navParentSlug: 'y' },
      { slug: 'y', navTitle: 'Y', navOrder: 1, navParentSlug: 'z' },
      { slug: 'z', navTitle: 'Z', navOrder: 2, navParentSlug: 'x' },
      { slug: 'leaf', navTitle: '叶', navOrder: 3, navParentSlug: 'x' },
    ];
    const tree = buildMainNavTree(items);
    expect(tree.map((n) => n.slug)).toEqual(['x', 'y', 'z']);
    expect(tree[0].children.map((n) => n.slug)).toEqual(['leaf']);
  });

  it('三级链（A←B←C）：C 截断上提到顶级 A 之下，不静默消失（渲染仅两级）', () => {
    const items: MainNavItem[] = [
      { slug: 'home', navTitle: '首页', navOrder: 0 },
      { slug: 'a', navTitle: '一级', navOrder: 1 },
      { slug: 'b', navTitle: '二级', navOrder: 2, navParentSlug: 'a' },
      { slug: 'c', navTitle: '三级', navOrder: 3, navParentSlug: 'b' },
      { slug: 'd', navTitle: '四级', navOrder: 4, navParentSlug: 'c' },
    ];
    const tree = buildMainNavTree(items);
    expect(tree.map((n) => n.slug)).toEqual(['home', 'a']);
    expect(tree[1].children.map((n) => n.slug)).toEqual(['b', 'c', 'd']);
  });

  it('navOrder null 与正数混排：null 按 0 参与排序（?? 0 语义锁定）', () => {
    const items: MainNavItem[] = [
      { slug: 'tail', navTitle: '末位', navOrder: 5 },
      { slug: 'null-order', navTitle: '空序', navOrder: null },
      { slug: 'zero', navTitle: '零序', navOrder: 0 },
      { slug: 'two', navTitle: '二序', navOrder: 2 },
    ];
    const tree = buildMainNavTree(items);
    // null 与 0 并列稳定序（入参序在前），均在正数之前
    expect(tree.map((n) => n.slug)).toEqual(['null-order', 'zero', 'two', 'tail']);
  });
});

describe('MainChrome 导航渲染', () => {
  it('2 项平铺一级、当前页 active', () => {
    renderChrome({ currentSlug: 'about' });
    const links = document.querySelectorAll('.site-nav-menu nav > a');
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toBe('/');
    expect(links[0].textContent).toBe('首页');
    expect(links[1].className).toBe('active');
    expect(document.querySelector('.site-nav-drop')).toBeNull();
  });

  it('二级下拉：summary 父标题 + sub 含父页入口与子项；子页 active 父也亮', () => {
    const nav: MainNavItem[] = [
      { slug: 'home', navTitle: '首页', navOrder: 0 },
      { slug: 'services', navTitle: '示例栏目', navOrder: 1 },
      { slug: 'idc', navTitle: '二级项甲', navOrder: 2, navParentSlug: 'services' },
    ];
    renderChrome({ nav, currentSlug: 'idc' });
    const drop = document.querySelector('.site-nav-drop');
    expect(drop?.querySelector('summary')?.textContent).toBe('示例栏目');
    expect(drop?.querySelector('summary')?.className).toContain('active');
    const sub = drop?.querySelector('.site-nav-sub');
    expect(sub?.querySelectorAll('a')).toHaveLength(2);
    expect(sub?.querySelector('a')?.getAttribute('href')).toBe('/services');
    expect(within(sub as HTMLElement).getByText('二级项甲').className).toBe('active');
  });

  it('navHidden 页不在导航（取数层过滤，seed 侧无此页），URL 直访由路由层保证', () => {
    // 取数过滤在 getMainNavPages 的 filters[navHidden][$eq]=false——源码扫描兜底
    const source = readFileSync(path.join(process.cwd(), 'src/lib/strapi.ts'), 'utf-8');
    expect(source).toContain("'filters[navHidden][$eq]': 'false'");
    expect(source).toContain("'populate[navParent][fields][0]': 'slug'");
    expect(source).toContain('p.navTitle || p.title'); // navTitle 空回退 title
  });
});

describe('逐页 CTA 回退链', () => {
  it('页面级 ctaLabel/ctaUrl 优先：seed 页内锚「联系我们 #contact」', () => {
    renderChrome({ currentSlug: 'about', ctaLabel: '联系我们', ctaUrl: '#contact' });
    const cta = document.querySelector('.site-nav-cta') as HTMLAnchorElement;
    expect(cta.textContent).toBe('联系我们');
    expect(cta.getAttribute('href')).toBe('#contact');
    expect(cta.getAttribute('target')).toBeNull();
  });

  it('页面未配置 → site-config formCtaLabel/formUrl；外链新窗（内联 config 覆盖）', () => {
    const externalConfig = { ...config, formUrl: 'https://forms.example.com/main-demo' };
    renderChrome({ config: externalConfig, currentSlug: 'about' });
    const cta = document.querySelector('.site-nav-cta') as HTMLAnchorElement;
    expect(cta.textContent).toBe('联系我们');
    expect(cta.getAttribute('href')).toBe('https://forms.example.com/main-demo');
    expect(cta.getAttribute('target')).toBe('_blank');
    expect(cta.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('config 亦空 → 固定文案兜底', () => {
    render(
      <MainChrome config={null} nav={navFromSeed()} currentSlug="home">
        <p>content</p>
      </MainChrome>,
    );
    const cta = document.querySelector('.site-nav-cta') as HTMLAnchorElement;
    expect(cta.textContent).toBe('联系我们');
    expect(cta.getAttribute('href')).toBe('#');
  });

  it('seed 逐页 CTA 对照：home/about 均配页内锚（模板最小形态）', () => {
    const bySlug = Object.fromEntries(mainSeedPages.map((p) => [p.slug, p]));
    expect(bySlug.home.ctaLabel).toBe('联系我们');
    expect(bySlug.home.ctaUrl).toBe('#contact');
    expect(bySlug.about.ctaLabel).toBe('联系我们');
    expect(bySlug.about.ctaUrl).toBe('#contact');
  });
});

describe('主站页脚（site-config-main 逐元素）', () => {
  it('品牌区：siteTagline + footerTagline + 示例 logo（皮肤资产静态路径）', () => {
    renderChrome();
    const brand = document.querySelector('.site-foot-brand') as HTMLElement;
    expect(within(brand).getByText('示例站点副标题占位').tagName).toBe('P');
    expect(within(brand).getByText('页脚标语占位：一句话说明站点价值。').tagName).toBe('SPAN');
    expect(brand.querySelector('img')?.getAttribute('src')).toBe('/logo/logo-sample.svg');
  });

  it('联系我们：mailto 链接（示例邮箱占位）', () => {
    renderChrome();
    const contact = document.querySelector('.site-foot-contact') as HTMLElement;
    expect(within(contact).getByText('联系我们').tagName).toBe('B');
    const mails = contact.querySelectorAll('a');
    expect(mails).toHaveLength(1);
    expect(mails[0].getAttribute('href')).toBe('mailto:contact@example.com');
    expect(mails[0].textContent).toBe('contact@example.com');
  });

  it('快速入口：url 空渲染纯文本占位项，有值渲染链接', () => {
    renderChrome();
    const links = document.querySelector('.site-foot-links') as HTMLElement;
    expect(within(links).getByText('快速入口').tagName).toBe('B');
    expect(within(links).getByText('示例占位项（无链接）').tagName).toBe('SPAN');
    expect(within(links).getByRole('link', { name: '示例栏目页' }).getAttribute('href')).toBe(
      '/about',
    );
    expect(within(links).getByRole('link', { name: '示例新闻' }).getAttribute('href')).toBe(
      '/news/example-news',
    );
  });

  it('备案行：公司全称占位 + ICP 号链工信部备案站（新窗）+ 免责默认文案', () => {
    renderChrome();
    const record = document.querySelector('.site-foot-record') as HTMLElement;
    expect(within(record).getByText('示例网络科技有限公司').tagName).toBe('SPAN');
    const icp = within(record).getByRole('link', { name: '示例ICP备00000000号-0' });
    expect(icp.getAttribute('href')).toBe('https://beian.miit.gov.cn/');
    expect(icp.getAttribute('target')).toBe('_blank');
    expect(within(record).getByText('页脚免责声明占位：内容仅供参考。').tagName).toBe('SMALL');
  });
});

describe('main/hq 两组配置不串染', () => {
  it('MainChrome 无 gov 皮肤标记；HqChrome 无主站页脚标记', () => {
    const { unmount } = renderChrome();
    expect(document.querySelector('[data-skin="gov"]')).toBeNull();
    expect(document.querySelector('.official-bar')).toBeNull();
    expect(document.querySelector('.hq-footer')).toBeNull();
    unmount();

    const hqPage = huaqiao.pages[0] as unknown as StrapiPage;
    render(
      <HqChrome
        config={huaqiao.siteConfigHq as unknown as SiteConfigHqData}
        page={hqPage}
        nav={[]}
      >
        <SectionRenderer
          sections={hqPage.sections as SectionData[]}
          formUrl={huaqiao.siteConfigHq.formUrl}
        />
      </HqChrome>,
    );
    expect(document.querySelector('.site-foot')).toBeNull();
    expect(document.querySelector('.site-nav')).toBeNull();
    // hq 页脚公司署名走 site-config-hq 自己的 companyName
    expect(document.querySelector('.hq-footer > small')?.textContent).toBe(
      '示例子站运营主体占位',
    );
  });

  it('hq 皮肤段不引入主站页脚类（.site-foot-* 限定主站，不入 [data-skin=\'gov\']）', () => {
    const css = readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf-8');
    expect(css.includes("[data-skin='gov'] .site-foot")).toBe(false);
  });
});

describe('MainChrome 零皮肤分支与 404 页', () => {
  it('chrome 组件源码无皮肤感知（无 data-skin / gov / landing）', () => {
    const source = readFileSync(
      path.join(process.cwd(), 'src/components/chrome/MainChrome.tsx'),
      'utf-8',
    );
    expect(source.includes('data-skin')).toBe(false);
    expect(source.includes("'gov'")).toBe(false);
    expect(source.includes('landing')).toBe(false);
  });

  it('404 页存在且带返回首页入口（not-found.tsx 源码扫描，next/link 不入 jsdom）', () => {
    const source = readFileSync(path.join(process.cwd(), 'src/app/not-found.tsx'), 'utf-8');
    expect(source).toContain('export default function NotFound');
    expect(source).toContain('href="/"');
    expect(source).toContain('返回首页');
    expect(source).toContain('404');
  });
});
