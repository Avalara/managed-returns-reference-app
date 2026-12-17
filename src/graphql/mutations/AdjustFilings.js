import { gql } from '@apollo/client';

export const adjustFilings = gql`
  mutation AdjustFilings(
    $companyId: Int!
    $month: Int!
    $year: Int!
    $country: String!
    $region: String!
    $formCode: String!
    $filingId: BigInt!
    $accountType: AccountType!
    $type: String!
    $amount: Float!
  ) {
    adjustFilings(
      input: {
        companyFilingsAdjustInput: [
          {
            accountType: $accountType
            amount: $amount
            period: CURRENTPERIOD
            type: $type
            filingId: $filingId
          }
        ]
        companyId: $companyId
        country: $country
        formCode: $formCode
        month: $month
        region: $region
        year: $year
      }
    ) {
      accountType
      amount
      filingId
      id
      isCalculated
      period
    }
  }
`;
