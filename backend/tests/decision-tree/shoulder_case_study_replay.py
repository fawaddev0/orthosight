from decision_tree.core import DecisionTree, evaluate_step
from decision_tree.models import BodyMapNode, PatientProfileNode, ScreeningNode, QuestionNode, SelfTestNode, DiagnosisNode

cases = [
 ('Frozen shoulder', 'deep_all_around', {'mainFeeling':'stiff','ageGroup':'over_65','duration':'3_to_9m','affectedSide':'left','healthHistory':['diabetes']}, {'3000':'1','3100':'1','3150':{'handBehindBack':'limited','jointFeel':'smooth'},'4100':{'irritabilityLevel':'moderate','pacingTrack':'standard','escalation':'no'}}),
 ('Anterior instability', 'front_shoulder', {'mainFeeling':'loose_or_slipping','ageGroup':'under_40','affectedSide':'right','healthHistory':['prior_dislocation']}, {'3700':'1','4710':'multiple'}),
 ('Posterior instability', 'back_shoulder', {'mainFeeling':'loose_or_slipping','ageGroup':'under_40','affectedSide':'left'}, {'3700':'2','4710':'multiple'}),
 ('AC osteoarthritis', 'top_shoulder', {'mainFeeling':'top_bone_ache','ageGroup':'under_40','affectedSide':'left'}, {'3500':'1','3510':'1','4500':{'irritabilityLevel':'moderate','pacingTrack':'standard','escalation':'no'}}),
 ('Glenohumeral osteoarthritis', 'deep_all_around', {'mainFeeling':'deep_ache','ageGroup':'over_65'}, {'3000':'1','3100':'1','3150':{'handBehindBack':'limited','jointFeel':'grinding'},'4750':{'irritabilityLevel':'moderate','pacingTrack':'standard','escalation':'no'}}),
]
for name, region, values, answers in cases:
 tree=DecisionTree(); ctx={}; node=tree.get_root_node(); path=[]
 profile={'mainFeeling':'stiff','onsetType':'gradual','ageGroup':'40_to_65','duration':'1_to_3m','affectedSide':'right','nightPain':'no','healthHistory':['none']} | values
 while node:
  path.append(node.id)
  if isinstance(node, DiagnosisNode) and node.handoff is None: break
  if isinstance(node, BodyMapNode): node=evaluate_step(tree,node.id,answer='shoulder' if node.id=='0100' else region,session_state=ctx)
  elif isinstance(node, ScreeningNode): node=evaluate_step(tree,node.id,selected_red_flags=[],session_state=ctx)
  elif isinstance(node, PatientProfileNode): node=evaluate_step(tree,node.id,profile=profile if node.id=='0200_shoulder' else answers[node.id],session_state=ctx)
  elif isinstance(node,(QuestionNode,SelfTestNode)): node=evaluate_step(tree,node.id,answer=answers[node.id],session_state=ctx)
  else: raise ValueError(node.id)
 print(name, path, 'context condition:',ctx.get('shoulderCondition'))
