import { TestBed } from '@angular/core/testing';
import { App } from './app';

// This file contains unit tests for the App component. 
// It uses Angular's TestBed to create a testing module and verify that the component behaves as expected.
describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });
});
