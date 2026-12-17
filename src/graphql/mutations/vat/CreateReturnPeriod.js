import { gql } from '@apollo/client';

export const vatCreateReturnPeriod = gql`
  mutation vatCreateReturnPeriod($input: CreateReturnPeriodInput!) {
    vatCreateReturnPeriod(input: $input) {
      id
      returnObligationId
      startDate
      endDate
      deadline
      startMonth
      endMonth
      year
      returnPeriodKey
    }
  }
`;
