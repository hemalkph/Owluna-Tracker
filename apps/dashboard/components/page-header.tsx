import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-1">
        <h1 className="text-[28px] leading-tight font-medium tracking-tight sm:text-[32px]">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground text-[15px]">{description}</p>
        )}
      </div>
      {action}
    </header>
  );
}
