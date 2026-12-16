import { gql } from '@apollo/client';

export const vatCreateMerchant = gql`
  mutation vatCreateMerchant($input: CreateMerchantInput!) {
    vatCreateMerchant(input: $input) {
      clientId
      clientSecret
    }
  }
`;
