"use client";

import { AppShell } from "@astryxdesign/core/AppShell";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import dynamic from "next/dynamic";
import { JourneyOnboarding } from "./JourneyOnboarding";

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
        <JourneyOnboarding
          stage="destination"
          destination=""
          duration="10-30"
          onDestinationChange={() => undefined}
          onDestinationSubmit={() => undefined}
          onDurationChange={() => undefined}
        />
      </AppShell>
    </Theme>
  );
}
