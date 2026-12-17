import type { ReactNode } from 'react';
import type { HqNavItem, SiteConfigHqData, StrapiPage } from '@/types/strapi';
import { strapiMediaUrl } from '@/lib/strapi';

/**
 * 子站全局件（05 号工单）：
 * official-bar（政务顶条：站名标语 + 返回主站）→ hq-header（品牌 + nav +
 * 顶条 CTA）→ main（页面 Dynamic Zone）→ hq-footer（品牌 / 链接组 /
 * 重要说明=页面级 disclaimer 按页渲染 / 公司全称署名）。
 *
 * 皮肤挂载：本组件根节点 data-skin="gov"——根布局保持 data-skin="main"，
 * CSS 自定义属性在 gov 子树内整片切换，内容区块组件零皮肤分支
 * （[data-skin='gov'] 形态重绘全在 globals.css）。
 *
 * 导航为 Page 集合派生（site=hq + navOrder，ADR-0002），slug home 即
 * /huaqiao 根；移动端菜单用 details/summary 零 JS 开合。
 */
export function hqPageUrl(slug: string) {
  return slug === 'home' ? '/huaqiao' : `/huaqiao/${slug}`;
}

export function HqChrome({
  config,
  page,
  nav,
  children,
}: {
  config: SiteConfigHqData | null;
  page: StrapiPage;
  nav: HqNavItem[];
  children: ReactNode;
}) {
  const logoUrl = strapiMediaUrl(config?.logo);
  const ctaLabel = page.ctaLabel || config?.formCtaLabel || '联系我们';
  const ctaUrl = page.ctaUrl || config?.formUrl || '#';
  const externalForm = /^https?:\/\//.test(ctaUrl);

  return (
    <div data-skin="gov">
      <div className="official-bar">
        <span>
          {config?.siteName ?? '示例子站'}
          {config?.siteTagline ? ` · ${config.siteTagline}` : ''}
        </span>
        <a href={config?.backUrl ?? '/'}>{config?.backLabel ?? '返回主站'}</a>
      </div>

      <header className="hq-header">
        <a className="hq-brand" href={hqPageUrl('home')}>
          {logoUrl ? (
            <span className="hq-brand-icon">
              <img
                src={logoUrl}
                alt={config?.siteName ?? '示例子站'}
                width={config?.logo?.width}
                height={config?.logo?.height}
              />
            </span>
          ) : null}
          <span>
            <b>{config?.siteName ?? '示例子站'}</b>
            {config?.companyName ? <small>{config.companyName}</small> : null}
          </span>
        </a>
        <details className="hq-menu">
          <summary aria-label="菜单">☰</summary>
          <nav>
            {nav.map((item) => (
              <a
                key={item.slug}
                className={item.slug === page.slug ? 'active' : undefined}
                href={hqPageUrl(item.slug)}
              >
                {item.navTitle}
              </a>
            ))}
          </nav>
        </details>
        <a
          className="hq-action"
          href={ctaUrl}
          {...(externalForm ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {ctaLabel}
        </a>
      </header>

      <main>{children}</main>

      <footer className="hq-footer">
        <div className="hq-footer-brand">
          {logoUrl ? (
            <span className="hq-brand-icon white">
              <img
                src={logoUrl}
                alt={config?.siteName ?? '示例子站'}
                width={config?.logo?.width}
                height={config?.logo?.height}
              />
            </span>
          ) : null}
          <span>
            <b>{config?.siteName ?? '示例子站'}</b>
            <p>
              {page.slug === 'home'
                ? (config?.siteTagline ?? '')
                : (page.navTitle || page.title)}
            </p>
          </span>
        </div>
        <div>
          <b>服务入口</b>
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
              // url 空 = 纯文本占位项（08 号 footer-link url 转非必填；hq seed 现全有 url）
              <span key={link.id ?? i}>{link.label}</span>
            ),
          )}
        </div>
        <div>
          <b>重要说明</b>
          <p>{page.disclaimer ?? config?.footerNoticeDefault ?? ''}</p>
        </div>
        <small>{config?.companyName ?? ''}</small>
      </footer>
    </div>
  );
}
