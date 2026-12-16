import { gql } from '@apollo/client';

export const vatUploadDataStatus = gql`
  query vatUploadDataStatus($dataTraceId: String!) {
    vatUploadDataStatus(dataTraceId: $dataTraceId) {
      id
      status
      currentStep
      steps
      description
      vatValidationSummary {
        totalTransactions
        passed
        failed
      }
    }
  }
`;
