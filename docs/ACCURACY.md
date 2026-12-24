# Accuracy

14 automated tests pass: required 31-frame example, uniform slow motion, timestamp difference, custom pitch/distance, invalid inputs, length zones, implausible speed, motion blob/camera motion rejection, synthetic path, no path, side calibration, ground homography, turn rounding, and pose angles/missing visibility. JavaScript syntax checks and static build pass.

At 31 frames and 60 FPS: elapsed 0.5166667 s, default distance 18.5 m, average 128.9 km/h (80.1 mph), range 121.5–136.8 km/h.

Synthetic path tests are mathematical unit fixtures, not real cricket video accuracy tests. No hand-labeled real clips or radar were available. Test any on-device model behavior on actual footage before relying on the output. No full mobile codec, high-frame-rate performance, or automated endpoint accuracy claim.

Browser preview smoke test (Chromium): worked example displayed 128.9 km/h; a 2-second synthetic WebM uploaded and decoded at roughly 60 FPS; exact frame inspection worked; local scan decoded 120 frames, found no candidate path or valid pose and correctly withheld outputs. Manual fallback returned expected speed, IndexedDB saved and displayed the record, and deletion removed it. No real delivery was used.

Automatic endpoint update: 17 unit tests pass, including a synthetic visible-wrist-to-receiving-person trajectory, no-anchor rejection, and premature-track rejection. The analysis now searches multiple overlapping windows across an entire single-delivery clip. Automatic markers estimate the first tracked point near the wrist and entry into the receiver's visible zone, or a calibrated side-on crease crossing. This does not establish an exact bat/stump contact event. No real annotated cricket footage was available to validate automatic endpoint accuracy.

Frame-by-frame and release-speed update: 21 automated tests pass, including exact decoded frame intervals for slow motion, calibrated initial-trajectory speed, missing-frame rejection and capture-FPS time conversion. The release estimate is the along-pitch slope over at most eight consecutive tracked early frames (0.12 s maximum), separate from average flight speed. Both marked calibration and explicitly assumed uniform side-on scale are supported. No real labeled clip or radar comparison has yet established accuracy.
