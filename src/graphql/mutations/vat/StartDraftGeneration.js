import { gql } from '@apollo/client';

export const vatStartDraftGeneration = gql`
  mutation vatStartDraftGeneration($input: StartDraftGenerationInput!) {
    vatStartDraftGeneration(input: $input) {
      id
    }
  }
`;
