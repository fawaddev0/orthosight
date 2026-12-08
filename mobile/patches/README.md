# MediaPipe GPU inference

`expo-mediapipe-pose@0.3.0.patch` adds the optional Android camera prop
`poseModelDelegate: 'CPU' | 'GPU'`. Bun applies the patch during installation
through `patchedDependencies` in `package.json`. The patch includes native code,
TypeScript source, and compiled JavaScript and declarations used by the package.

The coach requests GPU with the existing Lite model and frame limits. Android
tries GPU initialization, then retries CPU once if initialization throws. If CPU
initialization also fails, the existing model initialization error ends the session.
GPU inference errors after initialization still use the existing inference error
path. Frame metadata reports the delegate that actually initialized. Creation,
inference, and cleanup remain on the same native worker thread.

Other Android consumers default to CPU when the prop is omitted. The prop is not
forwarded to iOS, which retains the dependency's existing GPU implementation.

Changing the native patch requires rebuilding the Android development app; a
Metro reload alone does not update Kotlin code. Set the coach's
`poseModelDelegate` to `CPU` for a controlled comparison using the same model and
frame limits. `EXPO_PUBLIC_COACH_METRICS=1` enables existing diagnostics, whose
frame samples include the actual delegate. No speedup is established until a
device comparison is performed.

Implementation checks: mobile lint, typecheck, and Android ARM64 debug assembly
passed. Automated and workout tests were omitted at the user's request.
