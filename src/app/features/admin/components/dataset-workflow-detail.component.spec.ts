import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserManagementService } from '@app/features/users';
import {
  AdminDatasetRecord,
  BackendAdminCategory,
} from '@app/features/admin/models/admin-dataset.model';
import { DatasetTagLinksService } from '@app/features/admin/services/dataset-tag-links.service';
import { DatasetWorkflowDetailComponent } from '@app/features/admin/components/dataset-workflow-detail.component';

const draft: AdminDatasetRecord = {
  id: 'ds-1',
  slug: 'climate',
  status: 'draft',
  visibility: false,
  categorySlug: 'climate',
  categoryName: 'Climate',
  title: 'Climate',
  hasMetadata: false,
  hasFile: true,
  hasTag: true,
  primaryFileId: 'file-1',
};

const categories: BackendAdminCategory[] = [
  { id: 'cat-1', name: 'Climate', slug: 'climate' },
  { id: 'cat-2', name: 'Economy', slug: 'economy' },
];

describe('DatasetWorkflowDetailComponent', () => {
  let fixture: ComponentFixture<DatasetWorkflowDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatasetWorkflowDetailComponent],
      providers: [
        {
          provide: UserManagementService,
          useValue: { listUsers: () => undefined },
        },
      ],
    })
      .overrideComponent(DatasetWorkflowDetailComponent, {
        set: {
          imports: [],
          template: `
            <p id="reason">{{ submitBlockedReason(record()) }}</p>
            <button id="category" type="button" (click)="onCategoryModelChange('cat-2')">Change</button>
            <button id="save" type="button" (click)="saveCategory()">Save</button>
            <p id="unsaved">{{ hasUnsavedChanges() }}</p>
          `,
          providers: [
            {
              provide: DatasetTagLinksService,
              useValue: {
                setCatalog: () => undefined,
                bind: () => undefined,
                setName: () => undefined,
                setSelectedId: () => undefined,
                load: () => undefined,
              },
            },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DatasetWorkflowDetailComponent);
    fixture.componentRef.setInput('record', draft);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();
  });

  it('names the missing metadata that blocks submit', () => {
    expect(
      fixture.nativeElement.querySelector('#reason').textContent,
    ).toContain('Missing: metadata');
  });

  it('emits the new category only after it differs from the record', () => {
    const emitted: string[] = [];
    fixture.componentInstance.categoryChange.subscribe((id) =>
      emitted.push(id),
    );

    fixture.nativeElement.querySelector('#save').click();
    fixture.detectChanges();
    expect(emitted).toEqual([]);

    fixture.nativeElement.querySelector('#category').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#unsaved').textContent).toBe(
      'true',
    );

    fixture.nativeElement.querySelector('#save').click();
    expect(emitted).toEqual(['cat-2']);
  });
});
