import React from 'react';
import { Form, Radio, Input, Checkbox } from 'antd';
import { CustomTooltip } from '../shared/index.js';
import { EyeInvisibleOutlined, EyeTwoTone } from '@ant-design/icons';
import { isTwoFactorAuthQuestion } from './returns-set-up-helper';

const ReturnQuestion = ({
  dataType,
  question,
  filingQuestionId,
  filingQuestionCode,
  destination,
  value,
  onChange,
  required = false,
  helpText,
  regex,
  regexErrorMessage = 'The input format is invalid',
  hasFeedback = false,
  validateStatus,
  statusText,
}) => {
  // Create label with optional tooltip if helpText is provided
  const labelWithHelp = (
    <span>
      {question}{' '}
      {helpText && (
        <CustomTooltip title={helpText} dangerouslySetInnerHTML={true} />
      )}
    </span>
  );

  // Create validation rules
  const createRules = () => {
    const rules = [];

    if (required) {
      // For checkboxes (TwoFactorAuthEmail), we need special validation
      if (
        dataType === 'BOOLEAN' &&
        isTwoFactorAuthQuestion({ filingQuestionCode })
      ) {
        rules.push({
          validator: (_, value) => {
            if (value === true) {
              return Promise.resolve();
            }
            return Promise.reject(
              new Error(
                'Please confirm that you have updated your email address'
              )
            );
          },
        });
      } else {
        rules.push({
          required: true,
          message: `Please answer this question`,
        });
      }
    }

    if (regex && dataType === 'STRING') {
      rules.push({
        pattern: new RegExp(regex),
        message: regexErrorMessage,
      });
    }

    return rules;
  };

  if (dataType === 'BOOLEAN') {
    // For two-factor authentication confirmation, use a single checkbox
    if (isTwoFactorAuthQuestion({ filingQuestionCode })) {
      return (
        <Form.Item
          name={filingQuestionCode}
          rules={createRules()}
          help={statusText}
          hasFeedback={hasFeedback}
          validateStatus={validateStatus}
          valuePropName="checked"
        >
          <Checkbox
            checked={value}
            onChange={(e) => onChange && onChange(e.target.checked)}
          >
            {labelWithHelp}
          </Checkbox>
        </Form.Item>
      );
    }

    // For other boolean questions, use Yes/No radio buttons
    return (
      <Form.Item
        label={labelWithHelp}
        name={filingQuestionCode}
        rules={createRules()}
        help={statusText}
        hasFeedback={hasFeedback}
        validateStatus={validateStatus}
      >
        <Radio.Group
          value={value}
          onChange={(e) => onChange && onChange(e.target.value)}
        >
          <Radio value={true}>Yes</Radio>
          <Radio value={false}>No</Radio>
        </Radio.Group>
      </Form.Item>
    );
  } else if (dataType === 'STRING') {
    return (
      <Form.Item
        label={labelWithHelp}
        name={filingQuestionCode}
        rules={createRules()}
        help={statusText}
        hasFeedback={hasFeedback}
        validateStatus={validateStatus}
      >
        <Input
          value={value}
          onChange={(e) => onChange && onChange(e.target.value)}
          placeholder="Enter your answer"
        />
      </Form.Item>
    );
  } else if (dataType === 'PASSWORD') {
    return (
      <Form.Item
        label={labelWithHelp}
        name={filingQuestionCode}
        rules={createRules()}
        help={statusText}
        hasFeedback={hasFeedback}
        validateStatus={validateStatus}
      >
        <Input.Password
          value={value}
          onChange={(e) => onChange && onChange(e.target.value)}
          placeholder="Enter your password"
          iconRender={(visible) =>
            visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
          }
        />
      </Form.Item>
    );
  }

  // For other data types, return null for now
  return null;
};

export default ReturnQuestion;
