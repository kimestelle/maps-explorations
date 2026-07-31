"use client";

import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { Providers } from "../providers";
import { ExplorationExperience } from "./ExplorationExperience";

export default function ExperienceClientRoot() {
  return (
    <Theme theme={neutralTheme} mode="light">
      <Providers>
        <ExplorationExperience />
      </Providers>
    </Theme>
  );
}
