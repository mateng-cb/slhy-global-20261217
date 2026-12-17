import type { ReactNode } from 'react';
import type { MainNavItem, MainNavNode, SiteConfigMainData } from '@/types/strapi';
import { buildMainNavTree } from '@/lib/nav';

/**
 * 主站全局件（08 号工单）：
 * site-nav（品牌 logo + nav + 逐页 CTA）→ main（页面 Dynamic Zone）→
 * site-foot（品牌 / 联系我们邮箱组 / 快速入口链接组 / 备案行）。
 *
 * 样式自成 .site-nav/.site-foot 前缀类名段（globals.css 尾部），
 * 不动皮肤切换与专题页既有体系——组件零皮肤分支原则不变。
 * 移动端菜单用 details/summary 零 JS 开合（同 HqChrome 模式）；
 * 二级下拉按 schema navParent 能力自设计：
 * 纯 CSS hover 展开桌面态 + [open] 兜底键盘可达，移动端子项平铺缩进。
 *
 * logo 为品牌皮肤资产走 web/public 静态（新项目替换 logo-sample.svg）；
 * CTA 回退链：page.ctaLabel/ctaUrl → config.formCtaLabel/formUrl → 固定文案。
 */
export function MainChrome({
  config,
  nav,
  currentSlug,
  ctaLabel,
  ctaUrl,
  children,
}: {
  config: SiteConfigMainData | null;
  nav: MainNavItem[];
  /** 当前页 slug（active 判定；news 详情传 'insights' 归属洞察区） */
  currentSlug?: string | null;
  /** 逐页 CTA（Page.ctaLabel/ctaUrl），空回退 site-config 默认 */
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  children: ReactNode;
}) {
  const tree = buildMainNavTree(nav);
  const siteName = config?.siteName ?? '示例站点';
  const resolvedCtaLabel = ctaLabel || config?.formCtaLabel || '联系我们';
  const resolvedCtaUrl = ctaUrl || config?.formUrl || '#';
  const externalCta = /^https?:\/\//.test(resolvedCtaUrl);

  const isActive = (top: MainNavNode) =>
    top.slug === currentSlug || top.children.some((c) => c.slug === currentSlug);

  return (
    <>
      <header className="site-nav">
        <a className="site-nav-brand" href="/" aria-label={`${siteName}首页`}>
          <img src="/logo/logo-sample.svg" alt={siteName} />
        </a>
        <details className="site-nav-menu">
          <summary aria-label="菜单">☰</summary>
          <nav>
            {tree.map((top) =>
              top.children.length > 0 ? (
                <details className="site-nav-drop" key={top.slug}>
                  <summary className={isActive(top) ? 'active' : undefined}>
                    {top.navTitle}
                  </summary>
                  <div className="site-nav-sub">
                    <a href={top.url}>{top.navTitle}</a>
                    {top.children.map((child) => (
                      <a
                        key={child.slug}
                        className={child.slug === currentSlug ? 'active' : undefined}
                        href={child.url}
                      >
                        {child.navTitle}
                      </a>
                    ))}
                  </div>
                </details>
              ) : (
                <a
                  key={top.slug}
                  className={top.slug === currentSlug ? 'active' : undefined}
                  href={top.url}
                >
                  {top.navTitle}
                </a>
              ),
            )}
          </nav>
        </details>
        <a
          className="site-nav-cta"
          href={resolvedCtaUrl}
          {...(externalCta
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
        >
          {resolvedCtaLabel}
        </a>
      </header>

      <main>{children}</main>

      <footer className="site-foot">
        <div className="site-foot-brand">
          <img src="/logo/logo-sample.svg" alt={siteName} />
          <p>{config?.siteTagline ?? ''}</p>
          {config?.footerTagline ? <span>{config.footerTagline}</span> : null}
        </div>
        <div className="site-foot-contact">
          <b>联系我们</b>
          {(config?.contactEmails ?? []).map((entry, i) => (
            <a key={entry.id ?? i} href={`mailto:${entry.email}`}>
              {entry.email}
            </a>
          ))}
        </div>
        <div className="site-foot-links">
          <b>快速入口</b>
          {(config?.footerLinks ?? []).map((link, i) =>
            link.url ? (
              <a
                key={link.id ?? i}
                href={link.url}
                {...(/^https?:\/\//.test(link.url)
                  ? { target: '_blank', rel: 'noopener noreferrer' }
                  : {})}
              >
                {link.label}
              </a>
            ) : (
              // url 空 = 纯文本占位项（url 留空即纯文本）
              <span key={link.id ?? i}>{link.label}</span>
            ),
          )}
        </div>
        <div className="site-foot-record">
          {config?.companyName ? <span>{config.companyName}</span> : null}
          {config?.icpBeian ? (
            <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
              {config.icpBeian}
            </a>
          ) : null}
          {config?.footerNoticeDefault ? <small>{config.footerNoticeDefault}</small> : null}
        </div>
      </footer>
    </>
  );
}
