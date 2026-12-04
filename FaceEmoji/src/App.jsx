import { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";

const INVERTED_MAP = {
  happy: "sad",
  sad: "happy",
  angry: "surprised",
  surprised: "neutral",
  fearful: "happy",
  disgusted: "happy",
  neutral: "happy",
};

function getTopExpression(expressions) {
  let topLabel = "neutral";
  let topScore = 0;

  for (const [label, score] of Object.entries(expressions)) {
    if (score > topScore) {
      topScore = score;
      topLabel = label;
    }
  }

  return topLabel;
}

function App() {
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [characterState, setCharacterState] = useState("happy");

  const videoRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const loadModels = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri("/tiny_face_detector"),
          faceapi.nets.faceLandmark68Net.loadFromUri("/face_landmark_68"),
          faceapi.nets.faceExpressionNet.loadFromUri("/face_expression"),
        ]);

        if (isMounted) {
          setModelsLoaded(true);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(
            error instanceof Error ? error.message : "Unable to load face models.",
          );
        }
      }
    };

    loadModels();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!modelsLoaded) return;

    let stream = null;
    let isActive = true;

    const startVideo = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: false,
        });

        if (!isActive) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraError("");
        }
      } catch (error) {
        if (isActive) {
          setCameraError(
            error instanceof Error ? error.message : "Unable to access camera.",
          );
        }
      }
    };

    startVideo();

    return () => {
      isActive = false;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [modelsLoaded]);

  useEffect(() => {
    if (!modelsLoaded || loadError || cameraError) return;

    let frameId = null;
    let isDetecting = false;

    const detectLoop = async () => {
      const video = videoRef.current;

      if (video && video.readyState === 4 && !isDetecting) {
        isDetecting = true;
        try {
          const detection = await faceapi
            .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceExpressions();

          if (detection?.expressions) {
            const raw = getTopExpression(detection.expressions);
            const inverted = INVERTED_MAP[raw] ?? "neutral";

            setCharacterState((prev) => (prev === inverted ? prev : inverted));
          }
        } catch (err) {
          console.error("Detection error:", err);
        } finally {
          isDetecting = false;
        }
      }

      frameId = requestAnimationFrame(detectLoop);
    };

    frameId = requestAnimationFrame(detectLoop);

    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [modelsLoaded, loadError, cameraError]);

  const centerText = loadError
    ? `Unable to load models: ${loadError}`
    : cameraError
      ? `Unable to start camera: ${cameraError}`
      : !modelsLoaded
        ? "Loading..."
        : characterState;

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        margin: 0,
      }}
    >
      {modelsLoaded && !loadError && (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          width={640}
          height={480}
          style={{
            position: "fixed",
            opacity: 0,
            pointerEvents: "none",
            width: 1,
            height: 1,
          }}
        />
      )}

      <h1
        data-character-state={characterState}
        style={{
          fontSize: "clamp(2.5rem, 8vw, 5rem)",
          textTransform: "capitalize",
          margin: 0,
        }}
      >
        {centerText}
      </h1>
    </main>
  );
}

export default App;