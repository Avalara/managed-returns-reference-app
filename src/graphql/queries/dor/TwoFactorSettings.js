import { gql } from '@apollo/client';

// Reading the alias creates it when the company does not have one yet.
export const dorTwoFactorSettings = gql`
  query dorTwoFactorSettings($id: Int) {
    companies(id: $id) {
      value {
        id
        twoFactorSettings {
          companyId
          alias {
            aliasId
            alias
            email
            externalId
          }
        }
      }
      errors {
        message
      }
    }
  }
`;
