#!/usr/bin/env node
/**
 * 幂等种子导入：content-seed/content/*.json → Strapi REST。
 *
 * 幂等策略（ticket 10 决策：幂等 + 冻结）：
 * - 媒体：以文件名为幂等键（已存在同名文件则复用 id；内容变更不覆盖）
 * - 页面：slug upsert；seed 声明 published 且条目已有发布版时，更新后重新 publish
 *   （重复 publish 无害，会触发一次 revalidate）
 * - site-config-main / site-config-hq（single type）：v5 PUT 即 upsert
 *
 * 前提：strapi dev 已启动（bootstrap 已写入 .seed-token、已开 public 读权限）。
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const STRAPI_URL = process.env.STRAPI_URL ?? 'http://localhost:1337';
const TOKEN_FILE = path.join(ROOT, 'strapi', '.seed-token');
const MEDIA_DIR = path.join(ROOT, 'content-seed', 'media');
const LOCALE = 'zh-Hans';

if (!existsSync(TOKEN_FILE)) {
  console.error(`[seed] 找不到 ${TOKEN_FILE} —— 先启动 strapi（bootstrap 会生成 seed token）`);
  process.exit(1);
}
const TOKEN = readFileSync(TOKEN_FILE, 'utf8').trim();

async function api(pathname, options = {}) {
  const res = await fetch(`${STRAPI_URL}${pathname}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(options.body instanceof FormData ? {} : options.headers ?? {}),
      ...(options.body && typeof options.body === 'string'
        ? { 'Content-Type': 'application/json' }
        : {}),
    },
  });
  const json = await res.json().catch(() => null);
  // single type 空态返回 404（data:null），视为"尚无条目"
  if (res.status === 404 && options.allow404) return null;
  if (!res.ok) {
    throw new Error(`${options.method ?? 'GET'} ${pathname} → ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

/** 媒体幂等上传：同名复用，缺失则传 */
async function ensureMedia(fileName, alt) {
  const found = await api(`/api/upload/files?filters[name]=${encodeURIComponent(fileName)}`);
  const list = Array.isArray(found) ? found : (found?.results ?? []);
  if (list.length > 0) return { id: list[0].id, status: 'skipped' };

  const buffer = readFileSync(path.join(MEDIA_DIR, fileName));
  const form = new FormData();
  form.append('files', new Blob([buffer]), fileName);
  form.append('fileInfo', JSON.stringify({ alternativeText: alt ?? '' }));
  const [file] = await api('/api/upload', { method: 'POST', body: form });
  return { id: file.id, status: 'uploaded' };
}

// 媒体引用字段：字段名 → 配套 alt 键（alt 仅作上传时的 alternativeText，
// 不进 Strapi payload——未知字段会被 400）。card.icon 等新媒体字段在此登记
const MEDIA_FIELDS = {
  image: 'imageAlt',
  icon: 'iconAlt',
  cover: 'coverAlt',
  logo: 'logoAlt',
  ogImageDefault: 'ogImageDefaultAlt',
  // shared.seo 页面级配图（09 号：resolveMediaRefs 需同时覆盖 seo 节点，
  // 见 upsertPage/upsertLandingPage 的 seo resolve 行）
  ogImage: 'ogImageAlt',
};

/**
 * 遍历 seed 节点：{ image: '<文件名>', imageAlt: '...' } → { image: <mediaId> }。
 */
async function resolveMediaRefs(node, mediaLog) {
  if (Array.isArray(node)) {
    const out = [];
    for (const item of node) out.push(await resolveMediaRefs(item, mediaLog));
    return out;
  }
  if (node && typeof node === 'object') {
    const out = {};
    for (const [key, value] of Object.entries(node)) {
      if (MEDIA_FIELDS[key] && typeof value === 'string') {
        const alt = node[MEDIA_FIELDS[key]];
        const { id, status } = await ensureMedia(value, alt);
        mediaLog.push(`${value}: ${status}`);
        out[key] = id;
      } else if (!Object.values(MEDIA_FIELDS).includes(key)) {
        out[key] = await resolveMediaRefs(value, mediaLog);
      }
    }
    return out;
  }
  return node;
}

async function upsertPage(page, mediaLog) {
  const sections = await resolveMediaRefs(page.sections ?? [], mediaLog);
  // seo.ogImage 也是 media 引用（09 号：不 resolve 则字符串直传 PUT 会 400
  // 或静默丢图，页面级社交卡配图断路）
  const seo = await resolveMediaRefs(page.seo, mediaLog);
  const body = JSON.stringify({
    data: {
      title: page.title,
      slug: page.slug,
      site: page.site,
      navTitle: page.navTitle,
      navOrder: page.navOrder,
      navHidden: page.navHidden,
      ctaLabel: page.ctaLabel,
      ctaUrl: page.ctaUrl,
      disclaimer: page.disclaimer,
      seo,
      sections,
    },
  });

  // 存在性检查用 status=draft（v5 语法；v4 的 publicationState=preview 已失效）：
  // draft/publish 共享主行，draft 视图能看见任何状态的条目，幂等键不漏
  const existing = await api(
    `/api/pages?filters[slug]=${page.slug}&filters[site]=${page.site}&status=draft&locale=${LOCALE}`,
  );
  let status;
  let documentId;
  if (!existing.data?.length) {
    const created = await api(`/api/pages?locale=${LOCALE}`, { method: 'POST', body });
    documentId = created.data.documentId;
    if (page.published !== false) {
      await api(`/api/pages/${documentId}/publish?locale=${LOCALE}`, { method: 'POST' });
    }
    status = 'created';
  } else {
    documentId = existing.data[0].documentId;
    // PUT/publish 必须带 locale：i18n 下无 locale 会路由到默认 locale，
    // 在 default ≠ 目标 locale 时静默创建重复条目（02 号工联调踩坑）
    await api(`/api/pages/${documentId}?locale=${LOCALE}`, { method: 'PUT', body });
    if (page.published !== false) {
      await api(`/api/pages/${documentId}/publish?locale=${LOCALE}`, { method: 'POST' });
    }
    status = 'updated';
  }
  return { status, documentId };
}

/**
 * navParent 关联回填（Page 与 landing 双源）：seed 以 navParentSlug 声明
 * 父页（同 site 主站导航二级下拉）。全部 upsert 完成后统一 connect——
 * 父页可能在本批次之后才创建，先建后连避免文件间顺序依赖。
 * 父页恒为 Page（landing 只能挂二级，一级导航由 Page 承载）。
 * Strapi 5 relation 短式赋值：navParent 直接传父页 documentId 即 connect。
 * PUT 写的是草稿副本，published 是快照——发布态子页关联后必须重新
 * publish（同 upsertPage 语义，重复 publish 无害），否则前台
 * getMainNavPages（status=published）永远看不到关联。
 */
async function linkNavParents(refs) {
  for (const ref of refs) {
    const parent = await api(
      `/api/pages?filters[slug]=${ref.parentSlug}&filters[site]=${ref.site}&status=draft&locale=${LOCALE}`,
    );
    if (!parent.data?.length) {
      throw new Error(`navParentSlug 引用的父页不存在：${ref.site}/${ref.parentSlug}`);
    }
    await api(`/api/${ref.endpoint}/${ref.documentId}?locale=${LOCALE}`, {
      method: 'PUT',
      body: JSON.stringify({ data: { navParent: parent.data[0].documentId } }),
    });
    if (ref.published) {
      await api(`/api/${ref.endpoint}/${ref.documentId}/publish?locale=${LOCALE}`, {
        method: 'POST',
      });
    }
    console.log(`[seed] navParent ${ref.site}/${ref.slug} → ${ref.parentSlug}: linked`);
  }
}

/**
 * landing-page upsert：幂等键 slug+site 二元组（同 upsertPage——
 * schema 许可跨站同名 slug，单键存在性检查会把 hq 同名记录当 existing
 * 覆盖），draftAndPublish:true 故 created/updated 后显式 publish（走自定义
 * publish 路由，同 page）。navLinks 为 repeatable 组件随 data 直传
 * （label+url 无媒体）。navTitle/navOrder/navHidden 与 Page 导航字段同构
 * （landing 可挂主站导航二级）。
 */
async function upsertLandingPage(lp, mediaLog) {
  const sections = await resolveMediaRefs(lp.sections ?? [], mediaLog);
  const seo = await resolveMediaRefs(lp.seo, mediaLog);
  const body = JSON.stringify({
    data: {
      title: lp.title,
      slug: lp.slug,
      site: lp.site,
      navSimple: lp.navSimple,
      navLinks: lp.navLinks,
      navTitle: lp.navTitle,
      navOrder: lp.navOrder,
      // 存量条目加列后为 NULL，而导航查询 filters[navHidden][$eq]=false
      // 匹配不到 NULL——seed 显式写 false 兜底（新建走 schema default）
      navHidden: lp.navHidden ?? false,
      ctaLabel: lp.ctaLabel,
      ctaUrl: lp.ctaUrl,
      disclaimer: lp.disclaimer,
      seo,
      sections,
    },
  });

  const existing = await api(
    `/api/landing-pages?filters[slug]=${lp.slug}&filters[site]=${lp.site}&status=draft&locale=${LOCALE}`,
  );
  let status;
  let documentId;
  if (!existing.data?.length) {
    const created = await api(`/api/landing-pages?locale=${LOCALE}`, { method: 'POST', body });
    documentId = created.data.documentId;
    if (lp.published !== false) {
      await api(
        `/api/landing-pages/${documentId}/publish?locale=${LOCALE}`,
        { method: 'POST' },
      );
    }
    status = 'created';
  } else {
    documentId = existing.data[0].documentId;
    await api(`/api/landing-pages/${documentId}?locale=${LOCALE}`, { method: 'PUT', body });
    if (lp.published !== false) {
      await api(`/api/landing-pages/${documentId}/publish?locale=${LOCALE}`, { method: 'POST' });
    }
    status = 'updated';
  }
  return { status, documentId };
}

/** single type upsert（main/hq 通用）：v5 PUT 即 upsert（不存在时创建） */
async function upsertSiteConfig(endpoint, config, mediaLog) {
  const resolved = await resolveMediaRefs(config ?? {}, mediaLog);
  const body = JSON.stringify({ data: resolved });
  await api(`/api/${endpoint}?locale=${LOCALE}`, { method: 'PUT', body });
  return 'upserted';
}

/**
 * News upsert（04 号）：draftAndPublish:false，无 publish 步骤；
 * publishedAt 是自建 datetime（排序值由 seed 显式控制），每次 PUT 重写同值 → 幂等不漂移。
 */
async function upsertNews(news, mediaLog) {
  const resolved = await resolveMediaRefs({ ...news }, mediaLog);
  delete resolved.published;
  const body = JSON.stringify({
    data: {
      title: resolved.title,
      slug: resolved.slug,
      cover: resolved.cover ?? null,
      excerpt: resolved.excerpt,
      body: resolved.body,
      category: resolved.category,
      externalUrl: resolved.externalUrl,
      displayDate: resolved.displayDate,
      publishDate: resolved.publishDate,
    },
  });
  const existing = await api(`/api/news?filters[slug]=${news.slug}&locale=${LOCALE}`);
  if (!existing.data?.length) {
    await api(`/api/news?locale=${LOCALE}`, { method: 'POST', body });
    return 'created';
  }
  const documentId = existing.data[0].documentId;
  await api(`/api/news/${documentId}?locale=${LOCALE}`, { method: 'PUT', body });
  return 'updated';
}

/**
 * InsightEntry upsert：draftAndPublish:false，无 publish 步骤；
 * slug 幂等键（同 upsertNews 模式）；publishDate 为 date 类型仅年月日
 * （与 news 统一 date，seed 的 ISO 时间戳截前 10 位）。
 */
async function upsertInsightEntry(entry) {
  const body = JSON.stringify({
    data: {
      title: entry.title,
      slug: entry.slug,
      category: entry.category,
      excerpt: entry.excerpt,
      link: entry.link,
      publishDate: String(entry.publishDate).slice(0, 10),
    },
  });
  const existing = await api(`/api/insight-entries?filters[slug]=${entry.slug}&locale=${LOCALE}`);
  if (!existing.data?.length) {
    await api(`/api/insight-entries?locale=${LOCALE}`, { method: 'POST', body });
    return 'created';
  }
  const documentId = existing.data[0].documentId;
  await api(`/api/insight-entries/${documentId}?locale=${LOCALE}`, { method: 'PUT', body });
  return 'updated';
}

// content/*.json 全量合并导入（home.json 先行，其余按文件名序跟随）
const CONTENT_DIR = path.join(ROOT, 'content-seed', 'content');
const seedFiles = ['home.json', ...readdirSync(CONTENT_DIR).filter((f) => f !== 'home.json' && f.endsWith('.json')).sort()];
const seeds = seedFiles.map((f) => JSON.parse(readFileSync(path.join(CONTENT_DIR, f), 'utf8')));
const mediaLog = [];
const navParentRefs = [];

for (const s of seeds) {
  if (s.siteConfigMain) {
    const status = await upsertSiteConfig('site-config-main', s.siteConfigMain, mediaLog);
    console.log(`[seed] site-config-main: ${status}`);
  }

  if (s.siteConfigHq) {
    const status = await upsertSiteConfig('site-config-hq', s.siteConfigHq, mediaLog);
    console.log(`[seed] site-config-hq: ${status}`);
  }

  for (const page of s.pages ?? []) {
    const { status, documentId } = await upsertPage(page, mediaLog);
    console.log(`[seed] page ${page.site}/${page.slug}: ${status}`);
    if (page.navParentSlug) {
      navParentRefs.push({
        slug: page.slug,
        site: page.site,
        parentSlug: page.navParentSlug,
        documentId,
        endpoint: 'pages',
        published: page.published !== false,
      });
    }
  }

  for (const lp of s.landingPages ?? []) {
    const { status, documentId } = await upsertLandingPage(lp, mediaLog);
    console.log(`[seed] landing-page ${lp.site}/${lp.slug}: ${status}`);
    if (lp.navParentSlug) {
      navParentRefs.push({
        slug: lp.slug,
        site: lp.site,
        parentSlug: lp.navParentSlug,
        documentId,
        endpoint: 'landing-pages',
        published: lp.published !== false,
      });
    }
  }

  for (const news of s.news ?? []) {
    const status = await upsertNews(news, mediaLog);
    console.log(`[seed] news ${news.slug}: ${status}`);
  }

  for (const entry of s.insightEntries ?? []) {
    const status = await upsertInsightEntry(entry);
    console.log(`[seed] insight-entry ${entry.slug}: ${status}`);
  }
}

for (const line of mediaLog) console.log(`[seed] media ${line}`);
if (navParentRefs.length > 0) await linkNavParents(navParentRefs);
console.log('[seed] done.');
