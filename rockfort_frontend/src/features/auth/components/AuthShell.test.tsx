import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthShell } from './AuthShell'

describe('AuthShell', () => {
  it('renders authentication content', () => {
    render(<AuthShell><p>Sign in</p></AuthShell>)
    expect(screen.getByText('Sign in')).toBeInTheDocument()
  })
})
