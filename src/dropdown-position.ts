import { viewportFoldableLayout } from './foldable-layout.ts';

const EDGE = 8;
const GAP = 6;
const TWO_COLUMN_WIDTH = 320;

export function placeDropdown(button: HTMLButtonElement, list: HTMLElement): void {
  const anchor = button.getBoundingClientRect();
  const viewport = window.visualViewport;
  const vx = viewport?.offsetLeft ?? 0;
  const vy = viewport?.offsetTop ?? 0;
  const viewportRight = vx + (viewport?.width ?? innerWidth);
  const viewportBottom = vy + (viewport?.height ?? innerHeight);
  const x = anchor.left + anchor.width / 2;
  const y = anchor.top + anchor.height / 2;
  const pane = viewportFoldableLayout(window)?.segments.find(({ left, top, width, height }) =>
    x >= left && x <= left + width && y >= top && y <= top + height);
  const root = getComputedStyle(document.documentElement);
  const safe = (side: string) => Math.max(EDGE, Number.parseFloat(root.getPropertyValue('--safe-' + side)) || 0);
  const paneLeft = Math.max(vx, pane?.left ?? vx) + safe('left');
  const paneRight = Math.min(viewportRight, pane ? pane.left + pane.width : viewportRight) - safe('right');
  const paneTop = Math.max(vy, pane?.top ?? vy) + safe('top');
  const paneBottom = Math.min(viewportBottom, pane ? pane.top + pane.height : viewportBottom) - safe('bottom');
  // Settings has pinned actions and a category rail. Its top-layer list
  // stays within the reading area and scrolls independently in shallow panes.
  const content = button.closest('#settings-panel .settings-content')?.getBoundingClientRect();
  const contentTop = Math.max(paneTop, (content?.top ?? paneTop) + 2);
  const contentBottom = Math.min(paneBottom, (content?.bottom ?? paneBottom) - 2);
  const insideSettings = !!content && contentBottom - contentTop >= 48;
  const left = insideSettings ? Math.max(paneLeft, content.left + 2) : paneLeft;
  const right = insideSettings ? Math.min(paneRight, content.right - 2) : paneRight;
  const top = insideSettings ? contentTop : paneTop;
  const bottom = insideSettings ? contentBottom : paneBottom;
  const width = Math.max(0, right - left);
  const height = Math.max(0, Math.floor(bottom - top));

  // The popup is in the top layer but still inherits Home's short-landscape CSS zoom.
  const zoom = button.currentCSSZoom || anchor.width / button.offsetWidth || 1;
  list.style.zoom = String(1 / zoom);
  list.style.setProperty('--select-width', `${Math.min(350, width)}px`);
  list.style.setProperty('--select-min-width', `${Math.min(width, Math.max(152, anchor.width))}px`);
  list.style.maxHeight = `${height}px`;
  list.classList.remove('is-option-grid');
  const twoColumns = list.scrollHeight > list.clientHeight && width >= (insideSettings ? 280 : TWO_COLUMN_WIDTH);
  if (twoColumns) {
    const setColumns = (columns: number): void => {
      list.style.setProperty('--select-columns', String(columns));
      list.style.setProperty('--select-rows', String(Math.ceil(list.childElementCount / columns)));
    };
    setColumns(2);
    list.classList.add('is-option-grid');
    // Wide, very shallow Settings panes can show a short list in two rows
    // instead of hiding its final row. Narrow panes keep native list scrolling.
    if (insideSettings && width >= 350 && height >= 98 && list.childElementCount <= 6 &&
        list.scrollHeight > list.clientHeight) {
      setColumns(3);
    }
  }

  const popup = list.getBoundingClientRect();
  const below = anchor.bottom + GAP;
  const above = anchor.top - GAP - popup.height;
  // When neither side is tall enough, use the whole pane so short lists still fit at once.
  const popupTop = below + popup.height <= bottom ? below : above >= top ? above : y - popup.height / 2;
  list.style.left = `${Math.max(left, Math.min(anchor.right - popup.width, right - popup.width))}px`;
  list.style.top = `${Math.max(top, Math.min(popupTop, bottom - popup.height))}px`;
}
