import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, switchMap, tap } from 'rxjs';
import { TokenResponse, User } from '../models/auth.model';
import { environment } from '../../../environments/environment';
import { CreateAthleteRequest } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = environment.apiUrl;
  private readonly tokenKey = 'gym_tracker_token';

  currentUser = signal<User | null>(null);
  isAuthenticated = computed(() => !!this.getToken());

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  login(email: string, password: string): Observable<User> {
    const body = new HttpParams()
      .set('username', email)
      .set('password', password);

    const headers = new HttpHeaders({
      'Content-Type': 'application/x-www-form-urlencoded',
    });

    return this.http
      .post<TokenResponse>(`${this.apiUrl}/auth/login`, body.toString(), { headers })
      .pipe(
        tap((res) => localStorage.setItem(this.tokenKey, res.access_token)),
        switchMap(() => this.fetchCurrentUser())
      );
  }

  fetchCurrentUser(): Observable<User> {
    return this.http
      .get<User>(`${this.apiUrl}/auth/me`)
      .pipe(tap((user) => this.currentUser.set(user)));
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }
  createAthlete(payload: CreateAthleteRequest): Observable<User> {
    return this.http.post<User>(`${this.apiUrl}/auth/athletes`, payload);
  }
}
