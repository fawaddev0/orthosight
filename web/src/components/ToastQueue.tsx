import { useEffect, useRef, useState } from 'react'
import { Toast } from './Toast'

type Variant = 'success' | 'error' | 'info' | 'warning'
type Action = { label: string; onClick: () => void; disabled?: boolean }
type Entry = { id: number; message: string; variant: Variant; action?: Action }

/** Retain each new notification until it is dismissed, including repeated failures after a retry. */
export function ToastQueue({ message, variant, action, onDismiss }: { message: string | null; variant: Variant; action?: Action; onDismiss?: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const previous = useRef<string | null>(null)
  const nextId = useRef(0)
  const latest = useRef({ action, onDismiss })
  useEffect(() => { latest.current = { action, onDismiss } }, [action, onDismiss])
  useEffect(() => {
    if (message && message !== previous.current) {
      const id = ++nextId.current
      const currentAction = latest.current.action
      setEntries((old) => [{ id, message, variant, action: currentAction }, ...old])
    }
    previous.current = message
  }, [message, variant])
  return entries.map((entry) => <Toast key={entry.id} variant={entry.variant} message={entry.message} action={entry.action} onDismiss={() => {
    setEntries((old) => old.filter((item) => item.id !== entry.id))
    if (entry.id === nextId.current && entry.message === previous.current) latest.current.onDismiss?.()
  }} />)
}
