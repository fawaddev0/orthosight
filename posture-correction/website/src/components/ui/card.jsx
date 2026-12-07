export function Card({ className = '', ...props }) { return <section data-slot="card" className={`ui-card ${className}`} {...props} /> }
export function CardHeader({ className = '', ...props }) { return <header data-slot="card-header" className={`ui-card-header ${className}`} {...props} /> }
export function CardTitle({ className = '', ...props }) { return <h2 data-slot="card-title" className={`ui-card-title ${className}`} {...props} /> }
export function CardContent({ className = '', ...props }) { return <div data-slot="card-content" className={`ui-card-content ${className}`} {...props} /> }
