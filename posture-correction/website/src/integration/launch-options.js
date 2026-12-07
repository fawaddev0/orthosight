import { EXERCISE_OPTIONS } from '../core/exercise-options.js'

export function parseLaunchOptions(search) {
  const params = new URLSearchParams(search)
  const requested = params.get('exercise')
  return {
    exercise: EXERCISE_OPTIONS.some(option => option.id === requested) ? requested : 'squat',
    embedded: params.get('embedded') === '1',
  }
}
