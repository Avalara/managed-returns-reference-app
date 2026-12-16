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

export const updateOnboardingQuestionAnswer = gql`
  mutation updateOnboardingQuestionAnswer(
    $onboardingQuestionAnswerId: BigInt!
    $accountId: Int!
    $companyId: Int!
    $country: String!
    $region: String!
    $questionId: BigInt!
    $answerId: BigInt!
  ) {
    updateOnboardingQuestionAnswer(
      id: $onboardingQuestionAnswerId
      companyId: $companyId
      input: {
        accountId: $accountId
        answerId: $answerId
        companyId: $companyId
        country: $country
        questionId: $questionId
        region: $region
        onboardingQuestionAnswerId: $onboardingQuestionAnswerId
      }
    ) {
      onboardingQuestionAnswerId
    }
  }
`;
