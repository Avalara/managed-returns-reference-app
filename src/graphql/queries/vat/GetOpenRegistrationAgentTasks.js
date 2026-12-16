import { gql } from '@apollo/client';

export const vatGetOpenRegistrationAgentTasks = gql`
  query vatGetOpenRegistrationAgentTasks {
    vatGetOpenRegistrationAgentTasks {
      jobId
      actionId
      taskType
      taskLabel
      taskName
      taskDescription
      isError
      errorDescription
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
      document {
        orlId
        documentType
        documentName
        documentId
        errorCodes
      }
    }
  }
`;
