import { gql } from '@apollo/client';

export const vatCompleteRegistrationAgentTask = gql`
  mutation vatCompleteRegistrationAgentTask(
    $input: CompleteRegistrationAgentTaskInput!
  ) {
    vatCompleteRegistrationAgentTask(input: $input) {
      success
    }
  }
`;
