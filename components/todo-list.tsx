"use client";

import { type FormEvent, useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Task = { id: string; title: string; done: boolean };

function loadTasks(key: string): Task[] {
  const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(saved) || saved.some((task) =>
    typeof task?.id !== "string" || typeof task.title !== "string" || typeof task.done !== "boolean"
  )) throw new Error("Invalid saved tasks.");
  return saved;
}

export default function TodoList({ accountId }: { accountId: string | null }) {
  const key = accountId ? `my-tracker:todo:${accountId}` : null;
  const [tasks, setTasks] = useState<Task[] | null>(() => {
    if (key) {
      try { return loadTasks(key); } catch { /* The page can report a storage error. */ }
    }
    return null;
  });
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);

  function change(update: (current: Task[]) => Task[]) {
    if (!key || !tasks) return false;
    try {
      const next = update(loadTasks(key));
      localStorage.setItem(key, JSON.stringify(next));
      setTasks(next);
      setError("");
      return true;
    } catch {
      setError("Could not save the task list on this device.");
      return false;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = title.trim();
    if (!name) return;
    if (change((current) => editing
      ? current.map((task) => task.id === editing ? { ...task, title: name } : task)
      : [...current, { id: crypto.getRandomValues(new Uint32Array(4)).join("-"), title: name, done: false }])) {
      setTitle("");
      setEditing(null);
      field.current?.focus();
    }
  }

  function deleteTask(task: Task) {
    if (change((current) => current.filter(({ id }) => id !== task.id)) && editing === task.id) {
      setEditing(null);
      setTitle("");
    }
  }

  const ordered = tasks?.slice().sort((first, second) => Number(first.done) - Number(second.done));

  return (
    <div className="mx-auto min-h-[60vh] max-w-2xl space-y-4 px-4 py-5 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900">To-do</h1>
      {tasks === null ? (
        <p role="alert" className="text-sm text-red-700">
          {accountId ? "Could not load the tasks saved on this device." : "Sign in again to open your to-do list."}
        </p>
      ) : (
        <>
          <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
            <Input ref={field} aria-label={editing ? "Edit task" : "New task"} required maxLength={200}
              placeholder="New task" value={title} onChange={(event) => setTitle(event.currentTarget.value)}
              className="h-11 min-w-0 flex-1 bg-white" />
            <Button type="submit" disabled={!title.trim()} className="min-h-11 gap-1.5 bg-tracker-deep hover:bg-tracker-deep/90">
              {!editing && <Plus aria-hidden="true" />}
              {editing ? "Save" : "Add task"}
            </Button>
            {editing && (
              <Button type="button" variant="ghost" onClick={() => { setEditing(null); setTitle(""); }}>Cancel</Button>
            )}
          </form>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {ordered?.length ? (
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
              {ordered.map((task) => (
                <li key={task.id} className="flex items-center gap-1 px-2 py-1.5 sm:px-3">
                  <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 px-1">
                    <input type="checkbox" checked={task.done} className="size-5 shrink-0 accent-tracker-deep"
                      onChange={(event) => {
                        const done = event.currentTarget.checked;
                        change((current) => current.map((entry) => entry.id === task.id ? { ...entry, done } : entry));
                      }} />
                    <span className={cn("min-w-0 break-words text-sm", task.done && "text-gray-500 line-through")}>{task.title}</span>
                  </label>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-9 shrink-0"
                    aria-label={`Edit ${task.title}`} onClick={() => { setEditing(task.id); setTitle(task.title); field.current?.focus(); }}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-9 shrink-0 text-red-700"
                    aria-label={`Delete ${task.title}`} onClick={() => deleteTask(task)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-gray-600">No tasks yet.</p>}
        </>
      )}
    </div>
  );
}
