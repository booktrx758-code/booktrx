export const inkPrefix = 'ink:'

// Only numeric polylines are rendered. Never accept SVG or a data URL from a booking.
export function inkStrokes(value: string) {
  if (!value.startsWith(inkPrefix) || value.length > 5000) return []
  const strokes = value.slice(inkPrefix.length).split(';')
  let travelled = false
  for (const stroke of strokes) {
    const points = stroke.split(' ')
    for (const point of points) {
      if (!/^\d{1,3},\d{1,3}$/.test(point)) return []
      const [x, y] = point.split(',').map(Number)
      if (x > 400 || y > 160) return []
      if (point !== points[0]) travelled = true
    }
  }
  return travelled ? strokes : []
}

export function validAnswer(question: { type: string; required: boolean; options: unknown }, raw = '') {
  const answer = raw.trim()
  if (!answer) return !question.required
  if (question.type === 'SIGNATURE') {
    if (answer.startsWith(inkPrefix)) return inkStrokes(answer).length > 0
    return answer.length <= 191 && /\p{L}/u.test(answer)
  }
  if (question.type === 'CONSENT' && question.required) return answer === 'Yes'
  if (question.type === 'YES_NO' || question.type === 'CONSENT') return ['Yes', 'No'].includes(answer)
  if (question.type.endsWith('_CHOICE')) {
    const options = Array.isArray(question.options) ? question.options : []
    return question.type === 'SINGLE_CHOICE' ? options.includes(answer) : answer.split(', ').every(value => options.includes(value))
  }
  return answer.length <= 5000
}
