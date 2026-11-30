import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { User } from '../models/auth.model';
import {
  AssignTemplateRequest,
  AthleteWorkoutCreate,
  ExerciseCreate,
  RoutineTemplate,
  RoutineTemplateCreate,
} from '../models/coach.model';
import { AthleteWorkout, Exercise, SetLog } from '../models/workout.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CoachService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  // --- Athletes ---
  getAthletes(): Observable<User[]> {
    return this.http.get<User[]>(`${this.apiUrl}/auth/athletes`);
  }

  // --- Exercises ---
  getExercises(): Observable<Exercise[]> {
    return this.http.get<Exercise[]>(`${this.apiUrl}/exercises/`);
  }

  createExercise(payload: ExerciseCreate): Observable<Exercise> {
    return this.http.post<Exercise>(`${this.apiUrl}/exercises/`, payload);
  }

  deleteExercise(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/exercises/${id}`);
  }

  // --- Routine Templates ---
  getRoutines(): Observable<RoutineTemplate[]> {
    return this.http.get<RoutineTemplate[]>(`${this.apiUrl}/routines/`);
  }

  createRoutine(payload: RoutineTemplateCreate): Observable<RoutineTemplate> {
    return this.http.post<RoutineTemplate>(`${this.apiUrl}/routines/`, payload);
  }

  deleteRoutine(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/routines/${id}`);
  }

  // --- Assign Workouts ---
  assignTemplate(payload: AssignTemplateRequest): Observable<AthleteWorkout> {
    return this.http.post<AthleteWorkout>(
      `${this.apiUrl}/workouts/assign-template`,
      payload
    );
  }

  createCustomWorkout(payload: AthleteWorkoutCreate): Observable<AthleteWorkout> {
    return this.http.post<AthleteWorkout>(`${this.apiUrl}/workouts/`, payload);
  }

  // --- Workout History & Review ---
  getWorkouts(athleteId?: string): Observable<AthleteWorkout[]> {
    let params = new HttpParams();
    if (athleteId) {
      params = params.set('athlete_id', athleteId);
    }
    return this.http.get<AthleteWorkout[]>(`${this.apiUrl}/workouts/`, { params });
  }

  getWorkoutSetLogs(workoutId: string): Observable<SetLog[]> {
    return this.http.get<SetLog[]>(`${this.apiUrl}/set-logs/workout/${workoutId}`);
  }
}