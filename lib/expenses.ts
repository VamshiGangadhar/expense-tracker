export type Expense = {
  _id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  paymentMethod?: string;
  isRepaid?: boolean;
  repaidAmount?: number;
};

export type ExpenseChanges = Partial<Pick<Expense, "description" | "amount" | "category" | "date" | "paymentMethod">>;

export const expenseCategories = ["food", "transport", "trip", "utilities", "entertainment", "livingessentials", "other"];
export const paymentMethods = ["self", "lent", "credit-card"];

export function formatExpenseLabel(value: string) {
  if (value === "livingessentials") return "Living Essentials";
  return value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
