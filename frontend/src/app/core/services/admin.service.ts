import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateCoachRequest, CreateGymRequest, Gym, User } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/admin`;

  getGyms(): Observable<Gym[]> {
    return this.http.get<Gym[]>(`${this.apiUrl}/gyms`);
  }

  createGym(payload: CreateGymRequest): Observable<Gym> {
    return this.http.post<Gym>(`${this.apiUrl}/gyms`, payload);
  }

  getCoaches(): Observable<User[]> {
    return this.http.get<User[]>(`${this.apiUrl}/coaches`);
  }

  createCoach(payload: CreateCoachRequest): Observable<User> {
    return this.http.post<User>(`${this.apiUrl}/coaches`, payload);
  }
}