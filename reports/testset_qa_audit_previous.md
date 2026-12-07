# Independent test-set audit

Result: **PASS; 0 blocking failures remain.** The verified set has 38 rows: 23 single-hop, 5 multi-hop and 10 unanswerable. Three draft rows were dropped. All retained questions stand alone and are paraphrased rather than copied source sentences. Each retained answerable row names an explicit condition or subject in at least one cited passage. Null layers are accepted. Automated checks verified unique IDs, row count, source counts, explicit subject strings, and absence flags.

Reference identity: all retained reference ID/text pairs except Q026 were independently matched exactly to payloads present in the search evidence file. Q026's pair was not present in that file; its text was checked against the draft, but its live ID/text association was not independently verified. This is a verification limitation, not a claim of independent live retrieval.

For each unanswerable row, the evidence file contains 20 vector hits and local keyword results. The retrieved text was inspected for the requested numerical accuracy value; no such value was found in those hits. The Qdrant server has no text index, some local keyword results are truncated, and this search does not prove corpus-wide absence. `verified_absent` records this bounded protocol only. Answers were revised to describe the retrieved passages, avoiding a corpus-wide claim.

## Row decisions

- **Q001 — pass:** The passage explicitly gives insidious onset and the usual age range of 40–60 for idiopathic frozen shoulder.
- **Q002 — pass:** The passage names rheumatoid arthritis, osteoarthritis, trauma, and immobilization as possible precursors of secondary frozen shoulder.
- **Q003 — dropped:** The cited passage describes the thawing stage but does not explicitly identify frozen shoulder. Its condition context was therefore unsupported within the cited text.
- **Q004 — pass:** The rotator cuff passage links atraumatic onset with repetitive microtrauma.
- **Q005 — pass:** The passage describes inability to abduct against gravity as a possible finding with complete rotator cuff tear.
- **Q006 — pass:** The passage distinguishes partial from full tendon depth for rotator cuff tears.
- **Q007 — pass:** The passage links a fall on an outstretched arm in older patients to partial tear or greater tubercle avulsion.
- **Q008 — pass:** The AC joint passage describes repeated waist-level loading and diagonal extension, adduction, and internal rotation activities.
- **Q009 — pass:** The AC joint passage names falls against the shoulder or outstretched arm as mechanisms of subluxation or dislocation.
- **Q010 — pass:** The passage states complete rupture of AC and coracoclavicular ligaments in grade III separation; the latter is spelled incorrectly in the source.
- **Q015 — pass after label correction:** The passage identifies osteoarthritis as a possible cause of restricted glenohumeral mobility. Condition changed to the explicit term “osteoarthritis.”
- **Q016 — pass after correction:** The passage defines Speed’s sign as pain against resistance to the supinated forearm during shoulder flexion. Condition changed to “bicipital tendinitis”; question wording was made direct.
- **Q017 — pass after label correction:** The passage locates the bicipital tendinitis lesion in the long tendon and bicipital groove relative to the transverse humeral ligament. Condition changed to “bicipital tendinitis.”
- **Q019 — pass after label correction:** The passage defines a SLAP lesion as a superior labral tear extending anterior to posterior. Condition changed to “SLAP lesion.”
- **Q021 — pass after label correction:** The postoperative SLAP passage states that abduction with maximum external rotation places torsion at the biceps attachment. Condition changed to “SLAP lesion.”
- **Q022 — pass after label correction:** The passage defines a Bankart lesion and associates it with traumatic anterior dislocation. Condition changed to that explicit term.
- **Q023 — pass after label correction:** The anterior instability passage lists apprehension, load-and-shift, and anterior drawer signs. Condition changed to “anterior instability.”
- **Q024 — pass after label correction:** The shoulder instability passage associates posterior drawer with posterior instability and sulcus sign with inferior instability. Condition changed to “shoulder instability.”
- **Q025 — pass after correction:** The classification lists inherent laxity and atraumatic onset from repetitive microtrauma. Condition changed to “instability”; answer removes unnecessary reference to the source.
- **Q026 — pass with reference-identity limitation above:** The passage identifies shoulder impingement as a possible precursor to frozen shoulder, in the context of shoulder mobility after breast cancer surgery.
- **Q027 — pass, multi-hop:** Passage one contrasts capsular changes in frozen shoulder with arthritic cartilage and bone changes. Passage two explicitly associates both frozen shoulder and osteoarthritis with restricted glenohumeral mobility. Both support the answer.
- **Q028 — pass:** The passage associates impingement syndrome with overhead pain, a painful mid-range arc, and positive impingement tests.
- **Q030 — pass:** The passage lists the group 3 Jobe classification findings, including instability, impingement, labrum status, and undersurface cuff tear.
- **Q031 — pass:** The AC joint passage identifies lateral clavicle and scapular acromion as bony partners.
- **Q032 — pass, multi-hop:** Passage one says hypertrophic AC changes decrease the suprahumeral space. Passage two locates supraspinatus in that space and associates its compromise with impingement. The answer uses both facts.
- **Q034 — dropped:** Duplicate of Q002, including the same source and answer.
- **Q036 — dropped:** Duplicate of Q017 in substance.
- **Q037 — pass after label correction, multi-hop:** Passage one identifies the superior labrum as torn in a SLAP lesion. Passage two gives glenoid labrum functions. The shoulder context connects the named structure; condition changed to “SLAP lesion.”
- **Q038 — pass:** The passage recommends more cautious SLAP rehabilitation when the biceps tendon is detached.
- **Q039 — pass after label correction, multi-hop:** Passage two identifies the arm position associated with anterior instability; passage one describes the biceps contribution in that same position. Condition changed to “anterior instability.”
- **Q040 — pass after label correction, multi-hop:** Passage one locates the Bankart lesion that commonly accompanies traumatic anterior dislocation; passage two locates the SLAP lesion. Condition changed to “traumatic anterior dislocation.”
- **Q041 — pass, bounded absence:** Top 20 hits include an empty-can exercise description but no requested sensitivity value. Keyword searches include “empty can” and “supraspinatus.”
- **Q042 — pass, bounded absence:** Top 20 hits contain no requested external-rotation lag-sign specificity. The “external rotation” and “lag” keyword results are truncated.
- **Q043 — pass, bounded absence:** Top 20 hits contain no requested cross-body test sensitivity. The local “cross body” search returned zero matches; “acromioclavicular” was also searched.
- **Q044 — pass, bounded absence:** Top 20 hits contain no requested Speed’s test specificity. The “speed” keyword results are truncated; “bicipital” was also searched.
- **Q045 — pass, bounded absence:** Top 20 hits contain no requested Yergason likelihood ratio. The local “yergason” search returned zero matches; “biceps” was also searched.
- **Q046 — pass, bounded absence:** Top 20 hits contain no requested active compression sensitivity. The local “active compression” search returned zero matches; “SLAP” was also searched.
- **Q047 — pass, bounded absence:** Top 20 hits contain no requested crank-test specificity. Local “crank” and “SLAP” searches were also inspected.
- **Q048 — pass, bounded absence:** Top 20 hits contain no requested apprehension-test sensitivity. Local “apprehension” and “instability” searches were also inspected; the latter was truncated.
- **Q049 — pass, bounded absence:** Top 20 hits mention the sulcus sign but give no requested specificity. Local “sulcus” and “instability” searches were also inspected; the latter was truncated.
- **Q050 — pass, bounded absence:** Top 20 hits contain frozen shoulder passages but no requested sensitivity of restricted passive external rotation. The “external rotation” keyword results were truncated; “capsulitis” was also searched.
