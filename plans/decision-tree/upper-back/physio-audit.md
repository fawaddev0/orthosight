# Upper-back assessment physiotherapist audit matrix

**Status:** Pending clinical sign-off. Adult home intake, symptom screening, and referral guidance.

**Reviewer:** __________________________  **Credentials:** __________________________

**Date:** __________________________  **Build or revision:** __________________________

## 1. Scope & Clinical Boundaries

Review the distinction between five target patterns and their alternatives.

- Scapular Dyskinesis
- Scapular Winging
- Snapping Scapula Syndrome / Scapulothoracic Bursitis
- Upper-Back / Upper Trapezius Myofascial Pain Syndrome
- Upper Crossed Syndrome

The pathway is for adults. Patients under 18 receive routine referral after emergency and same-day checks. The app records history and observations and provides provisional patterns. Formal diagnosis, grading of strength or passive motion, and clearance for exercise require clinical assessment. Stored confidence scores are routing metadata and have no demonstrated calibration.

All seven upper-back result plans return `exercises: []`. Precautions and return criteria remain available while a physiotherapist reviews exercise eligibility, source coverage, contraindications, and progression. The three pre-exercise referrals require an in-person assessment. [Evidence map](evidence.md)

## 2. End-to-End Node & Routing Audit Table

Review rules from top to bottom within each router. Screening flags are the exception. Any selected emergency flag takes precedence over same-day flags. **Continue** means the assessment proceeds before any clinical disposition. **Routine Referral (prompt)** means the patient is asked to book soon. **Conservative Pattern** identifies a provisional result and leaves exercises locked.

Citations identify PDFs in the [upper-back literature set](../../../sources/decision-tree/upper-back). They support the clinical concept. The [evidence map](evidence.md) gives the limits for each rule and lists external triage guidance. For each section, mark any change next to its node or rule number.

### Shared intake

| Node or rule | Exact trigger or next step | Disposition | Primary evidence |
| --- | --- | --- | --- |
| `0100` | `upper_back` (Upper Back) with API opt-in → `0150` | Continue | PMC3445084 |
| `0150` | `medial_scapular` (Between or along the inner edge of my shoulder blades) → `0200_upper_back` | Continue | PMC9109590, NBK534856 |
| `0150` | `upper_trapezius_neck_base` (Top of my shoulders or base of my neck) → `0200_upper_back` | Continue | PMC13282818, PMC11998975 |
| `0150` | `broad_upper_back_postural` (Broad ache across my upper back with sitting or slouching) → `0200_upper_back` | Continue | PMC12841205, PMC10832142 |
| `0150` | `scapular_overhead_or_winging` (Around my shoulder blade when reaching, or blade sticking out) → `0200_upper_back` | Continue | PMID23580420, NBK541005 |
| `0150` | `upper_back_referred_or_rib` (Starts in my neck, shoulder joint, or wraps around my ribs) → `0200_upper_back` | Continue | PMC7788378, PMC12195327 |
| `0200_upper_back` | Valid required answers saved for `ageGroup`, `onsetType`, `duration`, `healthHistory` → `0300` | Continue | PMC12195327 |
| `0300` | Rule 5. `primaryRegion == 'upper_back'` → `0840` | Continue | PMC3445084 |
| `0300` | Final fallback `default` if no region matches → `0900` | Routine Referral | Scope boundary |
| `0840` | Automatic handoff to `upper_back_1/UB100`. | Continue | PMC12195327 |
| `0900` | Unsupported region. Contact a local health professional. | Routine Referral | Scope boundary |

### Layer 1 · Safety screen

| Node or rule | Exact trigger or next step | Disposition | Primary evidence |
| --- | --- | --- | --- |
| `UB100` | No warning flag selected → `UB150` | Continue | PMC12195327 |
| `UB101` | Chest pain or pressure, trouble breathing, fainting, cold sweats, nausea, or coughing up blood. → `UB999` | Emergency | PMC12195327 |
| `UB102` | Sudden severe tearing or ripping upper-back pain spreading to the chest or belly. → `UB999` | Emergency | PMC12195327 |
| `UB103` | New arm or leg weakness, clumsy hands, trouble walking, numb groin, or new loss of bladder or bowel control. → `UB999` | Emergency | PMC12195327 |
| `UB104` | Pain after a hard fall, car crash, or major impact. → `UB999` | Emergency | PMC12195327 |
| `UB105` | Fever, chills, feeling generally ill, a recent serious infection, or a weakened immune system. → `UB998` | Same-Day | PMC12195327 |
| `UB106` | History of cancer, unexplained weight loss, or constant pain that never eases with rest or changing position. → `UB998` | Same-Day | PMC12195327 |
| `UB107` | A new hard or growing lump under or near the shoulder blade. → `UB998` | Same-Day | PMC12195327, PMID24664139 |
| `UB108` | A painful rash or blisters wrapping around one side of the ribs or upper back. → `UB998` | Same-Day | PMC12195327 |
| `UB150.1` | `onsetType == 'unassessed_injury'` → `UB998` | Same-Day | PMC12195327 |
| `UB150.2` | `onsetType == 'sudden_no_injury' && ageGroup == '60_plus' \|\| onsetType == 'sudden_no_injury' && 'fragile_bones_or_steroids' in healthHistory` → `UB998` | Same-Day | PMC12195327 (context). ACR thoracic guidance (fracture risk) |
| `UB150.3` | `ageGroup == 'under_18'` → `UB160` | Routine Referral | PMC12195327 (context). Product age boundary |
| `UB150.4` | `default` → `UB190` | Continue | PMC12195327 (screening context) |
| `UB190` | Automatic handoff to `upper_back_2/UB200`. | Continue | PMC12195327 |
| `UB160` | Under-18 scope exit. Book a clinician visit. | Routine Referral | PMC12195327 (screening context) |
| `UB998` | Seek assessment today. Emergency help for severe symptoms, chest pain, trouble breathing, or new weakness. | Same-Day | PMC12195327 |
| `UB999` | Call local emergency services now. | Emergency | PMC12195327 |

### Layer 2 · Differential screen

| Node or rule | Exact trigger or next step | Disposition | Primary evidence |
| --- | --- | --- | --- |
| `UB200` | Valid required answers saved for `symptomRegion`, `spreadPattern`, `inflammatoryStiffness`, `fearAvoidance` → `UB250` | Continue | PMC7788378, PMC10218856 |
| `UB250.1` | `symptomRegion == 'spine_rib_breathing'` → `UB240` | Same-Day | PMC12195327 |
| `UB250.2` | `spreadPattern == 'widespread_bilateral'` → `UB245` | Routine Referral | PMC11998975 |
| `UB250.3` | `inflammatoryStiffness == 'yes' && ageGroup == '18_to_44'` → `UB246` | Routine Referral | PMC12195327 (context). ASAS referral guidance |
| `UB250.4` | `symptomRegion == 'arm_nerve_symptoms'` → `UB210` | Routine Referral (prompt) | PMC7788378 |
| `UB250.5` | `symptomRegion == 'neck_joint_dominant'` → `UB220` | Routine Referral | PMC7788378 |
| `UB250.6` | `symptomRegion == 'shoulder_joint_dominant'` → `UB230` | Routine Referral | PMC3445084 |
| `UB250.7` | `default` → `UB290` | Continue | PMC3445084, PMID23580420 |
| `UB290` | Automatic handoff to `upper_back_3/UB300`. | Continue | PMC3445084, PMID23580420 |
| `UB240` | Spine, ribs, or breathing-related pain. Seek medical assessment today. | Same-Day | PMC12195327 |
| `UB245` | Book a medical visit for widespread aches and fatigue. | Routine Referral | PMC11998975 |
| `UB246` | Book a medical visit for back stiffness. Review the unvalidated bundled prompt and age criterion. | Routine Referral | PMC12195327 (screening context) |
| `UB210` | Book a timely exam to check sensation and strength. Escalate new weakness. | Routine Referral (prompt) | PMC7788378 |
| `UB220` | Start the Neck assessment or book an in-person visit. | Routine Referral | PMC7788378 |
| `UB230` | Start the Shoulder assessment or book an in-person visit. | Routine Referral | PMC3445084, PMC11660602 |

### Layer 3 · Reach and observed symptoms

| Node or rule | Exact trigger or next step | Disposition | Primary evidence |
| --- | --- | --- | --- |
| `UB300` | Valid required answers saved for `activeArmReach`, `assistedArmReach`, `scapularNoiseAndBorder`, `triggerPointFeatures`, `posturalFeatures` → `UB350`. `neck_stretch_pulls` is confirmatory history only (95% confirmatory, 5% essential in the Delphi panel). It cannot trigger `UB430` on its own. | Continue | PMC10078813, PMC9109590, PMID29025044 |
| `UB350.1` | `activeArmReach == 'unable'` → `UB398` | Same-Day | PMC2684151 |
| `UB350.2` | `assistedArmReach == 'stiff_even_with_help' && activeArmReach != 'full'` → `UB395` | Routine Referral | NBK541005, PMC9109590, PMID23580420 |
| `UB350.3` | `default` → `UB390`, including `assistedArmReach == 'unsure'` when the prior exclusion rules do not match | Continue | PMC10078813, PMID23580420 |
| `UB390` | Automatic handoff to `upper_back_4/UB400`. | Continue | PMC10078813, PMID23580420 |
| `UB398` | Seek urgent care for inability to use the arm. Emergency help for new or worsening weakness. | Same-Day | PMC2684151 |
| `UB395` | Shoulder assessment or in-person exam for stiffness with help. | Routine Referral | NBK541005, PMC9109590, PMID23580420 |

### Layer 4 · Pattern and referral review

| Node or rule | Exact trigger or next step | Disposition | Primary evidence |
| --- | --- | --- | --- |
| `UB400` | Valid required answers saved for `wingingAndStrength`, `wingingClues`, `scapularAssistResponse` → `UB405` | Continue | PMC2684151, PMC9446051, PMID17017270 |
| `UB405.1` | `wingingAndStrength == 'new_weakness'` → `UB4999` | Emergency | PMC12195327, PMC7788378 |
| `UB405.2` | `wingingAndStrength == 'visible_winging_or_droop'` → `UB460` | Routine Referral (prompt) | PMC2684151, PMC9446051 |
| `UB405.3` | `wingingAndStrength == 'arm_fatigue_or_weak' && 'prior_neck_chest_surgery' in healthHistory` → `UB460` | Routine Referral (prompt) | PMC2684151 |
| `UB405.4` | `wingingAndStrength == 'arm_fatigue_or_weak' && 'recent_viral_illness' in healthHistory` → `UB460` | Routine Referral (prompt) | PMC2684151 |
| `UB405.5` | `wingingAndStrength == 'arm_fatigue_or_weak' && 'hard_chair_discomfort' in wingingClues` → `UB460` | Routine Referral (prompt) | PMC2684151 |
| `UB405.6` | `wingingAndStrength == 'arm_fatigue_or_weak' && 'side_abduction_droop' in wingingClues` → `UB460` | Routine Referral (prompt) | NBK541005, PMC2684151 |
| `UB405.7` | `wingingAndStrength == 'arm_fatigue_or_weak' && 'overhead_flexion_blocked' in wingingClues` → `UB460` | Routine Referral (prompt) | NBK541005, PMC2684151 |
| `UB405.8` | `wingingAndStrength == 'arm_fatigue_or_weak'` → `UB470` | Routine Referral (prompt) | PMC7788378, PMC2684151 |
| `UB405.9` | `scapularNoiseAndBorder == 'painful_snap_or_grind' && 'prior_rib_scapula_fracture' in healthHistory` → `UB415` | Routine Referral (prompt) | PMC9109590, PMID24664139 |
| `UB405.10` | `scapularNoiseAndBorder == 'deep_border_pain_no_snap' && 'prior_rib_scapula_fracture' in healthHistory` → `UB415` | Routine Referral (prompt) | PMC9109590, PMC3445084 |
| `UB405.11` | `scapularNoiseAndBorder == 'painful_snap_or_grind'` → `UB410` | Conservative Pattern | PMC9109590, PMID24664139 |
| `UB405.12` | `scapularNoiseAndBorder == 'deep_border_pain_no_snap'` → `UB410` | Conservative Pattern | PMC3445084 |
| `UB405.13` | `'tight_knot' in triggerPointFeatures && 'pressure_reproduces_pain' in triggerPointFeatures` → `UB430` | Conservative Pattern | PMID29025044 |
| `UB405.14` | `'pressure_reproduces_pain' in triggerPointFeatures && 'spreading_ache' in triggerPointFeatures` → `UB430` | Conservative Pattern | PMID29025044, PMC2565638 |
| `UB405.15` | `'tight_knot' in triggerPointFeatures && 'spreading_ache' in triggerPointFeatures` → `UB430` | Conservative Pattern | PMID29025044, PMC11998975 |
| `UB405.16` | `scapularAssistResponse == 'relieves_pain'` → `UB420` | Conservative Pattern | PMID17017270, PMC7019664 |
| `UB405.17` | `painSubRegion == 'scapular_overhead_or_winging' && 'overhead_sports_or_work' in healthHistory` → `UB420` | Conservative Pattern | PMID28735288, PMC13135496 |
| `UB405.18` | `symptomRegion == 'overhead_shoulder_blade' && 'overhead_sports_or_work' in healthHistory` → `UB420` | Conservative Pattern | PMID23580420, PMC10324350 |
| `UB405.19` | `'slouched_forward_head' in posturalFeatures && 'sustained_position_ache' in posturalFeatures` → `UB440` | Conservative Pattern | PMC12841205, PMC10832142 |
| `UB405.20` | `'slouched_forward_head' in posturalFeatures && 'wall_check_gap' in posturalFeatures` → `UB440` | Conservative Pattern | PMC10832142, PMC10454745 |
| `UB405.21` | `'sustained_position_ache' in posturalFeatures && 'desk_or_screen_work' in healthHistory` → `UB440` | Conservative Pattern | PMC12841205, PMC13282818 |
| `UB405.22` | `'wall_check_gap' in posturalFeatures && 'morning_late_day_headache' in posturalFeatures` → `UB440` | Conservative Pattern | PMC12841205, PMC10454745 |
| `UB405.23` | `default` → `UB450` | Routine Referral | PMID23080313, PMC2565638 |
| `UB4999` | Call local emergency services now for new or worsening arm weakness. | Emergency | PMC12195327, PMC7788378 |
| `UB460` | Suspected nerve-related winging. Prompt in-person exam before exercise. | Routine Referral (prompt) | PMC2684151, PMC9446051 |
| `UB470` | Persistent unexplained weakness. Prompt in-person exam before exercise. | Routine Referral (prompt) | PMC7788378, PMC2684151 |
| `UB415` | Past fracture plus a painful blade pattern. In-person exam before exercise. Clinician decides on imaging. | Routine Referral (prompt) | PMC9109590, PMID24664139 |
| `UB410` | Painful snapping or deep border pain. Review the proposed 3–6 month conservative approach and the painless-noise advice. | Conservative Pattern | PMC9109590, PMC3445084 |
| `UB430` | Local muscle-pain pattern. Confirm familiar pain and tenderness on examination. | Conservative Pattern | PMID29025044, PMC2565638 |
| `UB420` | Shoulder blade movement pattern. Review shoulder contributors and the symptom-modification proxy. | Conservative Pattern | PMID23580420, PMC10324350 |
| `UB440` | Position-related pain pattern. Review posture, workstation advice, and the value of the wall-gap clue. | Conservative Pattern | PMC12841205, PMC10832142 |
| `UB450` | Mixed or unclear presentation. Book a neck, shoulder, upper-back, and strength exam. | Routine Referral | PMID23080313, PMC2565638 |

## 3. Explicitly Excluded or Unvalidated Self-Tests

| Excluded from home testing | Reason and current behavior | Evidence |
| --- | --- | --- |
| Wall push-ups to diagnose winging, heavy resisted tests, and long fatigue holds | The Wall Push-Up Test had 0% specificity and an AUC of 0.50 for lower serratus anterior deficiency in a selected surgical cohort. The app asks about observed appearance and weakness. Clinicians decide which muscle and nerve tests are appropriate. | PMC9446051, PMC2684151 |
| Solo visual self-observation of scapular dyskinesis | Clinicians rating videos showed slight agreement (Fleiss’ κ = 0.12), and their beliefs influenced classification, consistent with confirmation bias. A review found dyskinesis in 48% of asymptomatic participants. A solo visual check does not establish a pain source. | PMC12929090, PMC10324350, PMID23080313 |
| Treating painless scapular crepitus as pathology | Crepitus was reported in 31% of 100 asymptomatic people in a study cited by the review. The app does not route painless noise alone to a snapping scapula result. | PMC3445084 |
| Supine pectoralis minor table-distance self-test | The study found limited diagnostic specificity for the table-distance measure. A home gap measurement cannot identify the cause of symptoms. | PMC1934353 |
| Neck extensor and 45-degree upright neck flexor endurance holds | Intra-rater ICC was 0.14–0.41 for the extensor hold and 0.41–0.59 for the upright flexor hold. Experimental cervical flexor fatigue impaired proprioception and postural stability. These findings do not establish diagnostic cutoffs. | PMC4219589, PMC7493440 |
| Self-administered scapular assistance, reposition, or lateral slide measurements | The published tests use an examiner or measurements. The position-change answer describes an observation the patient has already made. | PMID17017270, PMC7019664, PMID23080313, e93d1275 |
| Forceful assisted arm movement or measuring passive ROM at home | Self-assisted reach cannot establish passive joint restriction. The form asks about prior observations and sends matching stiffness for shoulder assessment. | PMC10078813, PMC10490745 |
| Pressing tender points or stretching the neck to reproduce symptoms | Familiar pain with pressure is a history item. The form asks the patient to recall prior symptoms. Clinician palpation is needed to assess the proposed muscle pattern. | PMID29025044, PMC2565638, PMC11998975 |
| Using a wall gap or visual posture as a diagnostic test | A previously observed gap can contribute to a history pattern. It does not establish a diagnosis or justify forced positioning. | PMC10832142, PMC10454745, PMC12841205 |

## Physiotherapist Sign-off

- [ ] Confirm the emergency and same-day wording, including mixed flags, recent unassessed injury, the age-60 fracture-risk rule, and the under-18 referral.
- [ ] Confirm urgency for pain with breathing, arm symptoms, stiffness, loss of arm use, prior fracture, and visible winging or weakness.
- [ ] Should `UB250.3` keep `ageGroup == '18_to_44'` or refer adults of all ages who report morning stiffness lasting more than 30 minutes that improves with movement? ASAS uses age at symptom onset, while the app uses current age. PMC12195327 and the Feller et al. 2024 review it cites provide red-flag context. [ASAS referral recommendation](https://www.asas-group.org/asas-endorsed-recommendation-for-the-early-referral-of-patients-with-a-suspicion-of-axial-spondyloarthritis/)
- [ ] Review the Layer 4 rule order, including coexisting patterns, painless noise, and the threshold for an in-person assessment.
- [ ] Review English and Urdu instructions for history-only answers, warning signs, and return criteria.
- [ ] Review provisional titles, confidence fields, and the conditions for releasing any exercise catalog.

**Decision:** [ ] Approve triage copy  [ ] Revise and re-review  [ ] Hold release

**Exercise catalog:** [ ] Keep locked  [ ] Approved separately after catalog review

**Required changes and affected node IDs:**

______________________________________________________________________________

______________________________________________________________________________

**Signature:** ____________________________________  **Date:** __________________
