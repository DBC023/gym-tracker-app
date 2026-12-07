import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';
import { AdminDashboardComponent } from './core/features/admin/admin-dashboard.component';
import { AthleteWorkoutComponent } from './core/features/athlete/athlete-workout.component';
import { LoginComponent } from './core/features/auth/login.component';
import { CoachDashboardComponent } from './core/features/coach/coach-dashboard.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'admin', component: AdminDashboardComponent, canActivate: [authGuard, adminGuard] },
  { path: 'athlete', component: AthleteWorkoutComponent, canActivate: [authGuard] },
  { path: 'coach', component: CoachDashboardComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: 'login' },
];