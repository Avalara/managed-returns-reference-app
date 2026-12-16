import { gql } from '@apollo/client';

export const approveFilings = gql`
  mutation ApproveFilings(
    $companyId: Int!
    $month: Int!
    $year: Int!
    $country: String!
    $region: String
    $approve: Boolean!
  ) {
    approveFilings(
      input: {
        companyId: $companyId
        month: $month
        year: $year
        country: $country
        region: $region
        approvalInput: { approve: $approve }
      }
    ) {
      value {
        id
      }
    }
  }
`;
