import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly storageKey = 'gym_tracker_theme';
  isDark = signal<boolean>(true);

  constructor() {
    const saved = localStorage.getItem(this.storageKey);
    const startDark = saved ? saved === 'dark' : true;
    this.setDark(startDark);
  }

  toggle(): void {
    this.setDark(!this.isDark());
  }

  private setDark(dark: boolean): void {
    this.isDark.set(dark);
    document.documentElement.classList.toggle('light-theme', !dark);
    localStorage.setItem(this.storageKey, dark ? 'dark' : 'light');
  }
}