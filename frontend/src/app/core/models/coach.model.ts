import { Exercise } from './workout.model';

export interface ExerciseCreate {
  name: string;
  muscle_group: string;
  equipment?: string | null;
  instructions?: string | null;
}

export interface RoutineTemplateExerciseCreate {
  exercise_id: string;
  order_index: number;
  target_sets: number;
  target_reps: string;
  target_rest_seconds?: number | null;
  notes?: string | null;
}

export interface RoutineTemplateExercise extends RoutineTemplateExerciseCreate {
  id: string;
  exercise: Exercise;
}

export interface RoutineTemplateCreate {
  name: string;
  description?: string | null;
  exercises: RoutineTemplateExerciseCreate[];
}

export interface RoutineTemplate {
  id: string;
  gym_id: string;
  coach_id: string;
  name: string;
  description: string | null;
  created_at: string;
  exercises: RoutineTemplateExercise[];
}

export interface AssignTemplateRequest {
  athlete_id: string;
  routine_template_id: string;
  scheduled_date: string;
  name?: string | null;
}

export interface AthleteWorkoutExerciseCreate {
  exercise_id: string;
  order_index: number;
  target_sets: number;
  target_reps: string;
  target_rest_seconds?: number | null;
  coach_notes?: string | null;
}

export interface AthleteWorkoutCreate {
  athlete_id: string;
  name: string;
  scheduled_date: string;
  exercises: AthleteWorkoutExerciseCreate[];
}