"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import API_CONFIG from "@/lib/api-config";
import { Expense, ExpenseChanges, expenseCategories, formatExpenseLabel, paymentMethods } from "@/lib/expenses";

export function EditExpenseButton({ expense, onClick, disabled, compact }: {
  expense: Expense;
  onClick: () => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={`Edit ${expense.description}`}
      onClick={onClick}
      disabled={disabled}
      className={`h-11 gap-1 px-2 text-xs text-tracker-deep hover:bg-tracker-mist focus-visible:ring-tracker-sky focus-visible:ring-offset-0 sm:h-8 ${compact ? "w-11 sm:w-14" : ""}`}
    >
      <Pencil aria-hidden="true" />
      <span className={compact ? "hidden sm:inline" : undefined}>Edit</span>
    </Button>
  );
}

export default function EditExpenseDialog({ expense, onClose, onSaved, onDeleted }: {
  expense: Expense;
  onClose: () => void;
  onSaved: (expense: Expense) => void;
  onDeleted: (expenseId: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expenseDate = expense.date.split("T")[0];
  const paymentMethod = expense.paymentMethod || "self";
  const hasRepayment = expense.isRepaid || (expense.repaidAmount ?? 0) > 0;
  const categories = Array.from(new Set([...expenseCategories, expense.category]));
  const methods = Array.from(new Set([...paymentMethods, paymentMethod]));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      titleRef.current?.setAttribute("autofocus", "");
      dialog.showModal();
    }
  }, []);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [confirmingDelete]);

  const expenseUrl = `${API_CONFIG.BASE_URL}/api/expenses/${encodeURIComponent(expense._id)}`;

  function closeDialog() {
    dialogRef.current?.close();
    onClose();
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    const form = new FormData(event.currentTarget);
    const description = String(form.get("description") ?? "");
    const category = String(form.get("category") ?? "");
    const date = String(form.get("date") ?? "");
    const changes: ExpenseChanges = {};
    if (!description.trim()) {
      setError("Enter a description.");
      return;
    }
    if (description !== expense.description) changes.description = description.trim();
    if (category !== expense.category) changes.category = category;
    if (date !== expenseDate) changes.date = date;
    if (!hasRepayment) {
      const amount = Number(form.get("amount"));
      const method = String(form.get("paymentMethod") ?? "");
      if (amount !== expense.amount) changes.amount = amount;
      if (method !== paymentMethod) changes.paymentMethod = method;
    }

    if (Object.keys(changes).length === 0) {
      closeDialog();
      return;
    }

    const token = localStorage.getItem("expense_tracker_token");
    if (!token) {
      setError("Sign in again to save changes.");
      return;
    }

    setPending("save");
    try {
      const { data } = await axios.patch<Expense>(
        expenseUrl,
        changes,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      onSaved(data);
      closeDialog();
    } catch (error) {
      setError(axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error
        ? error.response.data.error
        : "Could not save the expense. Try again.");
    } finally {
      setPending(null);
    }
  }

  function cancelDelete() {
    setConfirmingDelete(false);
    setError(null);
  }

  async function deleteExpense() {
    if (pending || hasRepayment) return;
    const token = localStorage.getItem("expense_tracker_token");
    if (!token) {
      setError("Sign in again to delete this expense.");
      return;
    }

    setError(null);
    setPending("delete");
    try {
      await axios.delete(expenseUrl, { headers: { Authorization: `Bearer ${token}` } });
      closeDialog();
      onDeleted(expense._id);
    } catch (error) {
      setError(axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error
        ? error.response.data.error
        : "Could not delete the expense. Try again.");
    } finally {
      setPending(null);
    }
  }

  const fieldFocus = "focus-visible:border-tracker-deep focus-visible:ring-1 focus-visible:ring-tracker-sky focus-visible:ring-offset-0";
  const selectClass = `h-11 w-full rounded-md border border-input bg-white px-3 text-base focus-visible:outline-none disabled:opacity-60 md:text-sm ${fieldFocus}`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="edit-expense-title"
      onCancel={(event) => {
        event.preventDefault();
        if (pending) return;
        if (confirmingDelete) cancelDelete();
        else closeDialog();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-gray-200 bg-white p-4 text-gray-900 shadow-xl backdrop:bg-gray-950/40 sm:p-6"
    >
      <h2 ref={titleRef} id="edit-expense-title" tabIndex={-1} className="mb-4 text-lg font-bold text-tracker-deep outline-none">
        {confirmingDelete ? "Delete expense?" : "Edit expense"}
      </h2>
      <form onSubmit={saveExpense} hidden={confirmingDelete}>
        <fieldset disabled={Boolean(pending)} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            Description
            <Input name="description" defaultValue={expense.description} required className={`h-11 ${fieldFocus}`} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Amount (INR)
            <Input name="amount" type="number" step="any" inputMode="decimal" defaultValue={expense.amount} disabled={hasRepayment} required className={`h-11 ${fieldFocus}`} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Date
            <Input name="date" type="date" defaultValue={expenseDate} required className={`h-11 min-w-0 ${fieldFocus}`} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Category
            <select name="category" defaultValue={expense.category} required className={selectClass}>
              {categories.map((category) => <option key={category} value={category}>{formatExpenseLabel(category)}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Payment method
            <select name="paymentMethod" defaultValue={paymentMethod} disabled={hasRepayment} required className={selectClass}>
              {methods.map((method) => <option key={method} value={method}>{formatExpenseLabel(method)}</option>)}
            </select>
          </label>
        </fieldset>
        {hasRepayment && <p className="mt-3 text-sm text-gray-600">Undo the repayment in Expenses to change the amount or payment method, or to delete this expense.</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={Boolean(pending) || hasRepayment}
            onClick={() => {
              setError(null);
              setConfirmingDelete(true);
            }}
            className="h-11 px-2 text-red-700 hover:bg-red-50 hover:text-red-800"
          >
            Delete
          </Button>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" onClick={closeDialog} disabled={Boolean(pending)} className="h-11 px-3">Cancel</Button>
            <Button type="submit" disabled={Boolean(pending)} className="h-11 bg-tracker-deep px-3 text-white hover:bg-tracker-deep hover:brightness-90">
              {pending === "save" ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      </form>
      {confirmingDelete && (
        <div>
          <p className="break-words text-sm text-gray-700">This will permanently remove <strong>{expense.description}</strong>.</p>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancelDelete} disabled={Boolean(pending)} className="h-11">Keep expense</Button>
            <Button type="button" variant="destructive" onClick={deleteExpense} disabled={Boolean(pending)} className="h-11">
              {pending === "delete" ? "Deleting…" : "Delete expense"}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
