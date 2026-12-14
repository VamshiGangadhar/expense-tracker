"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Ellipsis, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axios from "axios";
import API_CONFIG from "@/lib/api-config";
import GmailList from "@/components/gmail/GmailList";
import EditExpenseDialog, { EditExpenseButton } from "@/components/edit-expense";
import { ExpenseRowsSkeleton, ExpenseSkeleton } from "@/components/expense-loading";
import { Expense, expenseCategories, formatExpenseLabel, paymentMethods } from "@/lib/expenses";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" });
const shortPeriod = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const monthOptions = Array.from({ length: 12 }, (_, month) => ({
  value: String(month),
  label: monthName.format(new Date(Date.UTC(2000, month))),
}));
const inputClass = "mt-1 h-11 border-gray-300 focus-visible:border-tracker-deep focus-visible:ring-tracker-sky focus-visible:ring-offset-0";
const contentClass = "mx-auto max-w-6xl space-y-3 px-4 pb-8 pt-3 sm:space-y-4 sm:px-6 sm:pt-4 lg:px-8";
const headingClass = "text-xl font-bold tracking-tight text-gray-900 sm:text-2xl";

function sumExpenses(expenses: Expense[]) {
  return expenses.reduce((total, { amount }) => total + amount, 0);
}

function ExpenseSelect({ label, value, onChange, options, required }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  required?: boolean;
}) {
  return (
    <label className="block min-w-0 text-sm font-medium text-gray-700">
      {label}
      <span className="relative mt-1 block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          className="h-11 w-full appearance-none truncate rounded-md border border-gray-300 bg-white pl-2.5 pr-7 text-base font-normal text-gray-900 focus:border-tracker-deep focus:outline-none focus:ring-2 focus:ring-tracker-sky sm:text-sm"
        >
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-3.5 size-4 text-gray-500" />
      </span>
    </label>
  );
}

function RepaymentActions({ expense, disabled, onEdit, onRepayment }: {
  expense: Expense;
  disabled: boolean;
  onEdit: () => void;
  onRepayment: () => void;
}) {
  const [open, setOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const actionsId = useId();

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !actionsRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function closeActions() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div
      ref={actionsRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          closeActions();
        }
      }}
    >
      <Button
        ref={buttonRef}
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Actions for ${expense.description}`}
        aria-expanded={open}
        aria-controls={actionsId}
        disabled={disabled}
        onClick={() => {
          buttonRef.current?.focus({ preventScroll: true });
          setOpen((current) => !current);
        }}
        className="size-11 text-tracker-deep hover:bg-tracker-mist focus-visible:ring-tracker-sky focus-visible:ring-offset-0 aria-expanded:bg-tracker-mist sm:h-8 sm:w-14"
      >
        <Ellipsis aria-hidden="true" />
      </Button>
      <div
        id={actionsId}
        hidden={!open}
        className="absolute right-0 top-full z-10 min-w-36 rounded-lg border border-gray-200 bg-white p-1 shadow-lg"
      >
        <Button type="button" variant="ghost" onClick={() => { closeActions(); onEdit(); }} className="h-11 w-full justify-start px-3 text-tracker-deep sm:h-9">
          Edit expense
        </Button>
        <Button type="button" variant="ghost" onClick={() => { closeActions(); onRepayment(); }} className="h-11 w-full justify-start px-3 sm:h-9">
          {expense.isRepaid ? "Undo repayment" : "Mark repaid"}
        </Button>
      </div>
    </div>
  );
}

export default function ExpenseTracker() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("self");
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().getMonth().toString()
  );
  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear().toString()
  );

  useEffect(() => {
    const token = localStorage.getItem("expense_tracker_token");
    const controller = new AbortController();
    axios.get<Expense[]>(`${API_CONFIG.BASE_URL}/api/expenses/get_expenses`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(({ data }) => setExpenses(data)).catch((error) => {
      if (controller.signal.aborted) return;
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        localStorage.removeItem("expense_tracker_token");
        localStorage.removeItem("expense_tracker_user");
        window.location.reload();
        return;
      }
      setError("Could not load expenses.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (showAddForm) descriptionRef.current?.focus();
  }, [showAddForm]);

  function closeAddForm() {
    setShowAddForm(false);
    setAddError(null);
    requestAnimationFrame(() => addButtonRef.current?.focus());
  }

  function replaceExpense(updatedExpense: Expense) {
    setExpenses((current) => current.map((expense) =>
      expense._id === updatedExpense._id ? updatedExpense : expense
    ));
  }

  const markAsRepaid = async (expenseId: string) => {
    console.log("Attempting to mark expense as repaid:", expenseId);
    setActionLoading(expenseId);
    try {
      const response = await axios.post<{ expense: Expense }>(
        `${API_CONFIG.BASE_URL}/api/repayments/repay/${expenseId}`,
        {
          repaidAmount: null, // Will use full amount
          repaymentDate: new Date().toISOString(),
        }
      );

      console.log("Backend response:", response.data);

      // Update the expense in the local state
      replaceExpense(response.data.expense);

      console.log("Successfully marked as repaid:", response.data);
      alert("Expense marked as repaid successfully!");
    } catch (error) {
      console.error("Failed to mark as repaid:", error);
      if (axios.isAxiosError(error)) {
        console.error("Response data:", error.response?.data);
        console.error("Response status:", error.response?.status);
        alert(
          `Failed to mark expense as repaid: ${
            error.response?.data?.error || error.message
          }`
        );
      } else {
        alert(
          `Failed to mark expense as repaid: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    } finally {
      setActionLoading(null);
    }
  };

  const markAsNotRepaid = async (expenseId: string) => {
    setActionLoading(expenseId);
    try {
      const { data } = await axios.delete<{ expense: Expense }>(
        `${API_CONFIG.BASE_URL}/api/repayments/repay/${expenseId}`
      );

      // Update the expense in the local state
      replaceExpense(data.expense);

      console.log("Marked as not repaid");
    } catch (error) {
      console.error("Failed to mark as not repaid:", error);
      alert("Failed to update repayment status. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  async function addExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) return;
    if (!description.trim()) {
      setAddError("Enter a description.");
      return;
    }
    setAddError(null);
    setAdding(true);
    const newExpense = {
      description,
      amount: parseFloat(amount),
      category,
      paymentMethod,
      date: new Date().toISOString().split("T")[0],
    };

    try {
      const response = await axios.post<Expense>(
        `${API_CONFIG.BASE_URL}/api/expenses/add_expense`,
        newExpense
      );
      setExpenses((current) => [...current, response.data]);
      setDescription("");
      setAmount("");
      setPaymentMethod("self");
      closeAddForm();
    } catch {
      setAddError("Could not save the expense. Try again.");
    } finally {
      setAdding(false);
    }
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const lastMonth = new Date(year, month - 1, 1);
  const datedExpenses = expenses.map((expense) => ({ expense, date: new Date(expense.date) }));
  const yearExpenses = datedExpenses.filter(({ date }) => date.getFullYear() === year);
  const currentMonthExpenses = yearExpenses.filter(({ date }) => date.getMonth() === month).map(({ expense }) => expense);
  const previousMonthExpenses = datedExpenses.filter(({ date }) =>
    date.getFullYear() === lastMonth.getFullYear() && date.getMonth() === lastMonth.getMonth()
  ).map(({ expense }) => expense);
  const comparison = [
    { label: "This month", items: currentMonthExpenses },
    { label: "Last month", items: previousMonthExpenses },
    { label: "This year", items: yearExpenses.map(({ expense }) => expense) },
  ].map(({ label, items }) => ({ label, amount: sumExpenses(items), count: items.length }));

  const query = searchQuery.trim().toLowerCase();
  const filteredExpenses = datedExpenses.filter(({ expense, date }) =>
    date.getFullYear() === Number(selectedYear) &&
    (selectedMonth === "all" || date.getMonth() === Number(selectedMonth)) &&
    (filter === "all" || expense.category === filter) &&
    expense.description.toLowerCase().includes(query)
  ).sort((a, b) => b.date.getTime() - a.date.getTime()).map(({ expense }) => expense);
  const categories = Array.from(new Set([...expenseCategories, ...expenses.map(({ category }) => category)]));
  const categoryTotals = new Map<string, number>();
  const paymentTotals = new Map<string, number>();
  for (const expense of filteredExpenses) {
    const method = expense.paymentMethod || "self";
    categoryTotals.set(expense.category, (categoryTotals.get(expense.category) ?? 0) + expense.amount);
    paymentTotals.set(method, (paymentTotals.get(method) ?? 0) + expense.amount);
  }
  const years = Array.from(new Set([
    ...Array.from({ length: 5 }, (_, index) => year - 2 + index),
    ...datedExpenses.map(({ date }) => date.getFullYear()).filter(Number.isFinite),
  ])).sort((a, b) => b - a);
  const periodLabel = selectedMonth === "all"
    ? selectedYear
    : shortPeriod.format(new Date(Date.UTC(Number(selectedYear), Number(selectedMonth))));
  const repaymentGroups = [
    { method: "lent", label: "Lent money", remaining: "Outstanding", settled: "Repaid" },
    { method: "credit-card", label: "Credit card bills", remaining: "Pending", settled: "Paid" },
  ].map((group) => {
    const items = currentMonthExpenses.filter(({ paymentMethod }) => paymentMethod === group.method);
    return {
      ...group,
      outstanding: sumExpenses(items.filter(({ isRepaid }) => !isRepaid)),
      repaid: sumExpenses(items.filter(({ isRepaid }) => isRepaid)),
      total: sumExpenses(items),
    };
  });

  if (loading) {
    return (
      <div className="min-h-dvh bg-gray-100">
        <div className={contentClass}>
          <h1 className={`flex h-11 items-center ${headingClass}`}>Expenses</h1>
          <div role="status" className="space-y-3 sm:space-y-4">
            <span className="sr-only">Loading expenses…</span>
            <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse sm:space-y-4">
              <div className="grid grid-cols-3 divide-x divide-gray-200 rounded-xl border border-gray-200 bg-white">
                {comparison.map(({ label }) => (
                  <div key={label} className="space-y-1.5 px-2 py-2.5 sm:px-4">
                    <ExpenseSkeleton className="h-3 w-2/3 max-w-20" />
                    <ExpenseSkeleton className="h-5 w-4/5 max-w-24" />
                    <ExpenseSkeleton className="h-3 w-1/2 max-w-16" />
                  </div>
                ))}
              </div>
              <ExpenseSkeleton className="h-11 w-full" />
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
                <div className="rounded-xl border border-gray-200 bg-white">
                  <div className="flex justify-between border-b border-gray-200 px-3 py-2 sm:px-4">
                    <ExpenseSkeleton className="h-5 w-24" />
                    <ExpenseSkeleton className="h-5 w-16" />
                  </div>
                  <ExpenseRowsSkeleton />
                </div>
                <div className="hidden space-y-3 rounded-xl border border-gray-200 bg-white p-3 lg:block">
                  <ExpenseSkeleton className="h-5 w-28" />
                  <ExpenseSkeleton className="h-4 w-full" />
                  <ExpenseSkeleton className="h-4 w-4/5" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6 lg:px-8">
        <p role="alert" className="text-sm text-red-700">{error}</p>
        <Button variant="outline" onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gray-100">
      <div className={contentClass}>
        <div className="flex items-center justify-between gap-3">
          <h1 className={headingClass}>Expenses</h1>
          <Button
            ref={addButtonRef}
            type="button"
            aria-expanded={showAddForm}
            aria-controls="add-expense-form"
            onClick={() => showAddForm ? closeAddForm() : setShowAddForm(true)}
            disabled={adding}
            className="h-11 gap-1.5 bg-tracker-deep px-3 text-white hover:bg-tracker-deep hover:brightness-90"
          >
            {showAddForm ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
            {showAddForm ? "Close form" : "Add expense"}
          </Button>
        </div>

        <div id="add-expense-form" hidden={!showAddForm}>
          {showAddForm && (
            <form aria-label="Add expense" onSubmit={addExpense} className="rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
              <fieldset disabled={adding} className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-5">
                <label className="col-span-2 min-w-0 text-sm font-medium text-gray-700">
                  Description
                  <Input ref={descriptionRef} name="description" value={description} onChange={(event) => setDescription(event.target.value)} required className={inputClass} />
                </label>
                <label className="min-w-0 text-sm font-medium text-gray-700">
                  Amount (INR)
                  <Input name="amount" type="number" step="any" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required className={inputClass} />
                </label>
                <ExpenseSelect label="Category" value={category} onChange={setCategory} required options={[
                  { value: "", label: "Select category" },
                  ...expenseCategories.map((value) => ({ value, label: formatExpenseLabel(value) })),
                ]} />
                <ExpenseSelect label="Payment method" value={paymentMethod} onChange={setPaymentMethod} options={
                  paymentMethods.map((value) => ({ value, label: formatExpenseLabel(value) }))
                } />
              </fieldset>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
                {addError && <p role="alert" className="mr-auto text-sm text-red-700">{addError}</p>}
                <Button type="button" variant="outline" onClick={closeAddForm} disabled={adding} className="h-11">Cancel</Button>
                <Button type="submit" disabled={adding} className="h-11 bg-tracker-deep text-white hover:bg-tracker-deep hover:brightness-90">
                  {adding ? "Saving…" : "Save expense"}
                </Button>
              </div>
            </form>
          )}
        </div>

        <dl aria-label="Spending comparison" className="grid grid-cols-3 divide-x divide-tracker-sky rounded-xl border border-tracker-sky bg-tracker-mist">
          {comparison.map(({ label, amount, count }) => (
            <div key={label} className="min-w-0 px-2 py-2.5 sm:px-4">
              <dt className="text-xs font-medium text-tracker-deep sm:text-sm">{label}</dt>
              <dd className="mt-0.5 break-words text-sm font-bold leading-tight tabular-nums text-gray-900 min-[375px]:text-base sm:text-xl">{currency.format(amount)}</dd>
              <dd className="mt-0.5 text-xs text-gray-600">{count} {count === 1 ? "expense" : "expenses"}</dd>
            </div>
          ))}
        </dl>

        <section aria-label="Expense filters" className="grid gap-2 sm:grid-cols-5 sm:gap-x-3">
          <div id="expense-filter-fields" className={`order-last grid-cols-2 gap-2 sm:contents ${showFilters ? "grid" : "hidden"}`}>
            <ExpenseSelect label="Month" value={selectedMonth} onChange={setSelectedMonth} options={[{ value: "all", label: "All months" }, ...monthOptions]} />
            <ExpenseSelect label="Year" value={selectedYear} onChange={setSelectedYear} options={years.map((value) => ({ value: String(value), label: String(value) }))} />
            <div className="col-span-2 sm:col-span-1">
              <ExpenseSelect label="Category" value={filter} onChange={setFilter} options={[
                { value: "all", label: "All categories" },
                ...categories.map((value) => ({ value, label: formatExpenseLabel(value) })),
              ]} />
            </div>
          </div>
          <div className="flex min-w-0 items-end gap-2 sm:col-span-2">
            <label className="min-w-0 flex-1 text-sm font-medium text-gray-700">
              <span className="sr-only sm:not-sr-only">Search</span>
              <span className="relative block">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-gray-500" />
                <Input type="search" placeholder="Search expenses" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className={`${inputClass} pl-9`} />
              </span>
            </label>
            <Button
              type="button"
              variant="outline"
              aria-expanded={showFilters}
              aria-controls="expense-filter-fields"
              aria-label={`Filters · ${periodLabel}${filter === "all" ? "" : ` · ${formatExpenseLabel(filter)}`}`}
              onClick={() => setShowFilters((visible) => !visible)}
              className="h-11 shrink-0 gap-1.5 border-gray-300 px-2.5 text-xs text-tracker-deep hover:bg-tracker-mist aria-expanded:bg-tracker-mist sm:hidden"
            >
              <SlidersHorizontal aria-hidden="true" />
              {periodLabel}
              {filter !== "all" && <span aria-hidden="true" className="size-1.5 rounded-full bg-tracker-deep" />}
            </Button>
          </div>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-labelledby="expense-list-heading" className="min-w-0 rounded-xl border border-gray-200 bg-white">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-b border-gray-200 px-3 py-2 sm:px-4">
              <h2 id="expense-list-heading" className="text-base font-bold text-gray-900">Expense list</h2>
              <p role="status" className="text-sm tabular-nums text-gray-600">
                {filteredExpenses.length} {filteredExpenses.length === 1 ? "expense" : "expenses"}
                {filteredExpenses.length > 1 && <> · <strong className="text-gray-900">{currency.format(sumExpenses(filteredExpenses))}</strong> total</>}
              </p>
            </div>
            {filteredExpenses.length ? (
              <ul className="divide-y divide-gray-100">
                {filteredExpenses.map((expense) => {
                  const method = expense.paymentMethod || "self";
                  const tracksRepayment = method === "lent" || method === "credit-card";
                  return (
                    <li key={expense._id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-x-2 gap-y-1 px-3 py-2 sm:gap-x-3 sm:items-center sm:px-4">
                      <div className="min-w-0 break-words">
                        <p className="text-sm font-semibold text-gray-900">{expense.description}</p>
                        <p className="mt-0.5 text-xs text-gray-600">
                          {formatExpenseLabel(expense.category)} · {formatExpenseLabel(method)}
                          {tracksRepayment && (
                            <span className={expense.isRepaid ? "text-green-700" : undefined}> · {expense.isRepaid ? "Repaid" : "Pending"}</span>
                          )}
                        </p>
                      </div>
                      <div className="max-w-[8.5rem] text-right">
                        <p className="break-words text-sm font-semibold tabular-nums text-gray-900">{currency.format(expense.amount)}</p>
                        <time dateTime={expense.date} className="block text-xs text-gray-600">{shortDate.format(new Date(expense.date))}</time>
                      </div>
                      {tracksRepayment ? (
                        <RepaymentActions
                          expense={expense}
                          disabled={actionLoading === expense._id}
                          onEdit={() => setEditingExpense(expense)}
                          onRepayment={() => expense.isRepaid ? markAsNotRepaid(expense._id) : markAsRepaid(expense._id)}
                        />
                      ) : (
                        <EditExpenseButton compact expense={expense} onClick={() => setEditingExpense(expense)} />
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-3 py-5 text-sm text-gray-600 sm:px-4">No expenses match these filters.</p>
            )}
          </section>

          <aside aria-label="Expense summaries" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <section aria-labelledby="repayment-heading" className="rounded-xl border border-gray-200 bg-white">
              <div className="flex items-baseline justify-between gap-2 border-b border-gray-200 px-3 py-2">
                <h2 id="repayment-heading" className="text-sm font-bold text-gray-900">Repayment status</h2>
                <span className="text-xs text-gray-600">{monthOptions[month].label} {year}</span>
              </div>
              {repaymentGroups.map(({ method, label, remaining, settled, outstanding, repaid, total }) => (
                <div key={method} className="border-b border-gray-100 p-3 last:border-b-0">
                  <h3 className="mb-1.5 text-sm font-semibold text-gray-900">{label}</h3>
                  <dl className="space-y-1 text-xs tabular-nums">
                    <div className="flex justify-between gap-2"><dt className="text-gray-600">{remaining}</dt><dd className="font-medium text-red-700">{currency.format(outstanding)}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-gray-600">{settled}</dt><dd className="font-medium text-green-700">{currency.format(repaid)}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-gray-600">Total</dt><dd className="font-medium text-gray-900">{currency.format(total)}</dd></div>
                  </dl>
                </div>
              ))}
            </section>
            {filteredExpenses.length > 0 && (
              <section aria-labelledby="totals-heading" className="rounded-xl border border-gray-200 bg-white">
                <h2 id="totals-heading" className="border-b border-gray-200 px-3 py-2 text-sm font-bold text-gray-900">Filtered totals</h2>
                <dl className="space-y-1 p-3 text-sm tabular-nums">
                  {Array.from(categoryTotals).sort((a, b) => b[1] - a[1]).map(([value, amount]) => (
                    <div key={value} className="flex justify-between gap-2"><dt className="min-w-0 break-words text-gray-600">{formatExpenseLabel(value)}</dt><dd className="font-medium text-gray-900">{currency.format(amount)}</dd></div>
                  ))}
                </dl>
                <div className="border-t border-gray-100 p-3">
                  <h3 className="mb-1 text-xs font-semibold text-gray-700">By payment method</h3>
                  <dl className="space-y-1 text-xs tabular-nums">
                    {Array.from(paymentTotals).map(([value, amount]) => (
                      <div key={value} className="flex justify-between gap-2"><dt className="min-w-0 break-words text-gray-600">{formatExpenseLabel(value)}</dt><dd className="font-medium text-gray-900">{currency.format(amount)}</dd></div>
                    ))}
                  </dl>
                </div>
              </section>
            )}
          </aside>
        </div>

        <GmailList />
        {editingExpense && (
          <EditExpenseDialog
            key={editingExpense._id}
            expense={editingExpense}
            onClose={() => setEditingExpense(null)}
            onSaved={replaceExpense}
            onDeleted={(expenseId) => setExpenses((current) => current.filter(({ _id }) => _id !== expenseId))}
          />
        )}
      </div>
    </div>
  );
}
