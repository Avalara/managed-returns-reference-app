import React from 'react';
import { Divider, Form, Input } from 'antd';
import ReturnQuestion from './ReturnQuestion';

const TwoFactorAuth = ({
  dorWebsite,
  twoFactorAuthQuestions,
  twoFactorAlias,
}) => {
  if (!twoFactorAuthQuestions || twoFactorAuthQuestions.length === 0)
    return null;
  return (
    <>
      <Divider orientation="left" orientationMargin="0">
        Two-factor authentication
      </Divider>
      <p>
        Log into your{' '}
        <a href={dorWebsite} target="_blank" rel="noreferrer">
          tax authority website
        </a>{' '}
        and change two-factor authentication prompt to Avalara&#39;s email
        address: {twoFactorAlias && <strong>{twoFactorAlias}</strong>}
      </p>
      {twoFactorAuthQuestions.map((question) => (
        <ReturnQuestion key={question?.filingQuestionCode} {...question} />
      ))}
      <Form.Item
        label="Where would you like Avalara to send a copy of all two-factor authentication emails?"
        name="twoFactorAuthForwardEmail"
      >
        <Input />
      </Form.Item>
    </>
  );
};

export default TwoFactorAuth;
