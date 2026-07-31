"use client";

import {
  CopilotPopup,
  useAgentContext,
  useComponent,
  useConfigureSuggestions,
  useFrontendTool,
} from "@copilotkit/react-core/v2";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CameraOverlay } from "./CameraOverlay";
import { ExplorationMap } from "./ExplorationMap";
import { GeneratedCueCard } from "./GeneratedCueCard";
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

type ExplorationStatus =
  | "preview"
  | "locating"
  | "active"
  | "paused"
  | "complete"
  | "location-unavailable";

const senseLabels: Record<ExplorationCue["sense"], string> = {
  sight: "look",
  sound: "listen",
  touch: "feel",
  light: "follow light",
  chance: "leave it to chance",
};

function playAttentionCue() {
  if (typeof window === "undefined") return;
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
  oscillator.frequency.setValueAtTime(660, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(440, audio.currentTime + 0.18);
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.24);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.25);
  oscillator.addEventListener("ended", () => void audio.close());
}

function speakCue(cue: ExplorationCue) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(
    `${cue.instruction} ${cue.permission}`,
  );
  speech.rate = 0.92;
  speech.pitch = 0.94;
  window.speechSynthesis.speak(speech);
}

export function ExplorationExperience() {
  const [route, setRoute] = useState<ExplorationRoute>(initialRoute);
  const [activeCueIndex, setActiveCueIndex] = useState(0);
  const [points, setPoints] = useState<JourneyPoint[]>(previewJourney);
  const [artifacts, setArtifacts] = useState<JourneyArtifact[]>([]);
  const [status, setStatus] = useState<ExplorationStatus>("preview");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMinutes, setElapsedMinutes] = useState(3);
  const watchIdRef = useRef<number | null>(null);

  const activeCue = route.cues[activeCueIndex] ?? route.cues[0];
  const isLive = status === "active";
  const distance = useMemo(() => journeyDistance(points), [points]);

  const deliverCue = useCallback(
    (cue: ExplorationCue) => {
      playAttentionCue();
      if (voiceEnabled) speakCue(cue);
    },
    [voiceEnabled],
  );

  useEffect(() => {
    if (!startedAt || !isLive) return;
    const updateTime = () => {
      setElapsedMinutes(Math.max(1, Math.round((Date.now() - startedAt) / 60_000)));
    };
    updateTime();
    const timer = window.setInterval(updateTime, 30_000);
    return () => window.clearInterval(timer);
  }, [isLive, startedAt]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  useAgentContext({
    description:
      "The live Drift exploration: route cues, current cue, path progress, and locally collected artifacts.",
    value: {
      route,
      activeCue,
      status,
      pathPointCount: points.length,
      distanceMeters: Math.round(distance),
      artifactCount: artifacts.length,
      voiceEnabled,
    },
  });

  useComponent({
    name: "show_exploration_cue",
    description:
      "Show one generated wayfinding cue with Drift's anisotropic sandpaper material.",
    parameters: explorationCueSchema,
    render: GeneratedCueCard,
  });

  useFrontendTool(
    {
      name: "replace_exploration_route",
      description:
        "Replace the upcoming exploration cues with a safe, coherent sequence.",
      parameters: explorationRouteSchema,
      handler: async (nextRoute) => {
        setRoute(nextRoute);
        setActiveCueIndex(0);
        if (nextRoute.cues[0]) deliverCue(nextRoute.cues[0]);
        return `The journey is now “${nextRoute.title}” with ${nextRoute.cues.length} cues.`;
      },
    },
    [deliverCue],
  );

  useFrontendTool(
    {
      name: "set_active_exploration_cue",
      description:
        "Make a newly generated cue the instruction the walker hears and sees now.",
      parameters: explorationCueSchema,
      handler: async (cue) => {
        setRoute((current) => ({
          ...current,
          cues: [cue, ...current.cues.filter((item) => item.id !== cue.id)],
        }));
        setActiveCueIndex(0);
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
          message:
            "Set one short, safe cue for right now based on light, sound, or chance.",
        },
        {
          title: "Make the walk stranger",
          message:
            "Replace the route with three reversible cues that favor noticing over arriving.",
        },
      ],
    },
    [],
  );

  const beginExploration = () => {
    setStatus("locating");
    setPoints([]);
    setArtifacts([]);
    setStartedAt(Date.now());
    setElapsedMinutes(1);
    deliverCue(activeCue);

    if (!navigator.geolocation) {
      setStatus("location-unavailable");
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
        setStatus("active");
      },
      () => setStatus("location-unavailable"),
      { enableHighAccuracy: true, maximumAge: 4_000, timeout: 14_000 },
    );
  };

  const togglePause = () => {
    if (status === "active") {
      setStatus("paused");
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }
    if (status === "paused") beginTrackingFromPause();
  };

  const beginTrackingFromPause = () => {
    if (!navigator.geolocation) {
      setStatus("location-unavailable");
      return;
    }
    setStatus("locating");
    watchIdRef.current = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        const nextPoint = {
          lat: coords.latitude,
          lng: coords.longitude,
          recordedAt: timestamp,
        };
        setPoints((current) => {
          const previous = current.at(-1);
          if (previous && distanceBetween(previous, nextPoint) < 4) return current;
          return [...current, nextPoint];
        });
        setStatus("active");
      },
      () => setStatus("location-unavailable"),
      { enableHighAccuracy: true, maximumAge: 4_000, timeout: 14_000 },
    );
  };

  const advanceCue = () => {
    const nextIndex = (activeCueIndex + 1) % route.cues.length;
    setActiveCueIndex(nextIndex);
    deliverCue(route.cues[nextIndex]);
  };

  const collectArtifact = (imageUrl?: string) => {
    const artifactNumber = artifacts.length + 1;
    setArtifacts((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        capturedAt: Date.now(),
        imageUrl,
        note: imageUrl ? `Found thing ${artifactNumber}` : `Place marker ${artifactNumber}`,
        location: points.at(-1),
      },
    ]);
    navigator.vibrate?.(55);
    setCameraOpen(false);
  };

  const finishJourney = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    window.speechSynthesis?.cancel();
    setStatus("complete");
  };

  const usePreviewWalk = () => {
    setPoints(previewJourney);
    setStartedAt(Date.now() - 9 * 60_000);
    setElapsedMinutes(9);
    setStatus("paused");
  };

  return (
    <main className="experience-shell">
      <ExplorationMap points={points} artifacts={artifacts} isLive={isLive} />

      <header className="experience-header">
        <div className="wordmark">
          <span className="wordmark-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          <div>
            <strong>Drift</strong>
            <small>{statusLabel(status)}</small>
          </div>
        </div>

        <div className="header-actions">
          {(status === "active" || status === "paused") && (
            <button type="button" className="quiet-button" onClick={finishJourney}>
              finish
            </button>
          )}
          <button
            type="button"
            className={`round-control ${voiceEnabled ? "is-on" : ""}`}
            onClick={() => setVoiceEnabled((enabled) => !enabled)}
          >
            {voiceEnabled ? <SoundIcon /> : <SoundOffIcon />}
            <span className="sr-only">
              {voiceEnabled ? "Turn voice off" : "Turn voice on"}
            </span>
          </button>
        </div>
      </header>

      <aside className="journey-meter" aria-label="Journey progress">
        <div>
          <strong>{Math.round(distance)}</strong>
          <span>meters revealed</span>
        </div>
        <div>
          <strong>{artifacts.length}</strong>
          <span>things found</span>
        </div>
      </aside>

      <section className="cue-dock" aria-live="polite">
        <div className="cue-dock__material">
          <div className="cue-dock__meta">
            <span>{senseLabels[activeCue.sense]}</span>
            <span>{activeCue.durationMinutes} min</span>
          </div>
          <p>{activeCue.instruction}</p>
          <small>{activeCue.permission}</small>
        </div>
        <button type="button" className="cue-next" onClick={advanceCue}>
          <ArrowIcon />
          <span className="sr-only">Next cue</span>
        </button>
      </section>

      {artifacts.length > 0 && (
        <section className="artifact-strip" aria-label="Collected things">
          {artifacts.map((artifact, index) => (
            <div className="artifact-stamp" key={artifact.id}>
              {artifact.imageUrl ? (
                // The image was captured locally and is never uploaded.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={artifact.imageUrl} alt="" />
              ) : (
                <MapPinIcon />
              )}
              <span>{String(index + 1).padStart(2, "0")}</span>
            </div>
          ))}
        </section>
      )}

      <nav className="bottom-controls" aria-label="Exploration controls">
        {status === "preview" || status === "location-unavailable" ? (
          <button type="button" className="start-button" onClick={beginExploration}>
            <LocationIcon />
            {status === "location-unavailable" ? "try location again" : "start walking"}
          </button>
        ) : (
          <button
            type="button"
            className="round-control large"
            onClick={togglePause}
            disabled={status === "locating"}
          >
            {status === "paused" ? <PlayIcon /> : <PauseIcon />}
            <span className="sr-only">{status === "paused" ? "Resume" : "Pause"}</span>
          </button>
        )}

        <button
          type="button"
          className="round-control large camera-button"
          onClick={() => setCameraOpen(true)}
          disabled={status === "locating"}
        >
          <CameraIcon />
          <span className="sr-only">Collect an artifact</span>
        </button>
      </nav>

      {status === "locating" && (
        <div className="location-message">finding the edge of your path…</div>
      )}

      {status === "location-unavailable" && (
        <button type="button" className="preview-link" onClick={usePreviewWalk}>
          explore the interface with a sample walk
        </button>
      )}

      {status === "complete" && (
        <section className="keepsake-panel">
          <p className="eyebrow">journey collected</p>
          <h2>Your path is the drawing.</h2>
          <div className="keepsake-line" aria-hidden="true">
            <svg viewBox="0 0 240 120">
              <path d="M16 91 C42 85 42 50 69 55 S95 95 122 74 S146 23 172 35 S188 78 224 45" />
              <circle cx="16" cy="91" r="5" />
              <circle cx="224" cy="45" r="7" />
            </svg>
          </div>
          <p>
            {Math.round(distance)} meters · {elapsedMinutes} minutes ·{" "}
            {artifacts.length} things found
          </p>
          <button
            type="button"
            className="save-button"
            onClick={() =>
              void downloadJourneyKeepsake({
                title: route.title,
                points,
                artifacts,
                durationMinutes: elapsedMinutes,
              })
            }
          >
            save the route drawing
            <DownloadIcon />
          </button>
          <button type="button" className="preview-link" onClick={usePreviewWalk}>
            return to the map
          </button>
        </section>
      )}

      {cameraOpen && (
        <CameraOverlay
          onCapture={collectArtifact}
          onClose={() => setCameraOpen(false)}
        />
      )}

      <CopilotPopup
        defaultOpen={false}
        width="min(420px, calc(100vw - 24px))"
        height="min(660px, calc(100dvh - 100px))"
        labels={{
          modalHeaderTitle: "Ask the guide",
          welcomeMessageText:
            "Tell me what you can sense or how much time you have. I’ll whisper a reversible cue, not optimize a destination.",
        }}
      />
    </main>
  );
}

function statusLabel(status: ExplorationStatus) {
  const labels: Record<ExplorationStatus, string> = {
    preview: "a path that appears by walking",
    locating: "finding you",
    active: "listening in the background",
    paused: "path paused",
    complete: "journey collected",
    "location-unavailable": "location needs permission",
  };
  return labels[status];
}

function SoundIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 9v6h4l5 4V5L9 9H5Z" />
      <path d="M17 9c1.2 1.6 1.2 4.4 0 6M19.5 6.5c2.7 3.1 2.7 7.9 0 11" />
    </svg>
  );
}

function SoundOffIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 9v6h4l5 4V5L9 9H5Z" />
      <path d="m18 9 4 4M22 9l-4 4" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 8.5h3l1.5-2h7l1.5 2h3v10H4v-10Z" />
      <circle cx="12" cy="13.5" r="3.25" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" />
      <circle cx="12" cy="10" r="2" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 6v12M16 6v12" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 6 9 6-9 6V6Z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h13M14 7l5 5-5 5" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" />
      <circle cx="12" cy="10" r="2" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19h14" />
    </svg>
  );
}
