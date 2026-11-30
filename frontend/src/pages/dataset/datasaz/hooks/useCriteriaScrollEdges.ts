import { useLayoutEffect, useRef, type RefObject } from "react";

export function useCriteriaScrollEdges(viewportRef: RefObject<HTMLDivElement>) {
  const thumbRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = viewport?.firstElementChild;
    const thumb = thumbRef.current;

    if (!viewport || !content || !thumb) return;

    const updateEdges = () => {
      const { clientHeight, scrollHeight, scrollTop } = viewport;
      const overflow = scrollHeight - clientHeight;
      const scrollable = overflow > 1;

      viewport.toggleAttribute("data-scroll-fit", !scrollable);
      viewport.toggleAttribute(
        "data-scroll-before",
        scrollable && scrollTop > 1,
      );
      viewport.toggleAttribute(
        "data-scroll-after",
        scrollable && overflow - scrollTop > 1,
      );

      if (scrollable) {
        thumb.style.setProperty(
          "--s2-scroll-thumb-ratio",
          `${(clientHeight / scrollHeight) * 100}%`,
        );
        thumb.style.setProperty(
          "--s2-scroll-progress",
          String(Math.min(1, Math.max(0, scrollTop / overflow))),
        );
      }
    };

    updateEdges();

    const observer = new ResizeObserver(updateEdges);

    observer.observe(viewport);
    observer.observe(content);
    viewport.addEventListener("scroll", updateEdges, { passive: true });

    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", updateEdges);
    };
  }, [viewportRef]);

  return thumbRef;
}
