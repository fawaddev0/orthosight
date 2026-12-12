import { forwardRef } from 'react'

// Small JavaScript shadcn-style primitive; styles are deliberately themeable.
const Button = forwardRef(function Button({ className = '', variant = 'default', size = 'default', ...props }, ref) {
  return <button ref={ref} data-slot="button" data-variant={variant} data-size={size} className={`ui-button ${className}`} {...props} />
})
export { Button }
