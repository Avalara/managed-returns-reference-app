import { gql } from '@apollo/client';

export const vatDataPrepResults = gql`
  query vatDataPrepResults($dataTraceId: String!) {
    vatDataPrepResults(dataTraceId: $dataTraceId) {
      dataPrepResults {
        ids {
          type
          value
        }
        properties {
          invoiceNumber
        }
        results {
          name
          severity
          errorMessage
          scopes
        }
      }
    }
  }
`;
