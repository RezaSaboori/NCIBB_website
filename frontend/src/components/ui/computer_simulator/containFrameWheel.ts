const scrollableOverflow = new Set(["auto", "scroll", "overlay"]);

function canScroll(
  element: HTMLElement,
  style: CSSStyleDeclaration,
  isRoot: boolean,
  { deltaX, deltaY }: WheelEvent,
) {
  const maxTop = element.scrollHeight - element.clientHeight;
  const allowsVertical =
    scrollableOverflow.has(style.overflowY) ||
    (isRoot && style.overflowY === "visible");

  if (
    allowsVertical &&
    ((deltaY < 0 && element.scrollTop > 0) ||
      (deltaY > 0 && element.scrollTop < maxTop - 1))
  ) {
    return true;
  }

  const allowsHorizontal =
    scrollableOverflow.has(style.overflowX) ||
    (isRoot && style.overflowX === "visible");
  const horizontalRange = element.scrollWidth - element.clientWidth;
  const [minLeft, maxLeft] =
    style.direction === "rtl" ? [-horizontalRange, 0] : [0, horizontalRange];

  return (
    allowsHorizontal &&
    ((deltaX < 0 && element.scrollLeft > minLeft + 1) ||
      (deltaX > 0 && element.scrollLeft < maxLeft - 1))
  );
}

export function containFrameWheel(event: WheelEvent) {
  if (!event.cancelable || event.ctrlKey) return;

  const document = event.currentTarget as Document;
  const view = document.defaultView;

  if (!view) return;

  // Some browsers chain past an iframe when its document has no scrollable root.
  const canScrollInsideFrame = event.composedPath().some((target) => {
    return (
      target instanceof view.HTMLElement &&
      canScroll(
        target,
        view.getComputedStyle(target),
        target === document.scrollingElement,
        event,
      )
    );
  });

  if (!canScrollInsideFrame) event.preventDefault();
}
