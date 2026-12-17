import { gql } from '@apollo/client';

export const vatCreateReturnObligation = gql`
  mutation vatCreateReturnObligation($input: CreateReturnObligationInput!) {
    vatCreateReturnObligation(input: $input) {
      id
      registrationId
      returnType
      frequency
    }
  }
`;
