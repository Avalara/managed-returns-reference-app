import { gql } from '@apollo/client';

export const dorUpdateTwoFactorAlias = gql`
  mutation dorUpdateTwoFactorAlias($input: UpdateCompanyTwoFactorAliasInput!) {
    updateCompanyTwoFactorAlias(input: $input) {
      success
      message
      alias {
        aliasId
        alias
        email
        externalId
      }
    }
  }
`;
