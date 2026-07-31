"use client";

import { Button } from "@astryxdesign/core/Button";
import { ButtonGroup } from "@astryxdesign/core/ButtonGroup";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import type { ExplorationCue } from "../lib/exploration";

const senseLabels: Record<ExplorationCue["sense"], string> = {
  sight: "look",
  sound: "listen",
  touch: "feel",
  light: "follow light",
  chance: "leave to chance",
};

export function GeneratedJourneyTicket({
  id,
  instruction,
  sense,
  durationMinutes,
  permission,
}: ExplorationCue) {
  const [isStamped, setIsStamped] = useState(false);
  const [isStubKept, setIsStubKept] = useState(false);
  const ticketCode = id
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, 6)
    .toUpperCase()
    .padEnd(6, "0");

  return (
    <ClickableCard
      className={`generated-ticket ${
        isStamped ? "generated-ticket-stamped" : ""
      } ${isStubKept ? "generated-ticket-stub-kept" : ""}`}
      label={
        isStamped
          ? "Remove the validation stamp from this journey ticket"
          : "Stamp this generated journey ticket"
      }
      onClick={() => setIsStamped((isCurrentStamped) => !isCurrentStamped)}
      padding={0}
      variant="orange"
      elevation="med"
    >
      <VStack
        className="generated-ticket-content"
        minHeight="100%"
        gap={0}
      >
        <VStack className="generated-ticket-main" padding={5} gap={5}>
          <HStack className="generated-ticket-meta" hAlign="between" gap={3}>
            <Text type="code">DRIFT / WALK TICKET</Text>
            <Text type="code">NO. {ticketCode}</Text>
          </HStack>

          <VStack className="generated-ticket-copy" gap={3}>
            <Text type="code" color="secondary">
              ADMIT ONE WANDERER
            </Text>
            <Heading
              className="generated-ticket-heading"
              level={2}
              type="display-3"
              textWrap="balance"
            >
              {instruction}
            </Heading>
          </VStack>

          <HStack className="generated-ticket-details" hAlign="between" gap={3}>
            <Text type="code">{senseLabels[sense]}</Text>
            <Text type="code">{durationMinutes} MIN</Text>
            <Text type="code">{isStamped ? "VALID" : "UNSTAMPED"}</Text>
          </HStack>

          {isStamped && (
            <Text className="generated-ticket-stamp" type="code">
              VALIDATED
            </Text>
          )}
        </VStack>

        <VStack className="generated-ticket-stub" padding={4} gap={3}>
          <HStack hAlign="between" gap={3}>
            <Text type="code">KEEP THIS STUB</Text>
            <Text type="code">R01 / {ticketCode.slice(-3)}</Text>
          </HStack>
          <Text
            className="generated-ticket-permission"
            type="supporting"
            textWrap="pretty"
          >
            {permission}
          </Text>
          <ButtonGroup
            label="Generated journey ticket actions"
            size="sm"
            elevation="low"
          >
            <Button
              label={isStamped ? "remove stamp" : "stamp ticket"}
              variant="secondary"
              width="100%"
              onClick={() => setIsStamped((isCurrentStamped) => !isCurrentStamped)}
            />
            <Button
              label={isStubKept ? "stub saved" : "keep the stub"}
              variant="secondary"
              width="100%"
              onClick={() =>
                setIsStubKept((isCurrentStubKept) => !isCurrentStubKept)
              }
            />
          </ButtonGroup>
          <Text
            className="generated-ticket-status"
            type="code"
            color="secondary"
            aria-live="polite"
          >
            {isStubKept
              ? "stub added to your collected journey"
              : "issued once · valid for this walk"}
          </Text>
        </VStack>
      </VStack>
    </ClickableCard>
  );
}
