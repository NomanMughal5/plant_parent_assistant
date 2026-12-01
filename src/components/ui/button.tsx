import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium cursor-pointer transition-[transform,background-color,border-color,box-shadow,color] duration-150 ease-out active:scale-[0.97] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        glass: "glass-pill text-foreground hover:bg-white/12 hover:border-white/20",
        light: "glass-light text-paper-foreground hover:bg-white/80",
        default: "bg-lime text-lime-foreground shadow-lime hover:brightness-105",
        destructive:
          "bg-destructive/90 text-destructive-foreground backdrop-blur-md hover:bg-destructive",
        outline:
          "border border-white/15 bg-white/5 backdrop-blur-md text-foreground hover:bg-white/10",
        secondary:
          "bg-white/8 text-foreground backdrop-blur-md border border-white/10 hover:bg-white/14",
        ghost: "hover:bg-white/10 hover:text-foreground",
        link: "text-lime underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-10 px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
