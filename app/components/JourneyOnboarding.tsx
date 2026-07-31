"use client";

import { FormLayout } from "@astryxdesign/core/FormLayout";
import {
  Layout,
  LayoutContent,
} from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

export type JourneyOnboardingStage =
  | "destination"
  | "duration"
  | "starting";

const durationOptions = [
  { value: "10-30", label: "10 - 30 minutes" },
  { value: "30-60", label: "30 - 60 minutes" },
  { value: "60-90", label: "60 - 90 minutes" },
  { value: "open", label: "No time limit" },
];

type JourneyOnboardingProps = {
  stage: JourneyOnboardingStage;
  destination: string;
  duration: string;
  onDestinationChange: (value: string) => void;
  onDestinationSubmit: () => void;
  onDurationChange: (value: string) => void;
};

export function JourneyOnboarding({
  stage,
  destination,
  duration,
  onDestinationChange,
  onDestinationSubmit,
  onDurationChange,
}: JourneyOnboardingProps) {
  return (
    <Layout
      height="fill"
      content={
        <LayoutContent
          className={`journey-onboarding journey-onboarding-${stage}`}
          isScrollable={false}
          padding={5}
          role="main"
          label="Plan your Drift journey"
        >
          {stage === "starting" ? (
            <VStack
              className="journey-onboarding-center"
              height="100%"
              hAlign="center"
              vAlign="center"
            >
              <Text
                className="journey-onboarding-start-copy"
                type="large"
                justify="center"
                textWrap="balance"
              >
                Let’s start your journey
              </Text>
            </VStack>
          ) : (
            <VStack
              className="journey-onboarding-center"
              height="100%"
              hAlign="center"
              vAlign="center"
            >
              <FormLayout
                className="journey-onboarding-form-layout"
                direction="vertical"
              >
                <VStack className="journey-onboarding-form" gap={1}>
                  {stage === "destination" ? (
                    <>
                      <Text type="body">What’s your destination?</Text>
                      <TextInput
                        className="journey-onboarding-field"
                        label="What’s your destination?"
                        isLabelHidden
                        value={destination}
                        onChange={onDestinationChange}
                        onEnter={onDestinationSubmit}
                        placeholder="Type..."
                        size="lg"
                        width="100%"
                        hasAutoFocus
                      />
                    </>
                  ) : (
                    <>
                      <Text type="body">How much time do you have?</Text>
                      <Selector
                        className="journey-onboarding-selector"
                        label="How much time do you have?"
                        isLabelHidden
                        options={durationOptions}
                        value={duration}
                        onChange={onDurationChange}
                        size="lg"
                        width="100%"
                      />
                    </>
                  )}
                </VStack>
              </FormLayout>
            </VStack>
          )}
        </LayoutContent>
      }
    />
  );
}
