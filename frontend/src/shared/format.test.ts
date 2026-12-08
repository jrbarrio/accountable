import { describe, expect, test } from 'vitest'

import { addDays, formatDate, formatDay, money, shortMoney, toLocalInput, toPlainDate } from './format'

describe('money', () => {
  test('shows whole dollars with commas', () => {
    expect(money(0)).toBe('$0')
    expect(money(12500)).toBe('$12,500')
    expect(money(1_234_567)).toBe('$1,234,567')
  })

  test('shortens for chart axes', () => {
    expect(shortMoney(0)).toBe('$0')
    expect(shortMoney(950)).toBe('$950')
    expect(shortMoney(20_000)).toBe('$20K')
    expect(shortMoney(112_400)).toBe('$112K')
    expect(shortMoney(999_999)).toBe('$1.00M')
    expect(shortMoney(1_536_555)).toBe('$1.54M')
  })
})

describe('plain dates', () => {
  test('are tested west of UTC, where mistakes show', () => {
    expect(new Date(2026, 11, 8).getTimezoneOffset()).toBeGreaterThan(0)
  })

  test('show the day that was written', () => {
    expect(formatDate('2026-12-08')).toBe('Dec 8, 2026')
    expect(formatDay('2027-01-01')).toBe('Jan 1')
  })

  test('keep a year below 100, which new Date() reads as 19xx', () => {
    expect(formatDate('0027-12-15')).toBe('Dec 15, 27')
  })

  test('add days across months and a clock change', () => {
    expect(addDays('2026-12-08', 30)).toBe('2027-01-07')
    expect(addDays('2027-03-13', 1)).toBe('2027-03-14')
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })

  test('come from the local day, not the UTC one', () => {
    const lateEvening = new Date(2026, 11, 8, 23, 30)
    expect(toPlainDate(lateEvening)).toBe('2026-12-08')
    expect(toLocalInput(lateEvening)).toBe('2026-12-08T23:30')
  })
})
