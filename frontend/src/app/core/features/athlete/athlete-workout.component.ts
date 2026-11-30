import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  AthleteWorkout,
  AthleteWorkoutExercise,
  SetLog,
} from '../../../core/models/workout.model';
import { WorkoutService } from '../../../core/services/workout.service';

interface SetRow {
  set_number: number;
  weight_kg: number | null;
  reps_completed: number | null;
  rpe: number;
  loggedId: string | null;
  saving: boolean;
}

interface ExerciseCardState {
  item: AthleteWorkoutExercise;
  sets: SetRow[];
  showNotes: boolean;
  notesDraft: string;
  savingNotes: boolean;
}

@Component({
  selector: 'app-athlete-workout',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="page-container">
      @if (loading()) {
        <div class="center-state">
          <mat-spinner diameter="40" />
        </div>
      } @else if (!activeWorkout()) {
        <mat-card class="empty-card">
          <mat-icon class="empty-icon">fitness_center</mat-icon>
          <h2>No Workouts Assigned</h2>
          <p>Your coach hasn't assigned a workout yet.</p>
        </mat-card>
      } @else {
        <!-- Workout Header -->
        <header class="workout-header">
          <div>
            <h1 class="workout-title">{{ activeWorkout()!.name }}</h1>
            <span class="workout-meta">
              {{ activeWorkout()!.scheduled_date }} •
              <strong class="status-badge" [class.completed]="activeWorkout()!.status === 'completed'">
                {{ activeWorkout()!.status }}
              </strong>
            </span>
          </div>
        </header>

        <!-- Exercise Cards -->
        @for (card of exerciseCards(); track card.item.id) {
          <mat-card class="exercise-card">
            <div class="card-top">
              <div>
                <h2 class="exercise-name">{{ card.item.exercise.name }}</h2>
                <p class="exercise-target">
                  Target: <strong>{{ card.item.target_sets }} × {{ card.item.target_reps }}</strong>
                  @if (card.item.target_rest_seconds) {
                    <span> • Rest {{ card.item.target_rest_seconds }}s</span>
                  }
                </p>
                @if (card.item.coach_notes) {
                  <p class="coach-note">Coach: {{ card.item.coach_notes }}</p>
                }
              </div>

              <button
                mat-icon-button
                (click)="card.showNotes = !card.showNotes"
                [class.has-note]="!!card.notesDraft"
                aria-label="Toggle observations"
              >
                <mat-icon>{{ card.showNotes ? 'expand_less' : 'edit_note' }}</mat-icon>
              </button>
            </div>

            <!-- Collapsible Optional Observations -->
            @if (card.showNotes) {
              <div class="notes-box">
                <textarea
                  [(ngModel)]="card.notesDraft"
                  rows="2"
                  placeholder="Optional observation (e.g., knee felt tight, bar speed was fast)..."
                ></textarea>
                <button
                  mat-stroked-button
                  color="primary"
                  (click)="saveNotes(card)"
                  [disabled]="card.savingNotes"
                >
                  {{ card.savingNotes ? 'Saving...' : 'Save Note' }}
                </button>
              </div>
            }

            <!-- Sets Table -->
            <div class="sets-header">
              <span>SET</span>
              <span>KG</span>
              <span>REPS</span>
              <span>RPE</span>
              <span>DONE</span>
            </div>

            @for (row of card.sets; track row.set_number) {
              <div class="set-row" [class.logged]="!!row.loggedId">
                <span class="set-num">{{ row.set_number }}</span>

                <input
                  type="number"
                  inputmode="decimal"
                  class="num-input"
                  placeholder="0"
                  [(ngModel)]="row.weight_kg"
                  [disabled]="!!row.loggedId"
                />

                <input
                  type="number"
                  inputmode="numeric"
                  class="num-input"
                  placeholder="0"
                  [(ngModel)]="row.reps_completed"
                  [disabled]="!!row.loggedId"
                />

                <!-- Color-Coded Fatigue / RPE Selector -->
                <div class="rpe-pills">
                  @for (level of rpeLevels; track level) {
                    <button
                      type="button"
                      class="rpe-pill"
                      [attr.data-rpe]="level"
                      [class.active]="row.rpe === level"
                      [disabled]="!!row.loggedId"
                      (click)="row.rpe = level"
                    >
                      {{ level }}
                    </button>
                  }
                </div>

                <!-- One-Tap Check Button -->
                <button
                  mat-mini-fab
                  class="check-btn"
                  [class.done]="!!row.loggedId"
                  [disabled]="!!row.loggedId || row.saving"
                  (click)="logSet(card, row)"
                  aria-label="Log set"
                >
                  <mat-icon>{{ row.loggedId ? 'check' : 'done' }}</mat-icon>
                </button>
              </div>
            }

            <button mat-button class="add-set-btn" (click)="addSetRow(card)">
              <mat-icon>add</mat-icon> Add Set
            </button>
          </mat-card>
        }

        <!-- Finish Workout Button -->
        <div class="footer-actions">
          <button
            mat-flat-button
            color="primary"
            class="finish-btn"
            [disabled]="activeWorkout()!.status === 'completed' || finishing()"
            (click)="completeWorkout()"
          >
            {{ activeWorkout()!.status === 'completed' ? 'Workout Completed ✓' : 'Finish Workout' }}
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 640px;
      margin: 0 auto;
      padding: 16px 12px 48px;
    }
    .center-state {
      display: flex;
      justify-content: center;
      padding: 64px 0;
    }
    .empty-card {
      text-align: center;
      padding: 40px 16px;
      background-color: var(--bg-card);
      border: 1px solid var(--border-subtle);
    }
    .empty-icon { font-size: 48px; width: 48px; height: 48px; color: var(--text-secondary); }

    .workout-header { margin-bottom: 16px; }
    .workout-title { margin: 0 0 4px; font-size: 24px; font-weight: 700; }
    .workout-meta { color: var(--text-secondary); font-size: 14px; }
    .status-badge { text-transform: uppercase; font-size: 12px; color: var(--accent-primary); }
    .status-badge.completed { color: #22c55e; }

    .exercise-card {
      background-color: var(--bg-card);
      border: 1px solid var(--border-subtle);
      padding: 16px;
      margin-bottom: 16px;
      border-radius: 12px;
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .exercise-name { margin: 0; font-size: 18px; font-weight: 600; }
    .exercise-target { margin: 4px 0 0; font-size: 13px; color: var(--text-secondary); }
    .coach-note { margin: 6px 0 0; font-size: 13px; color: var(--accent-primary); font-style: italic; }
    .has-note { color: var(--accent-primary); }

    .notes-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
      padding: 10px;
      border-radius: 8px;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
    }
    .notes-box textarea {
      width: 100%;
      box-sizing: border-box;
      background: transparent;
      border: none;
      color: var(--text-primary);
      font-family: inherit;
      font-size: 14px;
      resize: vertical;
      outline: none;
    }

    .sets-header, .set-row {
      display: grid;
      grid-template-columns: 32px 64px 56px 1fr 44px;
      gap: 8px;
      align-items: center;
    }
    .sets-header {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-secondary);
      padding: 0 4px 6px;
      text-align: center;
    }
    .set-row {
      padding: 6px 4px;
      border-radius: 8px;
      margin-bottom: 6px;
      transition: background-color 0.2s;
    }
    .set-row.logged {
      background-color: rgba(34, 197, 94, 0.12);
    }
    .set-num { text-align: center; font-weight: 600; color: var(--text-secondary); }

    .num-input {
      width: 100%;
      height: 40px;
      box-sizing: border-box;
      text-align: center;
      font-size: 16px;
      font-weight: 600;
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
      background-color: var(--bg-app);
      color: var(--text-primary);
    }
    .num-input:disabled { opacity: 0.7; }

    .rpe-pills {
      display: flex;
      justify-content: center;
      gap: 3px;
    }
    .rpe-pill {
      width: 28px;
      height: 32px;
      border-radius: 6px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-app);
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      padding: 0;
    }
    .rpe-pill.active[data-rpe="6"]  { background: #22c55e; color: #052e16; border-color: #22c55e; }
    .rpe-pill.active[data-rpe="7"]  { background: #84cc16; color: #1a2e05; border-color: #84cc16; }
    .rpe-pill.active[data-rpe="8"]  { background: #f59e0b; color: #451a03; border-color: #f59e0b; }
    .rpe-pill.active[data-rpe="9"]  { background: #f97316; color: #431407; border-color: #f97316; }
    .rpe-pill.active[data-rpe="10"] { background: #ef4444; color: #ffffff; border-color: #ef4444; }
    .rpe-pill:disabled { cursor: default; opacity: 0.85; }

    .check-btn {
      box-shadow: none !important;
      background-color: var(--border-subtle) !important;
      color: var(--text-primary) !important;
    }
    .check-btn.done {
      background-color: #22c55e !important;
      color: #052e16 !important;
    }

    .add-set-btn { width: 100%; margin-top: 4px; color: var(--text-secondary); }
    .footer-actions { margin-top: 24px; }
    .finish-btn { width: 100%; height: 52px; font-size: 16px; font-weight: 600; }
  `],
})
export class AthleteWorkoutComponent implements OnInit {
  private readonly workoutService = inject(WorkoutService);
  private readonly snackBar = inject(MatSnackBar);

  readonly rpeLevels = [6, 7, 8, 9, 10];

  loading = signal(true);
  finishing = signal(false);
  activeWorkout = signal<AthleteWorkout | null>(null);
  exerciseCards = signal<ExerciseCardState[]>([]);

  ngOnInit(): void {
    this.loadWorkouts();
  }

  private loadWorkouts(): void {
    this.workoutService.getMyWorkouts().subscribe({
      next: (workouts) => {
        if (!workouts.length) {
          this.loading.set(false);
          return;
        }
        // Pick the most recent non-completed workout, or fall back to the latest one
        const workout =
          workouts.find((w) => w.status !== 'completed') ?? workouts[0];
        this.activeWorkout.set(workout);

        this.workoutService.getWorkoutSetLogs(workout.id).subscribe({
          next: (logs) => {
            this.buildExerciseCards(workout, logs);
            this.loading.set(false);
          },
          error: () => {
            this.buildExerciseCards(workout, []);
            this.loading.set(false);
          },
        });
      },
      error: () => {
        this.loading.set(false);
        this.snackBar.open('Failed to load workouts', 'Close', { duration: 3000 });
      },
    });
  }

  private buildExerciseCards(workout: AthleteWorkout, logs: SetLog[]): void {
    const sorted = [...workout.exercises].sort(
      (a, b) => a.order_index - b.order_index
    );

    const cards: ExerciseCardState[] = sorted.map((item) => {
      const existingLogs = logs
        .filter((l) => l.athlete_workout_exercise_id === item.id)
        .sort((a, b) => a.set_number - b.set_number);

      const totalRows = Math.max(item.target_sets, existingLogs.length);
      const sets: SetRow[] = [];

      for (let i = 1; i <= totalRows; i++) {
        const match = existingLogs.find((l) => l.set_number === i);
        sets.push({
          set_number: i,
          weight_kg: match ? Number(match.weight_kg) : null,
          reps_completed: match ? match.reps_completed : null,
          rpe: match?.rpe ? Math.round(Number(match.rpe)) : 8,
          loggedId: match ? match.id : null,
          saving: false,
        });
      }

      return {
        item,
        sets,
        showNotes: false,
        notesDraft: item.athlete_notes ?? '',
        savingNotes: false,
      };
    });

    this.exerciseCards.set(cards);
  }

  logSet(card: ExerciseCardState, row: SetRow): void {
    if (row.weight_kg === null || row.reps_completed === null || row.reps_completed < 1) {
      this.snackBar.open('Enter weight and reps before checking off', 'OK', { duration: 2500 });
      return;
    }

    row.saving = true;
    this.workoutService
      .logSet({
        athlete_workout_exercise_id: card.item.id,
        set_number: row.set_number,
        weight_kg: row.weight_kg,
        reps_completed: row.reps_completed,
        rpe: row.rpe,
      })
      .subscribe({
        next: (saved) => {
          row.loggedId = saved.id;
          row.saving = false;

          // Pre-fill the next unlogged set with the same weight & reps for faster logging
          const nextRow = card.sets.find((s) => s.set_number === row.set_number + 1);
          if (nextRow && !nextRow.loggedId) {
            if (nextRow.weight_kg === null) nextRow.weight_kg = row.weight_kg;
            if (nextRow.reps_completed === null) nextRow.reps_completed = row.reps_completed;
          }

          this.exerciseCards.update((cards) => [...cards]);
          this.snackBar.open(`Set ${row.set_number} logged`, '', { duration: 1500 });
        },
        error: () => {
          row.saving = false;
          this.snackBar.open('Could not save set', 'Close', { duration: 3000 });
        },
      });
  }

  addSetRow(card: ExerciseCardState): void {
    const prev = card.sets[card.sets.length - 1];
    card.sets.push({
      set_number: card.sets.length + 1,
      weight_kg: prev?.weight_kg ?? null,
      reps_completed: prev?.reps_completed ?? null,
      rpe: prev?.rpe ?? 8,
      loggedId: null,
      saving: false,
    });
    this.exerciseCards.update((cards) => [...cards]);
  }

  saveNotes(card: ExerciseCardState): void {
    card.savingNotes = true;
    const text = card.notesDraft.trim() || null;
    this.workoutService.updateAthleteNotes(card.item.id, text).subscribe({
      next: () => {
        card.savingNotes = false;
        card.showNotes = false;
        this.exerciseCards.update((cards) => [...cards]);
        this.snackBar.open('Observation saved', '', { duration: 1500 });
      },
      error: () => {
        card.savingNotes = false;
        this.snackBar.open('Could not save note', 'Close', { duration: 3000 });
      },
    });
  }

  completeWorkout(): void {
    const workout = this.activeWorkout();
    if (!workout) return;

    this.finishing.set(true);
    this.workoutService.updateWorkoutStatus(workout.id, 'completed').subscribe({
      next: (updated) => {
        this.activeWorkout.set(updated);
        this.finishing.set(false);
        this.snackBar.open('Workout completed!', 'Nice', { duration: 3000 });
      },
      error: () => {
        this.finishing.set(false);
        this.snackBar.open('Could not update workout status', 'Close', { duration: 3000 });
      },
    });
  }
}