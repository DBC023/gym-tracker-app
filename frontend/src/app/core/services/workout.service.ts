import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AthleteWorkout,
  AthleteWorkoutExercise,
  SetLog,
  SetLogCreate,
  WorkoutStatus,
} from '../models/workout.model';

@Injectable({ providedIn: 'root' })
export class WorkoutService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://127.0.0.1:8000';

  getMyWorkouts(): Observable<AthleteWorkout[]> {
    return this.http.get<AthleteWorkout[]>(`${this.apiUrl}/workouts/`);
  }

  getWorkoutSetLogs(workoutId: string): Observable<SetLog[]> {
    return this.http.get<SetLog[]>(`${this.apiUrl}/set-logs/workout/${workoutId}`);
  }

  logSet(payload: SetLogCreate): Observable<SetLog> {
    return this.http.post<SetLog>(`${this.apiUrl}/set-logs/`, payload);
  }

  updateAthleteNotes(
    workoutExerciseId: string,
    athleteNotes: string | null
  ): Observable<AthleteWorkoutExercise> {
    return this.http.patch<AthleteWorkoutExercise>(
      `${this.apiUrl}/workouts/exercises/${workoutExerciseId}/notes`,
      { athlete_notes: athleteNotes }
    );
  }

  updateWorkoutStatus(
    workoutId: string,
    status: WorkoutStatus
  ): Observable<AthleteWorkout> {
    return this.http.patch<AthleteWorkout>(
      `${this.apiUrl}/workouts/${workoutId}/status`,
      { status }
    );
  }
}