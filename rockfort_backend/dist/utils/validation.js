export function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function isString(value, minimumLength = 0, maximumLength = Number.POSITIVE_INFINITY) {
    if (typeof value !== 'string')
        return false;
    const trimmedValue = value.trim();
    return trimmedValue.length >= minimumLength && trimmedValue.length <= maximumLength;
}
export function isOptionalString(value, maximumLength = Number.POSITIVE_INFINITY) {
    return value === undefined || isString(value, 0, maximumLength);
}
export function isNumber(value, minimum = Number.NEGATIVE_INFINITY, maximum = Number.POSITIVE_INFINITY) {
    return typeof value === 'number'
        && Number.isFinite(value)
        && value >= minimum
        && value <= maximum;
}
export function isStringArray(value) {
    return Array.isArray(value) && value.every((item) => typeof item === 'string');
}
export function isOneOf(value, values) {
    return typeof value === 'string' && values.includes(value);
}
export function isEmail(value) {
    return typeof value === 'string'
        && /^[^\s@]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(value);
}
export function coerceNumber(value) {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : undefined;
    if (typeof value !== 'string' || value.trim() === '')
        return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
}
export { z } from 'zod';
