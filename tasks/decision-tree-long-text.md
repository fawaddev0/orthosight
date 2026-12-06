# Decision-tree text of 15 words or more

All 13 active clinical layer files were read without modification. Word counts use a simple word-token estimate; actual line wrapping depends on screen size and font. Entries with 15 or more words are included. Exact source text is reproduced.

Includes patient-facing titles, questions, instructions, answer labels, profile field labels and options, red flags, diagnosis text, differentials, and next steps. Excludes identifiers, routing, rules, asset metadata, and clinician-only fields. This is a length inventory, not a recommendation to shorten clinical instructions.

**Total: 453 entries across 213 nodes and 13 files.**

## data/elbow/elbow_layer1.json — E100 (screening)

- **patientText** (18 words): Before trying any elbow movements, check if any of these apply to you. Leave blank if none apply.
- **red flag [E101]** (25 words): A recent hard fall onto your elbow or outstretched hand, especially if you now cannot straighten your elbow all the way like your good arm.
- **red flag [E102]** (26 words): A sudden loud pop at the front or back of your elbow while lifting something heavy, followed by bruising or a visible change in muscle shape.
- **red flag [E103]** (18 words): Your elbow looks visibly out of shape, or suddenly locks or catches and will not bend or straighten.

## data/elbow/elbow_layer1.json — E110 (screening)

- **red flag [E111]** (15 words): Your elbow is hot, red, and noticeably swollen, or you have a fever or chills.
- **red flag [E121]** (20 words): Sudden weakness lifting your wrist or fingers ('wrist drop'), trouble spreading/pinching your fingers, or spreading numbness through your hand.

## data/elbow/elbow_layer1.json — E120 (screening)

- **red flag [E112]** (16 words): Pain, stiffness, or swelling in multiple joints at once (such as both elbows, wrists, or hands).
- **red flag [E114]** (17 words): Severe, nonstop elbow pain even when resting completely, alongside unexplained weight loss or a history of cancer.

## data/elbow/elbow_layer1.json — E200 (question)

- **questionText** (19 words): Does moving your neck shoot pain down your arm, or does resting your hand on your head ease it?
- **patientText** (28 words): Gently tilt your head back and slightly toward your sore side. Also check whether resting your sore hand gently on top of your head relieves your elbow ache.
- **options [value=1]** (19 words): Yes, moving my neck shoots pain/tingling into my arm, OR resting my hand on my head relieves it.

## data/elbow/elbow_layer1.json — E210 (question)

- **questionText** (18 words): Do you have finger tingling, numbness or clumsiness, or a predominant deep nerve-like ache below the outer elbow?
- **patientText** (38 words): Check for finger tingling or numbness, trouble with fine tasks like buttoning a shirt, or a predominant deep nerve-like ache 4 to 5 cm below the outer elbow bump with little or no tenderness on the bump itself.
- **options [value=1]** (32 words): Yes, I have finger tingling, numbness or clumsiness, or a predominant deep nerve-like ache 4 to 5 cm below the outer elbow bump with little or no tenderness on the bump itself.
- **options [value=2]** (21 words): No finger tingling, numbness or clumsiness, and no predominant deep nerve-like ache with little or no tenderness on the outer bump.

## data/elbow/elbow_layer1.json — E220 (question)

- **questionText** (19 words): Can you bend and straighten your sore elbow nearly as far as your good arm without locking or snapping?
- **patientText** (40 words): Slowly bend and straighten both elbows side by side. Notice whether your sore elbow stops early, catches/clicks painfully inside the joint, or has a tendon/nerve that visibly or audibly snaps over the inner elbow bump past 90 degrees.
- **options [value=2]** (20 words): No, it feels blocked at full bend/straightening, catches painfully inside the joint, or snaps over the inner elbow bump.

## data/elbow/elbow_layer1.json — E240 (question)

- **questionText** (21 words): Did your inner elbow pain start with a sudden pop during throwing/contact sport, or does the inner joint feel loose?
- **patientText** (17 words): Heavy throwing or contact sports can strain the inner elbow stabilizer ligament rather than the forearm tendon.
- **options [value=1]** (19 words): Yes, I felt a sudden pop while throwing/playing contact sport, or my inner elbow feels loose or unstable.
- **options [value=2]** (15 words): No pop or looseness—it mainly aches during gripping, lifting, twisting, or everyday arm use.

## data/elbow/elbow_layer1.json — E300 (diagnosis)

- **primaryDiagnosis** (39 words): Pain triggered by neck movement or eased by resting your hand on your head points toward an irritated nerve in the neck rather than a local elbow tendon strain. Please see a physiotherapist or doctor before starting elbow exercises.

## data/elbow/elbow_layer1.json — E310 (diagnosis)

- **primaryDiagnosis** (40 words): Finger tingling, hand clumsiness, or deep forearm aching well below the elbow bone suggests nerve irritation (such as cubital tunnel or radial tunnel compression) rather than a simple tendon strain alone. An in-person physiotherapist or doctor should evaluate this first.

## data/elbow/elbow_layer1.json — E320 (diagnosis)

- **primaryDiagnosis** (39 words): Restricted bending or straightening, painful catching inside the joint, or snapping over the inner elbow bump goes beyond a standard tendon strain and cannot be reliably assessed at home. Please book an in-person check with a physiotherapist or doctor.

## data/elbow/elbow_layer1.json — E330 (diagnosis)

- **primaryDiagnosis** (42 words): A sudden pop during throwing or a feeling of looseness on the inner side of the elbow suggests an inner elbow ligament injury rather than a simple tendon overuse strain. Please have a sports physiotherapist or doctor examine your elbow in person.

## data/elbow/elbow_layer1.json — E400 (diagnosis)

- **primaryDiagnosis** (37 words): No urgent warning signs came up, and your pain sits right over the outer elbow tendon area with normal joint motion. Next, we will factor in your background and guide you through a few simple solo checks.

## data/elbow/elbow_layer1.json — E410 (diagnosis)

- **primaryDiagnosis** (38 words): No urgent warning signs, nerve tingling, or joint instability came up, and your pain sits over the inner elbow tendon area with full joint motion. Next, we will factor in your background and walk through quick solo checks.

## data/elbow/elbow_layer1.json — E500 (diagnosis)

- **primaryDiagnosis** (40 words): This guided assessment covers standard outer elbow (tennis elbow) and inner elbow (golfer's elbow) tendon strains. Because pain at the front crease or back tip involves different tendons and bursae, please check in with a physiotherapist for a hands-on look.

## data/elbow/elbow_layer1.json — E999 (diagnosis)

- **primaryDiagnosis** (33 words): Your selected warning sign needs urgent same-day medical assessment before self-guided exercise. Seek emergency care immediately for a cold, pale or blue hand, rapidly worsening weakness, severe illness, or a visibly deformed elbow.
- **nextSteps [2]** (19 words): Seek emergency care immediately for a cold, pale or blue hand, rapidly worsening weakness, severe illness, or visible deformity.

## data/elbow/elbow_layer1.json — E235 (question)

- **options [value=1]** (18 words): The OUTSIDE bony bump of my elbow (thumb side of the forearm), often spreading down the outer forearm.
- **options [value=2]** (18 words): The INSIDE bony bump of my elbow (pinky side of the forearm), often spreading down the inner forearm.

## data/elbow/elbow_layer1.json — E998 (diagnosis)

- **primaryDiagnosis** (34 words): Your symptoms or age need an in-person medical assessment before self-guided elbow exercises. Contact a healthcare professional to arrange an appointment. Seek urgent care if symptoms rapidly worsen or new urgent warning signs develop.

## data/elbow/elbow_layer2.json — E2100 (context_eval)

- **questionText** (22 words): Automated classification for medial elbow pain using onset type, heavy gripping/lifting/twisting load, and smoking/metabolic risk factors collected during intake.

## data/elbow/elbow_layer2.json — E2910 (diagnosis)

- **primaryDiagnosis** (50 words): A sudden jump in lifting, DIY, gardening, or gym work is a classic trigger for outer elbow tendon irritation. Next, a few simple wrist and finger checks will confirm the pattern. Your health history and repetitive grip exposure remain relevant even with a sudden onset; share them with your clinician.

## data/elbow/elbow_layer2.json — E2920 (diagnosis)

- **primaryDiagnosis** (51 words): It is completely normal to feel hesitant about gripping or lifting after a sudden elbow flare-up—and gentle, controlled movement is safe. We will keep the upcoming checks light and within comfort. Your health history and repetitive grip exposure remain relevant even with a sudden onset; share them with your clinician.

## data/elbow/elbow_layer2.json — E2930 (diagnosis)

- **primaryDiagnosis** (36 words): Gradual outer elbow pain paired with repetitive gripping, typing, manual tasks, or smoking history strongly fits outer elbow tendon overuse (which affects non-athletes far more often than tennis players). Next, we will run 4 quick self-checks.

## data/elbow/elbow_layer2.json — E2940 (diagnosis)

- **primaryDiagnosis** (31 words): Gradual outer elbow tendon pain is very common with repetitive daily hand use—and avoiding all arm movement actually slows tendon recovery. We will guide you through gentle, low-load self-checks next.

## data/elbow/elbow_layer2.json — E2950 (diagnosis)

- **primaryDiagnosis** (32 words): Gradual outer elbow aching often develops from everyday tasks like carrying bags, pouring kettles, or computer work—even without heavy manual labor. Next, simple wrist and finger tests will pinpoint the tendon.

## data/elbow/elbow_layer2.json — E2960 (diagnosis)

- **primaryDiagnosis** (32 words): Outer elbow tendon pain can feel surprisingly sharp during small everyday tasks like lifting a mug, even though the tendon itself is safe to move gently. Let's run through easy, controlled self-checks.

## data/elbow/elbow_layer2.json — E2970 (diagnosis)

- **primaryDiagnosis** (51 words): A sudden bout of heavy carrying, pulling, weightlifting, or swinging can irritate the inner elbow tendons. Next, three quick palm-up checks will confirm whether the inner forearm flexor tendon is the source. Your health history and repetitive grip exposure remain relevant even with a sudden onset; share them with your clinician.

## data/elbow/elbow_layer2.json — E2971 (diagnosis)

- **primaryDiagnosis** (53 words): It is natural to feel cautious after a sudden inner elbow flare-up—and light, controlled wrist movements are safe to test. We will keep the upcoming checks gentle and stop if anything feels sharp. Your health history and repetitive grip exposure remain relevant even with a sudden onset; share them with your clinician.

## data/elbow/elbow_layer2.json — E2972 (diagnosis)

- **primaryDiagnosis** (41 words): Gradual inner elbow aching paired with heavy gripping, repetitive forearm twisting, lifting, tool vibration, or smoking history closely fits inner elbow tendon overuse (often called golfer's elbow, though manual work and lifting cause most cases). Let's confirm with 3 simple self-checks.

## data/elbow/elbow_layer2.json — E2973 (diagnosis)

- **primaryDiagnosis** (28 words): Gradual inner elbow tendon pain is common with repetitive gripping or lifting—and total rest can actually slow recovery. We will guide you through gentle, easy-to-control self-checks next.

## data/elbow/elbow_layer2.json — E2974 (diagnosis)

- **primaryDiagnosis** (31 words): Gradual inner elbow aching can build up from everyday carrying, suitcase lifting, or desk/hand tasks even without sports or heavy tools. Next, three simple palm-up checks will confirm the pattern.

## data/elbow/elbow_layer2.json — E2975 (diagnosis)

- **primaryDiagnosis** (29 words): Inner elbow tendon pain can feel sharp when carrying bags or turning handles, even though gentle movement is safe. We will keep the next three checks light and controlled.

## data/elbow/elbow_layer3.json — E3000 (self_test)

- **questionText** (23 words): Does holding a phone out with a straight elbow, bent wrist, and pressing your thumb cause pain on the outside of your elbow?
- **patientText** (37 words): Hold your phone in your sore hand with your elbow straight out in front of you. Let your wrist bend slightly downward and press your thumb onto the screen or top button as if taking a selfie.

## data/elbow/elbow_layer3.json — E3100 (self_test)

- **questionText** (21 words): Is the bony bump on the outside of your elbow tender, and does lifting a water bottle palm-down reproduce that pain?
- **patientText** (53 words): First, press gently with one fingertip right on and just in front of the bony bump on the outside of your elbow. Next, rest your forearm on a table with your wrist off the edge, palm facing the floor, hold a 500 ml water bottle, and lift the back of your hand upward.
- **options [value=1]** (17 words): Yes, the outer elbow bump is tender AND lifting the bottle palm-down reproduces that outer elbow pain.

## data/elbow/elbow_layer3.json — E3200 (self_test)

- **patientText** (40 words): Straighten your sore arm in front of you with your palm facing the floor. Place a finger from your good hand on top of your sore middle fingernail and gently try to lift that middle finger upward against light resistance.

## data/elbow/elbow_layer3.json — E3250 (self_test)

- **questionText** (18 words): Does gently curling your wrist downward with a straight elbow pull painfully on the outside of your elbow?
- **patientText** (29 words): Hold your sore arm straight out in front of you with your palm facing down. Use your good hand to gently curl your sore wrist downward toward the floor.

## data/elbow/elbow_layer3.json — E3400 (self_test)

- **questionText** (15 words): Can your wrist hold steady against gentle downward pressure, or does it completely give way?
- **patientText** (45 words): Bend your sore elbow to 90 degrees at your side with your palm facing the floor, and pull the back of your hand upward. Press down gently on the back of your sore hand with your good hand to see if it can hold position.

## data/elbow/elbow_layer3.json — E3500 (self_test)

- **questionText** (22 words): Is the area just below the inner elbow bump tender, and does curling or turning a water bottle palm-up reproduce that pain?
- **patientText** (59 words): First, press gently with one fingertip just below and slightly toward the front of the bony bump on the inside of your elbow (about 1 cm). Next, rest your forearm on a table with your wrist off the edge, palm facing UP, hold a 500 ml water bottle, and curl your wrist upward and gently roll your palm inward.
- **safetyCue** (20 words): Use a light 500 ml bottle only and stop right away if pain feels sharp or zaps into your fingers.
- **options [value=1]** (20 words): Yes, just below the inner elbow bump is tender AND curling/twisting the bottle palm-up reproduces my inner elbow pain.

## data/elbow/elbow_layer3.json — E3600 (self_test)

- **questionText** (16 words): Does gentle wrist flexion or forearm turning against your opposite hand reproduce your inner elbow pain?
- **patientText** (33 words): With your elbow bent and supported, gently try to curl your wrist and turn your palm down against light resistance from your opposite hand. Keep the movement still and use only comfortable effort.

## data/elbow/elbow_layer3.json — E3650 (self_test)

- **questionText** (21 words): Does gently bending your wrist backward with a straight elbow and palm UP pull painfully on the inside of your elbow?
- **patientText** (30 words): Hold your sore arm straight out in front of you with your palm facing UP. Use your good hand to gently pull your fingers and wrist backward toward the floor.
- **safetyCue** (18 words): Stretch gently and stop right away if you feel tingling or zapping into your ring or little finger.
- **options [value=1]** (19 words): Yes, it pulls right on the sore inner elbow bump (with no tingling in my ring or little finger).

## data/elbow/elbow_layer3.json — E3700 (self_test)

- **questionText** (22 words): Does bending your elbow comfortably for up to 30 to 60 seconds cause tingling or numbness in your ring or little finger?
- **patientText** (31 words): Gently bend your elbow as far as comfortable and hold for up to 30 to 60 seconds. Stop immediately if tingling, numbness, pain, or weakness occurs. Do not force the position.

## data/elbow/elbow_layer3.json — E3910 (diagnosis)

- **primaryDiagnosis** (21 words): The pattern of responses suggests elbow tendon pain. Self-checks cannot confirm a diagnosis; discuss persistent or worsening symptoms with a clinician.

## data/elbow/elbow_layer3.json — E3930 (diagnosis)

- **primaryDiagnosis** (21 words): The pattern of responses suggests elbow tendon pain. Self-checks cannot confirm a diagnosis; discuss persistent or worsening symptoms with a clinician.

## data/elbow/elbow_layer3.json — E3940 (diagnosis)

- **primaryDiagnosis** (19 words): Your wrist gives way under gentle resistance. A healthcare professional should assess the weakness before you start loaded exercises.

## data/elbow/elbow_layer3.json — E3950 (diagnosis)

- **primaryDiagnosis** (36 words): Your outer elbow checks did not reproduce the classic tendon pattern. Light activity pacing is fine if pain is mild, or book a quick check with a physiotherapist to rule out subtle joint or nerve irritation.

## data/elbow/elbow_layer3.json — E3960 (diagnosis)

- **primaryDiagnosis** (32 words): Your inner elbow checks did not reproduce the classic flexor-pronator tendon pattern. Gentle activity pacing is fine if discomfort is mild, or book an in-person check with a physiotherapist if aching continues.

## data/elbow/elbow_layer3.json — E3970 (diagnosis)

- **primaryDiagnosis** (21 words): The pattern of responses suggests elbow tendon pain. Self-checks cannot confirm a diagnosis; discuss persistent or worsening symptoms with a clinician.

## data/elbow/elbow_layer3.json — E3980 (diagnosis)

- **primaryDiagnosis** (21 words): The pattern of responses suggests elbow tendon pain. Self-checks cannot confirm a diagnosis; discuss persistent or worsening symptoms with a clinician.

## data/elbow/elbow_layer3.json — E3990 (diagnosis)

- **primaryDiagnosis** (22 words): Tingling or numbness in the ring or little finger may indicate ulnar nerve irritation. Please arrange an in-person assessment before forearm loading.

## data/elbow/elbow_layer3.json — E3001 (self_test)

- **questionText** (23 words): Does holding a phone out with a straight elbow, bent wrist, and pressing your thumb cause pain on the outside of your elbow?
- **patientText** (37 words): Hold your phone in your sore hand with your elbow straight out in front of you. Let your wrist bend slightly downward and press your thumb onto the screen or top button as if taking a selfie.
- **safetyCue** (17 words): Use the lightest comfortable effort. You may stop at any time; do not push through sharp pain.

## data/elbow/elbow_layer3.json — E3101 (self_test)

- **questionText** (21 words): Is the bony bump on the outside of your elbow tender, and does lifting a water bottle palm-down reproduce that pain?
- **patientText** (53 words): First, press gently with one fingertip right on and just in front of the bony bump on the outside of your elbow. Next, rest your forearm on a table with your wrist off the edge, palm facing the floor, hold a 500 ml water bottle, and lift the back of your hand upward.
- **options [value=1]** (17 words): Yes, the outer elbow bump is tender AND lifting the bottle palm-down reproduces that outer elbow pain.

## data/elbow/elbow_layer3.json — E3401 (self_test)

- **questionText** (15 words): Can your wrist hold steady against gentle downward pressure, or does it completely give way?
- **patientText** (45 words): Bend your sore elbow to 90 degrees at your side with your palm facing the floor, and pull the back of your hand upward. Press down gently on the back of your sore hand with your good hand to see if it can hold position.

## data/elbow/elbow_layer3.json — E3501 (self_test)

- **questionText** (20 words): Is the inner elbow bump tender, and does gentle wrist curling or turning against your other hand reproduce the pain?
- **patientText** (27 words): Press gently below the inner elbow bump. Support the forearm palm-up and gently try to curl your wrist or turn your palm down against your other hand.

## data/elbow/elbow_layer3.json — E3701 (self_test)

- **questionText** (22 words): Does bending your elbow comfortably for up to 30 to 60 seconds cause tingling or numbness in your ring or little finger?
- **patientText** (31 words): Gently bend your elbow as far as comfortable and hold for up to 30 to 60 seconds. Stop immediately if tingling, numbness, pain, or weakness occurs. Do not force the position.

## data/elbow/elbow_layer3.json — E3710 (self_test)

- **patientText** (18 words): Support your forearm palm-up. Gently try to curl your wrist while your other hand applies light opposing pressure.
- **safetyCue** (15 words): Stop immediately if your wrist gives way or you develop sharp pain, tingling, or numbness.

## data/elbow/elbow_layer3.json — E3711 (self_test)

- **patientText** (18 words): Support your forearm palm-up. Gently try to curl your wrist while your other hand applies light opposing pressure.
- **safetyCue** (15 words): Stop immediately if your wrist gives way or you develop sharp pain, tingling, or numbness.

## data/elbow/elbow_layer3.json — E3201 (self_test)

- **patientText** (40 words): Straighten your sore arm in front of you with your palm facing the floor. Place a finger from your good hand on top of your sore middle fingernail and gently try to lift that middle finger upward against light resistance.

## data/elbow/elbow_layer3.json — E3202 (self_test)

- **patientText** (40 words): Straighten your sore arm in front of you with your palm facing the floor. Place a finger from your good hand on top of your sore middle fingernail and gently try to lift that middle finger upward against light resistance.

## data/elbow/elbow_layer3.json — E3251 (self_test)

- **questionText** (18 words): Does gently curling your wrist downward with a straight elbow pull painfully on the outside of your elbow?
- **patientText** (29 words): Hold your sore arm straight out in front of you with your palm facing down. Use your good hand to gently curl your sore wrist downward toward the floor.

## data/elbow/elbow_layer3.json — E3402 (self_test)

- **questionText** (15 words): Can your wrist hold steady against gentle downward pressure, or does it completely give way?
- **patientText** (45 words): Bend your sore elbow to 90 degrees at your side with your palm facing the floor, and pull the back of your hand upward. Press down gently on the back of your sore hand with your good hand to see if it can hold position.

## data/elbow/elbow_layer3.json — E3601 (self_test)

- **questionText** (16 words): Does gentle wrist flexion or forearm turning against your opposite hand reproduce your inner elbow pain?
- **patientText** (33 words): With your elbow bent and supported, gently try to curl your wrist and turn your palm down against light resistance from your opposite hand. Keep the movement still and use only comfortable effort.

## data/elbow/elbow_layer3.json — E3651 (self_test)

- **questionText** (21 words): Does gently bending your wrist backward with a straight elbow and palm UP pull painfully on the inside of your elbow?
- **patientText** (30 words): Hold your sore arm straight out in front of you with your palm facing UP. Use your good hand to gently pull your fingers and wrist backward toward the floor.
- **safetyCue** (18 words): Stretch gently and stop right away if you feel tingling or zapping into your ring or little finger.
- **options [value=1]** (19 words): Yes, it pulls right on the sore inner elbow bump (with no tingling in my ring or little finger).

## data/elbow/elbow_layer3.json — E3702 (self_test)

- **questionText** (22 words): Does bending your elbow comfortably for up to 30 to 60 seconds cause tingling or numbness in your ring or little finger?
- **patientText** (31 words): Gently bend your elbow as far as comfortable and hold for up to 30 to 60 seconds. Stop immediately if tingling, numbness, pain, or weakness occurs. Do not force the position.

## data/elbow/elbow_layer3.json — E3712 (self_test)

- **patientText** (18 words): Support your forearm palm-up. Gently try to curl your wrist while your other hand applies light opposing pressure.
- **safetyCue** (15 words): Stop immediately if your wrist gives way or you develop sharp pain, tingling, or numbness.

## data/elbow/elbow_layer4.json — E4110 (question)

- **patientText** (28 words): Per the BESS Clinical Practice Guideline, most people improve within 3 months of guided exercise, while persistent pain after 6 to 12 weeks warrants an in-person physiotherapy check.

## data/elbow/elbow_layer4.json — E4410 (question)

- **patientText** (28 words): Most uncomplicated inner elbow tendon strains respond well to 3-phase conservative rehab, while persistent symptoms after 6 to 12+ weeks of consistent exercise should be reviewed in person.

## data/elbow/elbow_layer4.json — E4810 (diagnosis)

- **primaryDiagnosis** (50 words): Outer elbow tendon strain (commonly called tennis elbow, though over 90% of cases come from everyday work, DIY, or typing rather than sports) has a strong natural recovery rate—around 80 to 90% of people improve within a year, and progressive forearm strengthening speeds up pain relief and grip recovery.
- **nextSteps [1]** (32 words): Modify gripping habits without total arm rest: lift bags, kettles, or pans with your palm facing UP and elbows tucked close, and take brief breaks from repetitive gripping or mouse/keyboard strain.
- **nextSteps [2]** (57 words): Progressive wrist extensor strengthening (3 sets of 8 to 15 reps, 3 to 4 times per week): start with gentle 30 to 45-second static (isometric) holds (3 to 5 reps at light-to-moderate effort) if pain flares easily, then progress to slow palm-down wrist lifts with a light weight (3 seconds lifting up, 3 seconds slowly lowering down).
- **nextSteps [3]** (36 words): Once baseline irritability settles, optionally add gentle straight-elbow wrist stretches (hold gentle downward and upward wrist stretches for 15 to 30 seconds, 3 sets) plus shoulder-blade squeezes and light rotator cuff strengthening to offload the forearm.
- **nextSteps [4]** (19 words): Keep exercise discomfort mild (no more than 3 out of 10) and make sure it settles within 24 hours.
- **nextSteps [5]** (50 words): Optional short-term relief: a forearm counterforce strap worn 2 to 3 finger-widths below the outer elbow bump during gripping tasks, or topical anti-inflammatory gel for up to 4 weeks (check with a pharmacist or doctor first). Avoid steroid (cortisone) injections, as guidelines warn they increase recurrence and delay long-term healing.
- **nextSteps [6]** (20 words): Re-evaluate after 6 to 12 weeks: book an in-person physiotherapy visit if pain or gripping weakness has not clearly improved.

## data/elbow/elbow_layer4.json — E4820 (diagnosis)

- **primaryDiagnosis** (30 words): Inner elbow tendon strain (commonly called golfer's elbow, though repetitive gripping, carrying, and manual work cause most cases) usually responds well to structured 3-phase conservative rehabilitation without surgery or imaging.
- **nextSteps [1]** (87 words): Phase 1 — Calm & Protect (first 1 to 2 weeks): temporarily cut back on heavy carrying (>5 kg), forceful wrist curling, repetitive forearm twisting, and vibrating tools without completely immobilizing your arm. Optionally use ice for 10 to 15 minutes after flares, topical anti-inflammatory gel for short-term pain relief (check with a pharmacist or doctor first), and an optional counterforce elbow strap worn 2 to 3 finger-widths below the inner elbow bump during gripping tasks. Avoid routine steroid (cortisone) injections, as relief is short-lived and recurrence is common.
- **nextSteps [2]** (86 words): Phase 2 — Rebuild Tendon Strength (3 to 4 times per week): begin with gentle 30 to 45-second static (isometric) palm-up wrist holds (3 to 5 reps at light-to-moderate effort) if irritable, then progress to slow palm-up wrist curls and controlled forearm twists (pronation/supination) using a light weight (3 seconds lifting up, 3 seconds slowly lowering down, 3 sets of 8 to 15 reps). Once baseline irritability settles, optionally add gentle straight-elbow palm-up wrist stretches (15 to 30 seconds, 3 sets) and shoulder-blade/rotator cuff strengthening.
- **nextSteps [3]** (33 words): Phase 3 — Gradual Return to Full Function: once daily gripping is comfortable, reintroduce heavier lifting, gym work, or golf/racquet swings gradually with a 5-minute forearm warm-up and rest days between heavy sessions.
- **nextSteps [4]** (35 words): Keep exercise discomfort mild (no more than 3 out of 10) and settling within 24 hours. Stop and see a physiotherapist right away if you develop tingling or numbness in your ring or little fingers.
- **nextSteps [5]** (22 words): Re-evaluate after 6 to 12 weeks: book an in-person physiotherapy visit if inner elbow pain or gripping strength has not clearly improved.

## data/elbow/elbow_layer4.json — E4830 (diagnosis)

- **primaryDiagnosis** (25 words): With mild daily limitation and no red flags, short-term pacing of heavy gripping and smooth daily elbow/wrist mobility drills are a safe starting point.
- **nextSteps [1]** (21 words): Ease off heavy repetitive gripping, twisting, or vibrating tools for 1 to 2 weeks while keeping normal light daily arm use.
- **nextSteps [3]** (18 words): Book an in-person physiotherapy visit if pain localizes sharply or does not improve within 4 to 6 weeks.

## data/elbow/elbow_layer4.json — E4920 (diagnosis)

- **primaryDiagnosis** (16 words): Your symptoms or level of daily limitation need an in-person assessment by a physiotherapist or doctor.
- **nextSteps [2]** (15 words): Share your symptom timeline, pain location, and QuickDASH score from this app at your appointment.
- **nextSteps [3]** (18 words): Avoid exercises that trigger sharp pain, wrist give-way, or finger tingling while waiting, and avoid routine corticosteroid injections.

## data/elbow/elbow_layer4.json — E4811 (diagnosis)

- **primaryDiagnosis** (50 words): Outer elbow tendon strain (commonly called tennis elbow, though over 90% of cases come from everyday work, DIY, or typing rather than sports) has a strong natural recovery rate—around 80 to 90% of people improve within a year, and progressive forearm strengthening speeds up pain relief and grip recovery.
- **nextSteps [1]** (22 words): Start with light, comfortable isometric holds. Gradually build confidence and load; stop or reduce effort if symptoms increase or do not settle.
- **nextSteps [2]** (32 words): Modify gripping habits without total arm rest: lift bags, kettles, or pans with your palm facing UP and elbows tucked close, and take brief breaks from repetitive gripping or mouse/keyboard strain.
- **nextSteps [3]** (57 words): Progressive wrist extensor strengthening (3 sets of 8 to 15 reps, 3 to 4 times per week): start with gentle 30 to 45-second static (isometric) holds (3 to 5 reps at light-to-moderate effort) if pain flares easily, then progress to slow palm-down wrist lifts with a light weight (3 seconds lifting up, 3 seconds slowly lowering down).
- **nextSteps [4]** (36 words): Once baseline irritability settles, optionally add gentle straight-elbow wrist stretches (hold gentle downward and upward wrist stretches for 15 to 30 seconds, 3 sets) plus shoulder-blade squeezes and light rotator cuff strengthening to offload the forearm.
- **nextSteps [5]** (19 words): Keep exercise discomfort mild (no more than 3 out of 10) and make sure it settles within 24 hours.
- **nextSteps [6]** (50 words): Optional short-term relief: a forearm counterforce strap worn 2 to 3 finger-widths below the outer elbow bump during gripping tasks, or topical anti-inflammatory gel for up to 4 weeks (check with a pharmacist or doctor first). Avoid steroid (cortisone) injections, as guidelines warn they increase recurrence and delay long-term healing.
- **nextSteps [7]** (20 words): Re-evaluate after 6 to 12 weeks: book an in-person physiotherapy visit if pain or gripping weakness has not clearly improved.

## data/elbow/elbow_layer4.json — E4821 (diagnosis)

- **primaryDiagnosis** (30 words): Inner elbow tendon strain (commonly called golfer's elbow, though repetitive gripping, carrying, and manual work cause most cases) usually responds well to structured 3-phase conservative rehabilitation without surgery or imaging.
- **nextSteps [1]** (22 words): Start with light, comfortable isometric holds. Gradually build confidence and load; stop or reduce effort if symptoms increase or do not settle.
- **nextSteps [2]** (87 words): Phase 1 — Calm & Protect (first 1 to 2 weeks): temporarily cut back on heavy carrying (>5 kg), forceful wrist curling, repetitive forearm twisting, and vibrating tools without completely immobilizing your arm. Optionally use ice for 10 to 15 minutes after flares, topical anti-inflammatory gel for short-term pain relief (check with a pharmacist or doctor first), and an optional counterforce elbow strap worn 2 to 3 finger-widths below the inner elbow bump during gripping tasks. Avoid routine steroid (cortisone) injections, as relief is short-lived and recurrence is common.
- **nextSteps [3]** (86 words): Phase 2 — Rebuild Tendon Strength (3 to 4 times per week): begin with gentle 30 to 45-second static (isometric) palm-up wrist holds (3 to 5 reps at light-to-moderate effort) if irritable, then progress to slow palm-up wrist curls and controlled forearm twists (pronation/supination) using a light weight (3 seconds lifting up, 3 seconds slowly lowering down, 3 sets of 8 to 15 reps). Once baseline irritability settles, optionally add gentle straight-elbow palm-up wrist stretches (15 to 30 seconds, 3 sets) and shoulder-blade/rotator cuff strengthening.
- **nextSteps [4]** (33 words): Phase 3 — Gradual Return to Full Function: once daily gripping is comfortable, reintroduce heavier lifting, gym work, or golf/racquet swings gradually with a 5-minute forearm warm-up and rest days between heavy sessions.
- **nextSteps [5]** (35 words): Keep exercise discomfort mild (no more than 3 out of 10) and settling within 24 hours. Stop and see a physiotherapist right away if you develop tingling or numbness in your ring or little fingers.
- **nextSteps [6]** (22 words): Re-evaluate after 6 to 12 weeks: book an in-person physiotherapy visit if inner elbow pain or gripping strength has not clearly improved.

## data/layer0.json — 0200 (patient_profile)

- **patientText** (20 words): These basics help narrow down common causes, since different joint and tendon problems occur much more often at certain ages.

## data/layer0.json — 0210 (patient_profile)

- **patientText** (15 words): Tell us how your pain started and any background that could be linked to it.
- **field label [nightPain]** (15 words): Does pain wake you up at night or stop you from sleeping on that side?

## data/layer0.json — 0800 (diagnosis)

- **primaryDiagnosis** (26 words): Thanks for sharing your details. Before trying any simple movements, we will run a quick safety check to make sure self-guided exercises are right for you.

## data/layer0.json — 0810 (diagnosis)

- **primaryDiagnosis** (26 words): Thanks for sharing your details. Before trying any simple movements, we will run a quick safety check to make sure self-guided exercises are right for you.

## data/layer0.json — 0900 (info)

- **patientText** (31 words): Right now this app is designed for everyday shoulder, elbow, and wrist problems. More joints and muscle areas are coming soon—please check in with a local physiotherapist for this area.

## data/layer0.json — 0820 (diagnosis)

- **primaryDiagnosis** (29 words): Thanks for sharing your details. Before trying any simple hand or wrist checks, we will run a quick safety check to make sure self-guided exercises are right for you.

## data/shoulder/layer1.json — 100 (screening)

- **patientText** (18 words): Before any movement tests, check if any of these happened to you recently. Leave blank if none apply.
- **red flag [102]** (15 words): A new visible step-off bump, dip, or the collarbone or shoulder looks out of place.
- **red flag [104]** (19 words): A sudden pop or tear during an injury, followed by not being able to lift your arm at all.
- **red flag [105]** (15 words): Pain, numbness, or weakness shooting from your neck into your arm right after an accident.
- **red flag [106]** (20 words): Your shoulder feels suddenly locked in place and cannot turn outward at all after a fall, electric shock, or seizure.

## data/shoulder/layer1.json — 110 (screening)

- **red flag [113]** (16 words): Dropping objects often, clumsy fingers (struggling with buttons or keys), or sudden trouble twisting jar lids.
- **red flag [114]** (15 words): Numbness, pins-and-needles, or weakness spreading through your whole hand, an entire arm, or both arms.
- **red flag [117]** (17 words): Hand weakness paired with a droopy eyelid or smaller pupil on the same side of your face.
- **red flag [118]** (17 words): A numb patch on the outside of your upper shoulder right after a fall or shoulder slip.

## data/shoulder/layer1.json — 120 (screening)

- **patientText** (16 words): Check if any of these apply along with your shoulder pain. Leave blank if none apply.
- **red flag [124]** (15 words): Severe, nonstop pain that never eases—even when lying completely flat or taking pain relievers.
- **red flag [125]** (21 words): Age 50 or older with new aching and stiffness in BOTH shoulders (and sometimes hips) that feels worst in the morning.

## data/shoulder/layer1.json — 130 (screening)

- **red flag [132]** (18 words): Your hand or arm turns pale, cold, swollen, or bluish—especially when lifting overhead or reaching behind you.

## data/shoulder/layer1.json — 200 (question)

- **patientText** (24 words): Gently tilt your head back and turn slightly toward your sore side. Does that send sharp pain, numbness, or tingling shooting down your arm?

## data/shoulder/layer1.json — 210 (question)

- **questionText** (19 words): Does the pain go past your elbow or ease when you rest your hand on top of your head?
- **patientText** (23 words): Think about where your pain usually sits, and try resting your sore hand gently on top of your head for a few seconds.
- **options [value=2]** (19 words): It travels past my elbow with tingling/numbness, or feels noticeably better with my hand resting on my head.
- **options [value=3]** (16 words): Both my neck and shoulder ache equally, and it is hard to tell which is worse.

## data/shoulder/layer1.json — 300 (diagnosis)

- **primaryDiagnosis** (37 words): Your symptoms point toward an irritated nerve in the neck rather than a typical shoulder tendon or joint issue. Because neck-related nerve pain needs a different approach, please see a physiotherapist or doctor before doing shoulder exercises.

## data/shoulder/layer1.json — 400 (diagnosis)

- **primaryDiagnosis** (35 words): Your answers point toward a common shoulder joint, tendon, or stability issue, and no urgent warning signs came up. Next, we will factor in your history and guide you through a few simple shoulder checks.

## data/shoulder/layer1.json — 500 (diagnosis)

- **primaryDiagnosis** (28 words): Because both your neck and shoulder are equally involved, an in-person physiotherapist check is the safest way to pinpoint the exact source before starting a home shoulder routine.

## data/shoulder/layer1.json — 999 (diagnosis)

- **primaryDiagnosis** (31 words): You checked a warning sign that should be evaluated in person by a doctor or urgent care clinic. Do not attempt home stretching or strengthening until a medical professional clears you.

## data/shoulder/layer2.json — 2910 (diagnosis)

- **primaryDiagnosis** (34 words): Your pain followed a sudden injury, which makes a rotator cuff strain, mild AC joint sprain, or labral irritation more likely. Next, we will check how well your shoulder moves and holds light weight.

## data/shoulder/layer2.json — 2920 (diagnosis)

- **primaryDiagnosis** (31 words): Your pain followed a sudden injury, and feeling hesitant to move a sore arm is completely normal. We will keep the upcoming movement checks slow, gentle, and within your comfort zone.

## data/shoulder/layer2.json — 2930 (diagnosis)

- **primaryDiagnosis** (27 words): Gradual shoulder pain usually comes from an irritated tendon, AC joint wear, joint stiffness, or shoulder osteoarthritis. Next, a few simple movements will help pinpoint the pattern.

## data/shoulder/layer2.json — 2940 (diagnosis)

- **primaryDiagnosis** (26 words): Gradual shoulder pain often improves with gentle, paced movement. Because moving the arm feels worrying right now, we will guide you through easy, pain-free checks first.

## data/shoulder/layer2.json — 2950 (diagnosis)

- **primaryDiagnosis** (29 words): Having diabetes or a thyroid condition makes shoulder joint stiffness (frozen shoulder) much more common. Next, we will check whether your shoulder is truly stiff or mostly weak/pinching.

## data/shoulder/layer2.json — 2960 (diagnosis)

- **primaryDiagnosis** (28 words): Having diabetes or a thyroid condition increases the chance of frozen shoulder, and feeling cautious about movement is very common. We will start with gentle, supported range checks.

## data/shoulder/layer2.json — 2970 (diagnosis)

- **primaryDiagnosis** (30 words): Being naturally very flexible or having a past shoulder injury raises the chance of shoulder looseness, labral irritation, or later joint wear. Next, simple movement checks will narrow this down.

## data/shoulder/layer2.json — 2980 (diagnosis)

- **primaryDiagnosis** (30 words): Feeling cautious about moving a shoulder that feels loose or has been injured before is very normal. We will use slow, controlled self-checks without forcing your arm into awkward positions.

## data/shoulder/layer3.json — 3000 (self_test)

- **patientText** (28 words): Stand comfortably and lift your sore arm straight up in front of you, as if reaching for a high cupboard. Do not use your other hand to help.
- **options [value=2]** (15 words): I get stuck around shoulder height or lower because it feels stiff, weak, or painful.

## data/shoulder/layer3.json — 3100 (self_test)

- **questionText** (16 words): Does your arm go much higher when your good hand or a wall helps lift it?
- **patientText** (32 words): Lie on your back and use your good hand to gently lift your sore wrist overhead—or stand facing a wall and walk your fingers up it while relaxing your sore shoulder.
- **safetyCue** (16 words): Let your good arm or the wall do the work. Do not force through sharp pain.

## data/shoulder/layer3.json — 3200 (self_test)

- **patientText** (38 words): Tuck both elbows tightly against your ribs with your hands in front of you. Hold a broomstick or umbrella in both hands, and use your good hand to gently push your sore forearm outward like opening a door.

## data/shoulder/layer3.json — 3300 (self_test)

- **questionText** (16 words): Can you hold a full water bottle straight out in front of you for 5 seconds?
- **patientText** (27 words): Hold a full 500 ml water bottle straight out in front of you at chest height, thumb pointing up. Try to hold it steady for 5 seconds.

## data/shoulder/layer3.json — 3310 (self_test)

- **patientText** (30 words): Use your good hand to lift your sore arm out to the side at shoulder height. Gently let go and try to lower your sore arm slowly to your side.

## data/shoulder/layer3.json — 3400 (self_test)

- **patientText** (22 words): Stand tall with your palm facing forward and slowly raise your sore arm out to the side like making a snow angel.
- **options [value=1]** (17 words): Yes, it pinches on the outside of my shoulder halfway up (and eases near the very top).
- **options [value=2]** (16 words): It mainly hurts right on top of my shoulder near the very top of the lift.

## data/shoulder/layer3.json — 3410 (self_test)

- **questionText** (16 words): Does gently lifting your elbow while your hand rests on your opposite shoulder cause a pinch?
- **patientText** (24 words): Place your sore hand flat on your opposite shoulder. Keep your hand resting there and gently lift your elbow straight up toward your chin.

## data/shoulder/layer3.json — 3420 (self_test)

- **questionText** (16 words): Does gently lifting your elbow while your hand rests on your opposite shoulder cause a pinch?
- **patientText** (24 words): Place your sore hand flat on your opposite shoulder. Keep your hand resting there and gently lift your elbow straight up toward your chin.

## data/shoulder/layer3.json — 3430 (self_test)

- **questionText** (17 words): Does lifting a water bottle with your palm facing the ceiling hurt the front of your shoulder?
- **patientText** (31 words): Hold a full 500 ml water bottle straight out in front of you with your elbow straight and your palm facing up toward the ceiling. Slowly lift it to shoulder height.
- **safetyCue** (17 words): Put the bottle down right away if you feel sharp pain at the front of your shoulder.

## data/shoulder/layer3.json — 3435 (question)

- **questionText** (24 words): Does it feel mostly tender at the front crease, or do you also get deep clicking or a 'dead arm' feeling when throwing/reaching?
- **options [value=1]** (16 words): Mostly an ache or tender spot right at the front of my shoulder—no deep catching.
- **options [value=2]** (15 words): Deep popping, clicking, or a tired 'dead arm' feeling inside the joint during overhead moves.

## data/shoulder/layer3.json — 3500 (self_test)

- **questionText** (16 words): Does hugging your sore arm across your chest hurt right on top of the shoulder bone?
- **patientText** (35 words): Raise your sore arm to chest height and gently pull it straight across your chest toward your opposite shoulder. Also press gently with one fingertip on the bony bump right on top of your shoulder.
- **safetyCue** (15 words): Pull gently and stop if you feel sharp pain on top of the shoulder bone.
- **options [value=1]** (21 words): Yes, pain sits right on the bony bump on top of my shoulder (and may hurt with bench pressing or pushing).

## data/shoulder/layer3.json — 3505 (context_eval)

- **questionText** (16 words): Did this top-of-shoulder pain start right after a fall/bump, or build up gradually over time?
- **options [value=1]** (16 words): Started after a fall onto my shoulder or direct bump (tender, without a major step-off bump).
- **options [value=2]** (16 words): Built up gradually over weeks or months—often with heavy pushing, lifting, or past shoulder wear.

## data/shoulder/layer3.json — 3510 (self_test)

- **questionText** (20 words): Does pressing down on your angled arm cause deep pain or clicking with thumb down that eases with palm up?
- **patientText** (40 words): Hold your sore arm straight out at chest height, angle it slightly across your chest, and point your thumb straight down. Press down lightly on your wrist with your other hand. Now flip your palm up and press lightly again.
- **options [value=1]** (16 words): Hurts deep inside the shoulder or clicks with thumb down, and feels better with palm up.

## data/shoulder/layer3.json — 3520 (self_test)

- **questionText** (22 words): Does your shoulder feel like it slips forward when reaching overhead and back, clunk when pushing, or feel loose in multiple directions?
- **patientText** (24 words): Think about reaching toward a car's back seat or a throwing position, pushing a door, or carrying a bag. Do not force any position.
- **safetyCue** (16 words): Do not force your shoulder into any position where it feels like it might pop out.
- **options [value=1]** (25 words): My shoulder feels like it slips forward when reaching overhead and back, such as in a throwing position or reaching into a car's back seat.
- **options [value=2]** (22 words): The back of my shoulder aches, clunks, or feels unsteady when pushing forward (push-ups, bench press, doors) or reaching across my body.
- **options [value=3]** (24 words): My shoulder feels loose in more than one direction—such as feeling pulled down when carrying a bag AND loose overhead or behind me.

## data/shoulder/layer3.json — 3530 (question)

- **questionText** (17 words): Do you have a deep joint ache with grinding or stiffness, or muscle tension after prolonged activities?
- **patientText** (19 words): Consider whether the ache feels deep inside the joint or across the muscles around your shoulders and shoulder blades.
- **options [value=2]** (21 words): Dull, tight ache or knots across the top of my shoulders or shoulder blades, worse after desk work, driving, or screens.

## data/shoulder/layer3.json — 3910 (diagnosis)

- **primaryDiagnosis** (31 words): Your shoulder feels equally stiff whether you lift it yourself or get help—especially when turning your forearm outward—without hard bone-on-bone grinding. That is the classic pattern of frozen shoulder.

## data/shoulder/layer3.json — 3920 (diagnosis)

- **primaryDiagnosis** (40 words): Having your arm drop suddenly when trying to hold or slowly lower it suggests a more significant tear in one of your main shoulder tendons. Because this goes beyond a mild strain, an in-person exam and scan are strongly recommended.

## data/shoulder/layer3.json — 3930 (diagnosis)

- **primaryDiagnosis** (25 words): Pinching halfway through a sideways lift and during the hand-on-shoulder check—without sudden arm drop—points strongly to an overworked or strained rotator cuff tendon.

## data/shoulder/layer3.json — 3935 (diagnosis)

- **primaryDiagnosis** (32 words): A clear ache right at the front of your shoulder when lifting a light weight palm-up—without deep catching—points to an irritated or strained biceps tendon where it meets the shoulder.

## data/shoulder/layer3.json — 3940 (diagnosis)

- **primaryDiagnosis** (31 words): A pinch during overhead or across-chest arm lifting suggests your shoulder tendon is getting mildly squeezed as you raise your arm. Most mild cases respond very well to targeted home strengthening.

## data/shoulder/layer3.json — 3950 (diagnosis)

- **primaryDiagnosis** (36 words): Your shoulder passed the main stiffness, tendon, joint, and stability checks without one standout pattern. Gentle mobility work is fine if pain is mild, or book a quick check with a physiotherapist for a hands-on look.

## data/shoulder/layer3.json — 3955 (diagnosis)

- **primaryDiagnosis** (21 words): A tight ache or knots across the upper shoulders and shoulder blades after prolonged activities may reflect muscle tension or strain.

## data/shoulder/layer3.json — 3960 (diagnosis)

- **primaryDiagnosis** (38 words): Gradual pain right on the bony bump on top of your shoulder—made worse by hugging your arm across your chest or pushing—points to wear and irritation in the small joint connecting your collarbone to your shoulder.

## data/shoulder/layer3.json — 3962 (diagnosis)

- **primaryDiagnosis** (34 words): Tenderness right on the top bony bump after a fall or bump—without a major visible step-off—points to a mild (Grade I–II) sprain of the ligaments holding your collarbone to your shoulder.

## data/shoulder/layer3.json — 3970 (diagnosis)

- **primaryDiagnosis** (43 words): Deep clicking, aching, or a tired 'dead arm' feeling inside the shoulder—worse with thumb down and easier with palm up—points to irritation where your biceps tendon anchors to the socket cushion. Most mild-to-moderate cases start with targeted physiotherapy rather than surgery.

## data/shoulder/layer3.json — 3980 (diagnosis)

- **primaryDiagnosis** (36 words): Feeling looseness in more than one direction—such as a pulling ache carrying bags plus unsteadiness overhead—suggests the ligaments around your shoulder socket are naturally extra stretchy. Guided stability strengthening is the #1 first-line treatment.

## data/shoulder/layer3.json — 3982 (diagnosis)

- **primaryDiagnosis** (37 words): Back-of-shoulder aching, clunking, or unsteadiness during pushing tasks (like push-ups, bench press, or heavy doors) points to reduced stability at the back of the shoulder joint. Most non-dislocating cases respond well to targeted control and strengthening exercises.

## data/shoulder/layer3.json — 3984 (diagnosis)

- **primaryDiagnosis** (23 words): A feeling that the shoulder may slip forward when reaching overhead and back may indicate reduced stability at the front of the shoulder.

## data/shoulder/layer3.json — 3990 (diagnosis)

- **primaryDiagnosis** (37 words): Long-standing deep shoulder aching and stiffness paired with noticeable hard crunching or grinding points toward wear in the smooth joint surface. Gentle movement helps keep it comfortable, and a doctor can confirm it with a simple X-ray.

## data/shoulder/layer4.json — 4510 (question)

- **options [value=1]** (17 words): No, this is recent or I have not tried 12 weeks of load adjustment and rehab yet.

## data/shoulder/layer4.json — 4610 (question)

- **questionText** (15 words): Does your shoulder lock up painfully, or has it failed 12 weeks of structured physiotherapy?

## data/shoulder/layer4.json — 4710 (question)

- **questionText** (16 words): Have you had repeated full shoulder dislocations, or no improvement after 12+ weeks of stability exercises?
- **options [value=2]** (15 words): Yes, I have repeated full dislocations or still feel unstable after 12+ weeks of rehab.

## data/shoulder/layer4.json — 4810 (diagnosis)

- **primaryDiagnosis** (21 words): Daily gentle stretching is the safest starting point for mild-to-moderate frozen shoulder. Focus on relaxing the joint rather than forcing it.
- **nextSteps [4]** (15 words): Check in with a physiotherapist if stiffness has not improved after 6 to 12 weeks.

## data/shoulder/layer4.json — 4820 (diagnosis)

- **primaryDiagnosis** (22 words): Mild-to-moderate rotator cuff or biceps tendon strains respond best to gradual strengthening and easing off heavy overhead lifting for a few weeks.
- **nextSteps [3]** (19 words): Keep exercise discomfort mild (no more than 3 out of 10) and make sure it settles within 24 hours.

## data/shoulder/layer4.json — 4830 (diagnosis)

- **primaryDiagnosis** (27 words): Your daily limitation is mild to moderate with no red flags. Start with light mobility, posture breaks, and easy band exercises while monitoring how your shoulder responds.
- **nextSteps [3]** (17 words): Book an in-person physiotherapy visit if pain worsens or does not improve within 6 to 12 weeks.

## data/shoulder/layer4.json — 4840 (diagnosis)

- **primaryDiagnosis** (28 words): Mild AC joint sprains and everyday AC joint wear usually settle nicely once you pause heavy cross-body and pushing stress and strengthen the muscles supporting your shoulder blade.
- **nextSteps [1]** (15 words): Pause bench pressing, dips, deep push-ups, and heavy cross-body lifting for 3 to 4 weeks.
- **nextSteps [2]** (16 words): Use a cool pack on top of the shoulder for 10 to 15 minutes after flare-ups.
- **nextSteps [4]** (15 words): See a physiotherapist or doctor if tenderness does not ease after 8 to 12 weeks.

## data/shoulder/layer4.json — 4850 (diagnosis)

- **primaryDiagnosis** (32 words): Gentle, low-impact movement helps nourish stiff shoulder cartilage and maintain everyday reach. Because an X-ray is the standard way to confirm shoulder osteoarthritis, consider mentioning this at your next routine doctor visit.

## data/shoulder/layer4.json — 4860 (diagnosis)

- **primaryDiagnosis** (22 words): Research shows that most mild-to-moderate SLAP irritations improve with a focused 8-to-12-week physiotherapy program targeting shoulder-blade control, cuff strength, and back-of-shoulder flexibility.
- **nextSteps [4]** (16 words): See a sports physiotherapist if deep catching persists or symptoms fail to improve after 12 weeks.

## data/shoulder/layer4.json — 4870 (diagnosis)

- **primaryDiagnosis** (19 words): Targeted stability training can strengthen the muscles that help keep the shoulder centered for anterior, posterior, and multidirectional instability.
- **nextSteps [2]** (16 words): Avoid forced overhead-and-back positions, such as a high-five position, if they make the shoulder feel unstable.
- **nextSteps [3]** (15 words): Pause heavy bench press, deep push-ups, or carrying very heavy bags with a relaxed arm.
- **nextSteps [4]** (18 words): Practice daily shoulder-blade control drills (scapular clocks, wall slides) and slow rotator cuff band strengthening in mid-range positions.
- **nextSteps [5]** (16 words): Book an in-person physiotherapist if the shoulder slips frequently or has not stabilized after 12 weeks.

## data/shoulder/layer4.json — 4910 (diagnosis)

- **primaryDiagnosis** (38 words): Your movement checks suggest a possible major rotator cuff tear. While very gentle range movement can keep the joint from stiffening, an in-person exam—and likely an ultrasound or MRI—is the best next step before heavy strengthening.

## data/shoulder/layer4.json — 4920 (diagnosis)

- **primaryDiagnosis** (29 words): Because your symptoms are significantly affecting daily life, involve locking or repeated dislocations, or have not improved with home care, an in-person physiotherapist or doctor should guide your treatment.

## data/wrist/wrist_layer1.json — W100 (screening)

- **patientText** (21 words): Before trying any wrist or hand checks, select any urgent warning sign that applies to you. Leave blank if none apply.
- **red flag [W101]** (32 words): A recent hard fall onto your outstretched hand or direct wrist impact—especially with visible deformity, rapid swelling, or sharp tenderness in the soft hollow right below the base of your thumb.
- **red flag [W102]** (17 words): Your wrist or hand is hot, red, and noticeably swollen, or you have a fever or chills.
- **red flag [W103]** (19 words): Your hand or fingers turn pale, cold, or bluish, or your wrist/hand suddenly became completely limp or weak.

## data/wrist/wrist_layer1.json — W110 (screening)

- **patientText** (23 words): These are usually not emergency-room issues, but they need a doctor's in-person evaluation before starting self-guided wrist exercises. Leave blank if none apply.
- **red flag [W111]** (18 words): Pain, swelling, or morning stiffness lasting over 30 minutes across multiple finger or wrist joints on both hands.
- **red flag [W113]** (19 words): Constant severe wrist pain even at complete rest, alongside unexplained weight loss, night sweats, or a history of cancer.
- **red flag [W114]** (19 words): Unsteady walking/balance, clumsiness in both hands, or tingling and numbness in both feet as well as your hands.

## data/wrist/wrist_layer1.json — W120 (context_eval)

- **questionText** (20 words): Checks intake age group and selected wrist sub-region so minors and pinky-side/center-back wrist pain exit immediately after safety screening.

## data/wrist/wrist_layer1.json — W200 (question)

- **questionText** (25 words): Does moving your neck shoot pain or tingling down into your wrist/fingers, or does resting your hand on top of your head ease it?
- **patientText** (30 words): Gently tilt your head back and slightly toward your sore side. Also check whether resting your sore hand gently on top of your head relieves your wrist or finger symptoms.
- **options [value=1]** (18 words): Yes, neck movement shoots pain/tingling down my arm, OR resting my hand on my head relieves it.
- **options [value=2]** (21 words): No, neck movement does not trigger my wrist/hand symptoms and resting my hand on my head does not change them.

## data/wrist/wrist_layer1.json — W210 (question)

- **questionText** (25 words): Do you have muscle shrinking at the fleshy base of your thumb, constant all-day numbness, or numbness strictly in your pinky side or palm pad?
- **patientText** (50 words): Look at the fleshy muscle pad at the base of your thumb compared to your other hand. Also check whether numbness never goes away during the day, causes you to frequently drop small objects, affects the fleshy palm pad itself, or is limited strictly to your ring and little fingers.
- **options [value=1]** (33 words): Yes—my thumb muscle pad looks flatter/shrunken, numbness is constant all day, I frequently drop small items, OR numbness is on my palm pad or strictly in my ring and little fingers.

## data/wrist/wrist_layer1.json — W220 (question)

- **questionText** (15 words): Does your thumb noticeably snap, catch, or lock stuck when you bend or straighten it?
- **patientText** (26 words): Slowly bend and straighten your thumb a few times. Mechanical catching or locking of the thumb requires an in-person hand check rather than home tendon exercises.

## data/wrist/wrist_layer1.json — W230 (context_eval)

- **questionText** (22 words): Uses painSubRegion from Layer 0 (0130) without re-asking; falls back to W235 only when neck-referral hotspot cleared W200 or sub-region is unset.

## data/wrist/wrist_layer1.json — W235 (question)

- **options [value=1]** (21 words): Tingling, pins-and-needles, or numbness in my thumb, index, middle, or ring finger—or aching at the palm side of my wrist.
- **options [value=2]** (22 words): Local aching or sharp pain right on the thumb-side bony edge of my wrist when lifting, pinching, or twisting (without finger tingling).

## data/wrist/wrist_layer1.json — W240 (question)

- **questionText** (26 words): Do you have grinding deep at the base-of-thumb joint, squeaking/pain 4 to 6 cm up the forearm, or numbness on the back of the thumb?
- **patientText** (43 words): De Quervain's tendon pain sits right over the thumb-side wrist bone. Grinding inside the thumb's base joint (just past the wrist), aching/creaking 3 finger-widths up the forearm, or numbness across the back of the thumb web space points to a different condition.
- **options [value=1]** (28 words): Yes—deep grinding/bony enlargement right at the base of the thumb, pain/creaking 4–6 cm up the forearm, OR numbness on the back of my thumb.
- **options [value=2]** (20 words): No—my pain sits right on the thumb-side edge of the wrist without joint grinding, forearm creaking, or back-of-thumb numbness.

## data/wrist/wrist_layer1.json — W300 (diagnosis)

- **primaryDiagnosis** (37 words): Pain or tingling triggered by neck movement or eased by resting your hand on your head points toward an irritated nerve root in the neck (or coexisting neck and wrist compression) rather than an isolated wrist problem.
- **nextSteps [1]** (16 words): Book an in-person assessment with a physiotherapist or doctor for a neck and upper-limb nerve exam.
- **nextSteps [3]** (16 words): Seek prompt medical care if you develop new arm/hand weakness, spreading numbness, or walking unsteadiness.

## data/wrist/wrist_layer1.json — W310 (diagnosis)

- **primaryDiagnosis** (40 words): Constant all-day numbness, visible shrinking of the thumb muscle pad, frequent dropping of objects, or numbness affecting the palm pad or pinky side goes beyond mild home-managed carpal tunnel syndrome and needs prompt medical evaluation to prevent lasting nerve injury.
- **nextSteps [1]** (23 words): Book a prompt appointment with a primary care doctor, neurologist, or hand specialist (nerve conduction studies may be recommended to grade nerve health).
- **nextSteps [2]** (18 words): Avoid sleeping with your wrist tightly bent or leaning heavily on your elbow or wrist crease while waiting.

## data/wrist/wrist_layer1.json — W320 (diagnosis)

- **primaryDiagnosis** (27 words): Noticeable snapping, catching, or locking when moving your thumb typically points to trigger thumb or severe triggering tendon narrowing, which rarely resolves with generic home exercises alone.
- **nextSteps [2]** (16 words): Avoid repeatedly snapping or forcing the thumb through the catch, as this increases tendon sheath swelling.

## data/wrist/wrist_layer1.json — W330 (diagnosis)

- **primaryDiagnosis** (44 words): Deep joint grinding at the base of the thumb, painful creaking 4 to 6 cm up the forearm, or numbness across the back of the thumb points to thumb-base arthritis, forearm tendon crossing irritation, or superficial radial nerve compression rather than isolated De Quervain's.
- **nextSteps [2]** (26 words): Remove tight watchbands, bracelets, or tight wrist straps if you have numbness on the back of your thumb, and avoid heavy pinching or forceful wrist twisting.

## data/wrist/wrist_layer1.json — W400 (diagnosis)

- **primaryDiagnosis** (41 words): No urgent red flags, neck triggers, or advanced muscle wasting came up, and your symptoms center on the palm side of the wrist or median fingers. Next, we will factor in your health and work profile and run quick solo checks.

## data/wrist/wrist_layer1.json — W410 (diagnosis)

- **primaryDiagnosis** (37 words): No urgent warning signs, joint grinding, thumb locking, or nerve symptoms came up, and your pain sits right over the thumb-side wrist tendons. Next, we will factor in your background and guide you through quick solo checks.

## data/wrist/wrist_layer1.json — W500 (diagnosis)

- **primaryDiagnosis** (42 words): This guided wrist module specializes in carpal tunnel syndrome (palm-side/finger tingling) and De Quervain's tenosynovitis (thumb-side wrist tendon pain). Pain on the pinky side or center-back of the wrist involves different cartilage discs, ligaments, and tendons that need a hands-on exam.
- **nextSteps [2]** (15 words): Avoid heavy weight-bearing through an extended wrist (such as push-ups) and forceful twisting until evaluated.
- **nextSteps [3]** (17 words): Seek prompt medical care if you notice sudden swelling, clicking/locking, or inability to move the wrist.

## data/wrist/wrist_layer1.json — W998 (diagnosis)

- **primaryDiagnosis** (37 words): You noted a factor that is usually not an emergency-room issue—such as being under 18, multi-joint morning stiffness/swelling, a wrist lump, balance/foot-numbness symptoms, or systemic health flags—but requires a doctor's in-person evaluation first.
- **nextSteps [1]** (27 words): Book a prompt appointment with your primary care doctor (request a faster review if you selected walking unsteadiness, unexplained weight loss, cancer history, or a growing lump).
- **nextSteps [3]** (18 words): Go to urgent care sooner if the wrist becomes hot, red, rapidly swollen, or you develop a fever.

## data/wrist/wrist_layer1.json — W999 (diagnosis)

- **primaryDiagnosis** (39 words): You selected an acute warning sign—such as a recent fall with possible wrist/scaphoid fracture, a hot red swollen joint with possible infection, pale/cold circulation changes, or sudden complete hand weakness—that needs same-day in-person medical evaluation.
- **nextSteps [1]** (28 words): Seek same-day medical care at an urgent care clinic or emergency department (go immediately for cold/pale/bluish fingers, fever with a hot swollen wrist, or visible deformity).
- **nextSteps [2]** (15 words): Keep your wrist supported and still—do NOT stretch, grip heavily, or force wrist movement.
- **nextSteps [3]** (16 words): Remove rings, watches, or tight bracelets from the affected hand right away in case swelling increases.

## data/wrist/wrist_layer2.json — W2010 (context_eval)

- **questionText** (15 words): Classifies bilateral/systemic CTS contributors (thyroid, diabetes, pregnancy/postpartum), night-flare irritability, and occupational/demographic risk.

## data/wrist/wrist_layer2.json — W2110 (context_eval)

- **questionText** (20 words): Identifies diabetes or prior wrist fracture (higher conservative-failure risk), pregnancy/postpartum or acute flare irritability, and repetitive thumb/wrist load.

## data/wrist/wrist_layer2.json — W2910 (diagnosis)

- **primaryDiagnosis** (27 words): Unilateral tingling or palm-side wrist discomfort can develop even without heavy manual labor. Next, three quick solo position checks will confirm whether the median nerve is irritated.

## data/wrist/wrist_layer2.json — W2912 (diagnosis)

- **primaryDiagnosis** (29 words): Repetitive keyboard/mouse work, forceful gripping, vibration, past wrist injury, or age 40–60 strongly increase pressure inside the carpal tunnel. Next, quick solo checks will confirm the pattern.

## data/wrist/wrist_layer2.json — W2915 (diagnosis)

- **primaryDiagnosis** (35 words): Waking at night with hand tingling or a sudden wrist flare is a hallmark of median nerve swelling inside the carpal tunnel. We will keep the upcoming checks brief and prioritize nightly neutral wrist protection.

## data/wrist/wrist_layer2.json — W2918 (diagnosis)

- **primaryDiagnosis** (39 words): Symptoms in both hands—or a link with thyroid conditions, diabetes, or pregnancy/postpartum fluid retention—commonly contribute to carpal tunnel swelling. Alongside safe home splinting, we will include a reminder to review underlying medical factors with your doctor.

## data/wrist/wrist_layer2.json — W2920 (diagnosis)

- **primaryDiagnosis** (46 words): It is completely normal to feel worried about using a hand that tingles or aches—and mild-to-moderate carpal tunnel responds well to gentle splinting and light nerve glides without needing surgery. We will keep the upcoming checks gentle and stop as soon as mild tingling appears.

## data/wrist/wrist_layer2.json — W2960 (diagnosis)

- **primaryDiagnosis** (29 words): Gradual aching along the thumb-side edge of the wrist often builds up from everyday lifting, phone scrolling, or household chores. Next, quick active solo checks will pinpoint the tendons.

## data/wrist/wrist_layer2.json — W2962 (diagnosis)

- **primaryDiagnosis** (32 words): Repetitive wrist twisting, pinching, typing, or age 30–60 closely matches De Quervain's thumb-tendon irritation (affecting women 3 to 6 times more often than men). Next, quick solo checks will confirm it.

## data/wrist/wrist_layer2.json — W2965 (diagnosis)

- **primaryDiagnosis** (38 words): Pregnancy/postpartum fluid retention plus repeated infant lifting (or a sudden wrist flare) is one of the most common triggers for De Quervain's tenosynovitis—and it often settles well with thumb-spica support, lifting tweaks, and calm static holds.

## data/wrist/wrist_layer2.json — W2968 (diagnosis)

- **primaryDiagnosis** (46 words): Both diabetes and a past wrist fracture are linked to more stubborn thumb-side tendon narrowing that can be slower to settle with home care alone. Starting with structured splinting and isometric holds is safe, and we will recommend an earlier 4-week clinician check if pain lingers.

## data/wrist/wrist_layer2.json — W2970 (diagnosis)

- **primaryDiagnosis** (45 words): Sharp pain on the thumb side of the wrist during simple tasks like lifting a mug can make you wary of moving your thumb—yet calm, static holds without tendon gliding are very safe. We will keep the upcoming checks light and build strength gradually.

## data/wrist/wrist_layer2.json — W2928 (diagnosis)

- **primaryDiagnosis** (26 words): Your responses suggest both caution with movement and a possible bilateral or systemic contributor. We will use gentle checks and recommend medical review of underlying factors.

## data/wrist/wrist_layer2.json — W2978 (diagnosis)

- **primaryDiagnosis** (21 words): Your responses suggest caution with movement and diabetes or a past injury. We will use gentle checks and recommend closer follow-up.

## data/wrist/wrist_layer3.json — W3000 (question)

- **questionText** (29 words): Do your tingling or numbness mainly affect your thumb, index, middle, and thumb-side half of your ring finger—or wake you at night until you shake your hand out?
- **patientText** (28 words): Classic carpal tunnel symptoms spare the little finger and often ease briefly when you flick or shake your hand out at night or while driving/holding a phone.
- **options [value=1]** (21 words): Yes—my thumb, index, or middle fingers tingle/numb (sparing the pinky), and/or shaking my hand out eases night symptoms.
- **options [value=2]** (17 words): No—it feels more like general palm/wrist aching or vague whole-hand tingling without that classic pattern.

## data/wrist/wrist_layer3.json — W3050 (self_test)

- **questionText** (22 words): Does raising both hands straight overhead for up to 60 seconds reproduce tingling or numbness in your thumb, index, or middle fingers?
- **patientText** (30 words): Sit or stand comfortably and lift both hands straight up above your head with elbows relaxed. Hold for up to 60 seconds, stopping right away if familiar finger tingling starts.
- **options [value=1]** (16 words): Yes, holding my hands overhead triggers tingling or numbness in my thumb, index, or middle fingers.

## data/wrist/wrist_layer3.json — W3060 (self_test)

- **questionText** (22 words): Does raising both hands straight overhead for up to 60 seconds trigger tingling or numbness in your thumb, index, or middle fingers?
- **patientText** (30 words): Sit or stand comfortably and lift both hands straight up above your head with elbows relaxed. Hold for up to 60 seconds, stopping right away if familiar finger tingling starts.
- **options [value=1]** (16 words): Yes, holding my hands overhead triggers tingling or numbness in my thumb, index, or middle fingers.

## data/wrist/wrist_layer3.json — W3100 (self_test)

- **questionText** (22 words): Does gently pressing the backs of your hands together with wrists bent down for up to 60 seconds reproduce your finger tingling?
- **patientText** (35 words): Bring the backs of both hands together in front of your chest with fingers pointing downward so both wrists bend gently to 90 degrees. Hold for up to 60 seconds, stopping immediately once tingling appears.
- **options [value=1]** (15 words): Yes, bending my wrists triggers tingling or numbness in my thumb, index, or middle fingers.

## data/wrist/wrist_layer3.json — W3150 (self_test)

- **questionText** (22 words): Does gently pressing the backs of your hands together with wrists bent down for up to 60 seconds reproduce your finger tingling?
- **patientText** (35 words): Bring the backs of both hands together in front of your chest with fingers pointing downward so both wrists bend gently to 90 degrees. Hold for up to 60 seconds, stopping immediately once tingling appears.
- **options [value=1]** (15 words): Yes, bending my wrists triggers tingling or numbness in my thumb, index, or middle fingers.

## data/wrist/wrist_layer3.json — W3160 (self_test)

- **questionText** (22 words): Does gently pressing the backs of your hands together with wrists bent down for up to 60 seconds trigger any finger tingling?
- **patientText** (30 words): Bring the backs of both hands together in front of your chest with fingers pointing downward so both wrists bend gently to 90 degrees. Hold for up to 60 seconds.

## data/wrist/wrist_layer3.json — W3200 (self_test)

- **questionText** (22 words): Does pressing steadily with your opposite thumb right over the center of your palm-side wrist crease for 30 seconds reproduce finger tingling?
- **patientText** (37 words): Rest your sore hand palm-UP on your lap. Use the thumb of your good hand to apply steady, moderate pressure right over the center of your wrist crease (just below the palm) for up to 30 seconds.
- **options [value=1]** (18 words): Yes, pressing on the center of my wrist crease triggers tingling into my thumb, index, or middle fingers.

## data/wrist/wrist_layer3.json — W3260 (self_test)

- **questionText** (22 words): Does pressing steadily with your opposite thumb right over the center of your palm-side wrist crease for 30 seconds trigger finger tingling?
- **patientText** (33 words): Rest your sore hand palm-UP on your lap. Use the thumb of your good hand to apply steady, moderate pressure right over the center of your wrist crease for up to 30 seconds.
- **options [value=1]** (18 words): Yes, pressing on the center of my wrist crease triggers tingling into my thumb, index, or middle fingers.

## data/wrist/wrist_layer3.json — W3400 (self_test)

- **questionText** (16 words): Can your thumb stay lifted straight up against light pressure AND pinch a small coin cleanly?
- **patientText** (59 words): Rest the back of your sore hand flat on a table with palm facing UP. Lift your thumb straight up toward the ceiling (90 degrees off your palm) and press gently down on the side of your thumb with your other index finger. Also check whether you can pick up a small coin cleanly between thumb and index finger.
- **options [value=1]** (17 words): My thumb holds up firmly against light resistance AND I can pick up a small coin cleanly.
- **options [value=2]** (21 words): My thumb gives way noticeably weaker than my other hand OR I struggle to pick up a small coin / fasten buttons.

## data/wrist/wrist_layer3.json — W3410 (self_test)

- **questionText** (16 words): Can your thumb stay lifted straight up against light pressure AND pinch a small coin cleanly?
- **patientText** (49 words): Rest the back of your sore hand flat on a table with palm facing UP. Lift your thumb straight up toward the ceiling and press gently down on the side of your thumb with your other index finger. Also check whether you can pick up a small coin cleanly.
- **options [value=1]** (17 words): My thumb holds up firmly against light resistance AND I can pick up a small coin cleanly.
- **options [value=2]** (21 words): My thumb gives way noticeably weaker than my other hand OR I struggle to pick up a small coin / fasten buttons.

## data/wrist/wrist_layer3.json — W3500 (self_test)

- **questionText** (19 words): Is the bony bump on the thumb-side edge of your wrist clearly tender when you press gently on it?
- **patientText** (32 words): Use one fingertip to press gently right along the bony bump on the thumb-side edge of your wrist (just above the base of your thumb) and compare it to your good wrist.

## data/wrist/wrist_layer3.json — W3550 (self_test)

- **questionText** (22 words): Does pushing your little finger outward against light resistance (palm-down and/or palm-up) trigger pain on the THUMB side of your wrist?
- **patientText** (49 words): Rest your forearm on a table palm-DOWN. Use your good hand to hold your index, middle, and ring fingers still while you push your pinky finger outward against light resistance from your good fingertip. Then flip palm-UP and repeat. Notice if either triggers pain on the thumb-side wrist bump.
- **options [value=1]** (19 words): Yes, pushing my pinky outward in palm-down and/or palm-up reproduces pain on the thumb side of my wrist.

## data/wrist/wrist_layer3.json — W3560 (self_test)

- **questionText** (22 words): Does pushing your little finger outward against light resistance (palm-down and/or palm-up) trigger pain on the THUMB side of your wrist?
- **patientText** (33 words): Rest your forearm on a table palm-DOWN. Hold your index, middle, and ring fingers still while gently pushing your pinky finger outward against light resistance from your good hand. Flip palm-UP and repeat.

## data/wrist/wrist_layer3.json — W3650 (self_test)

- **questionText** (23 words): With your wrist bent gently downward, does lifting your thumb away from your palm against light fingertip resistance reproduce your thumb-side wrist pain?
- **patientText** (38 words): Let your sore wrist drop comfortably downward (palm bending toward your inner forearm) and lift your thumb slightly out to the side. Place one fingertip from your good hand lightly on your thumb to resist that gentle lift.
- **options [value=1]** (16 words): Yes, lifting my thumb against light resistance with a bent wrist reproduces my thumb-side wrist pain.

## data/wrist/wrist_layer3.json — W3600 (self_test)

- **questionText** (23 words): With your wrist bent gently downward, does lifting your thumb away from your palm against light fingertip resistance reproduce your thumb-side wrist pain?
- **patientText** (38 words): Let your sore wrist drop comfortably downward (palm bending toward your inner forearm) and lift your thumb slightly out to the side. Place one fingertip from your good hand lightly on your thumb to resist that gentle lift.

## data/wrist/wrist_layer3.json — W3610 (self_test)

- **questionText** (22 words): With your wrist bent gently downward, does lifting your thumb away from your palm against light fingertip resistance cause thumb-side wrist pain?
- **patientText** (24 words): Let your sore wrist drop comfortably downward and lift your thumb slightly out to the side against light fingertip pressure from your good hand.

## data/wrist/wrist_layer3.json — W3700 (self_test)

- **questionText** (21 words): Does gently tilting your wrist downward toward your pinky side reproduce sharp pain right on the thumb-side edge of your wrist?
- **patientText** (43 words): Rest your forearm on a table with your thumb pointing UP toward the ceiling and your hand just off the edge. Keep your thumb relaxed (do NOT trap it tightly in a fist) and let your hand tilt gently downward toward the floor.
- **options [value=1]** (15 words): Yes, tilting gently toward the pinky side reproduces sharp pain on the thumb-side wrist bump.

## data/wrist/wrist_layer3.json — W3710 (self_test)

- **questionText** (21 words): Does gently tilting your wrist downward toward your pinky side reproduce sharp pain right on the thumb-side edge of your wrist?
- **patientText** (35 words): Rest your forearm on a table with your thumb pointing UP toward the ceiling and your hand just off the edge. Keep your thumb relaxed and let your hand tilt gently downward toward the floor.
- **options [value=1]** (15 words): Yes, tilting gently toward the pinky side reproduces sharp pain on the thumb-side wrist bump.

## data/wrist/wrist_layer3.json — W3750 (self_test)

- **questionText** (26 words): Can your thumb hold steady in a straight-wrist position against light pressure—and stayed free of electric zapping or numbness over the back of the thumb?
- **patientText** (47 words): Rest your forearm on a table with your wrist straight (neutral) and thumb pointing UP. Gently resist light downward fingertip pressure on the back of your thumb for 3 seconds, and check whether any of these tests triggered tingling or zapping across the back of your thumb.
- **options [value=1]** (21 words): My thumb holds steady (even with mild ache) AND there was no zapping or numbness on the back of my thumb.
- **options [value=2]** (19 words): My thumb completely gives way under light pressure OR tests triggered zapping/numbness on the back of my thumb.

## data/wrist/wrist_layer3.json — W3760 (self_test)

- **questionText** (26 words): Can your thumb hold steady in a straight-wrist position against light pressure—and stayed free of electric zapping or numbness over the back of the thumb?
- **patientText** (30 words): Rest your forearm on a table with your wrist straight (neutral) and thumb pointing UP. Gently resist light downward fingertip pressure on the back of your thumb for 3 seconds.
- **options [value=1]** (17 words): My thumb holds steady AND there was no zapping or numbness on the back of my thumb.
- **options [value=2]** (19 words): My thumb completely gives way under light pressure OR tests triggered zapping/numbness on the back of my thumb.

## data/wrist/wrist_layer3.json — W3910 (diagnosis)

- **primaryDiagnosis** (27 words): Your symptom pattern and active wrist checks match mild-to-moderate carpal tunnel syndrome (irritation of the median nerve at the wrist), with preserved thumb strength and fine pinch.

## data/wrist/wrist_layer3.json — W3930 (diagnosis)

- **primaryDiagnosis** (35 words): Two of your carpal tunnel checks were positive while thumb strength and pinch remain solid—fitting early or mild median nerve irritation that responds best when addressed early with neutral wrist support and ergonomic tweaks.

## data/wrist/wrist_layer3.json — W3940 (diagnosis)

- **primaryDiagnosis** (39 words): Your checks match carpal tunnel syndrome AND revealed weakness lifting your thumb or trouble pinching small items cleanly. Motor weakness signals more significant median nerve compression that should be evaluated in person rather than managed with home splinting alone.

## data/wrist/wrist_layer3.json — W3950 (diagnosis)

- **primaryDiagnosis** (35 words): Your checks did not reproduce the classic carpal tunnel nerve pattern. Next, we will check your daily hand function and how long this has lasted to choose between gentle wrist pacing or an in-person look.

## data/wrist/wrist_layer3.json — W3960 (diagnosis)

- **primaryDiagnosis** (33 words): Your active thumb-side wrist checks did not reproduce the classic De Quervain's tendon pattern. Next, we will check your daily function and symptom duration to decide between gentle pacing or an in-person look.

## data/wrist/wrist_layer3.json — W3970 (diagnosis)

- **primaryDiagnosis** (17 words): Several positive thumb-side wrist checks suggest De Quervain's tenosynovitis. A clinician can assess persistent or worsening symptoms.

## data/wrist/wrist_layer3.json — W3980 (diagnosis)

- **primaryDiagnosis** (33 words): Two of your thumb-side wrist checks were positive while neutral thumb strength remained solid—pointing to early or mild De Quervain's tendon irritation that responds well to thumb-spica support and calm isometric loading.

## data/wrist/wrist_layer3.json — W3990 (diagnosis)

- **primaryDiagnosis** (37 words): Having your thumb give way under light neutral pressure or feeling electric zapping/numbness across the back of your thumb goes beyond uncomplicated home care for De Quervain's and warrants an in-person physiotherapy or hand specialist check.

## data/wrist/wrist_layer4.json — W4110 (question)

- **questionText** (19 words): Have you already worn a neutral wrist splint at night consistently for 6 weeks or more without clear improvement?
- **patientText** (27 words): Primary-care guidelines recommend trying neutral night splinting and ergonomic changes for up to 6 weeks in mild cases, then seeing a clinician if symptoms do not improve.

## data/wrist/wrist_layer4.json — W4115 (question)

- **questionText** (19 words): Have you already worn a neutral wrist splint at night consistently for 6 weeks or more without clear improvement?
- **patientText** (30 words): Because your hand symptoms moderately affect daily tasks, starting with calm nightly splinting and gentle nerve glides is appropriate only if you have not already completed 6 weeks without relief.

## data/wrist/wrist_layer4.json — W4120 (context_eval)

- **questionText** (20 words): Uses Layer 2 systemic/FABQ/pacing flags and Layer 0 fields to tailor standard, calm-first, or systemic co-management CTS care.

## data/wrist/wrist_layer4.json — W4410 (question)

- **questionText** (19 words): Have you already done 6 weeks or more of consistent thumb-spica splinting and structured thumb exercises without clear improvement?
- **patientText** (28 words): Most mild thumb-side tendon flares improve within 4 to 6 weeks of splinting, activity modification, and isometric loading; persistent symptoms warrant an in-person hand therapy or medical review.
- **options [value=1]** (15 words): Less than 6 weeks (or I have not tried a structured thumb-spica & isometric program yet).

## data/wrist/wrist_layer4.json — W4415 (question)

- **questionText** (19 words): Have you already done 6 weeks or more of consistent thumb-spica splinting and structured thumb exercises without clear improvement?
- **patientText** (30 words): Because thumb-side pain is moderately limiting daily tasks, starting with a 2-week calm splinting phase before isometric holds is safest if you have not already tried 6 weeks of care.
- **options [value=1]** (15 words): Less than 6 weeks (or I have not tried a structured thumb-spica & isometric program yet).

## data/wrist/wrist_layer4.json — W4420 (context_eval)

- **questionText** (25 words): Uses Layer 2 persistence/FABQ/pacing flags and Layer 0 fields (diabetes, prior wrist injury, pregnancy_postpartum, nightPain, onsetType) to select standard, calm-first, or close-monitoring DQT rehab.

## data/wrist/wrist_layer4.json — W4310 (context_eval)

- **questionText** (20 words): Checks Layer 0 duration so chronic undiagnosed wrist pain (> 12 weeks) is referred in person instead of told to wait.

## data/wrist/wrist_layer4.json — W4315 (context_eval)

- **questionText** (16 words): Checks Layer 0 duration so moderate undiagnosed wrist pain lasting 6+ weeks is referred in person.

## data/wrist/wrist_layer4.json — W4810 (diagnosis)

- **primaryDiagnosis** (33 words): Mild carpal tunnel syndrome with preserved thumb strength often responds well to first-line conservative care—especially keeping the wrist straight during sleep, adjusting hand posture at work, and performing gentle median nerve glides.
- **nextSteps [1]** (32 words): Wear a neutral-position wrist splint every night for 6 weeks: choose a brace that holds your wrist straight (not bent upward or downward) while leaving your fingers and thumb free to move.
- **nextSteps [2]** (79 words): Perform the 6-step median nerve glide cycle (slowly and smoothly without forcing into tingling): (1) wrist straight, gentle fist; (2) wrist straight, straighten fingers and thumb; (3) keep thumb alongside palm, gently extend wrist and fingers back; (4) extend thumb outward; (5) turn palm up toward you; (6) use your other hand to give the thumb a very gentle stretch. Hold each step 3 to 5 seconds, up to 5 cycles per day spaced 1 to 2 hours apart.
- **nextSteps [3]** (29 words): Optimize daily ergonomics: keep wrists straight while typing, driving, or holding a phone; take 1-to-2-minute micro-breaks every 30 to 45 minutes; reduce tight gripping and hand-arm vibration where possible.
- **nextSteps [4]** (36 words): Evidence note on pills and gadgets: clinical guidelines note that oral anti-inflammatory pills (NSAIDs), paracetamol, diuretics, and vitamin B6 have not shown reliable benefit for carpal tunnel syndrome—focus on splinting, posture, and gentle gliding instead.
- **nextSteps [5]** (32 words): Re-evaluate at 6 weeks: book an in-person doctor or hand-therapy visit if tingling has not clearly improved—or go sooner if you develop constant daytime numbness, thumb weakness, or start dropping objects.

## data/wrist/wrist_layer4.json — W4815 (diagnosis)

- **primaryDiagnosis** (35 words): Because your wrist nerve is currently irritable at night, moderately affecting daily tasks, or making hand use feel daunting, starting with consistent nightly neutral splinting calms nerve swelling first before building up gentle nerve glides.
- **nextSteps [1]** (43 words): Weeks 1 to 2 — Calm the nerve first: wear a neutral-position wrist splint every night (keeping the wrist straight with fingers free, and optionally during prolonged typing/driving flares). Gentle everyday hand use is safe—avoid both tight gripping and complete arm immobilization.
- **nextSteps [2]** (49 words): Start light median nerve glides (steps 1 to 4 first, progressing to steps 5 and 6 only when comfortable): move smoothly from a gentle neutral fist -> straight fingers -> light wrist extension -> gentle thumb extension (hold 3 seconds each, 2 to 3 easy cycles/day). Stop short of reproducing tingling.
- **nextSteps [3]** (27 words): Modify aggravating triggers: adjust keyboard/chair height so wrists stay straight, avoid resting wrists hard on desk edges, and take short shake-out/posture breaks every 30 minutes.
- **nextSteps [4]** (19 words): Skip unproven over-the-counter fixes: oral NSAIDs, vitamin B6, and diuretics have not shown meaningful benefit for carpal tunnel syndrome.
- **nextSteps [5]** (29 words): Re-evaluate at 6 weeks (or sooner): see a doctor or hand specialist if night waking persists, or immediately if numbness becomes constant all day or your thumb feels weak.

## data/wrist/wrist_layer4.json — W4818 (diagnosis)

- **primaryDiagnosis** (40 words): Carpal tunnel symptoms affecting both hands—or linked with thyroid conditions, diabetes, or pregnancy/postpartum fluid retention—respond best when neutral wrist splinting is paired with a medical check of the underlying cause. Pregnancy-related cases are often reversible after childbirth.
- **nextSteps [1]** (35 words): Wear a neutral-position wrist splint every night (on both wrists if both tingle) for 6 weeks—holding the wrist straight with fingers free. This is the safest first-line option during pregnancy and lactation as well.
- **nextSteps [2]** (43 words): Schedule a routine primary-care doctor check: if you have bilateral symptoms without a known cause, ask whether simple blood tests (such as thyroid function or blood sugar) are appropriate; if you already have diabetes or thyroid disease, optimizing control helps calm nerve swelling.
- **nextSteps [3]** (27 words): Add gentle 6-step median nerve glides (moving smoothly without provoking tingling, 2 to 4 short cycles/day) and neutral-wrist ergonomic adjustments during typing, driving, or infant care.
- **nextSteps [4]** (26 words): Avoid relying on oral NSAIDs or vitamin B6 (not proven effective for CTS, and oral NSAIDs should be avoided in pregnancy unless cleared by your doctor).
- **nextSteps [5]** (27 words): Seek prompt specialist review if symptoms do not improve after 6 weeks, or sooner if you notice constant numbness, thumb-pad muscle thinning, or trouble gripping small objects.

## data/wrist/wrist_layer4.json — W4820 (diagnosis)

- **primaryDiagnosis** (24 words): Mild-to-moderate De Quervain's tenosynovitis responds well to a structured multimodal program combining short-term thumb-spica rest, neutral-wrist lifting habits, and low-friction isometric thumb extension exercises.
- **nextSteps [1]** (51 words): Weeks 1 to 2 — Offload & calm the tendon sheath: wear a forearm-based thumb spica splint (wrist straight/neutral, thumb base supported, thumb tip joint left free) during aggravating tasks and overnight, while still using your hand lightly within comfort. Avoid forceful pinching, wringing cloths, and lifting with your wrist tilted downward.
- **nextSteps [2]** (41 words): Pain relief options: apply an ice pack wrapped in a cloth for 10 to 15 minutes after flares, and consider short-term topical anti-inflammatory gel (check with a pharmacist or doctor first). Keep gentle, pain-free wrist and thumb motion going each day.
- **nextSteps [3]** (63 words): Weeks 2 to 6 — Gradual splint wean & daily isometric thumb extension: rest your forearm on a table with your wrist straight (neutral) and thumb pointing UP. Use your opposite fingertip to apply steady, comfortable resistance against the back of your thumb—hold for 20 seconds, 5 repetitions once daily (1 minute rest between holds). Isometric holds build tendon capacity without painful sliding friction.
- **nextSteps [4]** (45 words): Progress once calm (weeks 4 to 6): introduce smooth pain-free thumb tendon gliding and light eccentric hammer-style wrist tilts (using a light weight, 3 seconds slowly lowering, 3 sets of 10 reps, 3 times/week), keeping discomfort mild (<= 3/10) and settling within 24 hours.
- **nextSteps [5]** (31 words): Protect your shoulder too: include 2 minutes of easy daily shoulder rolls and overhead reaches—research shows people with persistent thumb-side wrist pain can develop shoulder stiffness from guarding the arm.
- **nextSteps [6]** (30 words): Re-evaluate at 6 weeks: book an in-person hand-therapy or doctor visit if pain has not clearly improved (guided hands-on therapy or a targeted steroid injection can be discussed if needed).

## data/wrist/wrist_layer4.json — W4825 (diagnosis)

- **primaryDiagnosis** (42 words): Because your thumb-side wrist is currently reactive, moderately limiting daily tasks, linked to pregnancy/postpartum childcare lifting, or making thumb movement feel daunting, starting with 2 weeks of consistent thumb-spica support and lifting modifications calms the sheath before adding gentle static holds.
- **nextSteps [1]** (38 words): Weeks 1 to 2 — Consistent calm support: wear a forearm-based thumb spica splint (neutral wrist, thumb base supported, thumb tip free) as much as practical including overnight, removing it only for hygiene and gentle pain-free finger/wrist movement.
- **nextSteps [2]** (49 words): Smart lifting & childcare ergonomics: avoid scooping a baby or heavy items with your thumbs spread wide and wrists bent downward—instead keep wrists straight, tuck thumbs alongside your index fingers, and scoop with both forearms/palms (use nursing pillows to support baby's weight). Limit prolonged one-handed smartphone thumb scrolling.
- **nextSteps [3]** (29 words): Short-term comfort: apply ice for 10 to 15 minutes after flares; check with a pharmacist or doctor before using any anti-inflammatory gel or pills (especially if pregnant or breastfeeding).
- **nextSteps [4]** (52 words): Weeks 2 to 6 — Gradual splint wean & light isometric thumb holds: once sharp flares settle, perform light-effort static thumb extension holds with your wrist straight on a table (press gently against your opposite fingertip for 20 seconds, 5 reps once daily, 1-minute rest). Keep discomfort <= 3/10 and settling within 24 hours.
- **nextSteps [5]** (24 words): Keep your shoulder moving: do 2 minutes of gentle daily shoulder circles and overhead reaches so guarding your wrist does not stiffen your shoulder.
- **nextSteps [6]** (17 words): Re-evaluate at 6 weeks: book an in-person hand-therapy or doctor visit if pain has not clearly improved.

## data/wrist/wrist_layer4.json — W4828 (diagnosis)

- **primaryDiagnosis** (51 words): Thumb-side tendon irritation alongside diabetes or a past wrist fracture is safe to start treating with a thumb spica splint and gentle isometric holds—however, clinical studies show conservative home care alone has a higher recurrence rate in these groups, so an earlier 4-week clinician review is smart if pain lingers.
- **nextSteps [1]** (35 words): Weeks 1 to 2 — Offload the tendon sheath: wear a forearm-based thumb spica splint (wrist straight/neutral, thumb base supported, thumb tip free) during daily tasks and overnight, avoiding forceful pinching, wringing, or wrist-tilted lifting.
- **nextSteps [2]** (26 words): Comfort measures: use wrapped ice for 10 to 15 minutes after flares, and check with a pharmacist or doctor before using topical or oral anti-inflammatory medications.
- **nextSteps [3]** (54 words): Weeks 2 to 4 — Daily isometric thumb extension: rest your forearm on a table with wrist straight and thumb pointing UP, press lightly against your opposite fingertip for 20 seconds (5 reps once daily, 1-minute rest), keeping discomfort <= 3/10 and settling within 24 hours. Pair with 2 minutes of gentle daily shoulder mobility.
- **nextSteps [4]** (57 words): Closer 4-week review: because diabetes and prior wrist fractures increase the chance of stubborn tendon-sheath narrowing, book an in-person hand-therapy or orthopedic review at 4 weeks (rather than waiting months) if symptoms are not clearly trending better—and note that if a steroid injection is later discussed with a doctor, diabetic patients should review temporary blood-sugar monitoring.

## data/wrist/wrist_layer4.json — W4830 (diagnosis)

- **primaryDiagnosis** (32 words): With recent symptoms, no red flags, and no classic carpal tunnel or De Quervain's pattern, short-term pacing of heavy gripping/twisting and smooth daily wrist mobility drills are a safe starting point.
- **nextSteps [1]** (25 words): Ease off heavy gripping, twisting, vibrating tools, and weight-bearing through a bent wrist for 1 to 2 weeks while keeping normal light daily hand use.
- **nextSteps [3]** (25 words): Book an in-person physiotherapy or hand-clinic visit if pain localizes sharply, finger tingling starts, or discomfort does not clearly improve within 2 to 4 weeks.

## data/wrist/wrist_layer4.json — W4920 (diagnosis)

- **primaryDiagnosis** (37 words): Because your wrist symptoms are significantly limiting everyday tasks (QuickDASH >= 45), have persisted despite 6+ weeks of consistent splinting/home care, or remain undiagnosed despite lasting months, an in-person clinician should guide your next phase of care.
- **nextSteps [1]** (30 words): Book an in-person assessment with a hand therapist, physiotherapist, or doctor (for severe or persistent CTS or De Quervain's, clinicians can discuss tailored splinting, targeted injections, nerve testing, or ultrasound).
- **nextSteps [2]** (16 words): Share your symptom timeline, pain/tingling map, and QuickDASH score from this app at your appointment.
- **nextSteps [3]** (16 words): Avoid heavy gripping, forceful twisting, or exercises that provoke sharp pain or worsening tingling while waiting.

## data/wrist/wrist_layer4.json — W4925 (diagnosis)

- **primaryDiagnosis** (38 words): Your checks fit carpal tunnel syndrome AND showed thumb-lift weakness or trouble pinching small objects. Motor weakness indicates more advanced median nerve compression that needs prompt in-person evaluation (such as formal nerve testing) to prevent lasting muscle loss.
- **nextSteps [1]** (26 words): Book a prompt appointment with a primary care doctor or hand specialist (electrodiagnostic nerve studies may be recommended to measure nerve severity and guide timely treatment).
- **nextSteps [2]** (21 words): Wear a neutral-position wrist splint at night for comfort while waiting—avoid bending your wrist tightly during sleep or heavy gripping.

## data/wrist/wrist_layer4.json — W4930 (diagnosis)

- **primaryDiagnosis** (39 words): Your thumb-side wrist checks revealed either thumb give-way weakness in neutral or electric zapping/numbness across the back of your thumb—pointing toward high-grade tendon irritability or irritation of the superficial radial nerve running right over the tendon sheath.
- **nextSteps [2]** (23 words): Avoid tight watchbands, bracelets, or tight straps/splints pressing directly over the thumb-side wrist bone (which can further compress the superficial radial nerve).

