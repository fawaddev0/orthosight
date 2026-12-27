import { useLocale } from "../locale"
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

type ToastVariant = 'success' | 'error' | 'info' | 'warning'

export function Toast({ variant, message, onDismiss, action }: { variant: ToastVariant; message: string; onDismiss?: () => void; action?: { label: string; onClick: () => void; disabled?: boolean } }) {
  const { locale } = useLocale()
  const [dismissedMessage, setDismissedMessage] = useState<string | null>(null)
  const [exitingMessage, setExitingMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const currentMessageRef = useRef(message)
  useEffect(() => { currentMessageRef.current = message }, [message])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const exiting = exitingMessage === message
  function dismiss() {
    if (exiting || timer.current) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDismissedMessage(message); onDismiss?.(); return
    }
    const currentMessage = message
    setExitingMessage(currentMessage)
    timer.current = setTimeout(() => {
      timer.current = null
      setDismissedMessage(currentMessage)
      setExitingMessage(null)
      if (currentMessage === currentMessageRef.current) onDismiss?.()
    }, 250)
  }
  const dismissRef = useRef(dismiss)
  useEffect(() => { dismissRef.current = dismiss })
  useEffect(() => {
    const autoDismiss = setTimeout(() => dismissRef.current(), 5000)
    return () => clearTimeout(autoDismiss)
  }, [message])
  if (dismissedMessage === message) return null
  return <div className={`toast toast--${variant}${exiting ? ' toast--exiting' : ''}`} role={variant === 'error' || variant === 'warning' ? 'alert' : 'status'}>
    <span>{message}</span>
    {action && <button className="toast-action" type="button" disabled={exiting || action.disabled} onClick={action.onClick}>{action.label}</button>}
    <button className="toast-dismiss" type="button" aria-label={locale === "ur" ? "اطلاع بند کریں" : "Dismiss notification"} disabled={exiting} onClick={dismiss}><X size={18} aria-hidden="true" /></button>
  </div>
}
