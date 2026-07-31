"use client";

import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { ExplorationCue } from "../lib/exploration";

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
  return (
    <Card className="generated-surface" padding={5}>
      <VStack minHeight="100%" vAlign="between" gap={5}>
        <HStack hAlign="between" gap={3}>
          <Text type="code">{senseLabels[sense]}</Text>
          <Text type="code">{durationMinutes} min</Text>
        </HStack>
        <Heading level={2} type="display-3" textWrap="balance">
          {instruction}
        </Heading>
        <Text type="supporting" color="secondary">
          {permission}
        </Text>
      </VStack>
    </Card>
  );
}
