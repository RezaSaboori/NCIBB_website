import type { CSSProperties, ReactNode, SyntheticEvent } from "react";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { GlassCard } from "../GlassCard";

import { containFrameWheel } from "./containFrameWheel";
import frameScrollbarStyles from "./frameScrollbar.css?inline";
import { SimulatorFullscreenControl } from "./SimulatorFullscreenControl";
import { SimulatorRotationPrompt } from "./SimulatorRotationPrompt";
import { useDesktopFrameScale } from "./useDesktopFrameScale";
import { usePhonePortrait } from "./usePhonePortrait";
import { useSimulatorFullscreen } from "./useSimulatorFullscreen";
import "./computer_simulator.css";

type ComputerSimulatorProps = {
  title: string;
  fullscreen?: boolean;
  fixedRatio?: number;
} & (
  | { children: ReactNode; frame?: never }
  | {
      children?: never;
      frame: {
        src: string;
        sandbox?: string;
        viewportWidth?: number;
        stylesheet?: string;
      };
    }
);

function prepareFrame(
  { currentTarget }: SyntheticEvent<HTMLIFrameElement>,
  stylesheet?: string,
) {
  // The iframe's own document controls scroll chaining for same-origin embeds.
  const document = currentTarget.contentDocument;

  if (document?.body) {
    document.documentElement.style.overscrollBehavior = "contain";
    document.body.style.overscrollBehavior = "contain";
    if (!document.getElementById("computer-simulator-scrollbars")) {
      const scrollbarStyle = document.createElement("style");

      scrollbarStyle.id = "computer-simulator-scrollbars";
      scrollbarStyle.textContent = stylesheet
        ? `${frameScrollbarStyles}\n${stylesheet}`
        : frameScrollbarStyles;
      document.head.append(scrollbarStyle);
    }
    document.addEventListener("wheel", containFrameWheel, {
      capture: true,
      passive: false,
    });
  }
}

export function ComputerSimulator({
  children,
  frame,
  fullscreen = false,
  fixedRatio,
  title,
}: ComputerSimulatorProps) {
  const { dialog, surface, expanded, toggleFullscreen, closeFullscreen } =
    useSimulatorFullscreen();
  const phonePortrait = usePhonePortrait();
  const [rotationDismissed, setRotationDismissed] = useState(false);
  const restoreFocus = useRef(false);
  const dismissRotation = useCallback(() => {
    restoreFocus.current = true;
    setRotationDismissed(true);
  }, []);
  const showRotation = phonePortrait && !rotationDismissed && !expanded;
  const ratio =
    fixedRatio && Number.isFinite(fixedRatio) && fixedRatio > 0
      ? fixedRatio
      : undefined;
  const width = frame?.viewportWidth;
  const viewportWidth =
    ratio && width && Number.isFinite(width) && width > 0 ? width : undefined;
  const screen = useDesktopFrameScale(viewportWidth);
  const geometry = {
    "--simulator-display-ratio": ratio,
    "--simulator-frame-width": viewportWidth ? `${viewportWidth}px` : undefined,
  } as CSSProperties;

  useLayoutEffect(() => {
    const element = screen.current;

    if (!element) return;
    element.inert = showRotation;
    if (restoreFocus.current) {
      restoreFocus.current = false;
      element.focus({ preventScroll: true });
    }
  }, [screen, showRotation]);

  return (
    <dialog
      ref={dialog}
      aria-label={expanded ? title : undefined}
      className="computer-simulator-host"
      role={expanded ? undefined : "presentation"}
      onClose={closeFullscreen}
    >
      <div
        ref={surface}
        className={`computer-simulator-presentation${expanded ? " glass" : ""}`}
        data-fixed-ratio={Boolean(ratio)}
        style={geometry}
      >
        <GlassCard
          className="computer-simulator"
          variant="container_compact_6xl"
        >
          {fullscreen && (
            <SimulatorFullscreenControl
              expanded={expanded}
              onToggle={() => void toggleFullscreen()}
            />
          )}
          <div className="computer-simulator__display">
            <div
              ref={screen}
              aria-label={frame ? undefined : title}
              className="computer-simulator__screen custom-scrollbar"
              data-desktop-frame={Boolean(viewportWidth)}
              role={frame ? undefined : "region"}
              tabIndex={frame ? -1 : 0}
            >
              {frame ? (
                <iframe
                  className="computer-simulator__frame"
                  sandbox={frame.sandbox}
                  src={frame.src}
                  title={title}
                  onLoad={(event) => prepareFrame(event, frame.stylesheet)}
                />
              ) : (
                children
              )}
            </div>
          </div>
          {showRotation && (
            <SimulatorRotationPrompt onDismiss={dismissRotation} />
          )}
        </GlassCard>
      </div>
    </dialog>
  );
}
