const muscleLabels = {
  "anterior-deltoid": "Front delts",
  "biceps-brachii": "Biceps",
  brachioradialis: "Forearm",
  gastrocnemius: "Calf (gastrocnemius)",
  "gluteus-maximus": "Glutes",
  hamstrings: "Hamstrings",
  "hip-flexors": "Hip flexors",
  "lateral-deltoid": "Side delts",
  "latissimus-dorsi": "Lats",
  "pectoralis-major": "Pectorals",
  "posterior-deltoid": "Rear delts",
  quadriceps: "Quads",
  "rectus-abdominis": "Abs",
  rhomboids: "Rhomboids",
  soleus: "Calf (soleus)",
  "transverse-abdominis": "Deep abs",
  "triceps-brachii": "Triceps",
} as const;

type Muscle = keyof typeof muscleLabels;

const focusByGroup: Readonly<Record<string, readonly Muscle[] | undefined>> = {
  Lats: ["latissimus-dorsi"],
  "Mid-back": ["rhomboids", "latissimus-dorsi"],
  Triceps: ["triceps-brachii"],
  Abs: ["rectus-abdominis"],
  Chest: ["pectoralis-major"],
  "Upper chest": ["pectoralis-major"],
  Biceps: ["biceps-brachii"],
  "Quads and glutes": ["quadriceps", "gluteus-maximus"],
  "Hamstrings and glutes": ["hamstrings", "gluteus-maximus"],
  Quads: ["quadriceps"],
  Hamstrings: ["hamstrings"],
  Shoulders: ["anterior-deltoid", "lateral-deltoid"],
  "Side delts": ["lateral-deltoid"],
  "Biceps and forearms": ["biceps-brachii", "brachioradialis"],
  Calves: ["gastrocnemius"],
  "Rear delts and upper back": ["posterior-deltoid", "rhomboids"],
  Core: ["rectus-abdominis", "transverse-abdominis"],
  "Hips and thoracic spine": ["hip-flexors", "hamstrings"],
};

const focusByExercise: Readonly<Record<string, readonly Muscle[] | undefined>> = {
  "close-grip-press": ["triceps-brachii", "pectoralis-major"],
  "seated-calf": ["soleus"],
  "diamond-push-up": ["triceps-brachii", "pectoralis-major"],
  "parallel-dip": ["triceps-brachii", "pectoralis-major"],
  "chin-up": ["latissimus-dorsi", "biceps-brachii"],
  "hip-flexor-stretch": ["hip-flexors"],
  walking: ["quadriceps", "gluteus-maximus"],
  "outdoor-walk": ["quadriceps", "gluteus-maximus"],
  cycling: ["quadriceps"],
};

export function workoutMuscles(exerciseId: string, group: string) {
  return focusByExercise[exerciseId] ?? focusByGroup[group] ?? [];
}

export function getWorkoutMuscleFocus(exerciseId: string, group: string) {
  return workoutMuscles(exerciseId, group).map((muscle) => ({
    label: muscleLabels[muscle],
    image: `/workout-images/muscles/${muscle}.webp`,
  }));
}
