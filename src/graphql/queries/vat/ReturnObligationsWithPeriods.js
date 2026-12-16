import { gql } from '@apollo/client';

export const vatReturnObligationsWithPeriods = gql`
  query vatReturnObligationsWithPeriods($registrationId: Int!) {
    vatReturnObligationsWithPeriods(registrationId: $registrationId) {
      returnObligationId
      returnType
      frequency
      returnPeriods {
        returnPeriodId
        startMonth
        endMonth
        year
        deadline
        startDate
        endDate
        returnPeriodKey
      }
    }
  }
`;
