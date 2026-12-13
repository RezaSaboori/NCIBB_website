import { useLayoutEffect, useRef } from "react";

export function useDesktopFrameScale(viewportWidth?: number) {
  const screen = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = screen.current;

    if (!element || !viewportWidth) return;

    const resize = () => {
      element.style.setProperty(
        "--simulator-frame-scale",
        String(element.clientWidth / viewportWidth),
      );
    };
    const observer = new ResizeObserver(resize);

    resize();
    observer.observe(element);

    return () => {
      observer.disconnect();
      element.style.removeProperty("--simulator-frame-scale");
    };
  }, [viewportWidth]);

  return screen;
}
