import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, defer, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { ChangePasswordRequest, LoginRequest, PasswordResetRequest, RegisterCaptainRequest, TokenResponse } from '../models/auth-requests.model';
import { SessionInfo } from '../models/principal.model';
import { SessionStore } from './session.store';

interface AuthResponse extends TokenResponse, SessionInfo {}
interface OkResponse { ok: true }

const AUTH = '/api/auth';
const SESSION_HINT_KEY = 'tb_has_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionStore);
  private readonly tokenState = signal<string | null>(null);
  private readonly busyCount = signal(0);
  private refreshInFlight: Observable<string> | null = null;
  private initializeInFlight: Observable<void> | null = null;
  private initializationCompleted = false;
  private generation = 0;

  private hasSessionHint(): boolean {
    try { return globalThis.localStorage?.getItem(SESSION_HINT_KEY) === '1'; } catch { return true; }
  }
  private setSessionHint(): void {
    try { globalThis.localStorage?.setItem(SESSION_HINT_KEY, '1'); } catch { /* ignore */ }
  }
  private clearSessionHint(): void {
    try { globalThis.localStorage?.removeItem(SESSION_HINT_KEY); } catch { /* ignore */ }
  }

  readonly loading = computed(() => this.busyCount() > 0);
  readonly initializing = signal(true);
  readonly error = signal<unknown | null>(null);

  /** L'access token resta soltanto in memoria. */
  accessToken(): string | null { return this.tokenState(); }

  login(input: LoginRequest): Observable<SessionInfo> {
    const generation = this.nextGeneration();
    return this.request(this.http.post<AuthResponse>(`${AUTH}/login`, input), generation).pipe(
      tap((response) => this.applyResponse(response, generation)),
      map(({ principal, availableAreas, mustChangePassword }) => ({ principal, availableAreas, mustChangePassword })),
    );
  }

  /** Un solo refresh HTTP alla volta, anche quando più chiamate ricevono 401 insieme. */
  refresh(): Observable<string> {
    if (this.refreshInFlight) return this.refreshInFlight;
    const generation = this.generation;
    let shared!: Observable<string>;
    shared = this.request(this.http.post<AuthResponse>(`${AUTH}/refresh`, {}), generation).pipe(
      tap((response) => {
        if (this.refreshInFlight === shared) this.refreshInFlight = null;
        this.applyResponse(response, generation);
      }),
      map((response) => response.accessToken),
      catchError((error: unknown) => {
        if (this.refreshInFlight === shared) this.refreshInFlight = null;
        if (generation === this.generation) this.clearSession();
        return throwError(() => error);
      }),
      finalize(() => { if (this.refreshInFlight === shared) this.refreshInFlight = null; }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.refreshInFlight = shared;
    return shared;
  }

  /** Usato dal bootstrap per ripristinare la sessione dal cookie HttpOnly. */
  initializeSession(): Observable<void> {
    if (this.initializationCompleted) return of(undefined);
    if (this.initializeInFlight) return this.initializeInFlight;
    // Evita una chiamata 401 rumorosa al primo accesso quando non c'è mai stata una sessione.
    if (!this.hasSessionHint()) {
      this.initializationCompleted = true;
      this.initializing.set(false);
      return of(undefined);
    }
    const initializing = this.refresh().pipe(
      map(() => undefined),
      catchError((error: unknown) => {
        // 401 all'avvio indica assenza di sessione attiva, non un errore applicativo.
        if (error instanceof HttpErrorResponse && error.status === 401 && this.error() === error) {
          this.error.set(null);
        }
        return of(undefined);
      }),
      finalize(() => {
        this.initializationCompleted = true;
        this.initializing.set(false);
        if (this.initializeInFlight === initializing) this.initializeInFlight = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.initializeInFlight = initializing;
    return initializing;
  }

  me(): Observable<SessionInfo> {
    const generation = this.generation;
    return this.request(this.http.get<SessionInfo>(`${AUTH}/me`), generation).pipe(
      tap((session) => {
        if (generation === this.generation) {
          this.applySession(session);
          this.error.set(null);
        }
      }),
    );
  }

  logout(): Observable<void> {
    // Cancella subito lo stato locale; un refresh già partito non potrà ripristinarlo.
    this.clearSession();
    this.error.set(null);
    const generation = this.generation;
    return this.request(this.http.post<void>(`${AUTH}/logout`, {}), generation).pipe(
      catchError((error: unknown) => {
        // Il cookie può essere già scaduto; la sessione locale è comunque terminata.
        return throwError(() => error);
      }),
      map(() => undefined),
    );
  }

  changePassword(input: ChangePasswordRequest): Observable<SessionInfo> {
    const generation = this.nextGeneration();
    return this.request(this.http.post<AuthResponse>(`${AUTH}/change-password`, input), generation).pipe(
      tap((response) => this.applyResponse(response, generation)),
      map(({ principal, availableAreas, mustChangePassword }) => ({ principal, availableAreas, mustChangePassword })),
    );
  }

  registerCaptain(input: RegisterCaptainRequest): Observable<void> {
    return this.ok(`${AUTH}/register-captain`, input);
  }

  verifyEmail(token: string): Observable<void> {
    return this.ok(`${AUTH}/verify-email`, { token });
  }

  resendVerification(email: string): Observable<void> {
    return this.ok(`${AUTH}/resend-verification`, { email });
  }

  forgotPassword(email: string): Observable<void> {
    return this.ok(`${AUTH}/forgot-password`, { email });
  }

  resetPassword(input: PasswordResetRequest): Observable<void> {
    return this.ok(`${AUTH}/reset-password`, input);
  }

  requestPlayerActivation(email: string): Observable<void> {
    return this.ok(`${AUTH}/player/request-activation`, { email });
  }

  activatePlayerAccount(input: PasswordResetRequest): Observable<void> {
    return this.ok(`${AUTH}/player/activate`, input);
  }

  clearSession(): void {
    this.nextGeneration();
    this.tokenState.set(null);
    this.clearSessionHint();
    this.session.clear();
  }

  private ok(url: string, body: object): Observable<void> {
    return this.request(this.http.post<OkResponse>(url, body)).pipe(map(() => undefined));
  }

  private request<T>(request: Observable<T>, expectedGeneration?: number): Observable<T> {
    return defer(() => {
      const generation = expectedGeneration ?? this.generation;
      this.busyCount.update((count) => count + 1);
      this.error.set(null);
      return request.pipe(
        catchError((error: unknown) => {
          if (generation === this.generation) this.error.set(error);
          return throwError(() => error);
        }),
        finalize(() => this.busyCount.update((count) => Math.max(0, count - 1))),
      );
    });
  }

  private nextGeneration(): number {
    this.refreshInFlight = null;
    return ++this.generation;
  }

  private applyResponse(response: AuthResponse, generation: number): void {
    if (generation !== this.generation) return;
    this.tokenState.set(response.accessToken);
    this.applySession(response);
    this.error.set(null);
  }

  private applySession(session: SessionInfo): void {
    this.setSessionHint();
    this.session.setSession(session);
  }
}
