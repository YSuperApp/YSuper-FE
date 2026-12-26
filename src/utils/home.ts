function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}

export function filterHomeItems<T extends { title: string; keywords?: string }>(items: readonly T[], query: string): T[] {
  const needle = normalize(query);
  return items.filter(item => normalize(`${item.title} ${item.keywords ?? ''}`).includes(needle));
}

export function getHomeLayout(width: number) {
  return { desktop: width >= 1024, compact: width < 768, sidebarWidth: width >= 1280 ? 220 : width >= 1024 ? 184 : 0, columns: width < 768 ? 4 : 8 };
}
