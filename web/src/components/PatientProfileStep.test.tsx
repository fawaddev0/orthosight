import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PatientProfileStep } from './PatientProfileStep'
import type { PatientProfileNode } from '../types'

const node: PatientProfileNode = { id: '0200', type: 'patient_profile', title: 'About You', fields: [{ key: 'affectedSide', label: 'Which side?', inputType: 'single_select', required: true, options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'both', label: 'Both sides' }] }] }

describe('profile side', () => {
  it('allows changing a prefilled side to both', () => {
    const submit = vi.fn()
    render(<PatientProfileStep node={node} disabled={false} initialValues={{ affectedSide: 'left' }} onSubmit={submit} />)
    expect(screen.getByLabelText('Left')).toBeChecked()
    fireEvent.click(screen.getByLabelText('Both sides'))
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    expect(submit).toHaveBeenCalledWith({ affectedSide: 'both' })
  })
  it('resets for a new assessment instance', () => {
    const { rerender } = render(<PatientProfileStep node={node} assessmentKey="first" disabled={false} initialValues={{ affectedSide: 'left' }} onSubmit={vi.fn()} />)
    rerender(<PatientProfileStep node={node} assessmentKey="second" disabled={false} onSubmit={vi.fn()} />)
    expect(screen.getByLabelText('Left')).not.toBeChecked()
  })
  it('requires a side without a hint and resets for a new node', () => {
    const { rerender } = render(<PatientProfileStep node={node} disabled={false} onSubmit={vi.fn()} />)
    expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Left'))
    rerender(<PatientProfileStep node={{ ...node, id: '0210' }} disabled={false} onSubmit={vi.fn()} />)
    expect(screen.getByLabelText('Left')).not.toBeChecked()
  })
})
