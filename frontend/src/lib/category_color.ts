export function line_color(category_id: number): string {
  return `var(--line-${((Math.max(category_id, 1) - 1) % 6) + 1})`;
}

export function line_style(category_id: number): React.CSSProperties {
  return { ['--line_color' as string]: line_color(category_id) };
}
