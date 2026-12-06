import { describe, expect, it } from 'vitest'
import { rolePaths } from './rolePaths'

describe('role route mapping', () => {
  it('maps delegated organization admins to organization workspace', () => {
    expect(rolePaths.ORGANIZATION_ADMIN).toBe('/modules/organization-admin')
    expect(rolePaths.SUB_ORGANIZATION_ADMIN).toBe('/modules/organization-admin')
  })

  it('maps every role to a workspace', () => {
    expect(Object.values(rolePaths).every((path) => path.startsWith('/modules/'))).toBe(true)
  })
})
