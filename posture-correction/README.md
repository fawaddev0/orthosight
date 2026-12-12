# 🏋️ AI Squat, Push-up & Pendulum Coach

An AI coach that watches a **squat, push-up or pendulum** video, **counts reps, scores your movement, rejects bad reps, and talks you through the set**, then renders everything into an analytics dashboard. The `website` directory also contains a live browser coach.

Runs on a normal laptop CPU. No GPU, no app, just a video.

| Squats | Push-ups |
| --- | --- |
| ![Squat coach demo](assets/demo.gif) | ![Push-up coach demo](assets/pushup_demo.gif) |

## What it does

- **Counts reps** with a state machine (with hysteresis, so jitter never double-counts)
- **Scores every rep out of 100** on depth, form and tempo
- **Says "no rep"** for half squats, a collapsing chest, lifted heels, or knees caving in
- **Detects the camera view** (side or front) and applies the right rules for each
- **Tracks up to 2 people** for squats and push-ups; pendulum counts one person and pauses when another person appears
- **Voice coach** with natural neural voices: corrections mid-rep ("Chest up!"), rep counts, and a set summary
- **Live dashboard**: knee-angle chart with good/no-rep bands, form-score ring, depth gauge, and a breakdown of every rep

## How it works

```
Video ──► MediaPipe Pose ──► smoothing + near-side selection ──► joint angles
                                                                   │
        dashboard ◄── voice coach ◄── rep scoring + no-rep rules ◄─┘
```

1. **Pose estimation**: [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) finds 33 body landmarks per frame.
2. **Clean signals**: landmarks are smoothed, and in side view only the body side facing the camera is used (the hidden side is guessed by the model and unreliable).
3. **View detection**: shoulder width vs. torso length, plus which side is hidden, tells side view from front view.
4. **Measurements**
   - Side view: knee angle (depth), torso lean, heel rise
   - Front view: hip drop (depth) and knee gap vs. ankle gap (knee cave)
   - Both: lowering time (tempo)
5. **Rep logic**: a rep counts when the knee goes below 100° and back above 160°. Each rep is scored and checked against hard "no rep" rules.
6. **Voice**: cues are generated with [edge-tts](https://github.com/rany2/edge-tts), scheduled so they never overlap (corrections beat praise), and mixed into the video with ffmpeg.
7. **Dashboard**: rendered frame by frame with OpenCV + Pillow.

### Scoring

| Side view | Points | Full marks when |
| --- | --- | --- |
| Depth | 35 | knee angle ≤ 90° |
| Torso lean | 25 | chest within 45° of vertical |
| Heels | 15 | heels stay down |
| Tempo | 25 | lowering takes ≥ 1 s |

| Front view | Points | Full marks when |
| --- | --- | --- |
| Depth | 40 | hips drop to knee level |
| Knees | 35 | knee gap ≥ 90% of ankle gap |
| Tempo | 25 | lowering takes ≥ 1 s |

A rep is a **no rep** if it scores below 70, never reaches depth, leans past 60°, lifts the heels clearly, or the knees cave below 75% of the ankle gap. All thresholds are constants at the top of `step3_form_score.py`, so they're easy to tune.

### Push-ups (side view)

| Rule | Points | Full marks when |
| --- | --- | --- |
| Depth | 35 | elbow angle ≤ 90° at the bottom |
| Body line | 30 | hips within 5% of the shoulder–ankle line (no sagging or piking) |
| Tempo | 15 | lowering takes ≥ 0.5 s |
| Lockout | 10 | elbows ≥ 160° at the top |
| Head | 10 | head in line with the body, not dropping to the floor |

A push-up is a **no rep** if the elbow never gets below 100°, the hips are more than 9% off the line, or it scores below 70. Reps only count while you're in a plank (straight legs, body near horizontal), so getting into position or standing up doesn't add reps. Thresholds live at the top of `pushup_form_score.py`.

### Pendulum (left or right arm)

Choose **forward/backward** with a side camera view, or **side-to-side** with a front camera view. Circular mode is not included. Lean forward with the other hand on a stable support and let the moving arm hang below the shoulder. In side view, the moving arm should face the camera. Keep the moving shoulder, elbow, wrist and hip visible; front view also needs the opposite shoulder and hip. The camera cannot verify physical support contact or muscle relaxation.

Hold the starting position briefly for calibration. One rep is a full cycle: one side → opposite side → original side. The wrist is tracked relative to the shoulder and normalized by arm length. Alternating excursions, upper-arm movement and timing checks reject jitter, partial cycles and elbow-only movement. Repositioning or an interruption over 0.8 seconds discards the unfinished cycle; completed reps remain.

Scoring uses elbow-angle stability (25 points), torso stability (40), timing and rhythm (15), and consistency between cycles (20). Larger swings receive no extra points. **Best** is 85–100 and **Good** is 60–84; attempts below 60 receive feedback but do not increase the count. These thresholds are initial engineering defaults and still need validation with labelled real recordings. The two selected modes use the same projected swing signal; camera guidance is essential because 2D landmarks cannot prove the anatomical movement plane.

The Python report records the selected arm and mode, counted reps, rejected attempts, scores, timestamps and a signed swing-offset series. Voice feedback uses pendulum-specific language, and the dashboard displays swing offset instead of squat/push-up depth. Use a separate run or browser set for each arm and mode.

## Quick start

Python 3.9 to 3.12.

```bash
git clone https://github.com/<your-username>/ai-squat-coach.git
cd ai-squat-coach
pip install -r requirements.txt
python run_coach.py path/to/squat.mp4
```

Your result is `output/<name>_dashboard.mp4`. The pose model and fonts download automatically on the first run, and the voice needs an internet connection.

Options:

```bash
python run_coach.py pushups.mp4 --exercise pushup   # push-ups (film from the side)
python run_coach.py videos/pendulum.mp4 --exercise pendulum --arm left --mode forward-backward
python run_coach.py videos/pendulum.mp4 --exercise pendulum --arm right --mode side-to-side
python run_coach.py squat.mp4 --people 1            # only track one person
python run_coach.py squat.mp4 --voice en-GB-RyanNeural
python run_coach.py squat.mp4 --no-music            # drop the clip's own sound
python run_coach.py squat.mp4 --no-voice            # silent dashboard
```

### Recording tips

- Camera at **hip height, 2–3 m away**, full body in frame, steady (prop it up)
- **Side view** for depth, back angle and heels. **Front view** for knee cave.
- **Push-ups: always side view**, camera at floor level, whole body from head to feet in frame
- Good light, fitted clothes, and **socks or barefoot**: loose footwear can confuse the heel check

## Project structure

| File | What it does |
| --- | --- |
| `run_coach.py` | Runs the full pipeline on one video |
| `step1_pose_video.py` | Draws the raw pose skeleton (a starting point for learning) |
| `step2_rep_counter.py` | Simple rep counter with a HUD |
| `step3_form_score.py` | Squat form rules, scoring, no-rep detection, view detection |
| `pushup_form_score.py` | Push-up form rules, scoring and no-rep detection (same outputs as Step 3) |
| `pendulum_tracking.py` | Dependency-free pendulum calibration, cycle counting and scoring |
| `pendulum_form_score.py` | Pendulum video analysis and shared voice/dashboard report |
| `step4_voice_coach.py` | Writes and speaks the coaching cues, mixes the audio |
| `step5_dashboard.py` | Renders the analytics dashboard video |
| `pose_utils.py` | Shared helpers: model, smoothing, angles, drawing |

Each step can also be run on its own: `python step3_form_score.py squat.mp4`.

Pendulum videos must be inside the project, and its Python runner must be launched from the project root. Inputs and generated outputs are resolved before access to reject paths outside the project. Run the dependency-free Python regression tests with `python -m unittest discover -s tests -p "test_*.py"`. The optional parity test also runs Node.js to compare browser and Python results from identical landmarks. Browser tests: `cd website` then `npm test`.

## Limitations

- The Python pipeline works on recorded videos; the browser version uses a live webcam.
- From the side it can't see knees caving in; from the front it can't judge back angle well.
- A rounded back can't be detected from shoulder and hip points alone.
- Thresholds are general defaults. Everyone's squat is a little different, so calibrate them for each person.
- This is form feedback for training, not medical advice.

## Ideas for next steps

Lunges and pull-ups · per-person calibration · fatigue detection · a learned scoring model

## License

MIT. See [LICENSE](LICENSE).

### Elbow flexion

Use `python run_coach.py videos/curl.mp4 --exercise elbow-flexion --arm left` (or `right`). Stand tall in a side or slightly oblique view with the selected shoulder, elbow, wrist and hip visible. Start comfortably extended, curl toward the shoulder with the upper arm near your side, hold for two observed seconds and lower slowly to the start. One completed cycle is one rep. Reference guidance is 3 sets of 8, 3 days per week; this is not enforced. Pose landmarks cannot verify load, contact or pain; no weight is prescribed. Tracking pauses during brief visibility gaps and resets after sustained loss or multiple people.


### Crossover arm stretch

Select **Crossover arm stretch** and the anatomical left or right arm (the preview is mirrored). Face the camera with both shoulders and hips and the selected elbow and wrist visible. Bring the upper arm across the chest and hold steadily for 30 observed seconds. Release the arm and rest for 30 observed seconds before another hold. The reference program suggests four holds per side; this is guidance rather than an enforced prescription. Tracking pauses during missing frames, and prolonged loss or multiple people cancels an unfinished hold. A completed hold is counted only once and only when its observable stability score is at least 60. The score describes visible upper-arm and torso stability, not hand pressure, contact, pain, passive force, or clinical range of motion.

For an offline video inside the project, run `python run_coach.py videos/stretch.mp4 --exercise crossover-arm-stretch --arm left`. Use a separate set for the other arm. The dashboard charts observed hold and released-rest progress in seconds. The same visibility and tracking limitations apply to video analysis.


### Passive external rotation

Select **Passive external rotation** and your anatomical left or right arm (the preview is mirrored). Use a front or slightly oblique camera view with both shoulders and hips and the selected elbow and forearm visible; avoid pointing the forearm toward the camera. Hold a comfortable neutral position briefly for calibration, then gently move the wrist outward while keeping your elbow by your side and hips facing forward. The tracker counts one 30-second observed hold with a stability score of at least 60, then requires a return to neutral and 30 seconds of observed released rest. Brief tracking loss pauses timing; prolonged loss cancels an incomplete hold. Four holds per side are reference guidance.

This image-plane proxy cannot verify stick contact, passive force, pain, or a clinical 3D rotation angle. Do not force a greater range for a score. For an offline video inside this project, run `python run_coach.py VIDEO --exercise passive-external-rotation --arm left` (or `right`). The standalone analysis is `python external_rotation_form_score.py VIDEO --arm left`.

### Sleeper stretch

Select the anatomical arm and lie on your side with the affected shoulder underneath. Use an oblique view with the selected shoulder, hip, elbow and wrist visible. Keep the bent forearm raised and still briefly for calibration, then use the other hand to gently lower the forearm without bending or pressing on the wrist. Hold for 30 observed seconds, return and relax for 30 observed seconds before another hold. The reference suggests four repetitions, three times daily. Reposition if the arm is hidden.

The camera uses visible forearm lowering and stability as an image-plane proxy; it cannot verify which shoulder is underneath, support, pressure, passive force, pain, wrist alignment or clinical 3D rotation. Do not increase movement or force for a score. Missing frames pause timing; prolonged loss or multiple people discard an unfinished hold. Offline: `python run_coach.py VIDEO --exercise sleeper-stretch --arm left` (or `right`).

### Elbow extension

Choose the moving arm and use a side or slightly oblique view with the shoulder, hip, elbow and wrist visible. Stand tall with the upper arm raised, elbow bent and weight behind the head; support the upper arm with the other hand. Hold that starting pose briefly, extend overhead, hold for two observed seconds, then lower slowly to the bent start. Keep the abdomen tight and avoid arching. The tracker estimates visible motion only; it cannot verify load, hand support, abdominal activation, or back arch.

### Scapula setting: guided timer

Lie face down with your arms by your sides. Gently draw your shoulder blades together and down, ease halfway, and hold for 10 seconds with your neck relaxed. Relax and repeat 10 times. In the browser, select **Scapula setting**, start the camera session, then use **Start 10s hold** and **Relax / next hold** for each repetition. The camera only checks coarse visible positioning; it cannot verify that you are face down or that your shoulder blades moved. Holds are self-confirmed timed completions, with no form score.

For recorded video, provide manually confirmed start times in seconds, separated by commas, strictly more than 10 seconds apart:

```sh
python run_coach.py videos/holds.mp4 --exercise scapula-setting --hold-starts 0,15,30
```

Each timestamp is used once. Missing or invalid positioning pauses the timer, and prolonged tracking loss cancels that unfinished hold rather than automatically retrying.
