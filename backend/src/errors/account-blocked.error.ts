import { ForbiddenError } from './forbidden.error.js';

export class AccountBlockedError extends ForbiddenError {
  readonly code = 'ACCOUNT_BLOCKED';

  constructor() {
    super('Your account is blocked. Contact support for help.');
  }
}
