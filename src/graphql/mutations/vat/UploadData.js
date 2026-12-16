import { gql } from '@apollo/client';

export const vatUploadData = gql`
  mutation vatUploadData($input: UploadDataInput!) {
    vatUploadData(input: $input) {
      id
    }
  }
`;
