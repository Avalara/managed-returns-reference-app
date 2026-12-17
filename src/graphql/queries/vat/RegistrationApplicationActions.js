import { gql } from '@apollo/client';

export const vatRegistrationApplicationActions = gql`
  query vatRegistrationApplicationActions(
    $applicationId: String!
    $status: RegistrationApplicationActionStatus
    $taskType: String
  ) {
    vatRegistrationApplicationActions(
      applicationId: $applicationId
      status: $status
      taskType: $taskType
    ) {
      id
      applicationId
      name
      status
      taskType
      taskName
      createdDate
      fields {
        key
        text
        optional
        type
        validationRegex
        options {
          name
          value
        }
        providedValue
        status
        rejectionReason
        showIf {
          key
          operator
          value
        }
      }
    }
  }
`;
