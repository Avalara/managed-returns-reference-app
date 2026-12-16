// Copy for the failure reasons returned by grantAuthorityAccess.
export const FAILURE_MESSAGES = {
  CREDENTIALS_REJECTED:
    'The tax authority rejected the username or password. Check them and try again.',
  TWO_FACTOR_FAILED:
    'The login worked, but the two-factor check failed. Retry with the saved credentials.',
  TIMEOUT:
    'The tax authority did not answer in time. Retry with the saved credentials.',
  SYSTEM_FAILURE:
    'A system failure stopped the validation. Wait a few minutes and submit the credentials again.',
};

// Failures that can be retried with the credentials already saved on the job.
export const RESUMABLE_FAILURES = new Set(['TWO_FACTOR_FAILED', 'TIMEOUT']);

export const RESUME_OUTCOMES = {
  CREATED: 'The saved credentials were valid and the filings were found.',
  VALIDATED:
    'The credentials were verified again, but no new filings were created.',
  ALREADY_CREATED: 'This tax authority already has access. Nothing to do.',
  NO_ACTION: 'The saved login cannot be retried. Enter your credentials again.',
  NOT_FOUND: 'No saved login was found for this job.',
  FAILED: 'Resuming the job failed. Try again in a few minutes.',
};

export const ACCESS_STATUS_BADGE = {
  NOT_STARTED: { status: 'warning', text: 'Not started' },
  ACCESS_GRANTED: { status: 'success', text: 'Access granted' },
  ACTION_REQUIRED: { status: 'error', text: 'Action required' },
};

// Task status is the upstream string. Anything other than InProgress is finished.
export const TASK_STATUS_BADGE = {
  InProgress: { status: 'processing', text: 'In progress' },
  Success: { status: 'success', text: 'Finished' },
  SuccessWithMissing: {
    status: 'warning',
    text: 'Finished, some data missing',
  },
  Failed: { status: 'error', text: 'Failed' },
  NotApplicable: { status: 'default', text: 'Not applicable' },
};

// Tasks that created filing requests.
const CREATED_FILINGS = new Set(['Success', 'SuccessWithMissing']);

export const isTaskDone = (task) => task.status !== 'InProgress';

// IDs of the filing requests the finished extraction tasks created.
export const getFilingRequestIds = (tasks) => [
  ...new Set(
    tasks
      .filter((task) => CREATED_FILINGS.has(task.status))
      .flatMap((task) => task.filingRequestIds || [])
      .map(String)
  ),
];
