"use client";

import dynamic from "next/dynamic";

const ExperienceClientRoot = dynamic(() => import("./ExperienceClientRoot"), {
  ssr: false,
  loading: () => <ExperienceLoadingShell />,
});

export function ExperienceLoader() {
  return <ExperienceClientRoot />;
}

function ExperienceLoadingShell() {
  return (
    <main className="experience-shell" aria-busy="true">
      <div className="fallback-map">
        <svg
          className="fallback-map__roads"
          viewBox="0 0 200 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M-12 18 C30 8 56 22 93 14 S154 4 214 19" />
          <path d="M-6 62 C26 51 48 62 75 56 S127 42 210 53" />
          <path d="M21 -8 C30 22 20 48 34 108" />
          <path d="M67 -8 C58 28 79 50 74 108" />
          <path d="M119 -8 C103 29 127 66 112 108" />
          <path d="M162 -8 C148 27 171 51 159 108" />
        </svg>
        <div className="fallback-map__fog" />
        <p className="map-key-note">
          <span />
          map preview · preparing local roads
        </p>
      </div>
      <header className="experience-header">
        <div className="wordmark">
          <span className="wordmark-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          <div>
            <strong>Drift</strong>
            <small>a path that appears by walking</small>
          </div>
        </div>
      </header>
      <div className="bottom-controls">
        <button type="button" className="start-button" disabled>
          start walking
        </button>
      </div>
    </main>
  );
}
