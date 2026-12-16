import { gql } from '@apollo/client';

export const returnsSetUpStatus = gql`
  query ReturnsSetUpStatus($companyId: Int!) {
    companies(id: $companyId) {
      value {
        setupStatus {
          companyId
          companyName
          returnsSetupComplete
          poaStatus
          submitForReviewStatus
          completedRegions {
            country
            region
            taxFormCode
            effectiveDate
            endDate
          }
          remainingRegions {
            country
            region
            taxFormCode
            effectiveDate
            endDate
          }
        }
      }
    }
  }
`;
