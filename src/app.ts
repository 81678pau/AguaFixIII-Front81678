import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
interface User { id: number; name: string; email: string; token: string; }
interface Report { id: number; address: string; description: string; severity: string; reporterPhone: string; isResolved: boolean; createdAt: string; photoUrl: string | null; repairPhotoUrl: string | null; }
interface Result<T> { error: boolean; data: T; errorMessage?: string; notificationSent?: boolean; }
@Component({ selector: 'app-root', standalone: true, imports: [FormsModule, DatePipe], templateUrl: './app.html' })
export class App {
  private readonly http = inject(HttpClient);
  readonly user = signal<User | null>(this.restore());
  readonly register = signal(false);
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly reports = signal<Report[]>([]);
  readonly community = signal<{ id: number; name: string }[]>([]);
  readonly view = signal<'reports' | 'community'>('reports');
  readonly creating = signal(false);
  readonly query = signal('');
  readonly severity = signal('all');
  readonly filtered = computed(() => this.reports().filter(r =>
    (this.severity() === 'all' || r.severity === this.severity()) &&
    `${r.address} ${r.description}`.toLowerCase().includes(this.query().toLowerCase())));
  readonly openCount = computed(() => this.reports().filter(r => !r.isResolved).length);
  name = ''; email = ''; password = ''; notifications = true;
  address = ''; description = ''; reporterPhone = ''; reportSeverity = 'medium';
  file: File | null = null;
  preview = '';
  constructor() { if (this.user()) void this.load(); }
  private restore(): User | null {
    try {
      const data = JSON.parse(sessionStorage.getItem('aguafix-user') || 'null');
      return data && typeof data.token === 'string' && typeof data.name === 'string' ? data : null;
    } catch { return null; }
  }
  private headers() { return new HttpHeaders({ Authorization: `Bearer ${this.user()?.token ?? ''}` }); }
  private problem(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) { this.logout(); return 'Tu sesión venció. Inicia sesión de nuevo.'; }
      return typeof error.error?.message === 'string' ? error.error.message : 'No pudimos completar la solicitud. Revisa tu conexión e intenta de nuevo.';
    }
    return error instanceof Error ? error.message : 'Ocurrió un error. Intenta de nuevo.';
  }
  async authenticate() {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    try {
      const response = await firstValueFrom(this.http.post<Result<User>>(`/api/auth/${this.register() ? 'register' : 'login'}`, {
        name: this.name, email: this.email.trim(), password: this.password, isNotificationEnabled: this.notifications
      }));
      if (response.error) throw new Error(response.errorMessage);
      this.user.set(response.data); sessionStorage.setItem('aguafix-user', JSON.stringify(response.data));
      this.password = ''; await this.load();
    } catch (error) { this.error.set(this.problem(error)); }
    finally { this.busy.set(false); }
  }
  async load() {
    this.loading.set(true); this.error.set('');
    try {
      const response = await firstValueFrom(this.http.get<Result<Report[]>>('/api/reports'));
      if (response.error) throw new Error(response.errorMessage);
      this.reports.set(response.data.sort((a,b) => b.id-a.id));
    } catch (error) { this.error.set(this.problem(error)); }
    finally { this.loading.set(false); }
  }
  async showCommunity() {
    this.view.set('community'); this.loading.set(true); this.error.set('');
    try {
      const response = await firstValueFrom(this.http.get<Result<{id:number;name:string}[]>>('/api/auth/users', { headers: this.headers() }));
      this.community.set(response.data);
    } catch (error) { this.error.set(this.problem(error)); }
    finally { this.loading.set(false); }
  }
  selectFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.error.set('');
    if (this.preview) URL.revokeObjectURL(this.preview);
    this.file = null; this.preview = '';
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5*1024*1024) {
      this.error.set('Elige una imagen JPG, PNG o WebP de hasta 5 MB.'); return;
    }
    this.file = file; this.preview = URL.createObjectURL(file);
  }
  closeCreate() {
    if (this.busy()) return;
    this.creating.set(false); this.error.set('');
    if (this.preview) URL.revokeObjectURL(this.preview);
    this.preview = ''; this.file = null;
  }
  async create() {
    if (this.busy()) return;
    if (!this.file) { this.error.set('Selecciona una foto de la fuga.'); return; }
    this.busy.set(true); this.error.set(''); this.message.set('');
    try {
      const form = new FormData();
      form.append('address', this.address); form.append('description', this.description);
      form.append('severity', this.reportSeverity); form.append('reporterPhone', this.reporterPhone); form.append('photo', this.file);
      const response = await firstValueFrom(this.http.post<Result<Report>>('/api/reports', form, { headers: this.headers() }));
      if (response.error) throw new Error(response.errorMessage);
      this.reports.update(items => [response.data,...items]);
      this.address = ''; this.description = ''; this.reporterPhone = ''; this.reportSeverity = 'medium';
      this.busy.set(false); this.closeCreate();
      this.message.set(response.notificationSent ? 'Reporte registrado. Enviamos el aviso a la cuadrilla.' : 'Reporte registrado. El correo a la cuadrilla no pudo enviarse; revisa el servicio de correo.');
    } catch (error) { this.error.set(this.problem(error)); }
    finally { this.busy.set(false); }
  }
  logout() { this.user.set(null); sessionStorage.removeItem('aguafix-user'); this.reports.set([]); this.community.set([]); this.creating.set(false); this.message.set(''); }
  label(value: string) { return ({low:'Baja', medium:'Media', high:'Alta'} as Record<string,string>)[value] || value; }
}
