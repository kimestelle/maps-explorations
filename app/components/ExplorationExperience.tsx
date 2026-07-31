"use client";

import {
  useAgentContext,
  useComponent,
  useConfigureSuggestions,
  useFrontendTool,
} from "@copilotkit/react-core/v2";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { ButtonGroup } from "@astryxdesign/core/ButtonGroup";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  Layout,
  LayoutContent,
  LayoutFooter,
} from "@astryxdesign/core/Layout";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CameraOverlay } from "./CameraOverlay";
import { GeneratedCueCard } from "./GeneratedCueCard";
import { JourneyRouteCanvas } from "./JourneyRouteCanvas";
import {
  distanceBetween,
  explorationCueSchema,
  explorationRouteSchema,
  initialRoute,
  journeyDistance,
  previewJourney,
  type ExplorationCue,
  type ExplorationRoute,
  type JourneyArtifact,
  type JourneyPoint,
} from "../lib/exploration";
import { downloadJourneyKeepsake } from "../lib/keepsake";

type FlowStage =
  | "intro"
  | "pocket"
  | "cue"
  | "detour"
  | "time-check"
  | "collected";

const stageOrder: FlowStage[] = [
  "intro",
  "pocket",
  "cue",
  "detour",
  "time-check",
  "collected",
];

const stageProgress: Record<FlowStage, number> = {
  intro: 0.68,
  pocket: 0.72,
  cue: 0.82,
  detour: 0.88,
  "time-check": 0.94,
  collected: 1,
};

const stageArtifacts: Record<FlowStage, number> = {
  intro: 0,
  pocket: 0,
  cue: 1,
  detour: 2,
  "time-check": 3,
  collected: 4,
};

function playAttentionCue() {
  navigator.vibrate?.([34, 55, 34]);
  const AudioContextClass =
    window.AudioContext ??
    (
      window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }
    ).webkitAudioContext;
  if (!AudioContextClass) return;

  const audio = new AudioContextClass();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(560, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(420, audio.currentTime + 0.2);
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.1, audio.currentTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.25);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.26);
  oscillator.addEventListener("ended", () => void audio.close());
}

function speak(message: string, enabled: boolean) {
  if (!enabled || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(message);
  speech.rate = 0.9;
  speech.pitch = 0.94;
  window.speechSynthesis.speak(speech);
}

export function ExplorationExperience() {
  const [stage, setStage] = useState<FlowStage>("intro");
  const [route, setRoute] = useState<ExplorationRoute>(initialRoute);
  const [activeCueIndex, setActiveCueIndex] = useState(0);
  const [points, setPoints] = useState<JourneyPoint[]>(previewJourney);
  const [artifacts, setArtifacts] = useState<JourneyArtifact[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMinutes, setElapsedMinutes] = useState(9);
  const watchIdRef = useRef<number | null>(null);

  const activeCue = route.cues[activeCueIndex] ?? route.cues[0];
  const distance = useMemo(() => journeyDistance(points), [points]);
  const visibleArtifactCount = Math.max(
    stageArtifacts[stage],
    Math.min(4, artifacts.length),
  );
  const currentStageNumber = stageOrder.indexOf(stage) + 1;

  useEffect(() => {
    if (!startedAt || stage === "intro" || stage === "collected") return;
    const updateTime = () =>
      setElapsedMinutes(
        Math.max(1, Math.round((Date.now() - startedAt) / 60_000)),
      );
    updateTime();
    const timer = window.setInterval(updateTime, 30_000);
    return () => window.clearInterval(timer);
  }, [stage, startedAt]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  const deliverCue = useCallback(
    (cue: ExplorationCue) => {
      playAttentionCue();
      speak(`${cue.instruction} ${cue.permission}`, voiceEnabled);
    },
    [voiceEnabled],
  );

  useAgentContext({
    description:
      "The current Drift walking flow, including the visible stage, active spoken cue, approximate distance, and collected artifact count.",
    value: {
      stage,
      route,
      activeCue,
      distanceMeters: Math.round(distance),
      artifactCount: artifacts.length,
      voiceEnabled,
    },
  });

  useComponent({
    name: "show_exploration_cue",
    description:
      "Show a generated wayfinding cue using the Drift sandpaper material.",
    parameters: explorationCueSchema,
    render: GeneratedCueCard,
  });

  useFrontendTool(
    {
      name: "replace_exploration_route",
      description: "Replace the upcoming exploration cues.",
      parameters: explorationRouteSchema,
      handler: async (nextRoute) => {
        setRoute(nextRoute);
        setActiveCueIndex(0);
        return `The route is now “${nextRoute.title}”.`;
      },
    },
    [],
  );

  useFrontendTool(
    {
      name: "set_active_exploration_cue",
      description: "Speak and display a new cue for the walker now.",
      parameters: explorationCueSchema,
      handler: async (cue) => {
        setRoute((current) => ({
          ...current,
          cues: [cue, ...current.cues.filter((item) => item.id !== cue.id)],
        }));
        setActiveCueIndex(0);
        setStage("cue");
        deliverCue(cue);
        return `The active cue is now: ${cue.instruction}`;
      },
    },
    [deliverCue],
  );

  useConfigureSuggestions(
    {
      available: "always",
      suggestions: [
        {
          title: "Whisper a new cue",
          message: "Give me one short sensory cue for where I am now.",
        },
        {
          title: "Take a detour",
          message: "Give me a safe, reversible detour that favors discovery.",
        },
      ],
    },
    [],
  );

  const startTracking = () => {
    setStartedAt(Date.now());
    setElapsedMinutes(1);
    setPoints([]);
    setArtifacts([]);
    setStage("pocket");
    playAttentionCue();
    speak(
      "You can put your phone away. We will speak when the route needs you.",
      voiceEnabled,
    );

    if (!navigator.geolocation) {
      setPoints(previewJourney);
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        const nextPoint: JourneyPoint = {
          lat: coords.latitude,
          lng: coords.longitude,
          recordedAt: timestamp,
        };
        setPoints((current) => {
          const previous = current.at(-1);
          if (previous && distanceBetween(previous, nextPoint) < 4) return current;
          return [...current, nextPoint];
        });
      },
      () => setPoints(previewJourney),
      { enableHighAccuracy: true, maximumAge: 4_000, timeout: 14_000 },
    );
  };

  const beginCue = () => {
    setStage("cue");
    deliverCue(activeCue);
  };

  const collectArtifact = (imageUrl?: string) => {
    setArtifacts((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        capturedAt: Date.now(),
        imageUrl,
        note: imageUrl ? "Something that stopped the route" : "A block in the path",
        location: points.at(-1),
      },
    ]);
    setCameraOpen(false);
    setStage("detour");
    playAttentionCue();
    speak(
      "Happy hour starts in thirty minutes. Would you be down for their sangria?",
      voiceEnabled,
    );
  };

  const skipDetour = () => {
    const nextIndex = (activeCueIndex + 1) % route.cues.length;
    setActiveCueIndex(nextIndex);
    setStage("cue");
    deliverCue(route.cues[nextIndex]);
  };

  const chooseDetour = () => {
    setStage("time-check");
    playAttentionCue();
    speak(
      "Happy hour starts in thirty minutes. Keep wandering. Continue when you are ready.",
      voiceEnabled,
    );
  };

  const finishJourney = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    window.speechSynthesis?.cancel();
    setStage("collected");
  };

  const resetJourney = () => {
    setStage("intro");
    setPoints(previewJourney);
    setArtifacts([]);
    setStartedAt(null);
    setElapsedMinutes(9);
    setActiveCueIndex(0);
  };

  return (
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
            className={`flow-content flow-stage-${stage}`}
            isScrollable={false}
            padding={0}
            role="main"
            label="Drift exploration"
          >
            {stage === "time-check" ? (
              <TimeCheckContent
                voiceEnabled={voiceEnabled}
                onToggleVoice={() => setVoiceEnabled((enabled) => !enabled)}
              />
            ) : (
              <RouteContent
                stage={stage}
                routeTitle={route.title}
                cue={activeCue}
                stageNumber={currentStageNumber}
                progress={stageProgress[stage]}
                artifactCount={visibleArtifactCount}
                distance={distance}
                elapsedMinutes={elapsedMinutes}
                voiceEnabled={voiceEnabled}
                onToggleVoice={() => setVoiceEnabled((enabled) => !enabled)}
              />
            )}
          </LayoutContent>
        }
        footer={
          <FlowFooter
            stage={stage}
            onStart={startTracking}
            onPocketContinue={beginCue}
            onCollect={() => setCameraOpen(true)}
            onReachBlock={() => collectArtifact()}
            onAcceptDetour={chooseDetour}
            onSkipDetour={skipDetour}
            onRetour={skipDetour}
            onDestination={finishJourney}
            onReset={resetJourney}
            onSave={() =>
              void downloadJourneyKeepsake({
                title: route.title,
                points,
                artifacts,
                durationMinutes: elapsedMinutes,
              })
            }
          />
        }
      />

      {cameraOpen && (
        <CameraOverlay
          onCapture={collectArtifact}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </AppShell>
  );
}

type RouteContentProps = {
  stage: Exclude<FlowStage, "time-check">;
  routeTitle: string;
  cue: ExplorationCue;
  stageNumber: number;
  progress: number;
  artifactCount: number;
  distance: number;
  elapsedMinutes: number;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
};

function RouteContent({
  stage,
  routeTitle,
  cue,
  stageNumber,
  progress,
  artifactCount,
  distance,
  elapsedMinutes,
  voiceEnabled,
  onToggleVoice,
}: RouteContentProps) {
  const copy: Record<
    RouteContentProps["stage"],
    { title: string; supporting: string }
  > = {
    intro: {
      title: "Let the route arrive slowly.",
      supporting: "No destination required. Your map appears where you walk.",
    },
    pocket: {
      title: "You can put your phone away.",
      supporting: "We’ll speak and tap when the route needs you.",
    },
    cue: {
      title: cue.instruction,
      supporting: cue.permission,
    },
    detour: {
      title: "Happy hour starts in 30 minutes.",
      supporting: "Would you be down for their sangria?",
    },
    collected: {
      title: "This is what you found.",
      supporting: `${Math.round(distance)} meters · ${elapsedMinutes} minutes · ${artifactCount} things`,
    },
  };

  return (
    <VStack className="route-stage" height="100%" gap={0}>
      <HStack
        className="flow-meta"
        as="header"
        paddingInline={5}
        paddingBlock={4}
        gap={1}
        hAlign="between"
        vAlign="center"
      >
        <Text type="code" color="secondary">
          DRIFT / {String(stageNumber).padStart(2, "0")} OF 06
        </Text>
        <Button
          className="voice-toggle"
          label={voiceEnabled ? "voice on" : "voice off"}
          variant="ghost"
          size="sm"
          onClick={onToggleVoice}
        />
      </HStack>

      <StackItem className="route-visual" size="fill">
        <JourneyRouteCanvas
          progress={progress}
          artifactCount={artifactCount}
          isListening={stage === "cue"}
        />
      </StackItem>

      <VStack
        className={`stage-copy stage-copy-${stage}`}
        as="section"
        paddingInline={5}
        paddingBlock={3}
        gap={1}
      >
        <Text type="code" color="secondary">
          {stage === "intro" ? routeTitle : stageLabel(stage)}
        </Text>
        <Heading level={1} type="display-3" textWrap="balance">
          {copy[stage].title}
        </Heading>
        <Text type="supporting" color="secondary" textWrap="pretty">
          {copy[stage].supporting}
        </Text>
      </VStack>
    </VStack>
  );
}

function TimeCheckContent({
  voiceEnabled,
  onToggleVoice,
}: {
  voiceEnabled: boolean;
  onToggleVoice: () => void;
}) {
  return (
    <VStack
      className="time-check"
      height="100%"
      padding={5}
      hAlign="center"
      vAlign="between"
      gap={4}
    >
      <Button
        className="voice-toggle"
        label={voiceEnabled ? "voice on" : "voice off"}
        variant="ghost"
        size="sm"
        onClick={onToggleVoice}
      />
      <VStack as="section" maxWidth="100%" hAlign="center" gap={3}>
        <Text type="code" color="secondary">
          A SMALL INTERRUPTION
        </Text>
        <Heading level={1} type="display-2" justify="center" textWrap="balance">
          Happy hour starts in 30 minutes.
        </Heading>
        <Text
          type="body"
          color="secondary"
          justify="center"
          textWrap="balance"
        >
          Keep wandering. Continue when you’re ready.
        </Text>
      </VStack>
      <Text type="supporting" color="secondary">
        The route is still listening.
      </Text>
    </VStack>
  );
}

function FlowFooter({
  stage,
  onStart,
  onPocketContinue,
  onCollect,
  onReachBlock,
  onAcceptDetour,
  onSkipDetour,
  onRetour,
  onDestination,
  onReset,
  onSave,
}: {
  stage: FlowStage;
  onStart: () => void;
  onPocketContinue: () => void;
  onCollect: () => void;
  onReachBlock: () => void;
  onAcceptDetour: () => void;
  onSkipDetour: () => void;
  onRetour: () => void;
  onDestination: () => void;
  onReset: () => void;
  onSave: () => void;
}) {
  return (
    <LayoutFooter
      className={`flow-footer flow-footer-${stage}`}
      padding={3}
      label="Journey actions"
    >
      {stage === "intro" && (
        <Button
          label="start walking"
          variant="primary"
          size="lg"
          width="100%"
          onClick={onStart}
        />
      )}
      {stage === "pocket" && (
        <Button
          label="continue with phone away"
          variant="secondary"
          size="lg"
          width="100%"
          onClick={onPocketContinue}
        />
      )}
      {stage === "cue" && (
        <VStack gap={2}>
          <Button
            label="I reached a block"
            variant="primary"
            size="lg"
            width="100%"
            onClick={onReachBlock}
          />
          <Button
            label="collect what stopped me"
            variant="ghost"
            size="md"
            width="100%"
            onClick={onCollect}
          />
        </VStack>
      )}
      {stage === "detour" && (
        <ButtonGroup label="Choose the detour" size="lg">
          <Button
            label="Yes, detour"
            variant="primary"
            width="100%"
            onClick={onAcceptDetour}
          />
          <Button
            label="No, keep walking"
            variant="secondary"
            width="100%"
            onClick={onSkipDetour}
          />
        </ButtonGroup>
      )}
      {stage === "time-check" && (
        <ButtonGroup label="Choose what happens next" size="lg">
          <Button
            label="Re-tour"
            variant="secondary"
            width="100%"
            onClick={onRetour}
          />
          <Button
            label="Take me there"
            variant="primary"
            width="100%"
            onClick={onDestination}
          />
        </ButtonGroup>
      )}
      {stage === "collected" && (
        <VStack gap={2}>
          <Button
            label="save this route drawing"
            variant="primary"
            size="lg"
            width="100%"
            onClick={onSave}
          />
          <Button
            label="walk again"
            variant="ghost"
            size="md"
            width="100%"
            onClick={onReset}
          />
        </VStack>
      )}
    </LayoutFooter>
  );
}

function stageLabel(stage: RouteContentProps["stage"]) {
  const labels: Record<RouteContentProps["stage"], string> = {
    intro: "READY WHEN YOU ARE",
    pocket: "POCKET MODE",
    cue: "LISTEN FOR THE TAP",
    detour: "A POSSIBLE DETOUR",
    collected: "JOURNEY COLLECTED",
  };
  return labels[stage];
}
