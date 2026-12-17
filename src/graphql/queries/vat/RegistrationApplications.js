import { gql } from '@apollo/client';

export const vatRegistrationApplications = gql`
  query vatRegistrationApplications(
    $jurisdiction: String
    $includeInactive: Boolean
    $skip: Int
    $take: Int
  ) {
    vatRegistrationApplications(
      jurisdiction: $jurisdiction
      includeInactive: $includeInactive
      skip: $skip
      take: $take
    ) {
      id
      applicationName
      applicationStatus
      applicationStatusDescription
      jurisdiction
      isInactive
      inactiveDate
      createdDate
      modifiedDate
    }
  }
`;
