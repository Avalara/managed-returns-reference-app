import { gql } from '@apollo/client';

// Fetch filings by filingReturnId with full details for ReturnDetails page
export const filingsByReturnId = gql`
  query filingsByReturnId($companyId: Int!, $filingReturnId: Int!) {
    filings(
      input: {
        companyId: $companyId
        filingReturnId: $filingReturnId
        creditdetails: true
      }
    ) {
      value {
        companyId
        month
        year
        filingRegions {
          country
          region
          returns {
            id
            accrualType
            status
            taxFormCode
            formName
            description
            filingFrequency
            registrationId
            startPeriod
            endPeriod
            taxAuthorityId
            returnTaxSummary {
              reportableSalesAmount
              taxableAmount
              taxAmount
            }
            returnTaxDetails {
              salesAmount
              nonTaxableAmount
              taxAmount
              taxType
            }
            adjustments {
              id
              amount
              type
              accountType
              period
              reason
            }
            payments {
              id
              paymentAmount
              type
            }
            augmentations {
              id
              fieldAmount
              fieldName
            }
            appliedCarryOverCredits {
              totalSales
              totalTax
              totalTaxable
              transactionDetails {
                docCode
                docDate
                resultCode
                totalExempt
                totalTax
                totalTaxable
                transactionId
              }
            }
            excludedCarryOverCredits {
              totalSales
              totalTax
              totalTaxable
              transactionDetails {
                docCode
                docDate
                resultCode
                totalExempt
                totalTax
                totalTaxable
                transactionId
              }
            }
          }
        }
      }
    }
  }
`;

// Fetch filings by period (year/month) with summary details for ReconcileYourReturns
export const filingsByPeriod = gql`
  query filingsByPeriod(
    $companyId: Int!
    $year: Int!
    $month: Int!
    $country: String!
    $region: String
  ) {
    filings(
      input: {
        companyId: $companyId
        year: $year
        month: $month
        country: $country
        region: $region
      }
    ) {
      value {
        companyId
        id
        month
        type
        year
        filingRegions {
          country
          hasNexus
          region
          status
          regionTaxSummary {
            collectAmount
            nonTaxableAccrualAmount
            nonTaxableAmount
            remittanceAmount
            reportableNonTaxableAmount
            reportableSalesAmount
            reportableTaxAmount
            reportableTaxableAmount
            salesAccrualAmount
            salesAmount
            taxAccrualAmount
            taxAmount
            taxableAccrualAmount
            taxableAmount
          }
          returns {
            filingFrequency
            formName
            id
            registrationId
            status
            totalAdjustments
            returnTaxSummary {
              collectAmount
              nonTaxableAccrualAmount
              nonTaxableAmount
              remittanceAmount
              reportableNonTaxableAmount
              reportableSalesAmount
              reportableTaxAmount
              reportableTaxableAmount
              salesAccrualAmount
              salesAmount
              taxAccrualAmount
              taxAmount
              taxableAccrualAmount
              taxableAmount
            }
          }
        }
        taxSummary {
          collectAmount
          nonTaxableAccrualAmount
          nonTaxableAmount
          remittanceAmount
          reportableNonTaxableAmount
          reportableSalesAmount
          reportableTaxAmount
          reportableTaxableAmount
          salesAccrualAmount
          salesAmount
          taxAccrualAmount
          taxAmount
          taxableAccrualAmount
          taxableAmount
        }
      }
    }
  }
`;
