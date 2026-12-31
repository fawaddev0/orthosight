# Upper-back decision tree

The upper-back branch uses the shared intake, then four regional layers with silent handoffs, referral endpoints, and provisional symptom-pattern results. The [evidence record](evidence.md) gives source pages, exclusions and clinical limits.

| Layer | Entry | Purpose |
| --- | --- | --- |
| upper_back_1 | UB100 | Emergency screening and triage using age, onset and health history from shared intake |
| upper_back_2 | UB200 | Check referred, widespread, inflammatory, and local symptoms. Record movement worries |
| upper_back_3 | UB300 | Record active and self-assisted reach and local muscle and movement features |
| upper_back_4 | UB400 | Check weakness and shoulder blade movement, then show referral guidance or a provisional result |

## Integration

Use `POST /api/decision-tree?includeUpperBack=true` for both the root request and the selection of `upper_back` at `0100`. The API exposes the layer 0 hotspot to clients that opt in. Engine callers enter through the layer 0 root. Follow `nextNode` and return `patientContext` at every step. A request without a screening answer displays the screen. An explicit empty `selectedRedFlags` array reports no flags.

Example sequence for a gradual painful snap with preserved reach and strength, after selecting upper_back. Include the preceding response's patientContext in each subsequent request.

| Current node | Additional request fields | Next visible node |
| --- | --- | --- |
| 0150 | `{"value":"medial_scapular"}` | 0200_upper_back |
| 0200_upper_back | `{"profile":{"ageGroup":"18_to_44","onsetType":"gradual","duration":"under_6w","healthHistory":["none"]}}` | UB100 |
| UB100 | `{"selectedRedFlags":[]}` | UB200 |
| UB200 | `{"profile":{"symptomRegion":"periscapular_local","spreadPattern":"regional","inflammatoryStiffness":"no","fearAvoidance":"low"}}` | UB300 |
| UB300 | `{"profile":{"activeArmReach":"full","assistedArmReach":"not_limited","scapularNoiseAndBorder":"painful_snap_or_grind","triggerPointFeatures":["none"],"posturalFeatures":["none"]}}` | UB400 |
| UB400 | `{"profile":{"wingingAndStrength":"none","wingingClues":["none"],"scapularAssistResponse":"no_change"}}` | UB410 |

Clients must follow the intake and safety screen in order and clear downstream answers after edits. The API is stateless and accepts direct node lookups. It cannot authenticate prior responses or enforce a complete history. A terminal info node ends the assessment without an exercise plan. A terminal diagnosis can be sent with patient history and questionnaire records to `POST /api/exercise-plan`. The endpoint returns precautions only and keeps exercise lists empty pending physiotherapist sign-off. Forward the diagnosis returned by the assessment so that `contextUpdates.fearAvoidance` can trigger reassurance. The web assessment opts in and displays an Upper Back hotspot on the rear figure in English and Urdu. The mobile client has yet to add the upper-back entry controls. Clinical review remains outstanding before patient release.
