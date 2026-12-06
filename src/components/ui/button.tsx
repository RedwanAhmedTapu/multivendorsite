import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[13px] font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/25 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(21,50,75,0.08)] hover:bg-primary-hover hover:shadow-[0_6px_18px_-6px_rgba(41,151,232,0.65)] active:translate-y-px",
        destructive:
          "bg-destructive text-white shadow-[0_1px_2px_rgba(21,50,75,0.08)] hover:bg-destructive/90 focus-visible:ring-destructive/25",
        outline:
          "border border-border bg-white text-navy shadow-[0_1px_2px_rgba(21,50,75,0.04)] hover:border-sky hover:bg-soft-blue hover:text-brand-hover active:translate-y-px",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-sky",
        ghost:
          "text-ink-muted hover:bg-soft-blue hover:text-brand-hover",
        link: "text-primary underline-offset-4 hover:text-brand-hover hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-lg gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-lg px-6 has-[>svg]:px-4",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
