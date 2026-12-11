import { describe, expect, test } from 'vitest'

import { initials, personName, recordedBy } from './people'

describe('a person’s name and initials, from their email address (R46)', () => {
  test.each([
    ['jane.okafor@acme.example', 'Jane Okafor', 'JO'],
    ['jane_okafor@acme.example', 'Jane Okafor', 'JO'],
    ['jane.okafor+crm@acme.example', 'Jane Okafor', 'JO'],
    ['jane+sales.team@acme.example', 'Jane', 'J'],
    ['mary-jane.smith@acme.example', 'Mary-Jane Smith', 'MS'],
    ['ana.maria_de.souza@acme.example', 'Ana Maria De Souza', 'AS'],
    ['jsmith@acme.example', 'Jsmith', 'J'],
    ['jane@acme.example', 'Jane', 'J'],
    ['.jane..okafor.@acme.example', 'Jane Okafor', 'JO'],
    ['élodie.martin@acme.example', 'Élodie Martin', 'ÉM'],
  ])('%s is %s, %s', (email, name, letters) => {
    expect(personName(email)).toBe(name)
    expect(initials(email)).toBe(letters)
  })

  test('what nobody is recorded for is the sample data', () => {
    expect(recordedBy(null)).toBe('Sample data')
    expect(recordedBy('sam.lee@acme.example')).toBe('Sam Lee')
  })
})
