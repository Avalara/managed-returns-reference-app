import { gql } from '@apollo/client';

export const dorResumeAuthorityAccess = gql`
  mutation dorResumeAuthorityAccess($input: ResumeAuthorityAccessInput!) {
    resumeAuthorityAccess(input: $input) {
      results {
        portalUrl
        locationId
        outcome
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
  }
`;
