"use client";

import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import Image from "next/image";
import { useState } from "react";
import type { ExplorationCue } from "../lib/exploration";

type GeneratedCollectibleProps = ExplorationCue & {
  imageUrl?: string;
  isLoading?: boolean;
  errorMessage?: string | null;
};

export function GeneratedCollectible({
  imageUrl,
  isLoading = false,
  errorMessage,
  instruction,
  sense,
}: GeneratedCollectibleProps) {
  const [revealVersion, setRevealVersion] = useState(0);

  return (
    <ClickableCard
      className="generated-collectible"
      label={
        imageUrl
          ? "Replay the shimmer on this collected image"
          : "A generated image is materializing"
      }
      onClick={
        imageUrl ? () => setRevealVersion((version) => version + 1) : undefined
      }
      padding={3}
      variant="muted"
      elevation="med"
    >
      <VStack gap={3}>
        <AspectRatio ratio={1} fit="cover">
          <VStack
            key={revealVersion}
            className={`collectible-media ${
              imageUrl ? "collectible-media-ready" : "collectible-media-waiting"
            }`}
            hAlign="center"
            vAlign="center"
          >
            {imageUrl ? (
              <Image
                className="collectible-image"
                src={imageUrl}
                alt={`A generated hand-drawn memory inspired by: ${instruction}`}
                fill
                sizes="(max-width: 48rem) 86vw, 28rem"
                unoptimized
              />
            ) : (
              <VStack
                className="collectible-placeholder"
                hAlign="center"
                vAlign="center"
                padding={5}
                gap={2}
              >
                <Text type="code" color="secondary">
                  {isLoading ? "DRAWING FROM THE WALK" : "IMAGE UNAVAILABLE"}
                </Text>
                <Text
                  type="supporting"
                  color="secondary"
                  justify="center"
                  textWrap="balance"
                >
                  {errorMessage ||
                    "A hand-drawn memory is gathering from this place."}
                </Text>
              </VStack>
            )}
          </VStack>
        </AspectRatio>

        <VStack className="collectible-caption" gap={1}>
          <Text type="code" color="secondary">
            COLLECTED / {sense.toUpperCase()}
          </Text>
          <Heading
            className="collectible-heading"
            level={2}
            type="display-3"
            textWrap="balance"
          >
            {instruction}
          </Heading>
          {imageUrl && (
            <Text type="supporting" color="secondary">
              Tap the image to let it shimmer again.
            </Text>
          )}
        </VStack>
      </VStack>
    </ClickableCard>
  );
}
