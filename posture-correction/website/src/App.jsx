import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Check, ChevronDown, Expand, Flame, Gauge, Play, RotateCcw, ShieldCheck, Sparkles, Square, Timer, X } from 'lucide-react'
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { toPixelPoints } from './core/geometry.js'
import { EXERCISE_OPTIONS } from './core/exercise-options.js'
import { createExerciseTracker } from './core/exercise-tracker.js'
import { BodyTracker, drawBody } from './core/body-tracking.js'
import { countingBodies, summarizeReps } from './core/session.js'
import { parseLaunchOptions } from './integration/launch-options.js'
import { Button } from './components/ui/button.jsx'

export default function App() {
  const videoRef = useRef(null), canvasRef = useRef(null), landmarkerRef = useRef(null), streamRef = useRef(null), rafRef = useRef(0)
  const stateRef = useRef(null)
  const generationRef = useRef(0)
  const [bodyStatus, setBodyStatus] = useState('Searching for person…')
  const [launch] = useState(() => parseLaunchOptions(window.location.search))
  const [exercise, setExercise] = useState(launch.exercise)
  useEffect(() => {
    if (launch.embedded && window.parent !== window) {
      window.parent.postMessage({ type: 'orthosight:coach-ready', version: 1 }, window.location.origin)
    }
  }, [launch])
  const [pendulumArm, setPendulumArm] = useState('left')
  const [pendulumMode, setPendulumMode] = useState('forward-backward')
  const [status, setStatus] = useState('ready')
  const [error, setError] = useState('')
  const [snapshot, setSnapshot] = useState({ reps: 0, good: 0, score: '—', phase: 'READY', depth: '—', cue: 'Start a session to begin', fps: 0, view:'—' })
  const [elapsed, setElapsed] = useState(0)
  const [sessionReps, setSessionReps] = useState([])
  const [cameraList, setCameraList] = useState([])
  const [cameraId, setCameraId] = useState('')
  const lastUiRef = useRef(0)

  const clearCanvas = useCallback(() => {
    const c = canvasRef.current
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
  }, [])

  const stopCamera = useCallback(() => {
    generationRef.current++
    cancelAnimationFrame(rafRef.current)
    landmarkerRef.current?.close()
    landmarkerRef.current = null
    stateRef.current = null
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    clearCanvas()
    setStatus('ready')
  }, [clearCanvas])

  useEffect(() => () => {
    generationRef.current++
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    landmarkerRef.current?.close()
  }, [])

  const start = async () => {
    const generation = ++generationRef.current
    setSessionReps([]); setElapsed(0)
    setSnapshot({ reps:0, good:0, score:'—', phase:'READY', depth:'—', cue:'Start a session to begin', fps:0, view:'—' })
    setError(''); setStatus('loading')
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const cams = devices.filter(d => d.kind === 'videoinput')
      setCameraList(cams)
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
      // Keep the WASM runtime in lockstep with the installed JS package; mixing
      // MediaPipe versions can fail during native task initialization.
      const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm')
      if (generation !== generationRef.current) return
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        // CPU avoids WebGL delegate failures on browsers with unsupported or
        // blocked GPU contexts. MediaPipe still runs entirely in this browser.
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task', delegate: 'CPU' },
        runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.55, minTrackingConfidence: 0.55,
      })
      if (generation !== generationRef.current) { landmarker.close(); return }
      landmarkerRef.current = landmarker
      const tracker = createExerciseTracker(exercise, { arm: pendulumArm, mode: pendulumMode })
      stateRef.current = { tracker, body: new BodyTracker(), lastVideoTime: -1, coach: tracker.coach, frame: 0, startedAt: performance.now(), lastFrame: 0, fps: 0 }
      setSessionReps([]); setElapsed(0); setStatus('active')
      loop()
    } catch (e) {
      if (generation !== generationRef.current) return
      streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null
      if (videoRef.current) videoRef.current.srcObject = null
      setStatus('ready')
      const details = e?.message || (typeof e === 'string' ? e : JSON.stringify(e)) || 'Unknown initialization error'
      setError(e?.name === 'NotAllowedError' ? 'Allow camera access in your browser, then try again.' : `Could not start camera or pose model: ${details}`)
    }
  }

  const loop = useCallback(() => {
    const video = videoRef.current, canvas = canvasRef.current, state = stateRef.current, lm = landmarkerRef.current
    if (!video || !canvas || !state || !lm || video.readyState < 2) { rafRef.current = requestAnimationFrame(loop); return }
    const w = video.videoWidth, h = video.videoHeight
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const ctx = canvas.getContext('2d')
    const now = performance.now()
    if (video.currentTime === state.lastVideoTime) {
      if (state.lastFrame && now - state.lastFrame > 800) { clearCanvas(); setBodyStatus('Camera paused. Waiting for video…') }
      rafRef.current = requestAnimationFrame(loop); return
    }
    state.lastVideoTime = video.currentTime
    let result
    try { result = lm.detectForVideo(video, now) } catch (e) { stopCamera(); setError(`Pose tracking stopped: ${e?.message || 'Unknown error'}`); return }
    const bodies = (result.landmarks || []).map(body => toPixelPoints(body, w, h))
    const body = state.body.update(bodies, w, h, now, exercise, { arm: pendulumArm, mode: pendulumMode })
    if (body.subjectChanged) state.tracker.resetTracking()
    const tracking = state.tracker.update(countingBodies(bodies, body.subjectChanged), w, h, now / 1000)
    ctx.clearRect(0, 0, w, h)
    drawBody(ctx, body, PoseLandmarker.POSE_CONNECTIONS, w, h)
    if (tracking.rep) setSessionReps(r => [...r, tracking.rep])
    if (now - lastUiRef.current > 150 || tracking.rep) {
      lastUiRef.current = now
      setBodyStatus(body.message)
      setSnapshot(s => ({ ...s, phase: tracking.phase, depth: tracking.depth, progress: tracking.progress, canRelease: tracking.canRelease, cue: tracking.cue, view: tracking.view, fps: Math.round(state.fps) }))
    }
    state.frame++
    if (state.lastFrame) state.fps = state.fps * 0.9 + (1000 / (now - state.lastFrame)) * 0.1
    state.lastFrame = now
    if (now - state.startedAt > 1000) setElapsed(Math.floor((now - state.startedAt) / 1000))
    rafRef.current = requestAnimationFrame(loop)
  }, [exercise, pendulumArm, pendulumMode, stopCamera, clearCanvas])

  const finish = () => {
    stopCamera()
    setSnapshot(s => ({ ...s, phase:'COMPLETE', cue:'Session complete — great work.' }))
  }
  const reset = () => { stopCamera(); setSnapshot({ reps:0, good:0, score:'—', phase:'READY', depth:'—', cue:'Start a session to begin', fps:0, view:'—' }); setSessionReps([]); setElapsed(0) }
  const selectExercise = next => { if (status === 'ready' && exercise !== next) { reset(); setExercise(next) } }
  const selectPendulumOption = (setter, value) => { if (status === 'ready') { reset(); setter(value) } }
  const pendulumTip = pendulumMode === 'forward-backward' ? 'Side view; moving arm toward the camera' : 'Front view; moving arm clear of your body'
  const time = `${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`
  const summary = summarizeReps(sessionReps)
  const selected = EXERCISE_OPTIONS.find(option => option.id === exercise)
  const isHold = selected.hold === true
  const isGuided = selected.guided === true
  const viewTip = exercise === 'pendulum' ? pendulumTip : selected.tip
  const setup = exercise === 'pendulum' ? `${pendulumTip}. Lean forward with one hand supported; let the selected arm hang freely. One rep is one full swing cycle.` : selected.setup

  return <div className="app-shell">
    <main className="main-wrap">
      <section className="workout-grid">
        <div className="camera-column">
          <div className="camera-card">
            <div className="camera-stage">
              <video ref={videoRef} className={status==='active'?'video active':'video'} muted playsInline />
              <canvas ref={canvasRef} className="pose-canvas" />
              {status!=='active' && <div className="camera-placeholder"><div className="placeholder-orbit"><div className="orbit-core"><Camera size={27}/></div><span className="orbit-dot one"/><span className="orbit-dot two"/><span className="orbit-dot three"/></div><p className="placeholder-title">Your space is ready</p><p className="placeholder-copy">{setup}</p>{error && <p className="error-text">{error}</p>}</div>}
              <div className="camera-label"><span className="live-indicator"/>{status==='active'?'LIVE ANALYSIS':'CAMERA PREVIEW'}</div>
              <button className="icon-button expand-button" aria-label="Expand camera"><Expand size={16}/></button>
              {status==='active' && <div className="camera-bottom"><span><span className="green-dot"/> {bodyStatus}</span><span>{snapshot.fps} FPS · PRIVATE SESSION</span></div>}
            </div>
          </div>
        </div>

        <aside className="coach-column" tabIndex={0} aria-label="Workout controls and session">
          <div className="panel camera-control-panel">
          <div className="camera-note"><ShieldCheck size={15}/><span>Your video stays on this device. Frames are processed locally and never uploaded.</span></div>

<div className="camera-controls"><div className="select-wrap"><Camera size={15}/><select value={cameraId} onChange={e=>setCameraId(e.target.value)} aria-label="Camera" disabled={status!=='ready'}><option value="">Default camera</option>{cameraList.map(d=><option key={d.deviceId} value={d.deviceId}>{d.label||'Camera'}</option>)}</select><ChevronDown size={14}/></div><div className="control-spacer"/>{status==='active'?<><button className="button button-quiet" onClick={reset}><RotateCcw size={15}/> Reset</button><button className="button button-stop" onClick={finish}><Square size={13} fill="currentColor"/> Finish set</button></>:<Button className="button button-primary" onClick={start} disabled={status==='loading'}>{status==='loading'?<span className="spinner"/>:<Play size={15} fill="currentColor"/>}{status==='loading'?'Starting…':'Start session'}</Button>}</div>
          </div>
          <div className="panel exercise-panel">
            <div className="panel-label">CHOOSE YOUR MOVEMENT <ChevronDown size={14}/></div>
            <div className="exercise-switch">{EXERCISE_OPTIONS.map(option => <button key={option.id} disabled={status!=='ready'} className={exercise===option.id?'exercise-option chosen':'exercise-option'} aria-pressed={exercise===option.id} onClick={()=>selectExercise(option.id)}>
              <span className="exercise-icon">{option.icon}</span><span><b>{option.label}</b><small>{option.target}</small></span>{exercise===option.id&&<Check size={16} className="chosen-check"/>}
            </button>)}</div>
            {selected.arm&&<div className="pendulum-options">
              <label>Moving arm<select value={pendulumArm} disabled={status!=='ready'} onChange={e=>selectPendulumOption(setPendulumArm,e.target.value)}><option value="left">Left arm</option><option value="right">Right arm</option></select></label>
              {exercise==='pendulum'&&<label>Movement<select value={pendulumMode} disabled={status!=='ready'} onChange={e=>selectPendulumOption(setPendulumMode,e.target.value)}><option value="forward-backward">Forward / backward</option><option value="side-to-side">Side to side</option></select></label>}
              <p>Choose your own left or right arm, even in the mirrored preview. Changing arm or movement starts a new set.</p><p>{setup}</p>
              {isHold&&<p>The camera measures visible stability; it cannot verify support pressure, passive force, pain, or clinical range of motion.</p>}
            </div>}
            {isGuided&&<p>GUIDED · Self-confirmed timing. The camera cannot verify shoulder blade movement or whether you are face down.</p>}
            <div className="view-tip"><Sparkles size={14}/><span>Best results: <b>{viewTip}</b></span></div>
          </div>

          <div className="panel live-panel"><div className="panel-top"><div className="panel-title"><span className="live-pip"/> LIVE SESSION <span className="phase-chip">{snapshot.phase}</span>{exercise!=='pushup'&&snapshot.view!=='—'&&<span className="view-chip">{snapshot.view.toUpperCase()} VIEW</span>}</div><div className="timer"><Timer size={14}/>{time}</div></div><div className="metrics-grid"><div className="metric"><span className="metric-label">{isHold?'TOTAL HOLDS':'TOTAL REPS'}</span><strong>{String(summary.total).padStart(2,'0')}</strong><small>{isGuided?'Self-confirmed timed holds':`Only Good and Best ${isHold?'holds':'reps'} count`}</small></div><div className="metric"><span className="metric-label">{isGuided?'ASSESSMENT':isHold?'STABILITY SCORE':'FORM SCORE'}</span><strong>{isGuided?'Not assessed':summary.score}<small className="score-max">{isGuided||summary.score==='—'?'':' / 100'}</small></strong><small>{isGuided?'self-confirmed timing':summary.total?'session average':'average'}</small></div></div>{!isGuided&&<div className="quality-progress" aria-label={`Rep quality: ${summary.good} good, ${summary.bad} bad`}><div className="quality-progress-heading"><span>GOOD: {summary.good} ({Math.round(summary.goodPercent)}%)</span><span>BAD: {summary.bad} ({Math.round(summary.badPercent)}%)</span></div><div className="quality-track" role="img" aria-label={`${Math.round(summary.goodPercent)} percent good, ${Math.round(summary.badPercent)} percent bad`}><div className="quality-fill-good" style={{width:`${summary.goodPercent}%`}}/><div className="quality-fill-bad" style={{width:`${summary.badPercent}%`}}/></div></div>}<div className="depth-block"><div className="depth-heading"><span>{isHold?(snapshot.phase==='REST'?'REST REMAINING':'HOLD REMAINING'):exercise==='pendulum'?'SWING OFFSET':exercise==='squat'?snapshot.view==='front'?'HIP-DROP ESTIMATE':'KNEE ANGLE':'ELBOW ANGLE'}</span><span>{snapshot.depth}</span></div><div className="depth-track"><div className="depth-fill" style={{width:(selected.arm||isGuided)?`${snapshot.progress||0}%`:snapshot.depth==='—'?'0%':`${Math.max(0,Math.min(100,(180-parseInt(snapshot.depth))/1.1))}%`}}/>{!selected.arm&&!isGuided&&<i/>}</div><div className="depth-ticks"><span>{isHold?'START':['elbow-flexion','elbow-extension'].includes(exercise)?'HOLD PROGRESS':exercise==='pendulum'?'OUTWARD':'STANDING'}</span><span>{isHold?`${selected.holdSeconds||30} SECONDS OBSERVED`:['elbow-flexion','elbow-extension'].includes(exercise)?'2 SECONDS OBSERVED':exercise==='pendulum'?'RETURN · FULL CYCLE':'DEPTH GUIDE · ~100°'}</span></div></div>{isGuided&&status==='active'&&<div><button className="button button-primary" disabled={snapshot.phase!=='READY'} onClick={()=>{stateRef.current?.tracker.requestStart(); setSnapshot(s=>({...s,phase:'STARTING'}))}}>Start 10s hold</button> <button className="button button-quiet" disabled={!snapshot.canRelease} onClick={()=>{stateRef.current?.tracker.requestRelease(); setSnapshot(s=>({...s,phase:'POSITION'}))}}>Relax / next hold</button></div>}<div className="cue-box"><div className="cue-icon"><Sparkles size={15}/></div><div><small>COACH’S NOTE</small><p>{snapshot.cue}</p></div></div></div>

          <div className="panel set-panel"><div className="set-head"><div><div className="panel-label">THIS SET</div><b>{sessionReps.length?`${sessionReps.length} ${isHold?'hold':'rep'}${sessionReps.length===1?'':'s'}`:`Waiting for your first ${isHold?'hold':'rep'}`}</b></div>{!isGuided&&<span className="set-badge"><Flame size={13}/>{sessionReps.filter(r=>r.category==='Best').length} BEST</span>}</div>{sessionReps.length?<div className="rep-list">{!isGuided&&<div className="quality-summary">{['Best','Good','Bad'].map(c => <span key={c} className={`quality-label quality-${c.toLowerCase()}`}>{c}: {sessionReps.filter(r=>r.category===c).length}</span>)}</div>}{sessionReps.slice(-4).map((r,i)=><div className="rep-row" title={r.cue} key={`${r.rep}-${i}`}><span className={`rep-quality quality-${r.category.toLowerCase()}`}>{r.category === 'Timed' ? <Timer size={13}/> : r.category === 'Best' ? <Sparkles size={13}/> : r.category === 'Good' ? <Check size={13}/> : <X size={13}/>}</span><span>{isHold?'HOLD':'REP'} {String(r.rep).padStart(2,'0')}</span><span className="rep-cue"><b className={`quality-label quality-${r.category.toLowerCase()}`}>{r.category}</b></span><b>{r.category==='Timed'?'10s':<>{r.score}<small>/100</small></>}</b></div>)}</div>:<div className="empty-set"><div className="empty-line"/><span>{isHold?'HOLD HISTORY':'REP HISTORY'} APPEARS HERE</span><div className="empty-line"/></div>}</div>
      <section className="bottom-strip"><div className="bottom-icon"><Gauge size={17}/></div><div><b>Built around your movement</b><p>{isGuided?'Guided holds are self-confirmed and do not receive a form score.':'Reps scoring 60 or above count. Range, control and exercise-specific posture guide each rating.'}</p></div><div className="bottom-spacer"/><span className="model-chip"><span/> MEDIAPIPE POSE</span><span className="version-chip">BETA 01</span></section>
    <footer><span>FORM STUDIO <span className="footer-sep">/</span> MOVEMENT INTELLIGENCE</span><span>TAKE IT ONE REP AT A TIME <span className="footer-mark">✳</span></span></footer>
        </aside>
      </section>
    </main>
  </div>
}
