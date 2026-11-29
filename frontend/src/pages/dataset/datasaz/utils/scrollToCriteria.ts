export function scrollToCriteria(target: HTMLElement, block: ScrollLogicalPosition) {
  target.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    block,
    inline: "nearest",
  });
}
