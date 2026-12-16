import { gql } from '@apollo/client';

export const vatDraftGenerationStatus = gql`
  query vatDraftGenerationStatus($dataTraceId: String!) {
    vatDraftGenerationStatus(dataTraceId: $dataTraceId) {
      id
      status
      currentStep
      steps
      description
    }
  }
`;
