# FORM — browser workout coach

React and JavaScript live webcam version of the squat, push-up and pendulum coach. Pose estimation runs in the browser with MediaPipe Tasks Vision; webcam frames are not sent to an application server. Form analysis and rep scoring are local JavaScript modules. The interface uses copied shadcn-style JavaScript primitives and Lucide icons.

## Run locally

Install Node.js (18 or newer) with npm, then from this directory:

```sh
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Allow camera access. Webcam access requires localhost or HTTPS. The first session needs internet access to load the MediaPipe WASM files and pose model.

## Core logic tests

```sh
npm test
```

The tests cover vector angles, medians, rule penalties, landmark smoothing, rep state transitions, half reps, push-up plank abandonment, and persistent form faults.

## Current scope

- Live webcam input; one visible person. A second detected person pauses counting.
- Squat tracking with lower-body front/side view detection and depth/tempo ratings.
- Floor push-up tracking using arms, hips and legs, with depth/body-line/tempo/extension ratings.
- Pendulum tracking for a selected left or right arm, with forward/backward and side-to-side modes.
- On-screen rep history and session score summary.
- No voice generation or saved dashboard video.

The browser uses tolerant counting independently of the original Python scoring scripts. Film push-ups from the side.

### Focused tracking and rep ratings

- Squats require hips, knees and ankles. The ankles provide the reference for
  knee bend; face, arms, shoulders, heels and toes do not block tracking.
- Floor push-ups require shoulders, elbows, wrists, hips, knees, ankles and toes.
  Face and heels are not required. Use a side view near floor level, with hands
  and toes on the floor and legs straight. Elevated-feet variations are excluded.
- The camera overlay shows reliable full-body pose landmarks, a fixed positioning guide, and an estimated body box. Full-body visibility is checked before exercise measurements; side-view occlusion can make this check conservative.
- Visibility down to 40% is accepted. Missing required joints pause measurements
  briefly; interruptions longer than 0.8 seconds discard the unfinished movement.
- Initial standing/extended-arm calibration takes about 0.25 seconds. Thresholds
  adapt to that starting angle and body size, with room for ordinary jitter.
- Only completed movements scoring 60 or above count. Push-ups need at least 40 degrees of elbow travel,
  an elbow angle of 125 degrees or less, visible chest descent, and a return to
  extension. Slight elbow bends, small jitter, walking and incomplete movements
  do not count. A full-depth push-up receives a higher rating than a partial one.
- Scores are grouped into **Best** (85–100), **Good** (60–84), and **Bad** (0–59).
  Squat ratings use knee/hip depth and tempo. Push-up ratings use elbow depth,
  body line, starting extension and tempo. These are movement ratings, not a full assessment
  of posture, back position or all possible form faults.
- The set shows total reps, category totals and the category for each rep.

### Pendulum setup and counting

Select **Pendulum**, your own **Left** or **Right** arm (the preview is mirrored), and one movement. Changing arm, movement or exercise resets the set. Selection is locked while a session is starting or active; finish/reset before switching. Each set and its rep records identify one arm and one mode.

- **Forward / backward:** use a side view, with the moving arm nearest the camera.
- **Side to side:** use a front view, keeping the moving arm unobstructed.
- Lean forward with the other hand on a stable support and let the selected arm hang down. Hold still for 0.5 seconds to calibrate. Only the moving shoulder, elbow, wrist and hip are mandatory in side view; front view additionally needs the opposite shoulder and hip.
- One rep is a full alternating cycle: one side → opposite side → starting side. Both upper-arm travel and wrist travel are required. Small deliberate swings can count; jitter, half cycles, standing swings in side view, elbow-only movement and walking are rejected. A dropout longer than 0.8 seconds discards the unfinished movement. Multiple people pause tracking immediately.
- The score uses elbow stability, torso stability, rhythm and consistency. Best/Good thresholds match the other exercises; rejected attempts show a coaching cue and do not increase the total. Bigger swings receive no bonus. Swing offset is an image-plane estimate relative to the calibrated shoulder/wrist alignment, not a clinical shoulder range-of-motion measurement.
- Circular mode is not supported. The camera cannot establish the true 3D movement plane, support-hand contact, passive shoulder relaxation or spinal curvature. Positioning reminders are not verified medical form checks. Real-camera validation and threshold tuning remain necessary.

The browser reuses the existing MediaPipe model, session history, timer and on-screen coaching. It does not add voice generation or saved video; those features are in the Python pipeline described in the root README.

Tests use synthetic landmark sequences, including missing unrelated landmarks,
brief confidence dips, shallow reps, walking and changes in framing. Real webcam
validation is still needed for different bodies, lighting and camera angles.

Push-up floor checks estimate toe height relative to the hands, straight legs,
body alignment and stationary feet. They do not identify surfaces or prove
physical floor contact. Camera tilt and perspective can affect this estimate.

### Elbow flexion

Select Elbow flexion and your anatomical left or right arm (the preview is mirrored). Use a side or slightly oblique view with shoulder, elbow, wrist and hip visible. Stand tall, start comfortably extended with your upper arm near your side, curl toward your shoulder, hold for 2 observed seconds and slowly return. A complete cycle scores one rep. Reference guidance: 3 sets of 8, 3 days per week. The camera does not verify load, contact or pain and does not prescribe weights.

### Shoulder holds

The selector also includes **Crossover arm stretch** and **Passive external rotation**, each with anatomical arm selection. Both count a completed 30-second observed hold once, then require release and 30 seconds of visible rest before the next hold. Missing camera frames do not advance either timer. Their scores describe visible stability rather than passive force, pressure, pain or clinical range of motion.

For crossover stretches, face the camera with both shoulders and hips and the selected elbow and wrist visible. Bring the upper arm across the chest, avoiding pressure on the elbow. For passive external rotation, use a front or slightly oblique view with the forearm visible, calibrate a comfortable neutral position, keep the elbow near the torso, and move the forearm outward with the stick. Keep your hips forward. Follow the on-screen hold/rest progress and camera guidance.

### Elbow extension

Choose the moving arm and use a side or slightly oblique view with the shoulder, hip, elbow and wrist visible. Stand tall with the upper arm raised, elbow bent and weight behind the head; support the upper arm with the other hand. Hold that starting pose briefly, extend overhead, hold for two observed seconds, then lower slowly to the bent start. Keep the abdomen tight and avoid arching. The tracker estimates visible motion only; it cannot verify load, hand support, abdominal activation, or back arch.

### OrthoSight integration

Install with `pnpm install --frozen-lockfile`; run `pnpm dev` on port 5174 or `pnpm build && pnpm exec vite preview` on port 4174. The public base is `/posture-correction/`. Without a query, squat remains selected. `?exercise=crossover-arm-stretch` selects crossover; other exercise IDs from the selector are accepted and unknown IDs fall back to squat. Choose left or right arm explicitly. Camera capture starts only when Start session is pressed and permission is granted.

When framed with `embedded=1`, the mounted coach posts `{type: 'orthosight:coach-ready', version: 1}` to its same-origin parent. This reports application readiness only; camera and model initialization start separately. Model and WASM downloads require network access, while pose frames are processed locally.
