import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

export interface NormalizedHttpError {
  status: number;
  message: string;
  correlationId?: string;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const apiError = error.error?.error;
      const normalized: NormalizedHttpError = {
        status: error.status,
        message:
          typeof apiError?.message === 'string'
            ? apiError.message
            : error.status === 0
              ? 'Unable to reach the server. Please check your connection.'
              : 'Something went wrong. Please try again.',
        correlationId:
          typeof error.error?.correlationId === 'string'
            ? error.error.correlationId
            : undefined,
      };
      return throwError(() => normalized);
    }),
  );
};
