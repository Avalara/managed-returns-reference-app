import { gql } from '@apollo/client';

export const vatDiscovery = gql`
  query vatDiscovery {
    vatDiscovery {
      availableRegistrations {
        key
        description
      }
    }
  }
`;
