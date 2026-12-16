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

import { Divider, Form, Typography } from 'antd';
import React, { useImperativeHandle, useMemo } from 'react';
import { useQuery } from '@apollo/client';
import {
  companyLocations as COMPANY_LOCATIONS,
  filingCalendarMetadata as FILING_CALENDAR_METADATA,
} from '../../graphql/queries/index.js';
import ReturnQuestion from './ReturnQuestion.jsx';
import EfileCredentialVerification from './EfileCredentialVerification.jsx';
import {
  ADDRESS_LINE_1_QUESTION_CODE,
  ADDRESS_LINE_2_QUESTION_CODE,
  CITY_QUESTION_CODE,
  COUNTRY_QUESTION_CODE,
  isCompanyInformationQuestion,
  isEfileQuestion,
  isTwoFactorAuthQuestion,
  isAddressQuestion,
  REGION_QUESTION_CODE,
  ZIP_CODE_QUESTION_CODE,
} from './returns-set-up-helper.js';
import FilingFrequency from './FilingFrequency.jsx';
import TwoFactorAuth from './TwoFactorAuth';
import Locations from './Locations.jsx';
import { FormLoading } from '../shared';

const ReturnForm = React.forwardRef((props, ref) => {
  const {
    companyId,
    taxFormCode,
    initialValues = {},
    onFinish = () => {},
    questions = [],
    formFilingFrequencies = [],
    filingMethods = [],
    canValidateEfileCredentials,
    twoFactorAlias,
    loading = false,
  } = props;

  const [form] = Form.useForm();
  const selectedFilingFrequency = Form.useWatch('filingFrequencyId', form);

  // Expose form to parent
  useImperativeHandle(ref, () => ({
    getForm: () => form,
  }));

  // Get filing calendar metadata
  const {
    loading: isLoadingFilingCalendarMetadata,
    data: dataFilingCalendarMetadata,
    error: didErrorFilingCalendarMetadata,
  } = useQuery(FILING_CALENDAR_METADATA, {
    variables: { taxFormCode: taxFormCode },
  });

  // Get company locations
  const {
    loading: isLoadingLocations,
    data: dataLocations,
    error: didErrorLocations,
  } = useQuery(COMPANY_LOCATIONS, {
    variables: { companyId: parseInt(companyId) },
  });

  const {
    formHeader: {
      outletReportingMethod,
      dorWebsite,
      isTwoFactorAuthRequired,
    } = {},
  } =
    dataFilingCalendarMetadata?.definitions?.value?.filingCalendarMetaData
      ?.filingCalendarMetadata || {};

  const locationList =
    dataLocations?.companies?.value?.[0]?.locations.map((location) => ({
      [ADDRESS_LINE_1_QUESTION_CODE]: location.line1,
      [ADDRESS_LINE_2_QUESTION_CODE]: location.line2,
      [CITY_QUESTION_CODE]: location.city,
      [REGION_QUESTION_CODE]: location.region,
      [ZIP_CODE_QUESTION_CODE]: location.postalCode,
      [COUNTRY_QUESTION_CODE]: location.country,
      isDefault: location.isDefault,
      locationCode: location.locationCode,
      value: location.locationCode,
      label: `${location.line1}, ${location.city}, ${location.region}, (${location.locationCode})`,
    })) || [];

  // Find the initial address value based on initialValues
  const getInitialAddressValue = () => {
    if (!initialValues || !locationList.length) return undefined;

    return locationList.find(
      (loc) =>
        loc[ADDRESS_LINE_1_QUESTION_CODE] ===
          initialValues[ADDRESS_LINE_1_QUESTION_CODE] &&
        (loc[ADDRESS_LINE_2_QUESTION_CODE] ||
        initialValues[ADDRESS_LINE_2_QUESTION_CODE]
          ? loc[ADDRESS_LINE_2_QUESTION_CODE] ===
            initialValues[ADDRESS_LINE_2_QUESTION_CODE]
          : true) &&
        loc[CITY_QUESTION_CODE] === initialValues[CITY_QUESTION_CODE] &&
        loc[REGION_QUESTION_CODE] === initialValues[REGION_QUESTION_CODE] &&
        loc[ZIP_CODE_QUESTION_CODE] === initialValues[ZIP_CODE_QUESTION_CODE] &&
        loc[COUNTRY_QUESTION_CODE] === initialValues[COUNTRY_QUESTION_CODE]
    )?.value;
  };

  // Combine initialValues with the address field
  const formInitialValues = useMemo(
    () => ({
      ...initialValues,
      address: getInitialAddressValue(),
    }),
    [initialValues, locationList]
  );

  const handleAddressSelect = (value) => {
    const selectedLocation = locationList.find((loc) => loc.value === value);
    if (selectedLocation) {
      form.setFieldsValue({
        [ADDRESS_LINE_1_QUESTION_CODE]:
          selectedLocation[ADDRESS_LINE_1_QUESTION_CODE],
        [ADDRESS_LINE_2_QUESTION_CODE]:
          selectedLocation[ADDRESS_LINE_2_QUESTION_CODE],
        [CITY_QUESTION_CODE]: selectedLocation[CITY_QUESTION_CODE],
        [REGION_QUESTION_CODE]: selectedLocation[REGION_QUESTION_CODE],
        [ZIP_CODE_QUESTION_CODE]: selectedLocation[ZIP_CODE_QUESTION_CODE],
        [COUNTRY_QUESTION_CODE]: selectedLocation[COUNTRY_QUESTION_CODE],
      });
    } else {
      form.setFieldsValue({
        [ADDRESS_LINE_1_QUESTION_CODE]: '',
        [ADDRESS_LINE_2_QUESTION_CODE]: '',
        [CITY_QUESTION_CODE]: '',
        [REGION_QUESTION_CODE]: '',
        [ZIP_CODE_QUESTION_CODE]: '',
        [COUNTRY_QUESTION_CODE]: '',
      });
    }
  };

  const formatFormValues = (values) => {
    const answers = [];

    questions.forEach((question) => {
      const questionId = question.filingQuestionId;
      const questionCode = question.filingQuestionCode;
      if (values[questionCode]) {
        answers.push({
          filingQuestionId: questionId,
          answer: values[questionCode],
        });
      }
    });

    // Create request payload
    return {
      filingFrequencyId: values.filingFrequencyId,
      effDate: values.effDate,
      locationCode: values.locationCode,
      filingMethodId: values.filingMethodId,
      twoFactorAuthForwardEmail: values.twoFactorAuthForwardEmail,
      answers: answers,
    };
  };
  const stateRequiredQuestions = questions.filter(
    (question) =>
      !isEfileQuestion(question) &&
      !isCompanyInformationQuestion(question) &&
      !isAddressQuestion(question) &&
      !isTwoFactorAuthQuestion(question) &&
      !isTwoFactorAuthQuestion(question)
  );
  const efileQuestions = questions.filter(isEfileQuestion);
  const twoFactorAuthQuestions = [...questions.filter(isTwoFactorAuthQuestion)];
  const companyInformationQuestions = questions.filter(
    isCompanyInformationQuestion
  );
  const addressQuestions = questions.filter(isAddressQuestion);

  // antd reads initialValues only when the form mounts, so wait until the
  // caller's data (such as a saved request's answers) has loaded too.
  if (loading || isLoadingLocations || isLoadingFilingCalendarMetadata) {
    return <FormLoading />;
  }

  return (
    <Form
      form={form}
      layout="vertical"
      name="returnSetupForm"
      wrapperCol={{ span: 16 }}
      initialValues={formInitialValues}
      scrollToFirstError={{ behavior: 'smooth', block: 'center' }}
      onFinish={(values) => {
        const formattedFormValues = formatFormValues(values);
        onFinish(formattedFormValues);
      }}
    >
      <Divider orientation="left" orientationMargin="0">
        State required information
      </Divider>
      {stateRequiredQuestions.map((question) => (
        <ReturnQuestion key={question?.filingQuestionCode} {...question} />
      ))}
      <FilingFrequency
        formFilingFrequencies={formFilingFrequencies}
        selectedFilingFrequency={selectedFilingFrequency}
      />
      {filingMethods.some((method) => method.filingMethod === 'Electronic') && (
        <EfileCredentialVerification
          form={form}
          companyId={companyId}
          taxFormCode={taxFormCode}
          dorWebsite={dorWebsite}
          efileQuestions={efileQuestions}
          canValidateEfileCredentials={canValidateEfileCredentials}
        />
      )}
      {isTwoFactorAuthRequired && (
        <TwoFactorAuth
          dorWebsite={dorWebsite}
          twoFactorAuthQuestions={twoFactorAuthQuestions}
          twoFactorAlias={twoFactorAlias}
        />
      )}
      {/*Render locations if we have a consolidated return*/}
      <Locations
        outletReportingMethod={outletReportingMethod}
        isLoadingLocations={isLoadingLocations}
        didErrorLocations={didErrorLocations}
        locationList={locationList}
      />
      <Divider orientation="left" orientationMargin="0">
        Company information
      </Divider>
      {companyInformationQuestions.map((question) => (
        <ReturnQuestion key={question?.filingQuestionCode} {...question} />
      ))}
      {addressQuestions.map((question) => (
        <ReturnQuestion key={question?.filingQuestionCode} {...question} />
      ))}
    </Form>
  );
});

ReturnForm.displayName = 'ReturnForm';

export default ReturnForm;
