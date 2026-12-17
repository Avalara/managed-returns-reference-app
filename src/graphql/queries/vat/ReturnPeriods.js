import { gql } from '@apollo/client';

export const vatReturnPeriods = gql`
  query vatReturnPeriods {
    vatReturnPeriods {
      registrations {
        id
        jurisdiction
        vatNumber
        vatNumberType {
          dataType
          name
        }
        taxOffice {
          bankIban
          countryCode
          currencyCode
          name
        }
        obligations {
          id
          frequency
          returnPeriods {
            id
            deadline
            endDate
            frequency
            isCorrective
            isNilReturn
            isRetroactive
            jurisdiction
            returnType
            startDate
          }
        }
      }
    }
  }
`;
