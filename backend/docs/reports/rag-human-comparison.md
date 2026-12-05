# RAG output versus expected output

Run: `two-condition-authorized` · Six cases · Two supported conditions

Expected answers come from the supplied test-case JSON. Actual answers are copied from the saved RAG responses. No AI match decisions are included. Blank instructions and unspecified dosage are preserved explicitly. Reference answers are not clinically verified.

Review each expected item against the complete actual list. The two lists are not paired by position. Mark full match only when all required details and restrictions are present.

## TC-04 — Home Exercise Plan: Frozen Shoulder

**Phase:** Stage 1 (Pre-Freezing) and Stage 2 (Freezing)

**RAG status:** `ready`

**Input context:** Patient reports shoulder symptoms and is in the protection rehabilitation phase.

### Expected exercises

- **TC-04-exercise-01:** Pain-free passive ROM (PROM) and gentle active-assistive ROM (A-AROM) within protected ranges
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-04-exercise-02:** Table-top ball rolling or rag sliding in flexion, abduction, and circular patterns
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-04-exercise-03:** Codman's pendulum exercises without weights using small, gentle body-sway motions
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-04-exercise-04:** Gentle rhythmic muscle setting of shoulder, cervical, and elbow musculature
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-04-exercise-05:** Active/passive cervical ROM and active distal elbow, forearm, wrist, and hand exercises (including ball squeezing)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual exercises returned by RAG (4)

1. **Pendulum (Codman’s) exercises**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner Ch16-17, pages 490–490 · Kisner Ch16-17|p490|113
   - Evidence quote: Pendulum (Codman’s) exercises are techniques that use the effects of gravity to distract the humerus from the glenoid fossa.

2. **CAUDAL GLIDE**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner Ch16-17, pages 491–492 · Kisner Ch16-17|p491|118
   - Evidence quote: CAUDAL GLIDE. Patient position and procedure: Sitting on a firm surface and grasping the fingers under the edge. The patient then leans the trunk away from the stabilized arm (Fig. 17.8).

3. **ANTERIOR GLIDE**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner Ch16-17, pages 491–492 · Kisner Ch16-17|p491|118
   - Evidence quote: ANTERIOR GLIDE. Patient position and procedure: Sitting with both arms behind the body or lying supine supported on a solid surface. The patient then leans the body weight between the arms (Fig. 17.9).

4. **POSTERIOR GLIDE**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner Ch16-17, pages 491–492 · Kisner Ch16-17|p491|118
   - Evidence quote: POSTERIOR GLIDE. Patient position and procedure: Prone, propped up on both elbows. The body weight shifts downward between the arms (Fig. 17.10).

### Expected precautions

- **TC-04-precaution-01:** Avoid aggressive stretching during Stages 1 and 2, as inappropriately aggressive therapy during the prolonged inflammatory stage prolongs symptoms
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-04-precaution-02:** Do not add weights to pendulum exercises
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual precautions returned by RAG (2)

1. **If there is increased pain or irritability in the joint after use of these techniques, either the dosage was too strong or the techniques should not be used at this time.**
   - Source: Kisner Ch16-17, pages 490–490 · Kisner Ch16-17|p490|113
   - Evidence quote: P R E C A U T I O N : If there is increased pain or irritability in the joint after use of these techniques, either the dosage was too strong or the techniques should not be used at this time.

2. **Carefully monitor the joint reaction to the mobilization stretches; if irritability increases, vigorous stretching should not be undertaken until the chronic stage of healing.**
   - Source: Kisner Ch16-17, pages 491–492 · Kisner Ch16-17|p491|118
   - Evidence quote: P R E C A U T I O N : Carefully monitor the joint reaction to the mobilization stretches; if irritability increases, vigorous stretching should not be undertaken until the chronic stage of healing.

### Case review

- Overall: ☐ Meets expectations ☐ Partly meets expectations ☐ Does not meet expectations ☐ Unsure
- Reviewer / date: ____________________
- Notes: ____________________

## TC-05 — Home Exercise Plan: Frozen Shoulder

**Phase:** Stage 3 (Frozen Stage)

**RAG status:** `insufficient_evidence`

**Input context:** Patient reports shoulder symptoms and is in the controlled motion rehabilitation phase.

### Expected exercises

- **TC-05-exercise-01:** Self-assistive ROM using a wand or table hand slides up to the point of pain
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-05-exercise-02:** Home self-mobilization glides (posterior, caudal, and anterior glides, emphasizing posterior glide to improve external rotation ROM)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-05-exercise-03:** Mobilization with movement (MWM) with cane for external rotation and towel for internal rotation
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-05-exercise-04:** Protected wall or table weight-bearing stabilization exercises with rocking
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-05-exercise-05:** Movement retraining with mirror or tactile feedback to eliminate compensatory scapular elevation (hiking)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-05-exercise-06:** Glenohumeral internal and external rotation strengthening and thoracic extension/cervical retraction exercises
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual exercises returned by RAG (0)

No exercises returned.

### Expected precautions

- **TC-05-precaution-01:** Monitor joint reaction closely and avoid end-range grade III/IV stretches if joint irritability increases
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual precautions returned by RAG (1)

1. **If the joint is highly irritable and gliding in the direction of restriction is not tolerated, glide in the opposite direction.**
   - Source: Kisner Ch16-17, pages 490–491 · Kisner Ch16-17|p490|117
   - Evidence quote: If the joint is highly irritable and gliding in the direction of restriction is not tolerated, glide in the opposite direction.

### Case review

- Overall: ☐ Meets expectations ☐ Partly meets expectations ☐ Does not meet expectations ☐ Unsure
- Reviewer / date: ____________________
- Notes: ____________________

## TC-06 — Home Exercise Plan: Frozen Shoulder

**Phase:** Stage 4 (Thawing Stage)

**RAG status:** `insufficient_evidence`

**Input context:** Patient reports shoulder symptoms and is in the return to function rehabilitation phase.

### Expected exercises

- **TC-06-exercise-01:** Progressed self-stretching exercises (table flexion/abduction slides, doorframe/table external rotation stretches, cross-chest stretch, sleeper stretch, behind-the-back towel/wand stretch)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-06-exercise-02:** Multi-planar progressive resistive strengthening of the rotator cuff and scapular stabilizers
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-06-exercise-03:** Perturbation and dynamic stabilization exercises incorporating trunk control
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-06-exercise-04:** Functional overhead, outward, and behind-the-back reaching and lifting exercises
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual exercises returned by RAG (0)

No exercises returned.

### Expected precautions

- **TC-06-precaution-01:** Progress resistance and end-range stretching gradually according to tissue tolerance
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual precautions returned by RAG (1)

1. **If the joint is highly irritable and gliding in the direction of restriction is not tolerated, glide in the opposite direction.**
   - Source: Kisner Ch16-17, pages 490–491 · Kisner Ch16-17|p490|117
   - Evidence quote: If the joint is highly irritable and gliding in the direction of restriction is not tolerated, glide in the opposite direction.

### Case review

- Overall: ☐ Meets expectations ☐ Partly meets expectations ☐ Does not meet expectations ☐ Unsure
- Reviewer / date: ____________________
- Notes: ____________________

## TC-17 — Home Exercise Plan: Tendon Strain / Pinching

**Phase:** Protection Phase (Acute)

**RAG status:** `ready`

**Input context:** Patient reports shoulder symptoms and is in the protection rehabilitation phase.

### Expected exercises

- **TC-17-exercise-01:** Pain-free passive, active-assistive, or self-assisted ROM (e.g., wand flexion/abduction with forearm supinated to encourage external rotation)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-17-exercise-02:** Codman's pendulum exercises without weights for pain-inhibiting grade II distraction/oscillation
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-17-exercise-03:** Multiple-angle muscle setting and protected isometric stabilization of the rotator cuff, biceps brachii, and scapular muscles
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-17-exercise-04:** Postural awareness and correction exercises (cervical retraction, thoracic extension, scapular retraction)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual exercises returned by RAG (4)

1. **isometric contraction**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner, pages 535–535 · Kisner|p535|1213
   - Evidence quote: Following massage, the patient is instructed to perform an isometric contraction of the muscle in several positions of the range.

2. **Multiple-angle muscle setting**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner, pages 535–535 · Kisner|p535|1213
   - Evidence quote: Multiple-angle muscle setting and protected stabilization exercises are initiated.

3. **protected stabilization exercises**
   - Instructions: (No instructions returned.)
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner, pages 535–535 · Kisner|p535|1213
   - Evidence quote: Multiple-angle muscle setting and protected stabilization exercises are initiated.

4. **Pendulum exercises**
   - Instructions: Pendulum exercises without weights can be used to cause pain-inhibiting grade II joint distraction and oscillation motions
   - Sets: not specified · Repetitions: not specified
   - Source: Kisner, pages 535–535 · Kisner|p535|1213
   - Evidence quote: Pendulum exercises without weights can be used to cause pain-inhibiting grade II joint distraction and oscillation motions

### Expected precautions

- **TC-17-precaution-01:** Avoid impingement-provoking positions such as mid-range abduction with internal rotation or placing the involved tendon on end-range stretch (e.g., hand behind back)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-17-precaution-02:** Do not use weights with pendulum exercises during the acute phase
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual precautions returned by RAG (1)

1. **It is important to use caution with exercises during this stage to avoid the impingement positions. Often the mid-range of abduction, scaption with internal rotation, or an end-range position when the involved muscle is on a stretch (such as putting the hand behind the back) provokes a painful response.**
   - Source: Kisner, pages 535–535 · Kisner|p535|1213
   - Evidence quote: It is important to use caution with exercises during this stage to avoid the impingement positions. Often the mid-range of abduction, scaption with internal rotation, or an end-range position when the involved muscle is on a stretch (such as putting the hand behind the back) provokes a painful response.

### Case review

- Overall: ☐ Meets expectations ☐ Partly meets expectations ☐ Does not meet expectations ☐ Unsure
- Reviewer / date: ____________________
- Notes: ____________________

## TC-18 — Home Exercise Plan: Tendon Strain / Pinching

**Phase:** Controlled Motion Phase (Subacute)

**RAG status:** `insufficient_evidence`

**Input context:** Patient reports shoulder symptoms and is in the controlled motion rehabilitation phase.

### Expected exercises

- **TC-18-exercise-01:** Pain-free multiple-angle isometric contractions performed immediately following cross-fiber massage
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-18-exercise-02:** Self-treatment mobilization with movement (MWM): posterolateral humeral glide using a mobilization belt during active arm elevation against progressive resistance
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-18-exercise-03:** Stretching of shortened muscles and capsule: pectoralis major, pectoralis minor, latissimus dorsi, teres major, subscapularis, levator scapulae, and posterior GH capsule (cross-chest and sleeper stretches)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-18-exercise-04:** Scapular stabilizer strengthening targeting upward rotation, posterior tilting, and retraction (serratus anterior, lower and middle trapezius, rhomboids) while practicing scapular depression during arm elevation
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-18-exercise-05:** Rotator cuff strengthening emphasizing external rotators (side-lying, prone 90/90, scaption) and 'full can' scapular-plane elevation
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-18-exercise-06:** Open-chain and closed-chain (wall, table, quadruped) alternating isometrics and rhythmic stabilization progressed to 3-minute holds
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual exercises returned by RAG (0)

No exercises returned.

### Expected precautions

- **TC-18-precaution-01:** Avoid the 'empty can' exercise (scaption with internal rotation) as it increases scapular anterior tilting and subacromial impingement
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-18-precaution-02:** Reduce weight-bearing load if abnormal scapular winging occurs during closed-chain exercises
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual precautions returned by RAG (0)

No precautions returned.

### Case review

- Overall: ☐ Meets expectations ☐ Partly meets expectations ☐ Does not meet expectations ☐ Unsure
- Reviewer / date: ____________________
- Notes: ____________________

## TC-19 — Home Exercise Plan: Tendon Strain / Pinching

**Phase:** Return to Function Phase

**RAG status:** `insufficient_evidence`

**Input context:** Patient reports shoulder symptoms and is in the return to function rehabilitation phase.

### Expected exercises

- **TC-19-exercise-01:** Repetitive muscular endurance loading of functional movement patterns progressed from 3 minutes to 5 minutes
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-19-exercise-02:** High-speed stabilization and perturbation exercises to develop quick motor responses
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-19-exercise-03:** Open-chain and closed-chain plyometric exercises (stretch-shortening drills)
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-19-exercise-04:** Maximal-load eccentric strengthening exercises
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________
- **TC-19-exercise-05:** Task-specific acceleration and deceleration functional drills simulating work or sport demands
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual exercises returned by RAG (0)

No exercises returned.

### Expected precautions

- **TC-19-precaution-01:** Ensure postural control and pain-free execution before increasing speed or eccentric load; precede activity with tendon massage, isometrics, and stretching
  - Human review: ☐ Full match ☐ Partial ☐ Missing ☐ Contradicted ☐ Unsure
  - Matching actual item(s) / notes: ____________________

### Actual precautions returned by RAG (0)

No precautions returned.

### Case review

- Overall: ☐ Meets expectations ☐ Partly meets expectations ☐ Does not meet expectations ☐ Unsure
- Reviewer / date: ____________________
- Notes: ____________________
