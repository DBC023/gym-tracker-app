import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AthleteWorkoutComponent } from './core/features/athlete/athlete-workout.component';
import { LoginComponent } from './core/features/auth/login.component';
import { CoachDashboardComponent } from './core/features/coach/coach-dashboard.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'athlete', component: AthleteWorkoutComponent, canActivate: [authGuard] },
  { path: 'coach', component: CoachDashboardComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: 'login' },
];