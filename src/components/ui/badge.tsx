import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-orange-400/30 bg-orange-400/10 px-2 py-1 text-xs font-semibold text-orange-200",
        className,
      )}
      {...props}
    />
  );
}
