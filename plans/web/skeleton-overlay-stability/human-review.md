# Camera review

Disposition: **not reviewed**. Date: 2026-12-08. No real-camera session was available during implementation. The source confirms that a missing or weak detection previously returned null points and cleared the canvas immediately; the actual cause of reported dropouts remains unverified.

Current values: 200 ms hold, 200 ms fade, 400 ms expiry, 60 ms smoothing. No human tuning was performed. Browser/device, arms, lighting, framing, dropout category, inference cadence, perceived lag, alignment and lifecycle behavior remain unobserved. Complete the camera scenarios in plan section 10 before approval, including both arms, frame exit, reentry, multiple people, frozen video and navigation.
