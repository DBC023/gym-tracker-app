import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { User } from '../../../core/models/auth.model';
import {
  AthleteWorkoutExerciseCreate,
  RoutineTemplate,
  RoutineTemplateExerciseCreate,
} from '../../../core/models/coach.model';
import { AthleteWorkout, Exercise, SetLog } from '../../../core/models/workout.model';
import { CoachService } from '../../../core/services/coach.service';
import { AddAthleteDialogComponent } from './add-athlete-dialog.component';

@Component({
  selector: 'app-coach-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    MatTabsModule,
    MatCardModule,
    MatDialogModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="dashboard-container">
      <div class="dashboard-header">
        <h1 class="page-title">Coach Dashboard</h1>
        <button mat-flat-button color="primary" (click)="openAddAthleteDialog()">
          <mat-icon>person_add</mat-icon> Add Athlete
        </button>
      </div>

      <mat-tab-group animationDuration="150ms">
        <!-- TAB 1: EXERCISE LIBRARY -->
        <mat-tab label="Exercise Library">
          <div class="tab-grid">
            <mat-card class="panel-card">
              <h2>New Exercise</h2>
              <form (ngSubmit)="createExercise()" class="form-stack">
                <mat-form-field appearance="outline">
                  <mat-label>Exercise Name</mat-label>
                  <input
                    matInput
                    [(ngModel)]="newExercise.name"
                    name="exName"
                    required
                    placeholder="e.g., Romanian Deadlift"
                  />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Muscle Group</mat-label>
                  <mat-select [(ngModel)]="newExercise.muscle_group" name="exMuscle" required>
                    @for (group of muscleGroups; track group) {
                      <mat-option [value]="group">{{ group }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Equipment (optional)</mat-label>
                  <input
                    matInput
                    [(ngModel)]="newExercise.equipment"
                    name="exEquip"
                    placeholder="Barbell, Dumbbells, Cable..."
                  />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Instructions (optional)</mat-label>
                  <textarea
                    matInput
                    rows="2"
                    [(ngModel)]="newExercise.instructions"
                    name="exInst"
                  ></textarea>
                </mat-form-field>

                <button mat-flat-button color="primary" type="submit" [disabled]="savingExercise()">
                  {{ savingExercise() ? 'Creating...' : 'Create Exercise' }}
                </button>
              </form>
            </mat-card>

            <mat-card class="panel-card">
              <h2>Gym Catalog ({{ exercises().length }})</h2>
              <div class="list-stack">
                @for (ex of exercises(); track ex.id) {
                  <div class="list-item">
                    <div>
                      <strong>{{ ex.name }}</strong>
                      <div class="item-meta">
                        {{ ex.muscle_group }}
                        @if (ex.equipment) { • {{ ex.equipment }} }
                      </div>
                    </div>
                    <button
                      mat-icon-button
                      color="warn"
                      (click)="deleteExercise(ex.id)"
                      aria-label="Delete exercise"
                    >
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  </div>
                } @empty {
                  <p class="muted">No exercises yet.</p>
                }
              </div>
            </mat-card>
          </div>
        </mat-tab>

        <!-- TAB 2: ROUTINE TEMPLATES -->
        <mat-tab label="Routine Templates">
          <div class="tab-grid">
            <mat-card class="panel-card">
              <h2>Build Routine Template</h2>
              <div class="form-stack">
                <mat-form-field appearance="outline">
                  <mat-label>Routine Name</mat-label>
                  <input
                    matInput
                    [(ngModel)]="routineName"
                    placeholder="e.g., Upper Body Hypertrophy"
                  />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Description (optional)</mat-label>
                  <input matInput [(ngModel)]="routineDesc" />
                </mat-form-field>

                <div class="draft-header">
                  <span>Exercises in Routine</span>
                  <button mat-stroked-button type="button" (click)="addDraftExercise()">
                    <mat-icon>add</mat-icon> Add Exercise
                  </button>
                </div>

                @for (row of routineDraftExercises; track $index) {
                  <div class="draft-row">
                    <mat-form-field appearance="outline" class="ex-select">
                      <mat-label>Exercise</mat-label>
                      <mat-select [(ngModel)]="row.exercise_id">
                        @for (ex of exercises(); track ex.id) {
                          <mat-option [value]="ex.id">{{ ex.name }}</mat-option>
                        }
                      </mat-select>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="small-field">
                      <mat-label>Sets</mat-label>
                      <input matInput type="number" [(ngModel)]="row.target_sets" min="1" />
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="small-field">
                      <mat-label>Reps</mat-label>
                      <input matInput [(ngModel)]="row.target_reps" placeholder="8-12" />
                    </mat-form-field>

                    <button
                      mat-icon-button
                      color="warn"
                      type="button"
                      (click)="removeDraftExercise($index)"
                    >
                      <mat-icon>close</mat-icon>
                    </button>
                  </div>
                }

                <button
                  mat-flat-button
                  color="primary"
                  (click)="createRoutine()"
                  [disabled]="savingRoutine()"
                >
                  {{ savingRoutine() ? 'Saving...' : 'Save Routine Template' }}
                </button>
              </div>
            </mat-card>

            <mat-card class="panel-card">
              <h2>Saved Templates ({{ routines().length }})</h2>
              <div class="list-stack">
                @for (r of routines(); track r.id) {
                  <div class="list-item">
                    <div>
                      <strong>{{ r.name }}</strong>
                      <div class="item-meta">{{ r.exercises.length }} exercises</div>
                    </div>
                    <button
                      mat-icon-button
                      color="warn"
                      (click)="deleteRoutine(r.id)"
                      aria-label="Delete routine"
                    >
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  </div>
                } @empty {
                  <p class="muted">No routine templates yet.</p>
                }
              </div>
            </mat-card>
          </div>
        </mat-tab>

        <!-- TAB 3: ASSIGN & PERSONALIZE WORKOUT -->
        <mat-tab label="Assign Workout">
          <div class="assign-wrapper">
            <mat-card class="panel-card">
              <h2>Assign & Personalize Workout</h2>
              <p class="muted">
                Pick a template to pre-fill exercises, then customize sets, reps, or notes for this
                athlete. The original template stays unchanged.
              </p>

              <div class="form-stack">
                <mat-form-field appearance="outline">
                  <mat-label>Select Athlete</mat-label>
                  <mat-select [(ngModel)]="assignForm.athlete_id" required>
                    @for (a of athletes(); track a.id) {
                      <mat-option [value]="a.id">{{ a.full_name }} ({{ a.email }})</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Load from Routine Template (optional)</mat-label>
                  <mat-select
                    [(ngModel)]="assignForm.routine_template_id"
                    (selectionChange)="onTemplateSelected($event.value)"
                  >
                    @for (r of routines(); track r.id) {
                      <mat-option [value]="r.id">
                        {{ r.name }} ({{ r.exercises.length }} exercises)
                      </mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <div class="draft-row">
                  <mat-form-field appearance="outline" class="ex-select">
                    <mat-label>Workout Name</mat-label>
                    <input
                      matInput
                      [(ngModel)]="assignForm.name"
                      placeholder="e.g., Full Body A (Knee-Friendly)"
                      required
                    />
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="small-field">
                    <mat-label>Scheduled Date</mat-label>
                    <input matInput type="date" [(ngModel)]="assignForm.scheduled_date" required />
                  </mat-form-field>
                </div>

                <div class="draft-header">
                  <span>Personalized Exercises ({{ assignExercises.length }})</span>
                  <button mat-stroked-button type="button" (click)="addAssignExercise()">
                    <mat-icon>add</mat-icon> Add Exercise
                  </button>
                </div>

                @for (row of assignExercises; track $index) {
                  <div class="assign-ex-card">
                    <div class="draft-row">
                      <mat-form-field appearance="outline" class="ex-select">
                        <mat-label>Exercise</mat-label>
                        <mat-select [(ngModel)]="row.exercise_id">
                          @for (ex of exercises(); track ex.id) {
                            <mat-option [value]="ex.id">{{ ex.name }}</mat-option>
                          }
                        </mat-select>
                      </mat-form-field>

                      <mat-form-field appearance="outline" class="small-field">
                        <mat-label>Sets</mat-label>
                        <input matInput type="number" [(ngModel)]="row.target_sets" min="1" />
                      </mat-form-field>

                      <mat-form-field appearance="outline" class="small-field">
                        <mat-label>Reps</mat-label>
                        <input matInput [(ngModel)]="row.target_reps" placeholder="8-12" />
                      </mat-form-field>

                      <button
                        mat-icon-button
                        color="warn"
                        type="button"
                        (click)="removeAssignExercise($index)"
                      >
                        <mat-icon>close</mat-icon>
                      </button>
                    </div>

                    <mat-form-field appearance="outline" class="full-width-field">
                      <mat-label>Coach Note for Athlete (optional)</mat-label>
                      <input
                        matInput
                        [(ngModel)]="row.coach_notes"
                        placeholder="e.g., Reduce depth if knee feels tight"
                      />
                    </mat-form-field>
                  </div>
                }

                <button
                  mat-flat-button
                  color="primary"
                  (click)="assignWorkout()"
                  [disabled]="assigning()"
                >
                  {{ assigning() ? 'Assigning...' : 'Assign Personalized Workout' }}
                </button>
              </div>
            </mat-card>
          </div>
        </mat-tab>

        <!-- TAB 4: WORKOUT HISTORY & REVIEW -->
        <mat-tab label="Workout History">
          <div class="history-container">
            <div class="history-filters">
              <mat-form-field appearance="outline" class="filter-field">
                <mat-label>Filter by Athlete</mat-label>
                <mat-select
                  [(ngModel)]="historyAthleteFilter"
                  (selectionChange)="loadWorkoutHistory()"
                >
                  <mat-option value="">All Athletes</mat-option>
                  @for (a of athletes(); track a.id) {
                    <mat-option [value]="a.id">{{ a.full_name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>

              <button mat-stroked-button (click)="loadWorkoutHistory()">
                <mat-icon>refresh</mat-icon> Refresh
              </button>
            </div>

            <mat-accordion multi>
              @for (w of workoutHistory(); track w.id) {
                <mat-expansion-panel class="history-panel" (opened)="loadLogsForWorkout(w.id)">
                  <mat-expansion-panel-header>
                    <mat-panel-title class="panel-title">
                      <strong>{{ w.name }}</strong>
                      <span class="athlete-chip">{{ getAthleteName(w.athlete_id) }}</span>
                    </mat-panel-title>
                    <mat-panel-description class="panel-desc">
                      <span>{{ w.scheduled_date }}</span>
                      <span class="status-pill" [attr.data-status]="w.status">
                        {{ w.status }}
                      </span>
                    </mat-panel-description>
                  </mat-expansion-panel-header>

                  @for (ex of w.exercises; track ex.id) {
                    <div class="review-exercise">
                      <div class="review-ex-header">
                        <strong>{{ ex.exercise.name }}</strong>
                        <span class="item-meta">
                          Target: {{ ex.target_sets }} × {{ ex.target_reps }}
                        </span>
                      </div>

                      @if (ex.athlete_notes) {
                        <div class="athlete-obs">
                          <mat-icon class="obs-icon">comment</mat-icon>
                          <span><strong>Athlete note:</strong> {{ ex.athlete_notes }}</span>
                        </div>
                      }

                      <div class="logged-sets-list">
                        @for (log of getLogsForExercise(w.id, ex.id); track log.id) {
                          <div class="logged-set-chip">
                            <span class="set-tag">S{{ log.set_number }}</span>
                            <strong>{{ log.weight_kg }} kg × {{ log.reps_completed }}</strong>
                            @if (log.rpe) {
                              <span class="rpe-tag" [attr.data-rpe]="Math.round(log.rpe)">
                                RPE {{ log.rpe }}
                              </span>
                            }
                          </div>
                        } @empty {
                          <span class="muted">No sets logged yet.</span>
                        }
                      </div>
                    </div>
                  }
                </mat-expansion-panel>
              } @empty {
                <p class="muted">No workouts found for this filter.</p>
              }
            </mat-accordion>
          </div>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styles: [`
    .dashboard-container {
      max-width: 1100px;
      margin: 0 auto;
      padding: 20px 16px 48px;
    }
    .dashboard-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      gap: 12px;
    }
    .page-title { margin: 0; font-size: 26px; font-weight: 700; }

    .tab-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
      gap: 20px;
      margin-top: 20px;
    }
    .assign-wrapper {
      max-width: 720px;
      margin-top: 20px;
    }
    .panel-card {
      background-color: var(--bg-card);
      border: 1px solid var(--border-subtle);
      padding: 20px;
      border-radius: 12px;
    }
    .panel-card h2 { margin: 0 0 16px; font-size: 18px; font-weight: 600; }

    .form-stack { display: flex; flex-direction: column; gap: 8px; }
    .list-stack { display: flex; flex-direction: column; gap: 10px; }
    .list-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      border-radius: 8px;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
    }
    .item-meta { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
    .muted { color: var(--text-secondary); font-size: 14px; }

    .draft-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 8px 0;
      font-weight: 500;
    }
    .draft-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .ex-select { flex: 2; }
    .small-field { flex: 1; min-width: 70px; }

    .assign-ex-card {
      padding: 12px 12px 0;
      border-radius: 8px;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      margin-bottom: 8px;
    }
    .full-width-field { width: 100%; }

    /* Tab 4: Workout History */
    .history-container { margin-top: 20px; }
    .history-filters {
      display: flex;
      gap: 12px;
      align-items: center;
      margin-bottom: 16px;
    }
    .filter-field { min-width: 260px; margin-bottom: -20px; }
    .history-panel {
      background-color: var(--bg-card) !important;
      color: var(--text-primary) !important;
      border: 1px solid var(--border-subtle);
      margin-bottom: 10px;
    }
    .panel-title { display: flex; align-items: center; gap: 10px; }
    .athlete-chip {
      font-size: 12px;
      padding: 2px 8px;
      border-radius: 12px;
      background-color: var(--bg-app);
      color: var(--text-secondary);
    }
    .panel-desc {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 12px;
    }
    .status-pill {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 3px 8px;
      border-radius: 6px;
      background-color: var(--border-subtle);
    }
    .status-pill[data-status="completed"] { background-color: #22c55e; color: #052e16; }
    .status-pill[data-status="in_progress"] { background-color: #f59e0b; color: #451a03; }

    .review-exercise {
      padding: 12px;
      border-radius: 8px;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      margin-bottom: 10px;
    }
    .review-ex-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
    }
    .athlete-obs {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--accent-primary);
      margin-bottom: 8px;
    }
    .obs-icon { font-size: 16px; width: 16px; height: 16px; }
    .logged-sets-list { display: flex; flex-wrap: wrap; gap: 8px; }
    .logged-set-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 6px;
      background-color: var(--bg-card);
      border: 1px solid var(--border-subtle);
      font-size: 13px;
    }
    .set-tag { color: var(--text-secondary); font-weight: 600; }
    .rpe-tag {
      font-size: 11px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 4px;
      background-color: var(--border-subtle);
    }
    .rpe-tag[data-rpe="9"], .rpe-tag[data-rpe="10"] { background-color: #ef4444; color: #fff; }
    .rpe-tag[data-rpe="8"] { background-color: #f59e0b; color: #451a03; }
    .rpe-tag[data-rpe="6"], .rpe-tag[data-rpe="7"] { background-color: #22c55e; color: #052e16; }
  `],
})
export class CoachDashboardComponent implements OnInit {
  private readonly coachService = inject(CoachService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  protected readonly Math = Math;
  readonly muscleGroups = ['Legs', 'Chest', 'Back', 'Shoulders', 'Arms', 'Core', 'Full Body'];

  exercises = signal<Exercise[]>([]);
  routines = signal<RoutineTemplate[]>([]);
  athletes = signal<User[]>([]);

  savingExercise = signal(false);
  savingRoutine = signal(false);
  assigning = signal(false);

  newExercise = {
    name: '',
    muscle_group: 'Legs',
    equipment: '',
    instructions: '',
  };

  routineName = '';
  routineDesc = '';
  routineDraftExercises: RoutineTemplateExerciseCreate[] = [];

  assignForm = {
    athlete_id: '',
    routine_template_id: '',
    name: '',
    scheduled_date: new Date().toISOString().split('T')[0],
  };
  assignExercises: AthleteWorkoutExerciseCreate[] = [];

  // Tab 4: Workout History
  workoutHistory = signal<AthleteWorkout[]>([]);
  historyAthleteFilter = '';
  workoutLogsMap = signal<Record<string, SetLog[]>>({});

  ngOnInit(): void {
    this.loadExercises();
    this.loadRoutines();
    this.loadAthletes();
    this.loadWorkoutHistory();
  }

  openAddAthleteDialog(): void {
    const dialogRef = this.dialog.open(AddAthleteDialogComponent, {
      width: '400px',
    });

    dialogRef.afterClosed().subscribe((newAthlete: User | undefined) => {
      if (newAthlete) {
        this.athletes.update((list) =>
          [...list, newAthlete].sort((a, b) => a.full_name.localeCompare(b.full_name))
        );
        this.snackBar.open(`Athlete "${newAthlete.full_name}" added!`, 'OK', { duration: 3000 });
      }
    });
  }

  loadExercises(): void {
    this.coachService.getExercises().subscribe({
      next: (data) => this.exercises.set(data),
    });
  }

  loadRoutines(): void {
    this.coachService.getRoutines().subscribe({
      next: (data) => this.routines.set(data),
    });
  }

  loadAthletes(): void {
    this.coachService.getAthletes().subscribe({
      next: (data) => this.athletes.set(data),
    });
  }

  createExercise(): void {
    if (!this.newExercise.name.trim()) return;
    this.savingExercise.set(true);

    this.coachService
      .createExercise({
        name: this.newExercise.name.trim(),
        muscle_group: this.newExercise.muscle_group,
        equipment: this.newExercise.equipment.trim() || null,
        instructions: this.newExercise.instructions.trim() || null,
      })
      .subscribe({
        next: (created) => {
          this.exercises.update((list) => [...list, created]);
          this.newExercise = { name: '', muscle_group: 'Legs', equipment: '', instructions: '' };
          this.savingExercise.set(false);
          this.snackBar.open(`Created "${created.name}"`, '', { duration: 2000 });
        },
        error: (err) => {
          this.savingExercise.set(false);
          const msg = err?.error?.detail ?? 'Could not create exercise';
          this.snackBar.open(msg, 'Close', { duration: 3500 });
        },
      });
  }

  deleteExercise(id: string): void {
    this.coachService.deleteExercise(id).subscribe({
      next: () => {
        this.exercises.update((list) => list.filter((e) => e.id !== id));
        this.snackBar.open('Exercise deleted', '', { duration: 1500 });
      },
      error: (err) => {
        const msg = err?.error?.detail ?? 'Cannot delete exercise';
        this.snackBar.open(msg, 'Close', { duration: 3500 });
      },
    });
  }

  addDraftExercise(): void {
    this.routineDraftExercises.push({
      exercise_id: '',
      order_index: this.routineDraftExercises.length + 1,
      target_sets: 3,
      target_reps: '8-12',
      target_rest_seconds: 90,
    });
  }

  removeDraftExercise(index: number): void {
    this.routineDraftExercises.splice(index, 1);
  }

  createRoutine(): void {
    const validExercises = this.routineDraftExercises
      .filter((e) => e.exercise_id)
      .map((e, idx) => ({ ...e, order_index: idx + 1 }));

    if (!this.routineName.trim() || validExercises.length === 0) {
      this.snackBar.open('Enter a routine name and at least one exercise', 'OK', { duration: 2500 });
      return;
    }

    this.savingRoutine.set(true);
    this.coachService
      .createRoutine({
        name: this.routineName.trim(),
        description: this.routineDesc.trim() || null,
        exercises: validExercises,
      })
      .subscribe({
        next: (created) => {
          this.routines.update((list) => [created, ...list]);
          this.routineName = '';
          this.routineDesc = '';
          this.routineDraftExercises = [];
          this.savingRoutine.set(false);
          this.snackBar.open(`Saved routine "${created.name}"`, '', { duration: 2000 });
        },
        error: () => {
          this.savingRoutine.set(false);
          this.snackBar.open('Could not save routine', 'Close', { duration: 3000 });
        },
      });
  }

  deleteRoutine(id: string): void {
    this.coachService.deleteRoutine(id).subscribe({
      next: () => {
        this.routines.update((list) => list.filter((r) => r.id !== id));
        this.snackBar.open('Routine deleted', '', { duration: 1500 });
      },
    });
  }

  onTemplateSelected(templateId: string): void {
    const template = this.routines().find((r) => r.id === templateId);
    if (!template) return;

    this.assignForm.name = template.name;
    this.assignExercises = [...template.exercises]
      .sort((a, b) => a.order_index - b.order_index)
      .map((ex, idx) => ({
        exercise_id: ex.exercise_id,
        order_index: idx + 1,
        target_sets: ex.target_sets,
        target_reps: ex.target_reps,
        target_rest_seconds: ex.target_rest_seconds ?? 90,
        coach_notes: ex.notes ?? '',
      }));
  }

  addAssignExercise(): void {
    this.assignExercises.push({
      exercise_id: '',
      order_index: this.assignExercises.length + 1,
      target_sets: 3,
      target_reps: '8-12',
      target_rest_seconds: 90,
      coach_notes: '',
    });
  }

  removeAssignExercise(index: number): void {
    this.assignExercises.splice(index, 1);
  }

  assignWorkout(): void {
    const validExercises = this.assignExercises
      .filter((e) => e.exercise_id)
      .map((e, idx) => ({
        ...e,
        order_index: idx + 1,
        coach_notes: e.coach_notes?.trim() || null,
      }));

    if (!this.assignForm.athlete_id || !this.assignForm.name.trim() || validExercises.length === 0) {
      this.snackBar.open('Select an athlete, workout name, and at least one exercise', 'OK', {
        duration: 3000,
      });
      return;
    }

    this.assigning.set(true);
    this.coachService
      .createCustomWorkout({
        athlete_id: this.assignForm.athlete_id,
        name: this.assignForm.name.trim(),
        scheduled_date: this.assignForm.scheduled_date,
        exercises: validExercises,
      })
      .subscribe({
        next: () => {
          this.assigning.set(false);
          this.assignForm.routine_template_id = '';
          this.assignForm.name = '';
          this.assignExercises = [];
          this.loadWorkoutHistory();
          this.snackBar.open('Personalized workout assigned!', 'Done', { duration: 3000 });
        },
        error: (err) => {
          this.assigning.set(false);
          const msg = err?.error?.detail ?? 'Could not assign workout';
          this.snackBar.open(msg, 'Close', { duration: 3500 });
        },
      });
  }

  // --- Workout History Methods ---
  loadWorkoutHistory(): void {
    const athleteId = this.historyAthleteFilter || undefined;
    this.coachService.getWorkouts(athleteId).subscribe({
      next: (data) => this.workoutHistory.set(data),
    });
  }

  loadLogsForWorkout(workoutId: string): void {
    if (this.workoutLogsMap()[workoutId]) return;

    this.coachService.getWorkoutSetLogs(workoutId).subscribe({
      next: (logs) => {
        this.workoutLogsMap.update((map) => ({ ...map, [workoutId]: logs }));
      },
    });
  }

  getLogsForExercise(workoutId: string, workoutExerciseId: string): SetLog[] {
    const logs = this.workoutLogsMap()[workoutId] ?? [];
    return logs.filter((l) => l.athlete_workout_exercise_id === workoutExerciseId);
  }

  getAthleteName(athleteId: string): string {
    return this.athletes().find((a) => a.id === athleteId)?.full_name ?? 'Athlete';
  }
}