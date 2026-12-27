import { ToastQueue } from '../../components/ToastQueue'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { toPixelPoints } from './core/geometry.js'
import { CrossoverTracker } from './core/crossover-tracker.js'
import { BodyTracker, drawBody } from './core/body-tracking.js'
import { SkeletonOverlay } from './core/skeleton-overlay.js'
import { crossoverLandmarks } from './core/exercise-landmarks.js'
import { CoachFeedbackController } from './core/coach-feedback.js'
import { createPostureSpeech } from './core/posture-speech'
import { countingBodies, summarizeReps } from './core/session.js'
import { HOLD_SECONDS, REST_SECONDS } from './core/tracking-policy.js'

const initial = { phase: 'READY', depth: '—', progress: 0, cue: 'Start a session to begin', fps: 0 }

export function WorkoutScreen({ onBack }) {
  const videoRef = useRef(null), canvasRef = useRef(null), landmarkerRef = useRef(null), streamRef = useRef(null), rafRef = useRef(0)
  const stateRef = useRef(null), generationRef = useRef(0), lastUiRef = useRef(0)
  const [speech] = useState(createPostureSpeech)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [arm, setArm] = useState('left')
  const [status, setStatus] = useState('ready')
  const [error, setError] = useState('')
  const [bodyStatus, setBodyStatus] = useState('Searching for person…')
  const [snapshot, setSnapshot] = useState(initial)
  const [elapsed, setElapsed] = useState(0)
  const [reps, setReps] = useState([])
  const [cameraList, setCameraList] = useState([])
  const [cameraId, setCameraId] = useState('')

  const stopCamera = useCallback(() => {
    generationRef.current++
    speech.reset()
    cancelAnimationFrame(rafRef.current)
    landmarkerRef.current?.close()
    landmarkerRef.current = null
    stateRef.current?.overlay.reset('stop')
    stateRef.current?.feedback.reset()
    stateRef.current = null
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    const canvas = canvasRef.current
    if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    setStatus('ready')
  }, [speech])

  useEffect(() => () => {
    generationRef.current++
    speech.reset()
    cancelAnimationFrame(rafRef.current)
    stateRef.current?.overlay.reset('unmount')
    stateRef.current = null
    streamRef.current?.getTracks().forEach(t => t.stop())
    landmarkerRef.current?.close()
  }, [speech])

  const loop = useCallback(function runFrame() {
    const video = videoRef.current, canvas = canvasRef.current, state = stateRef.current, lm = landmarkerRef.current
    if (!video || !canvas || !state || !lm) return
    const now = performance.now()
    const track = streamRef.current?.getVideoTracks?.()[0]
    if (track && track.readyState === 'ended') { stopCamera(); setError('Camera stopped. Start the session again.'); return }
    const w = video.videoWidth, h = video.videoHeight
    const dimensionsChanged = w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)
    if (dimensionsChanged) { state.overlay.reset('dimensions'); state.bodyContext = null; canvas.width = w; canvas.height = h; state.lastDraw = null }
    const ctx = canvas.getContext('2d')
    if (video.readyState < 2 || video.currentTime === state.lastVideoTime) {
      if (state.lastFrame && now - state.lastFrame > 150) {
        const paused = state.tracker.pause(now / 1000, 'camera-gap', 'Waiting for camera frames', { unknown: true })
        state.feedback.update(paused, now, false)
        speech.update({ now, reliable: false, phase: paused.phase, observedIssue: null, issue: state.feedback.issue, transition: false })
        if (!state.cameraPaused || now - lastUiRef.current > 150) {
          state.cameraPaused = true; lastUiRef.current = now
          setSnapshot(s => ({ ...s, phase: paused.phase, depth: paused.depth, progress: paused.progress, measurementStatus: 'paused', pauseReason: 'camera-gap' }))
        }
      }
      const display = state.overlay.snapshot(now)
      const drawKey = `${display.state}:${display.alphas.join(',')}`
      if (state.bodyContext && drawKey !== state.lastDraw) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        drawBody(ctx, state.bodyContext, state.definition.connections, canvas.width, canvas.height, display)
        state.lastDraw = drawKey
      }
      if (state.lastFrame && now - state.lastFrame > 800) setBodyStatus('Camera paused. Waiting for video…')
      rafRef.current = requestAnimationFrame(runFrame); return
    }
    if (!Number.isFinite(video.currentTime) || video.currentTime < state.lastVideoTime) state.overlay.reset('timestamp')
    state.lastVideoTime = video.currentTime
    let result
    try { result = lm.detectForVideo(video, now) } catch (e) { stopCamera(); setError(`Pose tracking stopped: ${e?.message || 'Unknown error'}`); return }
    const bodies = (result.landmarks || []).map(body => toPixelPoints(body, w, h))
    const body = state.body.update(bodies, w, h, now, 'crossover-arm-stretch', { arm })
    if (body.subjectChanged && bodies.length === 1) state.tracker.resetTracking('person-discontinuity')
    const tracking = state.tracker.update(countingBodies(bodies, body.subjectChanged, body.continuity), w, h, now / 1000, body.subjectChanged ? 'discontinuity' : body.continuity)
    state.cameraPaused = false
    const cue = state.feedback.update(tracking, now)
    speech.update({ now, reliable: !tracking.issueUnknown && tracking.pauseReason !== 'person-discontinuity', phase: tracking.phase, observedIssue: tracking.issueKey ?? null, issue: state.feedback.issue, transition: Boolean(tracking.transition) })
    const displayNow = performance.now()
    state.overlay.observe(body, displayNow, { frameId: ++state.frameId, width: w, height: h, bodyCount: bodies.length, subjectChanged: body.subjectChanged })
    const display = state.overlay.snapshot(displayNow)
    state.bodyContext = body
    state.lastDraw = `${display.state}:${display.alphas.join(',')}`
    ctx.clearRect(0, 0, w, h)
    drawBody(ctx, body, state.definition.connections, w, h, display)
    if (tracking.rep) setReps(r => [...r, tracking.rep])
    if (now - lastUiRef.current > 150 || tracking.rep) {
      lastUiRef.current = now
      setBodyStatus(body.message)
      setSnapshot({ phase: tracking.phase, depth: tracking.depth, progress: tracking.progress, cue, measurementStatus: tracking.measurementStatus, pauseReason: tracking.pauseReason, landmarksVisible: body.landmarksVisible, fps: Math.round(state.fps) })
    }
    if (state.lastFrame) state.fps = state.fps * 0.9 + (1000 / (now - state.lastFrame)) * 0.1
    state.lastFrame = now
    if (now - state.startedAt > 1000) setElapsed(Math.floor((now - state.startedAt) / 1000))
    rafRef.current = requestAnimationFrame(runFrame)
  }, [arm, stopCamera, speech])

  const start = async () => {
    const generation = ++generationRef.current
    setReps([]); setElapsed(0); setSnapshot(initial); setError(''); setStatus('loading')
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      if (generation !== generationRef.current) return
      setCameraList(devices.filter(d => d.kind === 'videoinput'))
      const stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: cameraId || undefined, width: { ideal: 720 }, height: { ideal: 1280 }, aspectRatio: { ideal: 9 / 16 }, facingMode: 'user' }, audio: false })
      if (generation !== generationRef.current) { stream.getTracks().forEach(t => t.stop()); return }
      streamRef.current = stream
      const video = videoRef.current
      video.srcObject = stream
      await video.play()
      if (generation !== generationRef.current) return
      const updatedDevices = await navigator.mediaDevices.enumerateDevices()
      if (generation !== generationRef.current) return
      setCameraList(updatedDevices.filter(d => d.kind === 'videoinput'))
      const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm')
      if (generation !== generationRef.current) return
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task', delegate: 'CPU' },
        runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.55, minTrackingConfidence: 0.55,
      })
      if (generation !== generationRef.current) { landmarker.close(); return }
      landmarkerRef.current = landmarker
      const definition = crossoverLandmarks(arm)
      const startedAt = performance.now()
      lastUiRef.current = 0
      stateRef.current = { definition, tracker: new CrossoverTracker({ arm }), body: new BodyTracker(), overlay: new SkeletonOverlay(definition.connections, definition.indexes), feedback: new CoachFeedbackController(startedAt), bodyContext: null, cameraPaused: false, lastDraw: null, frameId: 0, lastVideoTime: -1, startedAt, lastFrame: 0, fps: 0 }
      speech.update({ now: startedAt, reliable: false, phase: 'READY', observedIssue: null, issue: null, transition: false })
      setReps([]); setElapsed(0); setStatus('active'); loop()
    } catch (e) {
      if (generation !== generationRef.current) return
      streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null
      if (videoRef.current) videoRef.current.srcObject = null
      setStatus('ready')
      const details = e?.message || (typeof e === 'string' ? e : JSON.stringify(e)) || 'Unknown initialization error'
      setError(e?.name === 'NotAllowedError' ? 'Allow camera access in your browser, then try again.' : `Could not start camera or pose model: ${details}`)
    }
  }
  const reset = () => { stopCamera(); setSnapshot(initial); setReps([]); setElapsed(0) }
  const finish = () => { stopCamera(); setSnapshot(s => ({ ...s, phase: 'COMPLETE', cue: 'Session complete — great work.' })) }
  const statusLabel = snapshot.phase === 'COMPLETE' ? 'Complete' : snapshot.phase === 'REST' ? (snapshot.measurementStatus === 'paused' ? 'Rest paused' : 'Resting') : snapshot.phase === 'HOLD' ? (snapshot.measurementStatus === 'paused' ? 'Hold paused' : 'Holding — counting') : snapshot.measurementStatus === 'paused' ? 'Tracking paused' : 'Ready'
  const pauseMessages = { 'missing-joints': 'Show both shoulders, hips, and your selected elbow and wrist.', 'tracking-uncertain': 'Waiting for a clear view of your shoulders and hips.', 'camera-gap': 'Waiting for camera frames.', 'framing': 'Face the camera and move slightly closer.', 'torso-drift': 'Keep your torso steady.', 'position-uncertain': 'Adjust your arm across your chest.', 'release-pending': 'Checking your arm position.', 'rest-not-released': 'Relax and release your arm.', 'person-discontinuity': 'Tracking changed. Set up again.' }
  const summary = summarizeReps(reps)
  const time = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  return <main className="workout-screen">
    <header className="workout-header"><button type="button" className="assessment-button video-back" onClick={() => { stopCamera(); onBack() }}>Back to video</button><h1>Crossover Arm Stretch</h1></header>
    <div className="workout-layout">
      <section className="workout-camera" aria-label="Camera preview">
        <video ref={videoRef} className={status === 'active' ? 'workout-video active' : 'workout-video'} muted playsInline />
        <canvas ref={canvasRef} className="workout-canvas" />
        {status !== 'active' && <div className="workout-placeholder"><strong>Your space is ready</strong><p>Face the camera. Bring your selected upper arm across your chest and hold for {HOLD_SECONDS} seconds. Release and rest for {REST_SECONDS} seconds. Hold the upper arm without pressing on the elbow.</p></div>}
        {status === 'active' && <p className="workout-camera-status">{bodyStatus} · {snapshot.fps} FPS</p>}
      </section>
      <div className="workout-controls">
        <section className="workout-panel workout-readout" aria-label="Workout guidance">
          <h2>Coach’s note</h2>
          <div className="workout-readout-status">{status === 'active' ? statusLabel : snapshot.phase === 'COMPLETE' ? 'Complete' : 'Ready'}</div>
          {(snapshot.phase === 'HOLD' || snapshot.phase === 'REST') && <div className="workout-readout-timer" aria-label={`${snapshot.phase === 'REST' ? 'Rest' : 'Hold'} remaining`}>{snapshot.depth}</div>}
          <p className="workout-readout-cue" aria-live="polite" aria-atomic="true">{snapshot.cue}</p>
          {status === 'active' && <p className="workout-readout-detail">{snapshot.measurementStatus === 'paused' ? pauseMessages[snapshot.pauseReason] || 'Measurement paused.' : snapshot.landmarksVisible ? 'Joints visible' : 'Show both shoulders, hips, and your selected elbow and wrist.'}</p>}
        </section>
        <section className="workout-panel"><p>Your video stays on this device. Frames are processed locally.</p>
          <label><input type="checkbox" checked={voiceEnabled} onChange={e => { setVoiceEnabled(e.target.checked); speech.setEnabled(e.target.checked); if (e.target.checked && status === 'active') speech.update({ now: performance.now(), reliable: false, phase: 'READY', observedIssue: null, issue: null, transition: false }) }} /> Voice feedback</label>
          <label>Camera<select aria-label="Camera" value={cameraId} onChange={e => setCameraId(e.target.value)} disabled={status !== 'ready'}><option value="">Default camera</option>{cameraList.map(d => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Camera'}</option>)}</select></label>
          <label>Moving arm<select aria-label="Moving arm" value={arm} disabled={status !== 'ready'} onChange={e => { reset(); setArm(e.target.value) }}><option value="left">Left arm</option><option value="right">Right arm</option></select></label>
          <p>Choose your own left or right arm, even in the mirrored preview. Changing arm starts a new set.</p>
          <div className="toast-stack"><ToastQueue variant="error" message={error || null} /></div>
          <div className="workout-actions">{status === 'active' ? <><button type="button" onClick={reset}>Reset</button><button type="button" onClick={finish}>Finish set</button></> : <button type="button" onClick={start} disabled={status === 'loading'}>{status === 'loading' ? 'Starting…' : 'Start session'}</button>}</div>
        </section>
        <section className="workout-panel"><div className="workout-row"><h2>Live session</h2><span>{snapshot.phase} · {time}</span></div>
          <div className="workout-metrics"><div><span>Total holds</span><strong>{String(summary.total).padStart(2, '0')}</strong><small>Every completed {HOLD_SECONDS}-second hold counts</small></div></div>
          <div className="workout-row"><span>{snapshot.phase === 'REST' ? 'Rest remaining' : 'Hold remaining'}</span><span>{snapshot.depth}</span></div>
          <progress aria-label={snapshot.phase === 'REST' ? 'Rest progress' : 'Hold progress'} max="100" value={snapshot.progress || 0} />

          <p className="workout-note">The camera measures visible stability; it cannot verify pressure, pain, passive force, or clinical range of motion.</p>
        </section>
        <section className="workout-panel"><h2>This set</h2>{reps.length ? <><p>{reps.length} completed {reps.length === 1 ? 'hold' : 'holds'}</p><ul className="workout-history">{reps.slice(-4).map((rep, index) => <li key={`${rep.rep}-${index}`}><span>Hold {rep.rep}</span><span>Completed</span></li>)}</ul></> : <p>Waiting for your first hold</p>}</section>
      </div>
    </div>
  </main>
}
