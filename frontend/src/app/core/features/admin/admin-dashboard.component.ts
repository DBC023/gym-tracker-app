import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Gym, User } from '../../models/auth.model';
import { AdminService } from '../../services/admin.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatToolbarModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatListModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
    <mat-toolbar color="primary" class="toolbar">
      <span>Gym Tracker — Admin Panel</span>
      <span class="spacer"></span>
      <button mat-button (click)="auth.logout()">
        <mat-icon>logout</mat-icon> Logout
      </button>
    </mat-toolbar>

    <div class="admin-grid">
      <!-- GYMS SECTION -->
      <mat-card>
        <mat-card-header>
          <mat-card-title>Gyms ({{ gyms().length }})</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <form [formGroup]="gymForm" (ngSubmit)="onCreateGym()" class="form-stack">
            <mat-form-field appearance="outline">
              <mat-label>Gym Name</mat-label>
              <input matInput formControlName="name" placeholder="e.g. 220 Fitness" />
            </mat-form-field>
            <button mat-flat-button color="primary" type="submit" [disabled]="gymForm.invalid || loadingGym()">
              {{ loadingGym() ? 'Creating...' : 'Create Gym' }}
            </button>
          </form>

          <mat-list>
            @for (gym of gyms(); track gym.id) {
              <mat-list-item>
                <mat-icon matListItemIcon>fitness_center</mat-icon>
                <span matListItemTitle>{{ gym.name }}</span>
                <span matListItemLine>{{ gym.id }}</span>
              </mat-list-item>
            } @empty {
              <p class="empty-text">No gyms created yet.</p>
            }
          </mat-list>
        </mat-card-content>
      </mat-card>

      <!-- COACHES SECTION -->
      <mat-card>
        <mat-card-header>
          <mat-card-title>Coaches ({{ coaches().length }})</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <form [formGroup]="coachForm" (ngSubmit)="onCreateCoach()" class="form-stack">
            <mat-form-field appearance="outline">
              <mat-label>Assign to Gym</mat-label>
              <mat-select formControlName="gym_id">
                @for (gym of gyms(); track gym.id) {
                  <mat-option [value]="gym.id">{{ gym.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Full Name</mat-label>
              <input matInput formControlName="full_name" placeholder="e.g. Damian" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" placeholder="coach@gym.com" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Password</mat-label>
              <input matInput type="password" formControlName="password" placeholder="Min 8 characters" />
            </mat-form-field>

            <button mat-flat-button color="primary" type="submit" [disabled]="coachForm.invalid || loadingCoach()">
              {{ loadingCoach() ? 'Creating...' : 'Create Coach' }}
            </button>
          </form>

          <mat-list>
            @for (coach of coaches(); track coach.id) {
              <mat-list-item>
                <mat-icon matListItemIcon>person</mat-icon>
                <span matListItemTitle>{{ coach.full_name }}</span>
                <span matListItemLine>{{ coach.email }}</span>
              </mat-list-item>
            } @empty {
              <p class="empty-text">No coaches created yet.</p>
            }
          </mat-list>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .toolbar { display: flex; align-items: center; }
    .spacer { flex: 1 1 auto; }
    .admin-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
      gap: 24px;
      padding: 24px;
      max-width: 1200px;
      margin: 0 auto;
    }
    .form-stack {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 16px 0;
    }
    .empty-text { opacity: 0.7; padding: 8px 0; }
  `],
})
export class AdminDashboardComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);
  private readonly snackBar = inject(MatSnackBar);
  readonly auth = inject(AuthService);

  gyms = signal<Gym[]>([]);
  coaches = signal<User[]>([]);
  loadingGym = signal(false);
  loadingCoach = signal(false);

  gymForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
  });

  coachForm = this.fb.nonNullable.group({
    gym_id: ['', Validators.required],
    full_name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.adminService.getGyms().subscribe((data) => this.gyms.set(data));
    this.adminService.getCoaches().subscribe((data) => this.coaches.set(data));
  }

  onCreateGym(): void {
    if (this.gymForm.invalid) return;
    this.loadingGym.set(true);
    this.adminService.createGym(this.gymForm.getRawValue()).subscribe({
      next: (gym) => {
        this.gyms.update((list) => [...list, gym]);
        this.gymForm.reset();
        this.loadingGym.set(false);
        this.snackBar.open(`Gym "${gym.name}" created`, 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.loadingGym.set(false);
        this.snackBar.open(err.error?.detail || 'Failed to create gym', 'Close', { duration: 4000 });
      },
    });
  }

  onCreateCoach(): void {
    if (this.coachForm.invalid) return;
    this.loadingCoach.set(true);
    this.adminService.createCoach(this.coachForm.getRawValue()).subscribe({
      next: (coach) => {
        this.coaches.update((list) => [...list, coach]);
        this.coachForm.reset();
        this.loadingCoach.set(false);
        this.snackBar.open(`Coach "${coach.full_name}" created`, 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.loadingCoach.set(false);
        this.snackBar.open(err.error?.detail || 'Failed to create coach', 'Close', { duration: 4000 });
      },
    });
  }
}