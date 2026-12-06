export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isString(
  value: unknown,
  minimumLength = 0,
  maximumLength = Number.POSITIVE_INFINITY,
): value is string {
  if (typeof value !== 'string') return false
  const trimmedValue = value.trim()
  return trimmedValue.length >= minimumLength && trimmedValue.length <= maximumLength
}

export function isOptionalString(
  value: unknown,
  maximumLength = Number.POSITIVE_INFINITY,
): value is string | undefined {
  return value === undefined || isString(value, 0, maximumLength)
}

export function isNumber(
  value: unknown,
  minimum = Number.NEGATIVE_INFINITY,
  maximum = Number.POSITIVE_INFINITY,
): value is number {
  return typeof value === 'number'
    && Number.isFinite(value)
    && value >= minimum
    && value <= maximum
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

export function isOneOf<const Values extends readonly string[]>(
  value: unknown,
  values: Values,
): value is Values[number] {
  return typeof value === 'string' && values.includes(value)
}

export function isEmail(value: unknown): value is string {
  return typeof value === 'string'
    && /^[^\s@]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(value)
}

export function coerceNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value !== 'string' || value.trim() === '') return undefined

  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

export { z } from 'zod'
