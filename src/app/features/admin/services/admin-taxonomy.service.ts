import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import {
  BackendAdminCategory,
  BackendAdminRegion,
  BackendAdminTag,
} from '@app/features/admin/models/admin-dataset.model';

@Injectable({ providedIn: 'root' })
export class AdminTaxonomyService {
  private readonly api = inject(ApiService);

  listCategories(): Observable<BackendAdminCategory[]> {
    return this.api.get<BackendAdminCategory[]>('/v1/dataset/categories/');
  }

  listTags(): Observable<BackendAdminTag[]> {
    return this.api.get<BackendAdminTag[]>('/v1/dataset/tags/');
  }

  listRegions(): Observable<BackendAdminRegion[]> {
    return this.api.get<BackendAdminRegion[]>('/v1/dataset/regions/');
  }

  createRegion(name: string): Observable<BackendAdminRegion> {
    return this.api.post<BackendAdminRegion>('/v1/dataset/regions/', {
      name: name.trim(),
    });
  }

  updateRegion(id: string, name: string): Observable<BackendAdminRegion> {
    return this.api.patch<BackendAdminRegion>(`/v1/dataset/regions/${id}/`, {
      name: name.trim(),
    });
  }

  deleteRegion(id: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/regions/${id}/`)
      .pipe(map(() => undefined));
  }

  createCategory(name: string): Observable<BackendAdminCategory> {
    return this.api.post<BackendAdminCategory>('/v1/dataset/categories/', {
      name: name.trim(),
    });
  }

  updateCategory(id: string, name: string): Observable<BackendAdminCategory> {
    return this.api.patch<BackendAdminCategory>(
      `/v1/dataset/categories/${id}/`,
      { name: name.trim() },
    );
  }

  deleteCategory(id: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/categories/${id}/`)
      .pipe(map(() => undefined));
  }

  createTag(name: string): Observable<BackendAdminTag> {
    return this.api.post<BackendAdminTag>('/v1/dataset/tags/', {
      name: name.trim(),
    });
  }

  updateTag(id: string, name: string): Observable<BackendAdminTag> {
    return this.api.patch<BackendAdminTag>(`/v1/dataset/tags/${id}/`, {
      name: name.trim(),
    });
  }

  deleteTag(id: string): Observable<void> {
    return this.api
      .delete(`/v1/dataset/tags/${id}/`)
      .pipe(map(() => undefined));
  }
}
