import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, map, of, shareReplay } from 'rxjs';
import { environment } from '@env/environment';

interface CsrfTokenResponse {
  csrf_token: string;
  cookie_name: string;
  header_name: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CsrfHeader {
  name: string;
  value: string;
}

@Injectable({ providedIn: 'root' })
export class CsrfService {
  private readonly http = inject(HttpClient);
  private readonly token = signal<string | null>(null);
  private cookieName: string | null = null;
  private headerName: string | null = null;
  private inflight: Observable<CsrfHeader> | null = null;

  /** Returns the CSRF header using the cookie and header names from the API. */
  ensureToken(): Observable<CsrfHeader> {
    const existing = this.currentHeader();
    if (existing) {
      return of(existing);
    }

    if (this.inflight) {
      return this.inflight;
    }

    this.inflight = this.http
      .get<ApiEnvelope<CsrfTokenResponse>>(
        `${environment.apiBaseUrl}/v1/auth/csrf/`,
        { withCredentials: true },
      )
      .pipe(
        map((response) => {
          this.cookieName = response.data.cookie_name;
          this.headerName = response.data.header_name;
          this.token.set(response.data.csrf_token);
          return {
            name: response.data.header_name,
            value: response.data.csrf_token,
          };
        }),
        finalize(() => {
          this.inflight = null;
        }),
        shareReplay(1),
      );

    return this.inflight;
  }

  getToken(): string | null {
    return this.currentHeader()?.value ?? null;
  }

  clearToken(): void {
    this.token.set(null);
    this.cookieName = null;
    this.headerName = null;
    this.inflight = null;
  }

  private currentHeader(): CsrfHeader | null {
    if (!this.headerName) {
      return null;
    }
    const value = this.cookieName
      ? (this.readCookie(this.cookieName) ?? this.token())
      : this.token();
    return value ? { name: this.headerName, value } : null;
  }

  private readCookie(name: string): string | null {
    if (typeof document === 'undefined') {
      return null;
    }

    const escaped = name.replace(/[$()*+./?[\\\]^{|}-]/g, '\\$&');
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${escaped}=([^;]*)`),
    );

    return match ? decodeURIComponent(match[1]) : null;
  }
}
