import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * 净化守护（负向断言）：业务词零命中扫描。
 *
 * 扫描面 = 模板交付物的三块内容面——content-seed 种子 JSON、web/src 源码
 * （ts/tsx/css/svg 文本）、deploy 编排与模板。README/docs 等说明文档不在
 * 扫描面（允许提及模板来源背景）。词表为本项目业务标识（品牌中英文名/
 * 仓库名拼音/地域），cherry-pick 或人工改动引入业务词时在此拦截。
 * 注意：web/public 下占位资产按 placeholder- 前缀另行守护（见末尾用例），
 * logo-sample 等占位命名不属于业务词。
 */
const BUSINESS_TERMS = ['算力海洋', 'token ocean', 'suanlihaiyang', '华侨', 'shantou', '汕头'];

const repoRoot = path.resolve(process.cwd(), '..');

function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf-8');
}

/** 命中的词表项（空数组 = 干净），大小写不敏感 */
function businessHits(text: string): string[] {
  const lower = text.toLowerCase();
  return BUSINESS_TERMS.filter((term) => lower.includes(term.toLowerCase()));
}

/** 递归收集文本源码文件（白名单扩展名，跳过 png 等二进制） */
function textFiles(dir: string, exts: string[], out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) textFiles(full, exts, out);
    else if (exts.some((ext) => name.endsWith(ext))) out.push(full);
  }
  return out;
}

describe('净化守护：业务词零命中（负向断言）', () => {
  it('content-seed 种子 JSON：全部业务词零命中', () => {
    const files = textFiles(path.join(repoRoot, 'content-seed', 'content'), ['.json']);
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const file of files) {
      const hits = businessHits(readFileSync(file, 'utf-8'));
      expect(hits, `${path.relative(repoRoot, file)} 命中业务词: ${hits.join(', ')}`).toEqual([]);
    }
  });

  it('web/src 源码（ts/tsx/css/svg）：全部业务词零命中', () => {
    const files = textFiles(path.join(repoRoot, 'web', 'src'), ['.ts', '.tsx', '.css', '.svg']);
    expect(files.length).toBeGreaterThanOrEqual(30);
    for (const file of files) {
      const hits = businessHits(readFileSync(file, 'utf-8'));
      expect(hits, `${path.relative(repoRoot, file)} 命中业务词: ${hits.join(', ')}`).toEqual([]);
    }
  });

  it('strapi/ 源码与配置（ts/js/json/patch/sh/yml/example）：全部业务词零命中', () => {
    // strapi/README.md 允许模板来源背景叙述，不在扫描面（同根 README 口径）
    const files = [
      ...[
        'src',
        'config',
        'database',
        'scripts',
        'patches',
        'types',
        'docker',
        'public',
      ].flatMap((dir) =>
        textFiles(path.join(repoRoot, 'strapi', dir), [
          '.ts',
          '.js',
          '.mjs',
          '.cjs',
          '.json',
          '.tsx',
          '.patch',
          '.sh',
          '.yml',
          '.yaml',
        ]),
      ),
      path.join(repoRoot, 'strapi', '.env.example'),
      path.join(repoRoot, 'strapi', 'package.json'),
      path.join(repoRoot, 'strapi', 'docker-compose.yml'),
    ];
    expect(files.length).toBeGreaterThanOrEqual(60);
    for (const file of files) {
      const hits = businessHits(readFileSync(file, 'utf-8'));
      expect(hits, `${path.relative(repoRoot, file)} 命中业务词: ${hits.join(', ')}`).toEqual([]);
    }
  });

  it('deploy 编排与 nginx 模板：全部业务词零命中', () => {
    const files = textFiles(path.join(repoRoot, 'deploy'), [
      '.yml',
      '.conf.template',
      '.example',
      '.sh',
      '.cron',
      '.md',
    ]);
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const file of files) {
      const hits = businessHits(readFileSync(file, 'utf-8'));
      expect(hits, `${path.relative(repoRoot, file)} 命中业务词: ${hits.join(', ')}`).toEqual([]);
    }
  });

  it('部署域名为 example.com 占位（正向锚：env 值与模板变量引用就位）', () => {
    const env = readText(path.join('deploy', '.env.example'));
    expect(env).toContain('SITE_DOMAIN=example.com');
    // nginx 模板经 envsubst 渲染：域名字面只在 env，模板内是变量引用
    const nginxTpl = readText(
      path.join('deploy', 'nginx', 'templates', 'example.conf.template'),
    );
    expect(nginxTpl).toContain('server_name ${SITE_DOMAIN}');
  });

  it('content-seed 媒体资产全部 placeholder- 前缀（无真实品牌资产混入）', () => {
    const media = readdirSync(path.join(repoRoot, 'content-seed', 'media'));
    expect(media.length).toBeGreaterThanOrEqual(5);
    for (const name of media) {
      expect(name.startsWith('placeholder-'), `非占位命名资产: ${name}`).toBe(true);
    }
  });
});
