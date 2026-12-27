import { useEffect, useRef, useState } from 'react'
import { Toast } from './Toast'

type Variant = 'success' | 'error' | 'info' | 'warning'
type Action = { label: string; onClick: () => void; disabled?: boolean }
type Entry = { id: number; message: string; variant: Variant; action?: Action }

/** Queue each new notification, including repeated failures after a retry. */
export function ToastQueue({ message, variant, action, onDismiss, translate }: { message: string | null; variant: Variant; action?: Action; onDismiss?: () => void; translate?: (message: string) => string }) {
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
  return entries.map((entry) => <Toast key={entry.id} variant={entry.variant} message={translate ? translate(entry.message) : entry.message} action={entry.action && translate ? { ...entry.action, label: translate(entry.action.label) } : entry.action} onDismiss={() => {
    setEntries((old) => old.filter((item) => item.id !== entry.id))
    if (entry.id === nextId.current && entry.message === previous.current) latest.current.onDismiss?.()
  }} />)
}
