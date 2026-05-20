import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InvoicingList } from './invoicing-list';

describe('InvoicingList', () => {
  let component: InvoicingList;
  let fixture: ComponentFixture<InvoicingList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InvoicingList]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InvoicingList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
