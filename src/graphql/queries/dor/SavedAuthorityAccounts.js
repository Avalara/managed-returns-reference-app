import { gql } from '@apollo/client';

export const dorSavedAuthorityAccounts = gql`
  query dorSavedAuthorityAccounts($companyId: ID!, $jobIds: [ID!]!) {
    savedAuthorityAccounts(companyId: $companyId, jobIds: $jobIds) {
      jobId
      portalUrl
      username
    }
  }
`;
