import { useState } from 'react'
import type { PatientContext, PatientProfileNode } from '../types'

type Props = { node: PatientProfileNode; disabled: boolean; initialValues?: PatientContext; assessmentKey?: string; onSubmit: (profile: PatientContext) => void }
export function PatientProfileStep(props: Props) {
  return <ProfileForm key={`${props.assessmentKey ?? ''}:${props.node.id}`} {...props} />
}
function ProfileForm({ node, disabled, initialValues, onSubmit }: Props) {
  const [values, setValues] = useState<PatientContext>(() => {
    const values: PatientContext = {}
    for (const field of node.fields) {
      const value = initialValues?.[field.key]
      if (value !== undefined) values[field.key] = value
    }
    return values
  })
  const ready = node.fields.every((field) => !field.required || (Array.isArray(values[field.key]) ? values[field.key].length > 0 : Boolean(values[field.key])))
  function toggle(key: string, value: string) {
    setValues((current) => {
      const selected = Array.isArray(current[key]) ? current[key] : []
      const next = value === 'none' ? (selected.includes('none') ? [] : ['none']) : selected.includes(value) ? selected.filter((item) => item !== value) : [...selected.filter((item) => item !== 'none'), value]
      return { ...current, [key]: next }
    })
  }
  return <form onSubmit={(event) => { event.preventDefault(); if (ready) onSubmit(values) }}>
    <h1>{node.title}</h1><p className="step-intro">{node.patientText}</p>
    <div className="profile-fields">{node.fields.map((field) => <fieldset key={field.key} className="profile-field">
      <legend>{field.label}{field.required && <span className="required-label"> Required</span>}</legend>
      {field.helperText && <p className="field-helper">{field.helperText}</p>}
      <div className="profile-options">{field.options.map((option) => {
        const selected = field.inputType === 'multi_select' ? Array.isArray(values[field.key]) && values[field.key].includes(option.value) : values[field.key] === option.value
        return <label key={option.value} className={`profile-option${selected ? ' is-selected' : ''}`}><input type={field.inputType === 'multi_select' ? 'checkbox' : 'radio'} name={field.key} value={option.value} checked={selected} disabled={disabled} onChange={() => field.inputType === 'multi_select' ? toggle(field.key, option.value) : setValues((current) => ({ ...current, [field.key]: option.value }))} />{option.label}</label>
      })}</div>
    </fieldset>)}</div>
    <button className="primary-action" type="submit" disabled={!ready || disabled}>Continue <span aria-hidden="true">→</span></button>
  </form>
}
