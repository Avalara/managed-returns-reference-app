export const E_FILE_USERNAME_QUESTION_CODE = 'EfileUsername';
export const E_FILE_PASSWORD_QUESTION_CODE = 'EfilePassword';
export const ADDRESS_LINE_1_QUESTION_CODE = 'AddressLine1';
export const ADDRESS_LINE_2_QUESTION_CODE = 'AddressLine2';
export const CITY_QUESTION_CODE = 'City';
export const REGION_QUESTION_CODE = 'Region';
export const ZIP_CODE_QUESTION_CODE = 'ZipCode';
export const COUNTRY_QUESTION_CODE = 'Country';
export const LEGAL_ENTITY_NAME_QUESTION_CODE = 'LegalEntityName';
export const PHONE_QUESTION_CODE = 'Phone';
export const EIN_QUESTION_CODE = 'EIN';
export const TWO_FACTOR_AUTH_EMAIL_QUESTION_CODE = 'TwoFactorAuthEmail';

export const isEfileUsernameQuestion = (question) =>
  question?.filingQuestionCode === E_FILE_USERNAME_QUESTION_CODE;

export const isEfilePasswordQuestion = (question) =>
  question?.filingQuestionCode === E_FILE_PASSWORD_QUESTION_CODE;

export const isAddressLine1Question = (question) =>
  question?.filingQuestionCode === ADDRESS_LINE_1_QUESTION_CODE;

export const isEfileQuestion = (question) =>
  isEfileUsernameQuestion(question) || isEfilePasswordQuestion(question);

export const isCompanyInformationQuestion = (question) => {
  const { filingQuestionCode } = question || {};
  return (
    filingQuestionCode === LEGAL_ENTITY_NAME_QUESTION_CODE ||
    filingQuestionCode === PHONE_QUESTION_CODE ||
    filingQuestionCode === EIN_QUESTION_CODE
  );
};
export const isAddressQuestion = (question) => {
  const { filingQuestionCode } = question || {};
  return (
    filingQuestionCode === ADDRESS_LINE_1_QUESTION_CODE ||
    filingQuestionCode === ADDRESS_LINE_2_QUESTION_CODE ||
    filingQuestionCode === CITY_QUESTION_CODE ||
    filingQuestionCode === REGION_QUESTION_CODE ||
    filingQuestionCode === ZIP_CODE_QUESTION_CODE ||
    filingQuestionCode === COUNTRY_QUESTION_CODE
  );
};

export const isTwoFactorAuthQuestion = (question) => {
  const { filingQuestionCode } = question || {};
  return filingQuestionCode === TWO_FACTOR_AUTH_EMAIL_QUESTION_CODE;
};
