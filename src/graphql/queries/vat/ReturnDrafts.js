import { gql } from '@apollo/client';

export const vatReturnDrafts = gql`
  query vatReturnDrafts($returnPeriodId: Int!) {
    vatReturnDrafts(returnPeriodId: $returnPeriodId) {
      id
      fileName
      mimeType
      contentBase64
      dateCreated
      fileSize
    }
  }
`;
