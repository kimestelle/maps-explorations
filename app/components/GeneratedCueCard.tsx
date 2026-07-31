"use client";

import type { CSSProperties, PointerEvent } from "react";
import type { ExplorationCue } from "../lib/exploration";

type MaterialStyle = CSSProperties & {
  "--material-light-x"?: string;
  "--material-light-y"?: string;
};

const senseLabels: Record<ExplorationCue["sense"], string> = {
  sight: "look",
  sound: "listen",
  touch: "feel",
  light: "follow light",
  chance: "leave to chance",
};

export function GeneratedCueCard({
  instruction,
  sense,
  durationMinutes,
  permission,
}: ExplorationCue) {
  const moveLight = (event: PointerEvent<HTMLElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top) / bounds.height) * 100;
    event.currentTarget.style.setProperty("--material-light-x", `${x}%`);
    event.currentTarget.style.setProperty("--material-light-y", `${y}%`);
  };

  return (
    <article
      className="generated-surface"
      onPointerMove={moveLight}
      style={
        {
          "--material-light-x": "72%",
          "--material-light-y": "18%",
        } as MaterialStyle
      }
    >
      <div className="generated-surface__optics">
        <div className="cue-meta">
          <span>{senseLabels[sense]}</span>
          <span>{durationMinutes} min</span>
        </div>
        <p className="cue-instruction">{instruction}</p>
        <p className="cue-permission">{permission}</p>
      </div>
    </article>
  );
}
