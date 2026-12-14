import { cn } from "@/lib/utils";

export function ExpenseSkeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={cn("rounded-md bg-gray-200", className)} />;
}

export function ExpenseRowsSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("divide-y divide-gray-100", className)}>
      {["w-3/4", "w-2/3", "w-1/2"].map((width) => (
        <div key={width} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-3 py-2 sm:px-4">
          <div className="space-y-2">
            <ExpenseSkeleton className={cn("h-4 max-w-48", width)} />
            <ExpenseSkeleton className="h-3 w-1/3 max-w-24" />
          </div>
          <div className="grid justify-items-end gap-2">
            <ExpenseSkeleton className="h-4 w-14" />
            <ExpenseSkeleton className="h-3 w-8" />
          </div>
          <ExpenseSkeleton className="size-9" />
        </div>
      ))}
    </div>
  );
}
