import { gql } from '@apollo/client';

export const vatRegistrationUpload = gql`
  mutation vatRegistrationUpload($input: VatRegistrationUploadInput!) {
    vatRegistrationUpload(input: $input) {
      documentId
      validationId
      validationStatus
      documentType
      documentDescription
      documentName
    }
  }
`;
