# BowlSense

Experimental V1 cricket bowling video analyzer. Everything runs locally in the browser, with no external AI service, no video upload, no accounts, and no server-side video processing.

## Run locally
Use Node.js 22+, npm, Python 3, and a recent Chromium/Safari browser with WebCodecs.
```sh
npm ci
npm run build
npm start
```
Open http://localhost:8080. Build downloads the official MediaPipe Lite pose model once and self-hosts the model and WASM. Runtime uses no CDN. The static deployment directory is `dist`. Browser playback fallback is available when WebCodecs cannot decode a clip.

## Workflow
1. Upload a single MP4, MOV or WebM (60 seconds / 500 MB). Confirm playback FPS and whether it is uniform slow motion.
2. The automatic scan begins on upload and checks the whole clip. It links motion candidates near the visible bowling wrist to a separate receiving person or calibrated side-on crease. When both are sufficiently supported, it fills both estimated timestamps automatically. Review either frame or change the setup and select **Analyze full clip** to rescan. When evidence is missing, the app does not invent the arrival point; manual selection is available.
3. Use **Inspect exact frame** and step through the actual decoded frames. Mark release, arrival, and optionally front/back foot contact. Without WebCodecs, the manual video controls use nominal frame stepping and approximate timestamps.
4. Optionally mark the pitch and the ball's endpoint/bounce positions for a calibrated distance/length. Behind-view calibration is ground-only; use crease ground projections for rough turn. For a moving camera, do not use calibration.
5. Review speed, range, visible pose measurements, descriptive review cues, and save a result locally. Export JSON or delete results from History.

## Experimental limitations
- Motion detection is a three-frame small-blob heuristic, followed by a constant-motion beam search. It can confuse background movement with a ball; automatic endpoints are experimental medium-confidence estimates, not validated contact timestamps; uncertain tracks require manual checking. No real delivery accuracy claim.
- Pose tracking is MediaPipe Lite at about 15 samples/second, not all video frames. Multiple visible poses are deliberately excluded; no person selector or crop tracker. Pose metrics are limited to visible 2D landmarks; no injury or action-legality conclusions.
- BFC/FFC are manually marked, not automatically inferred. Full run-up rhythm/speed, follow-through, arm timing, release height and automatic bat/stump events are not implemented.
- Side calibration assumes a level side-on camera; behind calibration maps points on the ground only. A bounce candidate is based on image vertical reversal and requires manual confirmation. Camera-shake detection is heuristic. Turn is an approximate geometric calculation using manual ground marks.
- Slow motion assumes uniform slowdown and valid playback/capture frame rates. Real range is not validated radar accuracy. Values are average flight speed, not release speed.
- ML training scaffold is provided in `ml/`; no real model training or validation has taken place. The model is not used in the browser.

## Verification
```sh
npm run check
npm test
npm run build
```
See docs/ACCURACY.md for results.

## Dependencies
MediaPipe Tasks Vision (Apache-2.0) and the official Lite pose landmarker model from Google; Mediabunny for WebCodecs decoding. See package lock and source package licenses. The model and WASM are built into the local deployment; no third-party calls from the analysis flow.

## Frame breakdown and release estimate
Every decoded video sample has a 1-based frame number and presentation timestamp. After analysis, the frame table shows whether the ball is linked to the selected path, and each row opens the exact decoded frame. The release and arrival markers use actual timestamps and the count of decoded frame intervals; constant-rate slow-motion timing uses the actual interval count and confirmed capture FPS when both endpoints match decoded frames.

The release estimate fits the slope of at least four consecutive tracked points within the first 0.12 seconds after release. A fixed, level side-on camera and marked pitch scale are preferred. An explicit uniform-scale assumption can produce a rough estimate using the default or independently measured flight distance and tracked endpoint pixel separation. Behind-view or unscaled clips cannot reliably measure initial along-pitch speed. Results are not 3D instantaneous radar measurements and uncertainty ranges are illustrative.
