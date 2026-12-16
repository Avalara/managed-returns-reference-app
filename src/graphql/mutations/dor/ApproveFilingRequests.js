import { gql } from '@apollo/client';

export const dorApproveFilingRequests = gql`
  mutation dorApproveFilingRequests($input: ApproveFilingRequestsInput!) {
    approveFilingRequests(input: $input) {
      isSuccess
      approvedCount
      errorCount
      errorMessages
    }
  }
`;
