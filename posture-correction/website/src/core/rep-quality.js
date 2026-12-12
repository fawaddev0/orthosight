export const MIN_REP_SCORE = 60
export const categoryFor = score => score >= 85 ? 'Best' : score >= MIN_REP_SCORE ? 'Good' : 'Bad'
