interface QuickDashItem {
  id: number
  text: string
}

interface QuickDashQuestionnaireProps {
  answers: Record<number, number>
  disabled?: boolean
  onAnswerChange: (itemId: number, value: number) => void
}

const QUICKDASH_ITEMS: QuickDashItem[] = [
  { id: 1, text: 'Open a tight or new jar.' },
  { id: 2, text: 'Do heavy household chores (e.g., wash walls, floors).' },
  { id: 3, text: 'Carry a shopping bag or briefcase.' },
  { id: 4, text: 'Wash your back.' },
  { id: 5, text: 'Use a knife to cut food.' },
  { id: 6, text: 'Recreational activities in which you take some force or impact through your arm, shoulder or hand.' },
  { id: 7, text: 'Extent arm, shoulder or hand problem interfered with normal social activities.' },
  { id: 8, text: 'Limitation in work or other regular daily activities.' },
  { id: 9, text: 'Arm, shoulder or hand pain severity.' },
  { id: 10, text: 'Tingling (pins and needles) in arm, shoulder or hand.' },
  { id: 11, text: 'Difficulty sleeping because of pain in arm, shoulder or hand.' },
]

const ACTIVITY_LABELS = [
  'No difficulty',
  'Mild difficulty',
  'Moderate difficulty',
  'Severe difficulty',
  'Unable to do',
] as const

const SYMPTOM_LABELS = ['None', 'Mild', 'Moderate', 'Severe', 'Extreme'] as const

const IMPACT_LABELS = [
  'Not at all',
  'Slightly',
  'Moderately',
  'Quite a bit',
  'Extremely / Unable',
] as const

function labelsForItem(itemId: number): readonly string[] {
  if (itemId <= 6) return ACTIVITY_LABELS
  if (itemId <= 8 || itemId === 11) return IMPACT_LABELS
  return SYMPTOM_LABELS
}

export function QuickDashQuestionnaire({
  answers,
  disabled = false,
  onAnswerChange,
}: QuickDashQuestionnaireProps) {
  return (
    <div className="grid gap-4">
      {QUICKDASH_ITEMS.map((item) => (
        <fieldset className="grid gap-3 rounded-xl border border-[#dedede] p-4" key={item.id}>
          <legend className="px-1 text-sm leading-6">
            {item.id}. {item.text}
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {labelsForItem(item.id).map((label, index) => {
              const value = index + 1
              const isSelected = answers[item.id] === value

              return (
                <button
                  aria-label={`${value} - ${label}`}
                  aria-pressed={isSelected}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#171717] bg-[#171717] text-white'
                      : 'border-[#dedede] bg-white text-[#292929] hover:bg-[#f3f3f3]'
                  }`}
                  disabled={disabled}
                  key={value}
                  onClick={() => onAnswerChange(item.id, value)}
                  type="button"
                >
                  <span className="text-sm font-semibold">{value}</span>
                  <span className="text-xs leading-tight">{label}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
