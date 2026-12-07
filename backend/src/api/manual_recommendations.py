"""Manually selected exercise for the SLAP home-program outcome."""

from rag.response_generator import AnswerRequest, Exercise, PlanResponse

_AAOS_SECTION = 'AAOS Shoulder Conditioning 2026|pdf-p2|exercise-2|91ecda6ac146'


def add_slap_exercise(request: AnswerRequest, plan: PlanResponse) -> PlanResponse:
    """Add a sourced cross-body stretch to the home program when appropriate."""
    if request.diagnosis.id != '4860' or request.rehab_phase == 'protection':
        return plan
    if any(exercise.name.casefold().strip() == 'crossover arm stretch' for exercise in plan.exercises):
        return plan
    exercise = Exercise(
        name='Crossover Arm Stretch',
        sets=None,
        reps=None,
        instructions='',
        source_section_id=_AAOS_SECTION,
        source_book='AAOS Shoulder Conditioning 2026',
        source_page_start=2,
        source_page_end=2,
        evidence_quote='2. Crossover Arm Stretch\nRepetitions\n4 each side\nDays per week\n5 to 6\nMain muscles worked: Posterior deltoid You should feel this stretch at the back of your shoulder\nEquipment needed: None\nStep-by-step directions\n• Relax your shoulders and gently pull one arm across your chest as far as possible, holding at your upper arm.',
    )
    return plan.model_copy(update={
        'status': 'ready',
        'exercises': [*plan.exercises[:5], exercise],
    })
