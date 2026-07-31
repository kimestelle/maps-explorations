"use client";

import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import {
  Layout,
  LayoutContent,
} from "@astryxdesign/core/Layout";
import { ExplorationMap } from "./ExplorationMap";
import type { JourneyArtifact, JourneyPoint } from "../lib/exploration";

type FullMapDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  points: JourneyPoint[];
  artifacts: JourneyArtifact[];
  areaLabel: string | null;
  isLive: boolean;
};

export function FullMapDialog({
  isOpen,
  onOpenChange,
  points,
  artifacts,
  areaLabel,
  isLive,
}: FullMapDialogProps) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      purpose="info"
      variant="fullscreen"
    >
      <Layout
        height="fill"
        header={
          <DialogHeader
            title="The whole map"
            subtitle={
              areaLabel
                ? `${areaLabel} · revealed by choice`
                : "Your live path · revealed by choice"
            }
            onOpenChange={onOpenChange}
          />
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <ExplorationMap
              points={points}
              artifacts={artifacts}
              isLive={isLive}
            />
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
