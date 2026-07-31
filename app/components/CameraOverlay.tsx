"use client";

import { useEffect, useRef, useState } from "react";

type CameraOverlayProps = {
  onCapture: (imageUrl?: string) => void;
  onClose: () => void;
};

export function CameraOverlay({ onCapture, onClose }: CameraOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      })
      .catch(() => {
        setError("Camera unavailable. You can still leave a marker here.");
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || error) {
      onCapture();
      return;
    }

    const canvas = document.createElement("canvas");
    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    onCapture(canvas.toDataURL("image/jpeg", 0.82));
  };

  return (
    <section className="camera-overlay" aria-label="Camera view">
      <video ref={videoRef} className="camera-feed" muted playsInline />
      <div className="camera-shade" />
      <header className="camera-header">
        <button type="button" className="round-control light" onClick={onClose}>
          <CloseIcon />
          <span className="sr-only">Close camera</span>
        </button>
        <p>Collect what stopped you</p>
        <span className="camera-local">stays on this device</span>
      </header>

      <div className="camera-reticle" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      {error && <p className="camera-error">{error}</p>}

      <footer className="camera-footer">
        <button type="button" className="shutter" onClick={capture}>
          <span />
          <span className="sr-only">{error ? "Leave a marker" : "Take photo"}</span>
        </button>
      </footer>
    </section>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}
