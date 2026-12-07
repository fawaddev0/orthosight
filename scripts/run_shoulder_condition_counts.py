"""Compare exercise counts using complete, replayed synthetic shoulder assessments."""
from __future__ import annotations

import json
import logging
import re
import sys
import time
from pathlib import Path

from pydantic import ValidationError

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'backend' / 'src'))
from decision_tree import DecisionTree, evaluate_step
from decision_tree.models import BodyMapNode, DiagnosisNode, PatientProfileNode, QuestionNode, QuestionnaireEvalNode, ScreeningNode, SelfTestNode
from rag.cloudflare_ai import CloudflareError
from rag.response_generator import AnswerRequest, GemmaGenerator, ProposalBatch, QuestionnaireResponse, generate_plan

OUTPUT = ROOT / 'reports' / 'shoulder_condition_counts'
ROUTES = {
    'frozen shoulder': ('diabetes', [('3000','2'),('3100','1'),('3200','1'),('3210','1')], '3910'),
    'rotator cuff': ('none', [('3000','1'),('3300','2'),('3400','1'),('3410','1')], '3930'),
    'AC joint': ('none', [('3000','1'),('3300','2'),('3400','2'),('3500','1')], '3960'),
    'glenohumeral OA': ('none', [('3000','2'),('3100','1'),('3200','1'),('3210','2')], '3990'),
    'biceps tendinopathy': ('none', [('3000','1'),('3300','2'),('3400','3'),('3420','2'),('3430','1'),('3435','1')], '3935'),
    'SLAP tear': ('none', [('3000','1'),('3300','2'),('3400','3'),('3420','2'),('3430','2'),('3500','2'),('3510','1')], '3970'),
    'glenohumeral instability': ('hypermobility', [('3000','1'),('3300','2'),('3400','3'),('3420','2'),('3430','2'),('3500','2'),('3510','3'),('3520','2')], '3982'),
}


def build_case(condition: str) -> dict[str, object]:
    history_condition, movement, target = ROUTES[condition]
    tree = DecisionTree()
    node = tree.get_root_node(0)
    history: list[QuestionnaireResponse] = []
    answers: list[QuestionnaireResponse] = []
    trace: list[dict[str, object]] = []
    movement_choices = dict(movement)
    clinical_diagnosis: DiagnosisNode | None = None
    scales_text = (ROOT / 'mobile/src/features/assessment/questionnaires.ts').read_text()
    fabq, quickdash = scales_text.split('export const QUICKDASH_ITEMS')
    scales = {True: re.findall(r"\{ id: (\d+), text: '(.*?)' \}", fabq), False: re.findall(r"\{ id: (\d+), text: '(.*?)' \}", quickdash)}
    for _ in range(100):
        step: dict[str, object] = {'node_id': node.id, 'type': node.type}
        answer: str | None = None
        profile: dict[str, str | list[str]] | None = None
        flags: list[str] | None = None
        fabq_ratings: dict[int, int] | None = None
        dash_ratings: dict[int, int] | None = None
        if isinstance(node, BodyMapNode):
            answer = 'shoulder' if node.id == '0100' else 'outer_arm'
            if condition in ('AC joint',): answer = 'shoulder' if node.id == '0100' else 'top_shoulder'
            chosen = next(item for item in node.hotspots if item.value == answer)
            history.append(QuestionnaireResponse(question_id=node.id, question=node.title, answer=chosen.label))
            step['answer'] = answer
        elif isinstance(node, PatientProfileNode):
            profile = {'ageGroup':'40_to_60','sex':'female','affectedSide':'right'} if node.id == '0200' else {'onsetType':'gradual','duration':'over_12w','nightPain':'yes','healthHistory':[history_condition]}
            for field in node.fields:
                selected = profile.get(field.key)
                if selected is None: continue
                values = selected if isinstance(selected, list) else [selected]
                labels = [next(item.label for item in field.options if item.value == value) for value in values]
                history.append(QuestionnaireResponse(question_id=f'{node.id}:{field.key}', question=field.label, answer=', '.join(labels)))
            step['profile'] = profile
        elif isinstance(node, ScreeningNode):
            flags = []
            history.append(QuestionnaireResponse(question_id=node.id, question=node.title, answer='None of these apply'))
            step['selected_red_flags'] = flags
        elif isinstance(node, (QuestionNode, SelfTestNode)):
            answer = movement_choices.get(node.id, {'200':'2','210':'1'}.get(node.id, '1'))
            selected = next(item for item in node.options if item.value == answer)
            answers.append(QuestionnaireResponse(question_id=node.id, question=node.question_text, answer=selected.label))
            step['answer'] = answer
        elif isinstance(node, QuestionnaireEvalNode):
            is_fabq = node.questionnaire_id == 'FABQ'
            pairs = scales[is_fabq]
            expected = 16 if is_fabq else 11
            if len(pairs) != expected: raise ValueError('Questionnaire wording missing')
            ratings = {int(identifier): 1 if is_fabq else 2 for identifier, _ in pairs}
            for identifier, text in pairs:
                answers.append(QuestionnaireResponse(question_id=f'{node.id}:{identifier}', question=text, answer=str(ratings[int(identifier)])))
            if is_fabq: fabq_ratings = ratings
            else: dash_ratings = ratings
            step['ratings'] = {str(key):value for key,value in ratings.items()}
        elif isinstance(node, DiagnosisNode):
            if node.id == target: clinical_diagnosis = node
            if node.handoff is None:
                if clinical_diagnosis is None: raise ValueError(f'{condition}: route missed {target}, ended {node.id}')
                request = AnswerRequest(diagnosis=node, patient_history=json.dumps([item.model_dump() for item in history], ensure_ascii=False,separators=(',',':')), questionnaire=answers)
                return {'condition':condition,'input':request.model_dump(mode='json',by_alias=True),'clinical_diagnosis':clinical_diagnosis.model_dump(mode='json',by_alias=True),'trace':trace,'synthetic':True}
        trace.append(step)
        next_node = evaluate_step(tree,node.id,answer=answer,profile=profile,selected_red_flags=flags,fabq_answers=fabq_ratings,quickdash_answers=dash_ratings)
        if next_node is None: raise ValueError(f'{condition}: path stopped at {node.id}')
        node = next_node
    raise ValueError('Path exceeded 100 steps')


class Events(logging.Handler):
    def __init__(self) -> None:
        super().__init__(logging.INFO)
        self.items: list[object] = []
    def emit(self, record: logging.LogRecord) -> None:
        try: self.items.append(json.loads(record.getMessage()))
        except ValueError: pass


class CaptureGenerator:
    def __init__(self, output: Path) -> None:
        self.inner = GemmaGenerator()
        self.output = output
        self.valid: bool | None = None
        self.last_request = 0.0
    def count_tokens(self, system: str, user: str) -> int:
        return self.inner.count_tokens(system,user)
    def generate(self, system: str, user: str) -> str:
        self.output.with_suffix('.prompt.json').write_text(json.dumps({'system':system,'user':json.loads(user)},ensure_ascii=False,indent=2)+'\n')
        for attempt in range(3):
            remaining = 12 - (time.monotonic() - self.last_request)
            if remaining > 0: time.sleep(remaining)
            self.last_request = time.monotonic()
            try:
                raw = self.inner.generate(system,user)
                self.output.with_suffix('.raw.txt').write_text(raw)
                try: ProposalBatch.model_validate_json(raw); self.valid=True
                except ValidationError: self.valid=False
                return raw
            except CloudflareError as exc:
                if exc.status_code not in (429,503) or attempt == 2: raise
                time.sleep(12 * (attempt+1))
        raise RuntimeError('Retry exhausted')


def main() -> None:
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--run',action='store_true')
    args=parser.parse_args()
    OUTPUT.mkdir(parents=True,exist_ok=True)
    cases=[build_case(condition) for condition in ROUTES]
    (OUTPUT/'inputs.json').write_text(json.dumps(cases,ensure_ascii=False,indent=2)+'\n')
    for case in cases:
        request=AnswerRequest.model_validate(case['input'])
        print(f'{case["condition"]}: {len(json.loads(request.patient_history))} history, {len(request.questionnaire)} questionnaire, diagnosis {request.diagnosis.id}',flush=True)
    if not args.run: return
    results=[]
    last_call=0.0
    for index,case in enumerate(cases,1):
        target=OUTPUT/f'{index:02d}'
        generator=CaptureGenerator(target)
        generator.last_request=last_call
        events=Events()
        logger=logging.getLogger('rag.response_generator')
        old=logger.level; logger.setLevel(logging.INFO); logger.addHandler(events)
        start=time.monotonic()
        try:
            plan=generate_plan(AnswerRequest.model_validate(case['input']),generator=generator)
            result={'condition':case['condition'],'status':'invalid_model_output' if generator.valid is False else plan.status,'exercise_count':len(plan.exercises) if generator.valid is not False else None,'plan':plan.model_dump(),'raw_schema_valid':generator.valid}
        except Exception as exc:
            result={'condition':case['condition'],'status':'error','exercise_count':None,'error_type':type(exc).__name__,'error':str(exc)[:300]}
        finally:
            logger.removeHandler(events);logger.setLevel(old)
        last_call=generator.last_request
        result['latency_seconds']=round(time.monotonic()-start,3)
        result['events']=events.items
        target.with_suffix('.result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
        results.append(result)
        (OUTPUT/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
        print(f'{index}/7 {result["condition"]}: {result["status"]}, exercises={result["exercise_count"]}',flush=True)
    valid=[r for r in results if r['exercise_count'] is not None]
    maximum=max((int(r['exercise_count']) for r in valid),default=0)
    winners=[str(r['condition']) for r in valid if r['exercise_count']==maximum]
    lines=['# Shoulder condition exercise counts','','One complete synthetic decision-tree path per condition. Same production retrieval, prompt and post-validation. Maximum six exercises per plan. Results are one stochastic run, not condition-level clinical quality.','','| Condition | Outcome | Exercises |','| --- | --- | ---: |']
    for r in results: lines.append(f'| {r["condition"]} | {r["status"]} | {r["exercise_count"] if r["exercise_count"] is not None else "N/A"} |')
    lines+=['',f'Maximum among valid outputs: {maximum}. Conditions: {", ".join(winners) or "none"}.','Errors and invalid JSON are excluded from the ranking. Rotator cuff and biceps paths finish at the same combined plan diagnosis, so their retrieval query is shared; questionnaire answers differ. Patient histories and all answered questions are captured in inputs.json. Raw returned text and exact generation prompts are retained per case when available.']
    (OUTPUT/'report.md').write_text('\n'.join(lines)+'\n')

if __name__=='__main__': main()
