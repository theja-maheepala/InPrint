import type { LucideIcon } from "lucide-react";

import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "cn";

type MetricCardProps = {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: "default" | "accent" | "danger";
};

const toneClasses = {
  default: "bg-muted text-foreground",
  accent: "bg-secondary text-secondary-foreground",
  danger: "bg-destructive/10 text-destructive",
} as const;

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "default",
}: MetricCardProps) {
  return (
    <Card size="sm" className="transition-colors hover:border-secondary/60">
      <CardHeader className="items-center gap-3">
        <CardDescription className="text-xs font-medium tracking-wide uppercase">
          {label}
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums tracking-tight">
          {value}
        </CardTitle>
        <CardAction className="self-center">
          <div
            className={cn(
              "flex size-10 items-center justify-center rounded-lg [&_svg]:size-5",
              toneClasses[tone],
            )}
          >
            <Icon aria-hidden />
          </div>
        </CardAction>
      </CardHeader>
    </Card>
  );
}
