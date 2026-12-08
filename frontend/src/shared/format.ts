const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

/** $12,500 */
export const money = (amount: number) => dollars.format(amount)

/** $20K or $1.54M, for chart axes and funnel labels */
export function shortMoney(amount: number) {
  if (amount < 1000) return money(amount)
  const thousands = Math.round(amount / 1000)
  return thousands < 1000 ? `$${thousands}K` : `$${(amount / 1_000_000).toFixed(2)}M`
}

/**
 * A plain date such as "2026-12-08" as a local Date. `new Date("2026-12-08")` would read it as
 * UTC, which shows the day before anywhere west of Greenwich.
 */
export function parseDate(plain: string) {
  const [year, month, day] = plain.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setFullYear(year, month - 1, day) // new Date() reads a year below 100 as 19xx
  return date
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A Date's local day as "2026-12-08" */
export const toPlainDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** A Date's local day and time, as a datetime-local input wants it */
export const toLocalInput = (date: Date) =>
  `${toPlainDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`

export function addDays(plain: string, days: number) {
  const date = parseDate(plain)
  date.setDate(date.getDate() + days)
  return toPlainDate(date)
}

export const today = () => toPlainDate(new Date())

const fullDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

/** Dec 8, 2026 */
export const formatDate = (plain: string) => fullDate.format(parseDate(plain))

/** Dec 8 */
export const formatDay = (plain: string) => shortDate.format(parseDate(plain))

/** Dec 8, 2026, 10:00 AM, in local time */
export const formatDateTime = (instant: string) => {
  const date = new Date(instant)
  return `${fullDate.format(date)}, ${clock.format(date)}`
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`
