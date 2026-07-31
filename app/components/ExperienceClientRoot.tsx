"use client";

import { VoiceProvider } from "@humeai/voice-react";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { Providers } from "../providers";
import { ExplorationExperience } from "./ExplorationExperience";

export default function ExperienceClientRoot() {
  return (
    <Theme theme={neutralTheme} mode="light">
      <VoiceProvider clearMessagesOnDisconnect={false}>
        <Providers>
          <ExplorationExperience />
        </Providers>
      </VoiceProvider>
    </Theme>
  );
}
