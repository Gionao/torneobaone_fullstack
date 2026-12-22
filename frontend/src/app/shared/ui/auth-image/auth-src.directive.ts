import { Directive, ElementRef, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';

@Directive({
  selector: '[appAuthSrc]',
  standalone: true,
})
export class AuthSrcDirective implements OnChanges, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly el = inject(ElementRef<HTMLImageElement | HTMLVideoElement>);
  private sub?: Subscription;
  private objectUrl: string | null = null;

  @Input('appAuthSrc') src: string | null | undefined;

  ngOnChanges(): void {
    this.revoke();
    const url = this.src;
    if (!url) {
      this.el.nativeElement.removeAttribute('src');
      return;
    }
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      this.el.nativeElement.src = url;
      return;
    }
    this.sub = this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        this.objectUrl = URL.createObjectURL(blob);
        this.el.nativeElement.src = this.objectUrl;
      },
      error: () => {
        this.el.nativeElement.removeAttribute('src');
      },
    });
  }

  ngOnDestroy(): void { this.revoke(); }

  private revoke(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
