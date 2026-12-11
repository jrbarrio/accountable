/** jane.okafor+crm@acme.example gives jane and okafor */
const nameParts = (email: string) => email.split('@')[0].split('+')[0].split(/[._]/).filter(Boolean)

const capitalized = (part: string) =>
  part.replace(/(^|-)(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())

/** A person's name, which comes from their email address */
export const personName = (email: string) => nameParts(email).map(capitalized).join(' ')

/** The first letters of the first and last names, or of the only one */
export function initials(email: string) {
  const parts = nameParts(email)
  const ends = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts
  return ends.map((part) => part[0].toUpperCase()).join('')
}

/** Who to show as having added or changed something. Nobody is recorded for the sample data. */
export const recordedBy = (email: string | null) => (email ? personName(email) : 'Sample data')
