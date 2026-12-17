import { gql } from '@apollo/client';

export const dorGrantAuthorityAccess = gql`
  mutation dorGrantAuthorityAccess($input: GrantAuthorityAccessInput!) {
    grantAuthorityAccess(input: $input) {
      jobId
      submissionKey
      validationStatus
      securityStatus
      failureReason
      syncTriggered
      tasks {
        taskId
        formCode
        status
        message
        dateCreated
        dateCompleted
        filingRequestIds
      }
    }
  }
`;
