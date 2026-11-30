export type WorkoutStatus = 'pending' | 'in_progress' | 'completed' | 'skipped';

export interface Exercise {
  id: string;
  gym_id: string;
  name: string;
  muscle_group: string;
  equipment: string | null;
  instructions: string | null;
}

export interface AthleteWorkoutExercise {
  id: string;
  exercise_id: string;
  order_index: number;
  target_sets: number;
  target_reps: string;
  target_rest_seconds: number | null;
  coach_notes: string | null;
  athlete_notes: string | null;
  exercise: Exercise;
}

export interface AthleteWorkout {
  id: string;
  gym_id: string;
  athlete_id: string;
  coach_id: string;
  source_template_id: string | null;
  name: string;
  scheduled_date: string;
  status: WorkoutStatus;
  created_at: string;
  completed_at: string | null;
  exercises: AthleteWorkoutExercise[];
}

export interface SetLog {
  id: string;
  athlete_workout_exercise_id: string;
  athlete_id: string;
  exercise_id: string;
  set_number: number;
  weight_kg: number;
  reps_completed: number;
  rpe: number | null;
  performed_at: string;
}

export interface SetLogCreate {
  athlete_workout_exercise_id: string;
  set_number: number;
  weight_kg: number;
  reps_completed: number;
  rpe: number | null;
}