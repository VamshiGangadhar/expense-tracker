"use client";

import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Camera, ImagePlus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import API_CONFIG from "@/lib/api-config";

const dietUrl = `${API_CONFIG.BASE_URL}/api/diet`;
const nutrition = [
  { key: "calories", label: "Calories", unit: "kcal", max: 10000 },
  { key: "protein", label: "Protein", unit: "g", max: 1000 },
  { key: "carbs", label: "Carbs", unit: "g", max: 1000 },
  { key: "fat", label: "Fat", unit: "g", max: 1000 },
] as const;
type Nutrient = (typeof nutrition)[number]["key"];
type MealItem = { name: string; portion: string } & Record<Nutrient, number>;
type DraftItem = Record<keyof MealItem, string> & { id: number };
type Meal = { _id: string; date: string; items: MealItem[] };

const emptyItem = { name: "", portion: "", calories: "", protein: "", carbs: "", fat: "" };
const formatAmount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
}

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` };
}

function errorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ error?: string }>(error)) return error.response?.data?.error || fallback;
  return fallback;
}

async function preparePhoto(url: string) {
  const image = new window.Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image decoding is unavailable.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.82);
  const result = jpeg.length <= 1_500_000 ? jpeg : canvas.toDataURL("image/jpeg", 0.55);
  if (!result.startsWith("data:image/jpeg;base64,") || result.length > 1_500_000) {
    throw new Error("Image size is too large.");
  }
  return result;
}

function NutritionTotals({ items }: { items: (MealItem | DraftItem)[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {nutrition.map(({ key, label, unit }) => (
        <div key={key} className="rounded-lg bg-tracker-mist px-3 py-2.5">
          <dt className="text-xs text-tracker-deep">{label}</dt>
          <dd className="text-lg font-semibold tabular-nums text-tracker-deep">
            {formatAmount.format(items.reduce((total, item) => total + (Number(item[key]) || 0), 0))}
            <span className="ml-1 text-xs font-normal">{unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function DietTracker() {
  const [date, setDate] = useState(today);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [logError, setLogError] = useState("");
  const [logAttempt, setLogAttempt] = useState(0);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [working, setWorking] = useState<"analyze" | "save" | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const nextItem = useRef(0);
  const requestId = useRef<string | null>(null);

  useEffect(() => {
    if (!photo) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLogError("");
    axios.get<Meal[]>(dietUrl, {
      params: { date }, headers: authHeaders(), signal: controller.signal, timeout: 15000,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setMeals(data);
    }).catch((error) => {
      if (!controller.signal.aborted) setLogError(errorMessage(error, "Could not load the diet log."));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [date, logAttempt]);

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!selected) return;
    setPhoto(selected);
    setError("");
    setStatus("");
  }

  async function analyzePhoto() {
    if (!preview || working) return;
    setWorking("analyze");
    setError("");
    setStatus("Analyzing photo…");
    try {
      const image = await preparePhoto(preview).catch(() => null);
      if (!image) {
        setError("Could not open this photo. Try a JPEG or PNG.");
        return;
      }
      const { data } = await axios.post<{ items: MealItem[] }>(`${dietUrl}/analyze`, { image }, {
        headers: authHeaders(), timeout: 40000,
      });
      if (data.items.length === 0) {
        setError("No food was recognized. Try a clearer photo or add the foods by hand.");
        return;
      }
      requestId.current = null;
      setItems(data.items.map((item) => ({
        ...item,
        calories: String(item.calories),
        protein: String(item.protein),
        carbs: String(item.carbs),
        fat: String(item.fat),
        id: nextItem.current++,
      })));
      setStatus("Estimate ready. Check the foods, portions and nutrition before saving.");
    } catch (error) {
      setError(errorMessage(error, "Could not analyze the photo. Try again or add the foods by hand."));
    } finally {
      setWorking(null);
    }
  }

  function updateItem(id: number, key: keyof MealItem, value: string) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, [key]: value } : item));
  }

  async function saveMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!items.length || working) return;
    setWorking("save");
    setError("");
    setStatus("Saving meal…");
    try {
      requestId.current ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, "0")).join("");
      const { data } = await axios.post<Meal>(dietUrl, {
        date,
        requestId: requestId.current,
        items: items.map(({ name, portion, calories, protein, carbs, fat }) => ({
          name: name.trim(), portion: portion.trim(), calories: Number(calories),
          protein: Number(protein), carbs: Number(carbs), fat: Number(fat),
        })),
      }, { headers: authHeaders(), timeout: 15000 });
      requestId.current = null;
      setItems([]);
      setPhoto(null);
      setLoading(true);
      setDate(data.date);
      setLogAttempt((attempt) => attempt + 1);
      setStatus("Meal saved.");
    } catch (error) {
      setError(errorMessage(error, "Could not save the meal. Try again."));
    } finally {
      setWorking(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold text-tracker-deep sm:text-3xl">Diet</h1>
        <label className="text-sm font-medium text-gray-700">
          Log date
          <Input type="date" className="mt-1 w-auto" value={date} min="1000-01-01" max="9999-12-31"
            disabled={working !== null} onChange={(event) => {
              if (!event.currentTarget.validity.valid || !event.currentTarget.value) return;
              setLoading(true);
              setDate(event.currentTarget.value);
              setStatus("");
            }} />
        </label>
      </div>

      <section aria-labelledby="meal-heading" className="space-y-4 rounded-xl border bg-white p-4 sm:p-5">
        <h2 id="meal-heading" className="text-lg font-semibold text-gray-900">Add a meal</h2>
        <div className="flex flex-wrap gap-2">
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden
            aria-label="Take a meal photo" onChange={choosePhoto} />
          <input ref={gallery} type="file" accept="image/*" hidden
            aria-label="Choose a meal photo" onChange={choosePhoto} />
          <Button variant="outline" disabled={working !== null} onClick={() => camera.current?.click()}>
            <Camera className="mr-2 size-4" aria-hidden="true" /> Take photo
          </Button>
          <Button variant="outline" disabled={working !== null} onClick={() => gallery.current?.click()}>
            <ImagePlus className="mr-2 size-4" aria-hidden="true" /> Choose photo
          </Button>
        </div>
        {preview && (
          <div className="flex flex-wrap items-start gap-3">
            {/* The local preview is a temporary object URL. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Your meal" className="max-h-52 max-w-full rounded-lg object-contain" />
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button disabled={working !== null} onClick={analyzePhoto}>
                  {working === "analyze" ? "Analyzing…" : items.length ? "Replace with photo estimate" : "Analyze photo"}
                </Button>
                <Button variant="ghost" disabled={working !== null} onClick={() => setPhoto(null)}>Remove photo</Button>
              </div>
              <p className="text-sm text-gray-600">Analysis sends this photo to OpenRouter.</p>
            </div>
          </div>
        )}
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> :
          status ? <p role="status" className="text-sm text-tracker-deep">{status}</p> : null}

        <form onSubmit={saveMeal} className="space-y-4">
          {items.map((item, index) => (
            <fieldset key={item.id} disabled={working !== null} className="rounded-lg border px-3 pb-3">
              <legend className="px-1 text-sm font-medium text-gray-700">Food {index + 1}</legend>
              <div className="mb-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
                <label className="text-xs font-medium text-gray-700">
                  Name
                  <Input required maxLength={100} value={item.name}
                    onChange={(event) => updateItem(item.id, "name", event.currentTarget.value)} />
                </label>
                <label className="text-xs font-medium text-gray-700">
                  Portion
                  <Input required maxLength={80} placeholder="e.g. 1 cup" value={item.portion}
                    onChange={(event) => updateItem(item.id, "portion", event.currentTarget.value)} />
                </label>
                <Button type="button" variant="ghost" size="icon" className="self-end" aria-label={`Remove food ${index + 1}`}
                  onClick={() => setItems((current) => current.filter(({ id }) => id !== item.id))}>
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {nutrition.map(({ key, label, unit, max }) => (
                  <label key={key} className="text-xs font-medium text-gray-700">
                    {label} ({unit})
                    <Input type="number" inputMode="decimal" required min={0} max={max} step={0.1} value={item[key]}
                      onChange={(event) => updateItem(item.id, key, event.currentTarget.value)} />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {items.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-gray-700">Estimated meal total</h3>
              <NutritionTotals items={items} />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={working !== null || items.length >= 20} onClick={() => {
              const item = { ...emptyItem, id: nextItem.current++ };
              setItems((current) => [...current, item]);
            }}>
              <Plus className="mr-2 size-4" aria-hidden="true" /> Add food by hand
            </Button>
            {items.length > 0 && <Button type="submit" disabled={working !== null}>Approve and save meal</Button>}
          </div>
        </form>
      </section>

      <section aria-labelledby="log-heading" className="space-y-3 rounded-xl border bg-white p-4 sm:p-5">
        <h2 id="log-heading" className="text-lg font-semibold text-gray-900">Daily log</h2>
        {loading ? <p role="status" className="text-sm text-gray-600">Loading meals…</p> : logError ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-red-700">{logError}</p>
            <Button variant="outline" onClick={() => setLogAttempt((attempt) => attempt + 1)}>Retry</Button>
          </div>
        ) : meals.length === 0 ? <p className="text-sm text-gray-600">No meals saved for this date.</p> : (
          <>
            <NutritionTotals items={meals.flatMap((meal) => meal.items)} />
            <ol className="space-y-3" aria-label="Saved meals">
              {meals.map((meal) => (
                <li key={meal._id} className="rounded-lg border px-3">
                  <ul className="divide-y">
                    {meal.items.map((item, index) => (
                      <li key={index} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-sm">
                        <span><span className="font-semibold text-gray-900">{item.name}</span> <span className="text-gray-600">· {item.portion}</span></span>
                        <span className="text-gray-600">
                          {formatAmount.format(item.calories)} kcal · {formatAmount.format(item.protein)} g protein · {formatAmount.format(item.carbs)} g carbs · {formatAmount.format(item.fat)} g fat
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}
