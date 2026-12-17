import type { ListData } from '@/types/strapi';

/**
 * 要点列表：
 * - plain（默认）→ 裸 ul（内容卡内 18px 缩进圆点，样式由容器规则定）
 * - check → ul.checks（✓ 前缀走 CSS content）
 * - diamond / numbered → 类名就位，皮肤 05 号子站对齐（主站皮肤无此形态）
 */
export function List({ data }: { data: ListData }) {
  const items = data.items ?? [];
  if (items.length === 0) return null;
  const style = data.style ?? 'plain';
  const className = style === 'check' ? 'checks' : style === 'plain' ? undefined : style;
  return (
    <ul className={className}>
      {items.map((item, i) => (
        <li key={item.id ?? i}>
          {item.term ? <b>{item.term}</b> : null}
          {item.text}
        </li>
      ))}
    </ul>
  );
}
