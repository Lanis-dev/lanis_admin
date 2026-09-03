import * as React from 'react'
import { cn } from '@/lib/utils'

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => <select ref={ref} className={cn('flex h-10 w-full appearance-none rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-surface-700 outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-200', className)} {...props} />)
Select.displayName = 'Select'
export { Select }
