import React from "react";
import { Building2, Briefcase, GraduationCap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  PROJECT_LOGIN_CATEGORIES,
  type ProjectLoginCategory,
} from "@/lib/projectAccountsStore";
import { cn } from "@/lib/utils";

interface ProjectCategorySelectorProps {
  value: ProjectLoginCategory;
  onChange: (category: ProjectLoginCategory) => void;
}

const ICONS: Record<ProjectLoginCategory, typeof GraduationCap> = {
  student: GraduationCap,
  client: Briefcase,
  company: Building2,
};

export const ProjectCategorySelector: React.FC<ProjectCategorySelectorProps> = ({
  value,
  onChange,
}) => {
  return (
    <div className="mb-5 space-y-2">
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Select Project Category
      </Label>
      <div className="grid gap-2">
        {PROJECT_LOGIN_CATEGORIES.map((cat) => {
          const Icon = ICONS[cat.value];
          const selected = value === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() => onChange(cat.value)}
              aria-pressed={selected}
              className={cn(
                "w-full text-left rounded-xl border p-3 transition-all flex items-center justify-between gap-3",
                selected
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border hover:border-primary/40 bg-card",
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "h-9 w-9 rounded-lg flex items-center justify-center shrink-0",
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground leading-tight">
                    {cat.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {cat.description}
                  </p>
                </div>
              </div>
              <Badge
                variant={selected ? "default" : "secondary"}
                className="font-mono text-[11px] shrink-0"
              >
                {cat.sampleId}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
};
