import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,color,border-color] duration-150 outline-none select-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] active:not-aria-[haspopup]:translate-x-[2px] active:not-aria-[haspopup]:translate-y-[2px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-[var(--ink)] bg-[var(--blue)] text-white shadow-[3px_3px_0_var(--ink)] hover:bg-[var(--blue-dark)] active:not-aria-[haspopup]:shadow-none",
        outline:
          "border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] shadow-[3px_3px_0_var(--ink)] hover:bg-[var(--lime)] active:not-aria-[haspopup]:shadow-none",
        secondary:
          "border-[var(--ink)] bg-[var(--lime)] text-[var(--ink)] shadow-[3px_3px_0_var(--ink)] hover:bg-[#c8e955] active:not-aria-[haspopup]:shadow-none",
        ghost:
          "border-transparent bg-transparent text-[var(--ink)] hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] aria-expanded:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]",
        destructive:
          "border-[var(--ink)] bg-[var(--coral)] text-[var(--ink)] shadow-[3px_3px_0_var(--ink)] hover:bg-[var(--coral-strong)] active:not-aria-[haspopup]:shadow-none",
        link: "border-transparent bg-transparent text-[var(--blue)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 gap-2 px-4 text-sm",
        xs: "h-7 gap-1.5 px-3 text-xs",
        sm: "h-9 gap-2 px-4 text-[0.85rem]",
        lg: "h-12 gap-2 px-5 text-base",
        icon: "size-10",
        "icon-xs": "size-7",
        "icon-sm": "size-9",
        "icon-lg": "size-11",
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
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
