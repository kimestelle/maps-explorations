"use client";

import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import {
  Layout,
  LayoutContent,
  LayoutFooter,
} from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import dynamic from "next/dynamic";
import { JourneyRouteCanvas } from "./JourneyRouteCanvas";

const ExperienceClientRoot = dynamic(() => import("./ExperienceClientRoot"), {
  ssr: false,
  loading: () => <ExperienceLoadingShell />,
});

export function ExperienceLoader() {
  return <ExperienceClientRoot />;
}

function ExperienceLoadingShell() {
  return (
    <Theme theme={neutralTheme} mode="light">
      <AppShell
        className="flow-shell"
        contentPadding={0}
        height="fill"
        mobileNav={false}
        variant="surface"
      >
        <Layout
          height="fill"
          content={
            <LayoutContent
              className="flow-content flow-stage-intro"
              isScrollable={false}
              padding={0}
              role="main"
              label="Drift exploration loading"
            >
              <VStack className="route-stage" height="100%" gap={0}>
                <VStack
                  as="header"
                  paddingInline={5}
                  paddingBlock={4}
                  gap={1}
                >
                  <Text type="code" color="secondary">
                    DRIFT / 01 OF 06
                  </Text>
                </VStack>
                <JourneyRouteCanvas progress={0.68} artifactCount={0} />
                <VStack
                  as="section"
                  paddingInline={5}
                  paddingBlock={3}
                  gap={1}
                >
                  <Text type="code" color="secondary">
                    PREPARING THE ROUTE
                  </Text>
                  <Text type="large">Let the route arrive slowly.</Text>
                </VStack>
              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter padding={3}>
              <Button
                label="start walking"
                variant="primary"
                size="lg"
                width="100%"
                isDisabled
              />
            </LayoutFooter>
          }
        />
      </AppShell>
    </Theme>
  );
}
