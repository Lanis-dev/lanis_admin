import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva('inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium transition-colors', {
  variants: { variant: { default: 'border-transparent bg-primary-600 text-white', secondary: 'border-primary-200 bg-primary-50 text-primary-700', outline: 'border-surface-200 text-surface-600', success: 'border-emerald-200 bg-emerald-50 text-emerald-700', warning: 'border-amber-200 bg-amber-50 text-amber-700', muted: 'border-surface-200 bg-surface-100 text-surface-500' } },
  defaultVariants: { variant: 'default' },
})
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}
function Badge({ className, variant, ...props }: BadgeProps) { return <div className={cn(badgeVariants({ variant }), className)} {...props} /> }
export { Badge, badgeVariants }
