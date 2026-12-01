import * as React from "react";

import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "glass-input flex min-h-[76px] w-full rounded-2xl px-3.5 py-2.5 text-sm text-foreground transition-[border-color,box-shadow,background-color] placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:border-lime/60 focus-visible:ring-2 focus-visible:ring-lime/25 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
