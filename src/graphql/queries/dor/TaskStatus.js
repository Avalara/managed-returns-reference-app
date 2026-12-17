import { gql } from '@apollo/client';

export const dorTaskStatus = gql`
  query dorTaskStatus($companyId: ID!, $taskIds: [ID!]!) {
    taskStatus(companyId: $companyId, taskIds: $taskIds) {
      taskId
      formCode
      status
      message
      dateCreated
      dateCompleted
      filingRequestIds
    }
  }
`;
