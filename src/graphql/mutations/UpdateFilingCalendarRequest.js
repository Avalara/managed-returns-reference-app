/*
 * Contents of this file was produced with a help of a code generation tool and
 * subsequently reviewed and edited by a human.
 *
 * While some of the code was created by an AI assisted service, manual adjustments
 * have been made to ensure correctness, readability, functionality and compliance
 * to Avalara's coding standards and guidelines.
 * Any future modifications should be approached with caution to avoid
 * overwriting the manual changes.
 *
 *
 * This source code is owned by Avalara Inc. Unauthorized copying of this file,
 * via any medium, is strictly prohibited. Proprietary and confidential.
 *
 * For more information, refer to the documentation or contact the development team.
 */

import { gql } from '@apollo/client';

// The API requires filingRequestStatusId but does not allow changing it, and
// the schema's input and enum type names are not known here. So the current
// status goes in as an enum literal, limited to the known values.
const FILING_REQUEST_STATUSES = [
  'NEW',
  'PENDING',
  'CHANGEREQUEST',
  'VALIDATED',
  'ACTIVE',
  'PENDINGSTOP',
  'INACTIVE',
  'REQUESTAPPROVED',
  'REQUESTDENIED',
];

export const buildUpdateFilingCalendarRequest = (currentStatus) => {
  const status = FILING_REQUEST_STATUSES.includes(currentStatus)
    ? currentStatus
    : 'PENDING';
  return gql`
    mutation UpdateFilingCalendarRequest(
      $companyId: Int!
      $id: BigInt
      $data: UpdateFilingRequestDataModelInput!
    ) {
      updateFilingCalendarRequest(
        input: {
          companyId: $companyId
          id: $id
          data: $data
          filingRequestStatusId: ${status}
        }
      ) {
        companyId
        filingRequestStatusId
        id
      }
    }
  `;
};
