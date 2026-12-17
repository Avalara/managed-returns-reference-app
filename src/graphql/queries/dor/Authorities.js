import { gql } from '@apollo/client';

export const dorAuthorities = gql`
  query dorAuthorities(
    $companyId: ID!
    $country: String!
    $region: String
    $includeDetails: Boolean
  ) {
    authorities(
      companyId: $companyId
      country: $country
      region: $region
      includeDetails: $includeDetails
    ) {
      id
      name
      portalUrl
      country
      region
      authMechanism
      accessStatus
      isTwoFactorAuthRequired
      supportedFormCodes
      activeTasks {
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
