import { expect, test } from 'vitest'
import { guessRole, roleByShape } from './guess.js'

test.each([
  ['01001234567', 'phone'],
  ['00201001234567', 'phone'],
  ['+20 100 000 0000', 'phone'],
  ['+971501234567', 'phone'],
  ['mona.adel@example.com', 'email'],
  ['www.clouds-is.com', 'web'],
  ['clouds-is.com/about', 'web'],
  ['https://www.clouds-is.com', 'web'],
  ['• www.clouds-is.com', 'web'],
  ['148 South Academy, Area-C, 5th Settlement', ''],
  ['Mariam Mohamed', ''],
])('%s is %s', (text, role) => expect(roleByShape(text)).toBe(role))

test('turning Keep off picks the field from the text', () => {
  const pick = (text) => guessRole({ items: [], lines: [] }, { kind: 'text', text })
  expect(['+20 100 000 0000', 'a@b.co', 'clouds-is.com'].map(pick)).toEqual(['phone', 'email', 'web'])
})
