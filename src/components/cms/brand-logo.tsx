import Image from "next/image";

import { cn } from "cn";

type BrandLogoProps = {
  className?: string;
  /** Crop to a square mark for collapsed sidebar / compact slots. */
  compact?: boolean;
  priority?: boolean;
};

export function BrandLogo({
  className,
  compact = false,
  priority = false,
}: BrandLogoProps) {
  if (compact) {
    return (
      <Image
        src="/logo/InPrint.png"
        alt="InPrint Solutions"
        width={32}
        height={32}
        priority={priority}
        className={cn(
          "size-8 shrink-0 rounded-md object-cover object-left",
          className
        )}
      />
    );
  }

  return (
    <Image
      src="/logo/InPrint.png"
      alt="InPrint Solutions"
      width={180}
      height={54}
      priority={priority}
      className={cn("h-9 w-auto max-w-full object-contain object-left", className)}
    />
  );
}
