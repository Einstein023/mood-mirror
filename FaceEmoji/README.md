# Hand Gesture RPS

Hand Gesture RPS is a browser-based Rock, Paper, Scissors game that uses your webcam and Google's MediaPipe Gesture Recognizer to turn hand signs into moves.

## Features

- Recognizes rock, paper, and scissors in real time
- Runs a three-second countdown before each round
- Tracks player and CPU scores
- Uses GPU acceleration when available with an automatic CPU fallback
- Stops the camera and closes the gesture recognizer when the app unmounts

## Supported gestures

| Move | Gesture |
| --- | --- |
| Rock | Closed fist |
| Paper | Open palm |
| Scissors | Victory sign |

## Getting started

### Requirements

- Node.js 18 or newer
- A webcam
- A browser that supports `getUserMedia`
- HTTPS or `localhost` for camera access

### Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, allow camera access, and select **Start Round**.

### Available scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Privacy

Gesture recognition runs locally in the browser. Camera frames are not uploaded by this project. MediaPipe model and runtime assets are loaded from public CDNs.

## Built with

- React
- Vite
- MediaPipe Tasks Vision
