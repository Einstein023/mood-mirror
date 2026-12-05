import { useEffect, useRef, useState } from "react";
import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";

const GESTURE_TO_MOVE = {
  Closed_Fist: "rock",
  Open_Palm: "paper",
  Victory: "scissors",
};

const MOVES = ["rock", "paper", "scissors"];

function getWinner(player, computer) {
  if (!player) return "No hand detected!";
  if (player === computer) return "Draw!";
  if (
    (player === "rock" && computer === "scissors") ||
    (player === "paper" && computer === "rock") ||
    (player === "scissors" && computer === "paper")
  ) {
    return "You Win!";
  }
  return "Computer Wins!";
}

function App() {
  const [modelReady, setModelReady] = useState(false);
  const [error, setError] = useState("");
  const [liveMove, setLiveMove] = useState(null);

  // Game states: "idle" | "countdown" | "result"
  const [phase, setPhase] = useState("idle");
  const [count, setCount] = useState(3);
  const [roundResult, setRoundResult] = useState(null);
  const [score, setScore] = useState({ player: 0, computer: 0 });

  const videoRef = useRef(null);
  const recognizerRef = useRef(null);
  const latestMoveRef = useRef(null);

  // 1. Load MediaPipe GestureRecognizer from remote model URL
  useEffect(() => {
    let isMounted = true;

    const initRecognizer = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );

        const createOptions = (delegate) => ({
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/latest/gesture_recognizer.task",
            delegate,
          },
          runningMode: "VIDEO",
          numHands: 1,
        });

        let recognizer;
        try {
          recognizer = await GestureRecognizer.createFromOptions(
            vision,
            createOptions("GPU")
          );
        } catch {
          recognizer = await GestureRecognizer.createFromOptions(
            vision,
            createOptions("CPU")
          );
        }

        if (isMounted) {
          recognizerRef.current = recognizer;
          setModelReady(true);
        } else {
          recognizer.close();
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : "Failed to load gesture model."
          );
        }
      }
    };

    initRecognizer();
    return () => {
      isMounted = false;
      recognizerRef.current?.close();
    };
  }, []);

  // 2. Start DroidCam stream
  useEffect(() => {
    if (!modelReady) return;
    let stream = null;
    let isActive = true;

    const startVideo = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: false,
        });

        if (!isActive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        if (isActive) {
          setError(
            err instanceof Error ? err.message : "Unable to access camera."
          );
        }
      }
    };

    startVideo();
    return () => {
      isActive = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [modelReady]);

  // 3. Continuous hand gesture recognition loop
  useEffect(() => {
    if (!modelReady || error) return;

    let frameId = null;
    let lastVideoTime = -1;

    const detectLoop = () => {
      const video = videoRef.current;
      const recognizer = recognizerRef.current;

      if (video && recognizer && video.readyState === 4) {
        if (video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          const results = recognizer.recognizeForVideo(video, performance.now());

          const topGesture = results.gestures?.[0]?.[0]?.categoryName;
          const mappedMove = GESTURE_TO_MOVE[topGesture] ?? null;

          latestMoveRef.current = mappedMove;
          setLiveMove((prev) => (prev === mappedMove ? prev : mappedMove));
        }
      }

      frameId = requestAnimationFrame(detectLoop);
    };

    frameId = requestAnimationFrame(detectLoop);
    return () => cancelAnimationFrame(frameId);
  }, [modelReady, error]);

  // 4. Countdown timer for each round
  useEffect(() => {
    if (phase !== "countdown") return;

    if (count >= 0) {
      const timer = setTimeout(() => setCount((c) => c - 1), 800);
      return () => clearTimeout(timer);
    }

    const playerMove = latestMoveRef.current;
    const computerMove = MOVES[Math.floor(Math.random() * MOVES.length)];
    const outcome = getWinner(playerMove, computerMove);

    setRoundResult({ playerMove, computerMove, outcome });
    setScore((prev) => ({
      player: prev.player + (outcome === "You Win!" ? 1 : 0),
      computer: prev.computer + (outcome === "Computer Wins!" ? 1 : 0),
    }));
    setPhase("result");
  }, [phase, count]);

  const startRound = () => {
    setRoundResult(null);
    latestMoveRef.current = null;
    setCount(3);
    setPhase("countdown");
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1.5rem",
        textAlign: "center",
      }}
    >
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

      {error ? (
        <p>{error}</p>
      ) : !modelReady ? (
        <h1>Loading hand model...</h1>
      ) : (
        <>
          <p>
            You: {score.player} — CPU: {score.computer}
          </p>

          {phase === "idle" && (
            <>
              <h1>Rock · Paper · Scissors</h1>
              <p>Detected hand: {liveMove ?? "Show fist, palm, or peace sign"}</p>
              <button onClick={startRound}>Start Round</button>
            </>
          )}

          {phase === "countdown" && (
            <>
              <h1 style={{ fontSize: "5rem", margin: 0 }}>
                {count > 0 ? count : "SHOOT!"}
              </h1>
              <p>Live sign: {liveMove ?? "..."}</p>
            </>
          )}

          {phase === "result" && roundResult && (
            <>
              <h1>{roundResult.outcome}</h1>
              <p>
                You: <strong>{roundResult.playerMove ?? "None"}</strong> vs CPU:{" "}
                <strong>{roundResult.computerMove}</strong>
              </p>
              <button onClick={startRound}>Play Again</button>
            </>
          )}
        </>
      )}
    </main>
  );
}

export default App;