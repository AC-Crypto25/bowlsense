# Decisions

- Browser-only static implementation instead of Next.js: no private backend required. 
- Self-host MediaPipe Lite and WASM using a reproducible build step. Mediabunny supplies actual decoded frame timestamps.
- Motion-based ball candidate search is experimental, and user confirms both endpoints. No trained ball-model claims.
- Side-on projective calibration; behind homography for ground points. Manual marks are required for distance and bounce/turn.
- Pose observations are limited to visible 2D landmarks from a single unambiguous detection. No medical, appearance or action legality advice.
- Omit restricted AI integration; no account or model key needed. Local descriptive review only.
- History is numerical and stays on-device. No footage or stills persisted.
- GitHub repo private; hosted Site uses its separate source repository.
