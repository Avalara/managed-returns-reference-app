import { gql } from '@apollo/client';

export const companies = gql`
  query companies($accountId: Int!) {
    companies(accountId: $accountId) {
      value {
        id
        name
      }
    }
  }
`;

export const companyLocations = gql`
  query getCompanyLocations($companyId: Int!) {
    companies(id: $companyId) {
      value {
        locations {
          city
          country
          description
          isDefault
          line1
          locationCode
          postalCode
          region
        }
      }
    }
  }
`;

export const companyFundingStatus = gql`
  query Companies($companyId: Int!) {
    companies(id: $companyId) {
      value {
        fundingStatus {
          currency
          lastSigned
          recipient
          sender
          status
          documentKey
        }
      }
    }
  }
`;
export const companyRegionStatus = gql`
  query Companies($companyId: Int!) {
    companies(id: $companyId) {
      value {
        regionStatus {
          country
          region
          status
        }
      }
    }
  }
`;

export const companyFilingStatus = gql`
  query Companies($companyId: Int!) {
    companies(id: $companyId) {
      value {
        filingStatus
      }
    }
  }
`;

export const companySuggestedReturns = gql`
  query SuggestedReturns($companyId: Int!, $country: String) {
    companies(id: $companyId, input: { country: $country }) {
      value {
        suggestedTaxForms {
          suggestedReturns {
            taxFormCode
          }
          country
          region
        }
      }
    }
  }
`;

export const companyInformation = gql`
  query Companies($companyId: Int!) {
    companies(id: $companyId) {
      value {
        taxpayerIdNumber
        name
      }
    }
  }
`;
