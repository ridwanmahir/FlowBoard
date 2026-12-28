import { CanDeactivateFn } from '@angular/router';

/** Implemented by editors (e.g. profile) with unsaved-changes state. */
export interface HasUnsavedChanges {
  canDeactivate(): boolean;
}

/** Asks the component before leaving; it confirms/reverts as needed. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> =
  (component) => component.canDeactivate();
