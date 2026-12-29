# Upper-back decision tree

The neck flow uses regional layers 1 and 3. This branch uses the same node types, silent handoffs and informational endpoints across four sequential layers. Existing JSON stays read-only. The [evidence record](evidence.md) gives source pages, exclusions and clinical limits.

| Layer | Entry | Purpose |
| --- | --- | --- |
| upper_back_1 | UB100 | Emergency screening followed by age, onset and duration |
| upper_back_2 | UB200 | Distinguish neck, arm, shoulder, spine and rib symptoms from local symptoms |
| upper_back_3 | UB300 | Record reach and painful movement patterns during ordinary activities |
| upper_back_4 | UB400 | Check weakness and visible prominence, then provide symptom-specific referral guidance |

## Integration

Use POST /api/decision-tree?includeUpperBack=true for both the root request and the selection of upper_back at node 0100. The optional region is added to the response without editing layer0.json. A standalone engine caller starts at DecisionTree.get_root_node("upper_back_1"). Follow nextNode and return patientContext at every step. A request without a screening answer displays the screen. An explicit empty selectedRedFlags array reports no flags.

Example sequence for a gradual painful snap with preserved reach and strength, after selecting upper_back. Include the preceding response's patientContext in each subsequent request.

| Current node | Additional request fields | Next visible node |
| --- | --- | --- |
| UB100 | `{"selectedRedFlags":[]}` | UB110 |
| UB110 | `{"profile":{"ageGroup":"adult","onsetType":"gradual","duration":"recent"}}` | UB200 |
| UB200 | `{"value":"local"}` | UB300 |
| UB300 | `{"profile":{"upperBackRange":"comfortable","upperBackPattern":"snap"}}` | UB400 |
| UB400 | `{"value":"usual"}` | UB410 |

Clients must start at the safety screen, preserve the order of choices and clear downstream answers after edits. The API is stateless and accepts direct node lookups. It cannot authenticate prior responses or enforce a complete history. A terminal info node ends the assessment without an exercise plan. The web assessment opts in and displays a rear hotspot and an Upper Back button in English and Urdu. The mobile app retains its current region choices. Clinical review remains outstanding before patient release.
