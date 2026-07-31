"use client";

import {
  useAgentContext,
  useComponent,
  useConfigureSuggestions,
  useFrontendTool,
} from "@copilotkit/react-core/v2";
import {
  type ConnectOptions,
  useVoice,
} from "@humeai/voice-react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { ButtonGroup } from "@astryxdesign/core/ButtonGroup";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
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
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CameraOverlay } from "./CameraOverlay";
import { FullMapDialog } from "./FullMapDialog";
import { GeneratedCollectible } from "./GeneratedCollectible";
import { JourneyRouteCanvas } from "./JourneyRouteCanvas";
import {
  JourneyOnboarding,
  type JourneyOnboardingStage,
} from "./JourneyOnboarding";
import {
  distanceBetween,
  explorationCueSchema,
  explorationRouteSchema,
  initialRoute,
  journeyDistance,
  previewJourney,
  routeForDuration,
  type ExplorationCue,
  type ExplorationRoute,
  type JourneyArtifact,
  type JourneyPoint,
} from "../lib/exploration";
import { reverseGeocodeArea } from "../lib/google-maps-client";
import { downloadJourneyKeepsake } from "../lib/keepsake";

type FlowStage =
  | "intro"
  | "pocket"
  | "cue"
  | "collectible"
  | "detour"
  | "time-check"
  | "collected";

const stageOrder: FlowStage[] = [
  "intro",
  "pocket",
  "cue",
  "collectible",
  "detour",
  "time-check",
  "collected",
];

const stageProgress: Record<FlowStage, number> = {
  intro: 0.68,
  pocket: 0.72,
  cue: 0.82,
  collectible: 0.86,
  detour: 0.88,
  "time-check": 0.94,
  collected: 1,
};

const stageArtifacts: Record<FlowStage, number> = {
  intro: 0,
  pocket: 0,
  cue: 1,
  collectible: 1,
  detour: 2,
  "time-check": 3,
  collected: 4,
};

type HumeTokenPayload = {
  accessToken: string;
  configId: string | null;
};

type CollectiblePayload = {
  imageUrl: string;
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

function createLocalCollectible(cue: ExplorationCue) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 768;
  const context = canvas.getContext("2d");
  if (!context) return undefined;

  const tokens = getComputedStyle(document.documentElement);
  const paper =
    tokens.getPropertyValue("--color-background-surface").trim() || "Canvas";
  const ink =
    tokens.getPropertyValue("--color-text-primary").trim() || "CanvasText";
  const accent =
    tokens.getPropertyValue("--color-background-orange").trim() || ink;
  let seed = Array.from(cue.id).reduce(
    (value, character) => value + character.charCodeAt(0),
    19,
  );
  const random = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    seed ^= seed + Math.imul(seed ^ (seed >>> 7), 61 | seed);
    return ((seed ^ (seed >>> 14)) >>> 0) / 4_294_967_296;
  };

  context.fillStyle = paper;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.lineCap = "round";
  context.lineJoin = "round";

  for (let wash = 0; wash < 7; wash += 1) {
    context.beginPath();
    context.fillStyle = accent;
    context.globalAlpha = 0.035 + random() * 0.055;
    context.ellipse(
      120 + random() * 528,
      120 + random() * 528,
      70 + random() * 180,
      48 + random() * 150,
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    context.fill();
  }

  context.strokeStyle = ink;
  context.globalAlpha = 0.78;
  for (let stroke = 0; stroke < 4; stroke += 1) {
    context.beginPath();
    context.lineWidth = 2 + random() * 3;
    const startX = 90 + random() * 160;
    const startY = 80 + random() * 600;
    context.moveTo(startX, startY);
    context.bezierCurveTo(
      220 + random() * 160,
      80 + random() * 600,
      380 + random() * 180,
      80 + random() * 600,
      570 + random() * 110,
      80 + random() * 600,
    );
    context.stroke();
  }

  context.fillStyle = ink;
  for (let mark = 0; mark < 18; mark += 1) {
    context.globalAlpha = 0.08 + random() * 0.18;
    context.beginPath();
    context.arc(
      80 + random() * 608,
      80 + random() * 608,
      1 + random() * 5,
      0,
      Math.PI * 2,
    );
    context.fill();
  }

  context.globalAlpha = 1;
  return canvas.toDataURL("image/jpeg", 0.88);
}

export function ExplorationExperience() {
  const {
    connect: connectHumeSocket,
    disconnect: disconnectHume,
    error: humeError,
    isAudioMuted,
    isPlaying: isHumeSpeaking,
    sendAssistantInput,
    setVolume: setHumeVolume,
    status: humeStatus,
    unmuteAudio,
  } = useVoice();
  const [onboardingStage, setOnboardingStage] =
    useState<JourneyOnboardingStage | "done">("destination");
  const [destination, setDestination] = useState("");
  const [duration, setDuration] = useState("10-30");
  const [stage, setStage] = useState<FlowStage>("intro");
  const [route, setRoute] = useState<ExplorationRoute>(initialRoute);
  const [activeCueIndex, setActiveCueIndex] = useState(0);
  const [points, setPoints] = useState<JourneyPoint[]>(previewJourney);
  const [artifacts, setArtifacts] = useState<JourneyArtifact[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMinutes, setElapsedMinutes] = useState(9);
  const [humeConnectionError, setHumeConnectionError] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [areaLabel, setAreaLabel] = useState<string | null>(null);
  const [isGeneratingCue, setIsGeneratingCue] = useState(false);
  const [isGeneratingCollectible, setIsGeneratingCollectible] = useState(false);
  const [collectibleError, setCollectibleError] = useState<string | null>(null);
  const [pendingCue, setPendingCue] = useState<ExplorationCue | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const pointsRef = useRef(points);
  const disconnectHumeRef = useRef(disconnectHume);
  const humeAuthPromiseRef = useRef<Promise<HumeTokenPayload> | null>(null);
  const pendingSpeechRef = useRef<string | null>(null);
  const areaResolutionStartedRef = useRef(false);

  const activeCue = route.cues[activeCueIndex] ?? route.cues[0];
  const latestArtifact = artifacts.at(-1);
  const distance = useMemo(() => journeyDistance(points), [points]);
  const visibleArtifactCount = Math.max(
    stageArtifacts[stage],
    Math.min(4, artifacts.length),
  );
  const currentStageNumber = stageOrder.indexOf(stage) + 1;
  const voiceLabel = !voiceEnabled
    ? "voice off"
    : humeStatus.value === "connecting"
      ? "hume connecting"
      : humeStatus.value === "connected"
        ? isHumeSpeaking
          ? "hume speaking"
          : "hume listening"
        : humeConnectionError || humeStatus.value === "error"
          ? "voice fallback"
          : "voice on";

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  useEffect(() => {
    disconnectHumeRef.current = disconnectHume;
  }, [disconnectHume]);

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
    if (onboardingStage !== "starting") return;
    const timer = window.setTimeout(() => setOnboardingStage("done"), 1_100);
    return () => window.clearTimeout(timer);
  }, [onboardingStage]);

  const loadHumeAuth = useCallback(() => {
    if (!humeAuthPromiseRef.current) {
      const request = fetch("/api/hume/token", {
        cache: "no-store",
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("Hume token request failed");
          return (await response.json()) as HumeTokenPayload;
        })
        .catch((error) => {
          humeAuthPromiseRef.current = null;
          throw error;
        });
      humeAuthPromiseRef.current = request;
    }
    return humeAuthPromiseRef.current;
  }, []);

  useEffect(() => {
    void loadHumeAuth().catch(() => undefined);
  }, [loadHumeAuth]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      window.speechSynthesis?.cancel();
      void disconnectHumeRef.current();
    };
  }, []);

  const connectHume = useCallback(async () => {
    if (humeStatus.value === "connected") return true;
    if (humeStatus.value === "connecting") return true;

    try {
      const data = await loadHumeAuth();
      const options: ConnectOptions = {
        auth: {
          type: "accessToken",
          value: data.accessToken,
        },
        sessionSettings: {
          type: "session_settings",
          systemPrompt: `You are Drift, a calm voice guide for exploratory
walking. Speak in short, warm phrases. Favor sensory attention, reversible
detours, and curiosity over efficient navigation. Never encourage trespassing,
unsafe crossings, pursuing people or vehicles, or looking at the screen while
moving. The walker may skip any instruction.`,
        },
        audioConstraints: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      };

      if (data.configId) options.configId = data.configId;
      await connectHumeSocket(options);
      setHumeConnectionError(false);
      return true;
    } catch {
      setHumeConnectionError(true);
      return false;
    }
  }, [connectHumeSocket, humeStatus.value, loadHumeAuth]);

  useEffect(() => {
    if (humeStatus.value !== "connected") return;

    setHumeVolume(1);
    if (isAudioMuted) unmuteAudio();

    const pendingSpeech = pendingSpeechRef.current;
    if (!pendingSpeech) return;
    pendingSpeechRef.current = null;
    sendAssistantInput(pendingSpeech);
  }, [
    humeStatus.value,
    isAudioMuted,
    sendAssistantInput,
    setHumeVolume,
    unmuteAudio,
  ]);

  useEffect(() => {
    if (!humeError || !voiceEnabled) return;

    const pendingSpeech = pendingSpeechRef.current;
    if (!pendingSpeech) return;
    pendingSpeechRef.current = null;
    speak(pendingSpeech, true);
  }, [humeError, voiceEnabled]);

  const guideSpeak = useCallback(
    async (message: string) => {
      if (!voiceEnabled) return;

      if (humeStatus.value === "connected") {
        setHumeVolume(1);
        if (isAudioMuted) unmuteAudio();
        sendAssistantInput(message);
        return;
      }

      pendingSpeechRef.current = message;
      const connectionStarted = await connectHume();
      if (!connectionStarted) {
        pendingSpeechRef.current = null;
        speak(message, true);
      }
    },
    [
      connectHume,
      humeStatus.value,
      isAudioMuted,
      sendAssistantInput,
      setHumeVolume,
      unmuteAudio,
      voiceEnabled,
    ],
  );

  const toggleVoice = useCallback(() => {
    if (voiceEnabled) {
      pendingSpeechRef.current = null;
      setVoiceEnabled(false);
      window.speechSynthesis?.cancel();
      void disconnectHume();
      return;
    }

    setVoiceEnabled(true);
    setHumeConnectionError(false);
    void connectHume();
  }, [connectHume, disconnectHume, voiceEnabled]);

  const deliverCue = useCallback(
    (cue: ExplorationCue) => {
      playAttentionCue();
      void guideSpeak(`${cue.instruction} ${cue.permission}`);
    },
    [guideSpeak],
  );

  const resolveAreaLabel = useCallback(
    async (point: JourneyPoint) => {
      if (areaLabel) return areaLabel;
      if (areaResolutionStartedRef.current) return null;

      areaResolutionStartedRef.current = true;
      try {
        const nextAreaLabel = await reverseGeocodeArea(point);
        if (nextAreaLabel) setAreaLabel(nextAreaLabel);
        return nextAreaLabel;
      } catch {
        areaResolutionStartedRef.current = false;
        return null;
      }
    },
    [areaLabel],
  );

  const requestGeneratedCue = useCallback(
    async (
      reason: "journey_start" | "block_reached" | "detour_skipped",
    ) => {
      setIsGeneratingCue(true);
      const currentPoints = pointsRef.current;
      const currentLocation = currentPoints.at(-1) ?? null;

      try {
        const resolvedArea =
          areaLabel ??
          (currentLocation
            ? await resolveAreaLabel(currentLocation)
            : null);
        const response = await fetch("/api/exploration/cue", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            destination,
            duration,
            reason,
            area: resolvedArea,
            location: currentLocation
              ? {
                  lat: Number(currentLocation.lat.toFixed(5)),
                  lng: Number(currentLocation.lng.toFixed(5)),
                  accuracyMeters: currentLocation.accuracyMeters ?? null,
                }
              : null,
            recentPath: currentPoints.slice(-8).map((point) => ({
              lat: Number(point.lat.toFixed(5)),
              lng: Number(point.lng.toFixed(5)),
            })),
            previousCues: route.cues.map((cue) => cue.instruction),
          }),
        });
        if (!response.ok) return null;

        const payload = (await response.json()) as { cue?: unknown };
        const parsedCue = explorationCueSchema.safeParse(payload.cue);
        return parsedCue.success ? parsedCue.data : null;
      } catch {
        return null;
      } finally {
        setIsGeneratingCue(false);
      }
    },
    [
      areaLabel,
      destination,
      duration,
      resolveAreaLabel,
      route.cues,
    ],
  );

  const activateCue = useCallback(
    (cue: ExplorationCue) => {
      setRoute((current) => ({
        ...current,
        cues: [cue, ...current.cues.filter((item) => item.id !== cue.id)],
      }));
      setActiveCueIndex(0);
      setStage("cue");
      deliverCue(cue);
    },
    [deliverCue],
  );

  useAgentContext({
    description:
      "The current Drift walking flow, including the visible stage, active spoken cue, approximate distance, and collected image count.",
    value: {
      stage,
      route,
      activeCue,
      distanceMeters: Math.round(distance),
      artifactCount: artifacts.length,
      voiceEnabled,
      humeVoiceState: voiceLabel,
      destination,
      duration,
      approximateArea: areaLabel,
    },
  });

  useComponent({
    name: "show_exploration_collectible",
    description:
      "Reveal a hand-drawn visual collectible for a completed wayfinding cue.",
    parameters: explorationCueSchema,
    render: GeneratedCollectible,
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
    setAreaLabel(null);
    setPendingCue(null);
    setCollectibleError(null);
    setIsGeneratingCollectible(false);
    areaResolutionStartedRef.current = false;
    setStage("pocket");
    playAttentionCue();
    void guideSpeak(
      "You can put your phone away. We will speak when the route needs you.",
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
          accuracyMeters: coords.accuracy,
        };
        if (!areaResolutionStartedRef.current) {
          void resolveAreaLabel(nextPoint);
        }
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

  const beginCue = async () => {
    const generatedCue = await requestGeneratedCue("journey_start");
    activateCue(generatedCue ?? activeCue);
  };

  const collectArtifact = async (referenceImage?: string) => {
    if (isGeneratingCollectible) return;

    const artifactId = crypto.randomUUID();
    const cueForCollectible = activeCue;
    const location = points.at(-1);

    setArtifacts((current) => [
      ...current,
      {
        id: artifactId,
        capturedAt: Date.now(),
        note: "A generated memory from the block in the path",
        location,
      },
    ]);
    setCameraOpen(false);
    setStage("collectible");
    setIsGeneratingCollectible(true);
    setCollectibleError(null);
    playAttentionCue();
    void guideSpeak(
      "You reached a block. Something from this part of the walk is taking shape.",
    );
    setPendingCue(null);
    void requestGeneratedCue("block_reached").then((nextCue) => {
      if (nextCue) setPendingCue(nextCue);
    });

    try {
      const response = await fetch("/api/exploration/collectible", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          destination,
          area: areaLabel,
          cue: cueForCollectible,
          referenceImage,
        }),
      });
      if (!response.ok) {
        throw new Error("Collectible generation failed");
      }

      const payload = (await response.json()) as Partial<CollectiblePayload>;
      if (!payload.imageUrl?.startsWith("data:image/")) {
        throw new Error("Collectible image was missing");
      }

      setArtifacts((current) =>
        current.map((artifact) =>
          artifact.id === artifactId
            ? { ...artifact, imageUrl: payload.imageUrl }
            : artifact,
        ),
      );
      playAttentionCue();
      void guideSpeak("It shimmered into your collection.");
    } catch {
      const localImage = createLocalCollectible(cueForCollectible);
      setArtifacts((current) =>
        current.map((artifact) =>
          artifact.id === artifactId
            ? {
                ...artifact,
                imageUrl: localImage,
                note: "A locally drawn memory from the block in the path",
              }
            : artifact,
        ),
      );
      setCollectibleError(
        localImage
          ? null
          : "This memory did not finish drawing. You can still keep walking.",
      );
      if (localImage) {
        playAttentionCue();
        void guideSpeak("A local sketch shimmered into your collection.");
      }
    } finally {
      setIsGeneratingCollectible(false);
    }
  };

  const continueFromCollectible = () => {
    setStage("detour");
    playAttentionCue();
    void guideSpeak(
      "Happy hour starts in thirty minutes. Would you be down for their sangria?",
    );
  };

  const skipDetour = async () => {
    const generatedCue =
      pendingCue ?? (await requestGeneratedCue("detour_skipped"));
    setPendingCue(null);
    if (generatedCue) {
      activateCue(generatedCue);
      return;
    }

    const nextIndex = (activeCueIndex + 1) % route.cues.length;
    setActiveCueIndex(nextIndex);
    setStage("cue");
    deliverCue(route.cues[nextIndex]);
  };

  const chooseDetour = () => {
    setStage("time-check");
    playAttentionCue();
    void guideSpeak(
      "Happy hour starts in thirty minutes. Keep wandering. Continue when you are ready.",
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
    setOnboardingStage("destination");
    setDestination("");
    setDuration("10-30");
    setStage("intro");
    setPoints(previewJourney);
    setArtifacts([]);
    setStartedAt(null);
    setElapsedMinutes(9);
    setActiveCueIndex(0);
    setAreaLabel(null);
    setPendingCue(null);
    setMapOpen(false);
    setCollectibleError(null);
    setIsGeneratingCollectible(false);
    areaResolutionStartedRef.current = false;
  };

  return (
    <AppShell
      className="flow-shell"
      contentPadding={0}
      height="fill"
      mobileNav={false}
      variant="surface"
    >
      {onboardingStage !== "done" ? (
        <JourneyOnboarding
          stage={onboardingStage}
          destination={destination}
          duration={duration}
          onDestinationChange={setDestination}
          onDestinationSubmit={() => {
            if (destination.trim()) setOnboardingStage("duration");
          }}
          onDurationChange={(value) => {
            setDuration(value);
            setRoute(routeForDuration(value));
            setActiveCueIndex(0);
            setOnboardingStage("starting");
          }}
        />
      ) : (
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
                  voiceLabel={voiceLabel}
                  onToggleVoice={toggleVoice}
                  onOpenMap={() => setMapOpen(true)}
                />
              ) : (
                <RouteContent
                  stage={stage}
                  routeTitle={route.title}
                  cue={activeCue}
                  cueIndex={activeCueIndex}
                  stageNumber={currentStageNumber}
                  progress={stageProgress[stage]}
                  artifactCount={visibleArtifactCount}
                  distance={distance}
                  elapsedMinutes={elapsedMinutes}
                  latestArtifact={latestArtifact}
                  isGeneratingCollectible={isGeneratingCollectible}
                  collectibleError={collectibleError}
                  voiceLabel={voiceLabel}
                  onToggleVoice={toggleVoice}
                  onOpenMap={() => setMapOpen(true)}
                  onReachBlock={() => void collectArtifact()}
                  onCollect={() => setCameraOpen(true)}
                />
              )}
            </LayoutContent>
          }
          footer={stage === "cue" ? undefined : (
            <FlowFooter
              stage={stage}
              onStart={startTracking}
              onPocketContinue={beginCue}
              onCollect={() => setCameraOpen(true)}
              onReachBlock={() => void collectArtifact()}
              onCollectibleContinue={continueFromCollectible}
              onAcceptDetour={chooseDetour}
              onSkipDetour={skipDetour}
              onRetour={skipDetour}
              onDestination={finishJourney}
              onReset={resetJourney}
              isGeneratingCue={isGeneratingCue}
              isGeneratingCollectible={isGeneratingCollectible}
              onSave={() =>
                void downloadJourneyKeepsake({
                  title: route.title,
                  points,
                  artifacts,
                  durationMinutes: elapsedMinutes,
                })
              }
            />
          )}
        />
      )}

      {onboardingStage === "done" && cameraOpen && (
        <CameraOverlay
          onCapture={(imageUrl) => void collectArtifact(imageUrl)}
          onClose={() => setCameraOpen(false)}
        />
      )}

      <FullMapDialog
        isOpen={mapOpen}
        onOpenChange={setMapOpen}
        points={points}
        artifacts={artifacts}
        areaLabel={areaLabel}
        isLive={startedAt !== null && stage !== "collected"}
      />
    </AppShell>
  );
}

type RouteContentProps = {
  stage: Exclude<FlowStage, "time-check">;
  routeTitle: string;
  cue: ExplorationCue;
  cueIndex: number;
  stageNumber: number;
  progress: number;
  artifactCount: number;
  distance: number;
  elapsedMinutes: number;
  latestArtifact?: JourneyArtifact;
  isGeneratingCollectible: boolean;
  collectibleError: string | null;
  voiceLabel: string;
  onToggleVoice: () => void;
  onOpenMap: () => void;
  onReachBlock: () => void;
  onCollect: () => void;
};

function RouteContent({
  stage,
  routeTitle,
  cue,
  cueIndex,
  stageNumber,
  progress,
  artifactCount,
  distance,
  elapsedMinutes,
  latestArtifact,
  isGeneratingCollectible,
  collectibleError,
  voiceLabel,
  onToggleVoice,
  onOpenMap,
  onReachBlock,
  onCollect,
}: RouteContentProps) {
  if (stage === "cue") {
    return (
      <FigmaRouteCueScene
        cue={cue}
        cueIndex={cueIndex}
        voiceLabel={voiceLabel}
        onToggleVoice={onToggleVoice}
        onOpenMap={onOpenMap}
        onComplete={onReachBlock}
        onCollect={onCollect}
      />
    );
  }

  if (stage === "collectible") {
    return (
      <GeneratedCollectibleArrival
        cue={cue}
        imageUrl={latestArtifact?.imageUrl}
        isLoading={isGeneratingCollectible}
        errorMessage={collectibleError}
        voiceLabel={voiceLabel}
        onToggleVoice={onToggleVoice}
        onOpenMap={onOpenMap}
      />
    );
  }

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
    collectible: {
      title: "A memory gathered here.",
      supporting: "It belongs to this walk, not the fastest route.",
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
          DRIFT / {String(stageNumber).padStart(2, "0")} OF 07
        </Text>
        <HStack gap={1} vAlign="center">
          <Button
            className="map-toggle"
            label="full map"
            variant="ghost"
            size="sm"
            onClick={onOpenMap}
          />
          <Button
            className="voice-toggle"
            label={voiceLabel}
            variant="ghost"
            size="sm"
            onClick={onToggleVoice}
          />
        </HStack>
      </HStack>

      <StackItem className="route-visual" size="fill">
        <JourneyRouteCanvas
          progress={progress}
          artifactCount={artifactCount}
          isListening={false}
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

function GeneratedCollectibleArrival({
  cue,
  imageUrl,
  isLoading,
  errorMessage,
  voiceLabel,
  onToggleVoice,
  onOpenMap,
}: {
  cue: ExplorationCue;
  imageUrl?: string;
  isLoading: boolean;
  errorMessage: string | null;
  voiceLabel: string;
  onToggleVoice: () => void;
  onOpenMap: () => void;
}) {
  return (
    <VStack
      className="generated-collectible-arrival"
      height="100%"
      padding={4}
      gap={4}
    >
      <HStack as="header" hAlign="between" vAlign="center" gap={3}>
        <Text type="code">BLOCK FOUND / IMAGE COLLECTED</Text>
        <HStack gap={1} vAlign="center">
          <Button
            className="map-toggle"
            label="full map"
            variant="ghost"
            size="sm"
            onClick={onOpenMap}
          />
          <Button
            className="collectible-voice-control"
            label={voiceLabel}
            variant="ghost"
            size="sm"
            onClick={onToggleVoice}
          />
        </HStack>
      </HStack>

      <VStack
        className="generated-collectible-wrap"
        height="fill"
        hAlign="center"
        vAlign="center"
        gap={3}
      >
        <Text type="code" color="secondary">
          {isLoading ? "MATERIALIZING FROM THIS PART OF THE WALK" : "KEPT FROM THIS PART OF THE WALK"}
        </Text>
        <GeneratedCollectible
          {...cue}
          imageUrl={imageUrl}
          isLoading={isLoading}
          errorMessage={errorMessage}
        />
      </VStack>

      <Text
        className="generated-collectible-instruction"
        type="supporting"
        color="secondary"
        justify="center"
        textWrap="balance"
      >
        {imageUrl
          ? "The shimmer settles into a hand-drawn memory you can keep with the route."
          : "Stay here for a moment while the walk becomes an image."}
      </Text>
    </VStack>
  );
}

function FigmaRouteCueScene({
  cue,
  cueIndex,
  voiceLabel,
  onToggleVoice,
  onOpenMap,
  onComplete,
  onCollect,
}: {
  cue: ExplorationCue;
  cueIndex: number;
  voiceLabel: string;
  onToggleVoice: () => void;
  onOpenMap: () => void;
  onComplete: () => void;
  onCollect: () => void;
}) {
  const isNeighborhood =
    cue.id === "new-neighborhood" ||
    (cue.id !== "toward-sunlight" && cueIndex % 2 === 1);
  const routeAsset = isNeighborhood
    ? "/figma/route-neighborhood.svg"
    : "/figma/route-sun.svg";
  const markerAsset = isNeighborhood
    ? "/figma/route-neighborhood-marker.svg"
    : "/figma/route-sun-marker.svg";

  return (
    <VStack
      className={`figma-route-scene ${
        isNeighborhood
          ? "figma-route-scene-neighborhood"
          : "figma-route-scene-sun"
      }`}
      height="100%"
      gap={0}
    >
      <Text className="figma-route-label" type="code">
        ROUTE 01
      </Text>
      <HStack className="route-overlay-controls" gap={1} vAlign="center">
        <Button
          className="map-toggle"
          label="full map"
          variant="ghost"
          size="sm"
          onClick={onOpenMap}
        />
        <Button
          className="hume-voice-control"
          label={voiceLabel}
          variant="ghost"
          size="sm"
          onClick={onToggleVoice}
        />
      </HStack>

      <Image
        className="figma-route-line"
        src={routeAsset}
        alt=""
        width={177}
        height={544}
        priority
      />

      {isNeighborhood && (
        <>
          <Image
            className="figma-route-artifact figma-route-artifact-one"
            src="/figma/neighborhood-artifact-one.svg"
            alt=""
            width={46}
            height={52}
          />
          <Image
            className="figma-route-artifact figma-route-artifact-two"
            src="/figma/neighborhood-artifact-two.svg"
            alt=""
            width={46}
            height={52}
          />
        </>
      )}

      <Button
        className="figma-route-marker"
        label="Collect this place"
        variant="ghost"
        onClick={onCollect}
      >
        <Image src={markerAsset} alt="" width={22} height={25} />
      </Button>

      <ClickableCard
        className="figma-route-cue"
        label={`Complete cue: ${cue.instruction}`}
        onClick={onComplete}
        padding={4}
        variant="default"
        elevation="none"
      >
        <Heading level={1} type="display-3" justify="center" textWrap="balance">
          {cue.instruction}
        </Heading>
      </ClickableCard>
    </VStack>
  );
}

function TimeCheckContent({
  voiceLabel,
  onToggleVoice,
  onOpenMap,
}: {
  voiceLabel: string;
  onToggleVoice: () => void;
  onOpenMap: () => void;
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
      <HStack className="time-check-controls" gap={1} vAlign="center">
        <Button
          className="map-toggle"
          label="full map"
          variant="ghost"
          size="sm"
          onClick={onOpenMap}
        />
        <Button
          className="voice-toggle"
          label={voiceLabel}
          variant="ghost"
          size="sm"
          onClick={onToggleVoice}
        />
      </HStack>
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
  onCollectibleContinue,
  onAcceptDetour,
  onSkipDetour,
  onRetour,
  onDestination,
  onReset,
  isGeneratingCue,
  isGeneratingCollectible,
  onSave,
}: {
  stage: FlowStage;
  onStart: () => void;
  onPocketContinue: () => void | Promise<void>;
  onCollect: () => void;
  onReachBlock: () => void;
  onCollectibleContinue: () => void;
  onAcceptDetour: () => void;
  onSkipDetour: () => void | Promise<void>;
  onRetour: () => void | Promise<void>;
  onDestination: () => void;
  onReset: () => void;
  isGeneratingCue: boolean;
  isGeneratingCollectible: boolean;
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
          clickAction={onPocketContinue}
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
      {stage === "collectible" && (
        <Button
          label={
            isGeneratingCollectible
              ? "materializing your image"
              : isGeneratingCue
                ? "drawing your next cue"
                : "continue walking"
          }
          variant="primary"
          size="lg"
          width="100%"
          isDisabled={isGeneratingCollectible}
          onClick={onCollectibleContinue}
        />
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
            label={isGeneratingCue ? "Finding your next cue" : "No, keep walking"}
            variant="secondary"
            width="100%"
            clickAction={onSkipDetour}
          />
        </ButtonGroup>
      )}
      {stage === "time-check" && (
        <ButtonGroup label="Choose what happens next" size="lg">
          <Button
            label="Re-tour"
            variant="secondary"
            width="100%"
            clickAction={onRetour}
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
    collectible: "IMAGE COLLECTED",
    detour: "A POSSIBLE DETOUR",
    collected: "JOURNEY COLLECTED",
  };
  return labels[stage];
}
