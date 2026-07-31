"use client";

import { Button } from "@astryxdesign/core/Button";
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
} from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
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
        setError("Camera unavailable. Leave a marker instead.");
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
    const scale = Math.min(1, 960 / video.videoWidth);
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    onCapture(canvas.toDataURL("image/jpeg", 0.82));
  };

  return (
    <aside className="camera-overlay" aria-label="Collect this place">
      <video ref={videoRef} className="camera-feed" muted playsInline />
      <Layout
        height="fill"
        header={
          <LayoutHeader className="camera-header" padding={4}>
            <VStack hAlign="center" gap={1}>
              <Text type="label" color="inherit">
                Collect what stopped you
              </Text>
              <Text type="supporting" color="inherit">
                This stays on your device.
              </Text>
            </VStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent
            className="camera-content"
            padding={4}
            isScrollable={false}
          >
            <VStack height="100%" hAlign="center" vAlign="center">
              {error && (
                <Text type="body" color="inherit" justify="center">
                  {error}
                </Text>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter className="camera-actions" padding={4}>
            <VStack gap={2}>
              <Button
                label={error ? "leave a marker" : "collect this"}
                variant="primary"
                size="lg"
                width="100%"
                onClick={capture}
              />
              <Button
                label="close camera"
                variant="ghost"
                size="md"
                width="100%"
                onClick={onClose}
              />
            </VStack>
          </LayoutFooter>
        }
      />
    </aside>
  );
}
