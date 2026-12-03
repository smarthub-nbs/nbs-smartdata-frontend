import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConnectedSourcesComponent } from '@app/features/developers/components/connected-sources.component';

describe('ConnectedSourcesComponent', () => {
  let fixture: ComponentFixture<ConnectedSourcesComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ConnectedSourcesComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(ConnectedSourcesComponent);
    fixture.detectChanges();
  });

  it('lists the catalogue, the census cache, and published files', () => {
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Data services used by SmartData');
    expect(text).toContain('not external NBS system integrations');
    expect(text).toContain('Published dataset catalogue');
    expect(text).toContain('Internal SmartData endpoint');
    expect(text).toContain('GET /v1/dataset/');
    expect(text).toContain('TISP census cache');
    expect(text).toContain('Backend cache');
    expect(text).toContain('POST /v1/search/tisp-cache/');
    expect(text).toContain('Published dataset files');
    expect(text).not.toContain('TASIS');
    expect(text).not.toContain('TNADA');
    expect(text).not.toContain('SDG');
  });
});
