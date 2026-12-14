"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { ChevronDown, PieChart, RotateCcw, Search } from "lucide-react";
import EditExpenseDialog, { EditExpenseButton } from "@/components/edit-expense";
import { ExpenseRowsSkeleton, ExpenseSkeleton } from "@/components/expense-loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import API_CONFIG from "@/lib/api-config";
import { Expense, expenseCategories, formatExpenseLabel, paymentMethods } from "@/lib/expenses";

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const chartColors = [
  "var(--tracker-deep)",
  "var(--tracker-blue)",
  "var(--tracker-sky)",
  "var(--tracker-cream)",
  "color-mix(in srgb, var(--tracker-deep) 66%, black)",
  "color-mix(in srgb, var(--tracker-cream) 60%, var(--tracker-blue))",
];
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });

export default function MonthlyExpenseSheet() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const editingExpense = expenses.find(({ _id }) => _id === editingExpenseId);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState(() => String(new Date().getMonth()));
  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()));
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedPayment, setSelectedPayment] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("expense_tracker_token");
    if (!token) {
      setStatus("error");
      return;
    }

    const controller = new AbortController();
    axios
      .get<Expense[]>(`${API_CONFIG.BASE_URL}/api/expenses/get_expenses`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setExpenses(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });

    return () => controller.abort();
  }, [attempt]);

  const records = expenses.map((expense) => ({
    ...expense,
    recordedAt: new Date(expense.date),
    category: expense.category?.trim().toLowerCase() || "uncategorized",
    paymentMethod: expense.paymentMethod?.trim().toLowerCase() || "self",
  }));
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, index) => currentYear - 2 + index);
  const categories = Array.from(new Set([...expenseCategories, ...records.map(({ category }) => category)]))
    .sort((a, b) => formatExpenseLabel(a).localeCompare(formatExpenseLabel(b)));
  const methods = Array.from(new Set([...paymentMethods, ...records.map(({ paymentMethod }) => paymentMethod)]));
  const availableYears = Array.from(new Set([
    ...years,
    ...records.map(({ recordedAt }) => recordedAt.getUTCFullYear()).filter(Number.isFinite),
  ])).sort((a, b) => b - a);

  const query = searchQuery.trim().toLowerCase();
  const filteredExpenses = records
    .filter(({ recordedAt, category, paymentMethod, description }) =>
      recordedAt.getUTCMonth() === Number(selectedMonth) &&
      recordedAt.getUTCFullYear() === Number(selectedYear) &&
      (!selectedCategory || selectedCategory === category) &&
      (!selectedPayment || selectedPayment === paymentMethod) &&
      (!query || [description, formatExpenseLabel(category), formatExpenseLabel(paymentMethod)]
        .some((value) => value.toLowerCase().includes(query)))
    )
    .sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime());

  let total = 0;
  let spending = 0;
  const categoryTotals = new Map<string, number>();
  const paymentTotals = new Map<string, { amount: number; count: number }>();
  for (const { amount, category, paymentMethod } of filteredExpenses) {
    total += amount;
    const payment = paymentTotals.get(paymentMethod) ?? { amount: 0, count: 0 };
    paymentTotals.set(paymentMethod, { amount: payment.amount + amount, count: payment.count + 1 });
    if (amount > 0) {
      spending += amount;
      categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + amount);
    }
  }

  const rankedCategories = Array.from(categoryTotals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  let chartOffset = 0;
  const breakdown = rankedCategories.map(([category, amount], index) => {
    const share = amount / spending;
    const color = chartColors[index % chartColors.length];
    const start = chartOffset;
    chartOffset += share * 100;
    const end = index === rankedCategories.length - 1 ? 100 : chartOffset;
    return { category, amount, share, color, stop: `${color} ${start}% ${end}%` };
  });
  const topCategory = breakdown[0];
  const monthLabel = `${months[Number(selectedMonth)]} ${selectedYear}`;
  const hasFilters = Boolean(selectedCategory || selectedPayment || searchQuery);
  const filters = [
    {
      label: "Month",
      value: selectedMonth,
      onChange: setSelectedMonth,
      options: months.map((label, index) => ({ label, value: String(index) })),
    },
    {
      label: "Year",
      value: selectedYear,
      onChange: setSelectedYear,
      options: availableYears.map((year) => ({ label: String(year), value: String(year) })),
    },
    {
      label: "Category",
      value: selectedCategory,
      onChange: setSelectedCategory,
      options: [
        { label: "All categories", value: "" },
        ...categories.map((category) => ({ label: formatExpenseLabel(category), value: category })),
      ],
    },
    {
      label: "Payment method",
      value: selectedPayment,
      onChange: setSelectedPayment,
      options: [
        { label: "All methods", value: "" },
        ...methods.map((method) => ({ label: formatExpenseLabel(method), value: method })),
      ],
    },
  ];

  return (
    <div className="min-h-dvh bg-gray-100">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-2 sm:px-6 sm:pt-4 lg:px-8">
        <h1 className="flex min-h-11 items-center text-xl font-bold tracking-tight text-gray-900 sm:min-h-9 sm:text-2xl">Monthly Sheet</h1>

        <section aria-label="Expense filters" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 lg:grid-cols-6">
          {filters.map(({ label, value, onChange, options }) => (
            <label key={label} className="min-w-0 text-sm font-medium text-gray-700">
              {label}
              <span className="relative mt-1 block">
                <select
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                  className="h-11 w-full appearance-none truncate rounded-lg border border-gray-300 bg-white pl-2.5 pr-7 text-base font-normal text-gray-900 transition-colors hover:border-gray-400 focus:border-tracker-deep focus:outline-none focus:ring-2 focus:ring-tracker-sky sm:pl-3 sm:text-sm"
                >
                  {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-3.5 size-4 text-gray-500" />
              </span>
            </label>
          ))}
          <div className="col-span-2 flex min-w-0 items-end gap-2 sm:col-span-4 lg:col-span-2">
            <label className="min-w-0 flex-1 text-sm font-medium text-gray-700">
              Search
              <span className="relative mt-1 block">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-gray-500" />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search expenses"
                  className="h-11 rounded-lg border-gray-300 pl-9 text-gray-900 focus-visible:border-tracker-deep focus-visible:ring-tracker-sky focus-visible:ring-offset-0"
                />
              </span>
            </label>
            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Clear filters"
                title="Clear filters"
                className="size-11 shrink-0 rounded-lg border-gray-300 text-tracker-deep hover:bg-tracker-mist"
                onClick={() => {
                  setSelectedCategory("");
                  setSelectedPayment("");
                  setSearchQuery("");
                }}
              >
                <RotateCcw aria-hidden="true" />
              </Button>
            )}
          </div>
        </section>

        {status === "loading" && (
          <div role="status" className="mt-3 sm:mt-4">
            <span className="sr-only">Loading expenses…</span>
            <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse sm:space-y-4">
              <div className="rounded-xl border border-gray-200 bg-white">
                <div className="flex justify-between border-b border-gray-200 px-3 py-2 sm:px-4">
                  <ExpenseSkeleton className="h-5 w-36" />
                  <ExpenseSkeleton className="h-5 w-20" />
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_7rem_minmax(0,2fr)]">
                  <div className="space-y-2">
                    <ExpenseSkeleton className="h-4 w-24" />
                    <ExpenseSkeleton className="h-6 w-32 max-w-full" />
                  </div>
                  <div className="size-24 rounded-full border-[12px] border-gray-200 lg:size-28" />
                  <div className="col-span-full space-y-2 lg:col-span-1">
                    <ExpenseSkeleton className="h-4 w-full" />
                    <ExpenseSkeleton className="h-4 w-4/5" />
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white">
                <div className="flex justify-between border-b border-gray-200 px-3 py-2 sm:px-4">
                  <ExpenseSkeleton className="h-5 w-20" />
                  <ExpenseSkeleton className="h-5 w-28" />
                </div>
                <ExpenseRowsSkeleton />
              </div>
            </div>
          </div>
        )}
        {status === "error" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
            <p role="alert" className="text-sm text-red-700">Could not load expenses.</p>
            <Button variant="outline" onClick={() => {
              setStatus("loading");
              setAttempt((previous) => previous + 1);
            }}>Try again</Button>
          </div>
        )}

        {status === "ready" && (
          <>
            <section aria-labelledby="spending-heading" className="mt-3 overflow-hidden rounded-xl border border-gray-200 bg-white sm:mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 border-b border-tracker-sky bg-tracker-mist px-3 py-2 sm:px-4">
                <h2 id="spending-heading" className="text-base font-bold text-gray-900">Spending by category</h2>
                <p className="text-xs font-medium text-tracker-deep sm:text-sm">{monthLabel}</p>
              </div>

              {topCategory ? (
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-x-3 gap-y-2 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_7rem_minmax(0,2fr)] lg:gap-x-5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-600">Total spending</p>
                    <p className="break-words text-2xl font-bold tracking-tight tabular-nums text-gray-900">{currency.format(spending)}</p>
                    {breakdown.length > 1 && (
                      <p className="mt-1 text-sm text-gray-600">
                        Top category <strong className="inline-block max-w-full break-words rounded-md bg-tracker-cream px-1.5 py-0.5 text-tracker-deep">{formatExpenseLabel(topCategory.category)}</strong>
                      </p>
                    )}
                    {total !== spending && <p className="mt-1 text-xs text-gray-600">The chart shows positive expenses only.</p>}
                  </div>

                  <div
                    aria-hidden="true"
                    className="mx-auto grid size-24 place-items-center rounded-full lg:size-28"
                    style={{ backgroundImage: `conic-gradient(${breakdown.map(({ stop }) => stop).join(", ")})` }}
                  >
                    <div className="grid size-[4.5rem] content-center justify-items-center rounded-full bg-white lg:size-[5.25rem]">
                      <span className="text-lg font-bold leading-tight tabular-nums text-gray-900">{percent.format(topCategory.share)}</span>
                      <span className="text-[11px] leading-tight text-gray-600">Top share</span>
                    </div>
                  </div>

                  <ul className="col-span-full min-w-0 divide-y divide-gray-100 lg:col-span-1" aria-label="Category amounts and shares">
                    {breakdown.map(({ category, amount, share, color }) => (
                      <li key={category} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 py-1.5 text-sm sm:gap-3">
                        <span aria-hidden="true" className="size-2.5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: color }} />
                        <span className="break-words font-medium text-gray-800">{formatExpenseLabel(category)}</span>
                        <span className="font-semibold tabular-nums text-gray-900">{currency.format(amount)}</span>
                        <span className="w-12 text-right tabular-nums text-gray-600">{share < 0.001 ? "<0.1%" : percent.format(share)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-3 p-3 sm:px-4">
                  <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-gray-100 text-gray-500"><PieChart aria-hidden="true" className="size-5" /></div>
                  <p className="text-sm text-gray-600">
                    {filteredExpenses.length ? "No positive expenses to chart." : "No spending matches this selection."}
                  </p>
                </div>
              )}
              {paymentTotals.size > 0 && (
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-gray-200 bg-gray-50 px-3 py-2 sm:px-4">
                  <h3 className="text-xs font-semibold text-gray-700">By payment method</h3>
                  <dl className="flex flex-wrap gap-x-4 gap-y-1">
                    {methods.map((method) => {
                      const payment = paymentTotals.get(method);
                      if (!payment) return null;
                      return (
                        <div key={method} className="flex flex-wrap items-baseline gap-x-1.5 text-xs">
                          <dt className="text-gray-600">{formatExpenseLabel(method)} ({payment.count})</dt>
                          <dd className="break-words font-semibold tabular-nums text-gray-900">{currency.format(payment.amount)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              )}
            </section>

            <section aria-labelledby="transactions-heading" className="mt-3 rounded-xl border border-gray-200 bg-white sm:mt-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-gray-100 px-3 py-2 sm:px-4">
                <h2 id="transactions-heading" className="text-base font-bold text-gray-900">Expenses</h2>
                <p role="status" className="text-sm tabular-nums text-gray-600">
                  {filteredExpenses.length} {filteredExpenses.length === 1 ? "expense" : "expenses"} · <strong className="text-gray-900">{currency.format(total)}</strong> total
                </p>
              </div>
              {filteredExpenses.length === 0 ? (
                <p className="px-4 py-6 text-sm text-gray-600 sm:px-6">{hasFilters ? "Try a different search or clear the filters." : `No expenses recorded for ${monthLabel}.`}</p>
              ) : (
                <>
                  <ul className="divide-y divide-gray-100 px-3 md:hidden" aria-label="Expenses">
                    {filteredExpenses.map((expense) => (
                      <li key={expense._id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-2 py-2.5">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-gray-900">{expense.description}</p>
                          <p className="mt-1 break-words text-xs text-gray-600">{formatExpenseLabel(expense.category)} · {formatExpenseLabel(expense.paymentMethod)}</p>
                        </div>
                        <div className="max-w-[8.5rem] text-right">
                          <p className="break-words text-sm font-semibold tabular-nums text-gray-900">{currency.format(expense.amount)}</p>
                          <time dateTime={expense.date} className="mt-1 block text-xs text-gray-600">{shortDate.format(expense.recordedAt)}</time>
                        </div>
                        <EditExpenseButton expense={expense} onClick={() => setEditingExpenseId(expense._id)} />
                      </li>
                    ))}
                  </ul>
                  <div className="hidden md:block">
                    <Table aria-label="Expenses" className="[&_td]:py-1 [&_th]:h-9">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="whitespace-nowrap pl-4">Date</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Payment method</TableHead>
                          <TableHead className="pr-4 text-right">Amount</TableHead>
                          <TableHead className="w-0"><span className="sr-only">Actions</span></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredExpenses.map((expense) => (
                          <TableRow key={expense._id}>
                            <TableCell className="whitespace-nowrap pl-4"><time dateTime={expense.date}>{shortDate.format(expense.recordedAt)}</time></TableCell>
                            <TableCell className="max-w-64 break-words font-medium">{expense.description}</TableCell>
                            <TableCell>{formatExpenseLabel(expense.category)}</TableCell>
                            <TableCell>{formatExpenseLabel(expense.paymentMethod)}</TableCell>
                            <TableCell className="whitespace-nowrap pr-4 text-right font-semibold tabular-nums">{currency.format(expense.amount)}</TableCell>
                            <TableCell className="w-0 px-2 text-right">
                              <EditExpenseButton expense={expense} onClick={() => setEditingExpenseId(expense._id)} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </section>
          </>
        )}
        {editingExpense && (
          <EditExpenseDialog
            key={editingExpense._id}
            expense={editingExpense}
            onClose={() => setEditingExpenseId(null)}
            onSaved={(updatedExpense) => setExpenses((current) => current.map((expense) =>
              expense._id === updatedExpense._id ? updatedExpense : expense
            ))}
            onDeleted={(expenseId) => setExpenses((current) => current.filter(({ _id }) => _id !== expenseId))}
          />
        )}
      </div>
    </div>
  );
}
