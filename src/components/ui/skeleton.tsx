import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("bg-[#E7EFF6] animate-pulse rounded-lg", className)}
      {...props}
    />
  )
}

export { Skeleton }
