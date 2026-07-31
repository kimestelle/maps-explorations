"use client";

import { Providers } from "../providers";
import { ExplorationExperience } from "./ExplorationExperience";

export default function ExperienceClientRoot() {
  return (
    <Providers>
      <ExplorationExperience />
    </Providers>
  );
}
