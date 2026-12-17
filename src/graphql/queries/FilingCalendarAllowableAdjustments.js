import { gql } from '@apollo/client';

export const filingCalendarMetadataForFilingsPage = gql`
  query filingCalendarMetadataForFilingsPage($taxFormCode: String!) {
    definitions(input: { taxFormCode: $taxFormCode }) {
      value {
        filingCalendarMetaData {
          filingCalendarMetadata {
            allowableAdjustments {
              adjustmentCode
              adjustmentName
              adjustmentTypeId
              customerEditable
              decimalPlaces
              effDate
              endDate
              formAdjustmentTypeId
              isAccountsPayable
              isAccountsReceivable
              negativeAllowed
              positiveAllowed
              prompt
            }
            formTaxTypes {
              taxType
            }
          }
        }
      }
    }
  }
`;
