import type { TileLayoutItem } from '../types';

export const DESKTOP_COLS = 4;
export const TABLET_COLS = 2;
export const MOBILE_COLS = 1;

export function collides(a: TileLayoutItem, b: TileLayoutItem): boolean {
  if (a.id === b.id) return false;
  if (!a.visible || !b.visible) return false;
  return !(
    a.x + a.w <= b.x ||
    b.x + b.w <= a.x ||
    a.y + a.h <= b.y ||
    b.y + b.h <= a.y
  );
}

/** Clamp item bounds strictly within grid columns */
export function clampItem(item: TileLayoutItem, cols: number): TileLayoutItem {
  const w = Math.max(Math.min(item.minW, cols), Math.min(item.w, Math.min(item.maxW, cols)));
  const h = Math.max(item.minH, Math.min(item.h, item.maxH));
  const x = Math.max(0, Math.min(item.x, cols - w));
  const y = Math.max(0, item.y);
  return { ...item, x, y, w, h };
}

/**
 * Vertically compact visible tiles so there are no large empty holes,
 * while guaranteeing zero overlap. Also tries pulling wider/shorter
 * neighbors cleanly when columns allow.
 */
export function compactLayout(items: TileLayoutItem[], cols: number): TileLayoutItem[] {
  const hidden = items.filter((i) => !i.visible);
  const visible = items
    .filter((i) => i.visible)
    .map((i) => clampItem(i, cols))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const placed: TileLayoutItem[] = [];

  for (const item of visible) {
    let candidate = { ...item };
    // First pull straight up as far as possible without colliding
    while (candidate.y > 0) {
      const above = { ...candidate, y: candidate.y - 1 };
      if (placed.some((p) => collides(above, p))) break;
      candidate = above;
    }
    // If still high up because of a bump, scan earlier rows left-to-right for tighter fit
    // only when the tile would drop by >= 1 row
    let bestPos: { x: number; y: number } | null = null;
    for (let row = 0; row < candidate.y; row++) {
      for (let col = 0; col <= cols - candidate.w; col++) {
        const probe = { ...candidate, x: col, y: row };
        if (!placed.some((p) => collides(probe, p))) {
          bestPos = { x: col, y: row };
          break;
        }
      }
      if (bestPos) break;
    }
    if (bestPos) {
      candidate.x = bestPos.x;
      candidate.y = bestPos.y;
    }
    placed.push(candidate);
  }

  return [...placed, ...hidden];
}

/**
 * Move or resize one active tile to target rect (x, y, w, h),
 * push any colliding tiles down cleanly, then compact vertically
 * so there is ZERO overlap and NO wasted empty space.
 */
export function updateTileRect(
  items: TileLayoutItem[],
  activeId: TileLayoutItem['id'],
  nextRect: { x: number; y: number; w: number; h: number },
  cols: number
): TileLayoutItem[] {
  const hidden = items.filter((i) => !i.visible);
  const visible = items.filter((i) => i.visible).map((i) => ({ ...i }));
  const target = visible.find((i) => i.id === activeId);
  if (!target) return items;

  const updated = clampItem({ ...target, ...nextRect }, cols);
  const others = visible.filter((i) => i.id !== activeId);

  // Place updated item first, then push colliding items down in order
  const working = others.sort((a, b) => a.y - b.y || a.x - b.x);
  const fixed: TileLayoutItem[] = [updated];

  for (const item of working) {
    let cur = clampItem(item, cols);
    while (fixed.some((f) => collides(cur, f))) {
      cur = { ...cur, y: cur.y + 1 };
    }
    fixed.push(cur);
  }

  // Pull non-active items up only into rows where they don't collide with updated or already placed items
  const sortedFinal = fixed.sort((a, b) => {
    if (a.id === activeId) return -1;
    if (b.id === activeId) return 1;
    return a.y - b.y || a.x - b.x;
  });

  const placed: TileLayoutItem[] = [];
  for (const item of sortedFinal) {
    let cur = { ...item };
    if (cur.id !== activeId) {
      while (cur.y > 0) {
        const up = { ...cur, y: cur.y - 1 };
        if (placed.some((p) => collides(up, p))) break;
        cur = up;
      }
    }
    placed.push(cur);
  }

  return [...placed, ...hidden];
}

export function getMaxRow(items: TileLayoutItem[]): number {
  return items
    .filter((i) => i.visible)
    .reduce((max, i) => Math.max(max, i.y + i.h), 0);
}
