import { gql } from '@apollo/client';

export const vatSubmitRegistration = gql`
  mutation vatSubmitRegistration($input: SubmitRegistrationInput!) {
    vatSubmitRegistration(input: $input) {
      success
    }
  }
`;
