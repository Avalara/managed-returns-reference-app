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

import { Form, Select } from 'antd';
import React from 'react';

const FilingFrequency = ({
  formFilingFrequencies,
  selectedFilingFrequency,
}) => {
  // TODO : remove upperCase after https://avalara.atlassian.net/browse/RAAS-17961
  const filingFrequencyOptions = (formFilingFrequencies || []).reduce(
    (acc, item) => {
      if (item?.filingFrequency) {
        const key = item.filingFrequency.toUpperCase();
        acc[key] = item.filingPeriodDates || [];
      }
      return acc;
    },
    {}
  );

  return (
    <>
      <Form.Item
        label="Filing Frequency"
        name="filingFrequencyId"
        rules={[
          { required: true, message: 'Please select a filing frequency' },
        ]}
      >
        <Select placeholder="Select filing frequency" style={{ width: '100%' }}>
          {Object.keys(filingFrequencyOptions)?.map((freq) => (
            <Select.Option key={freq} value={freq}>
              {freq}
            </Select.Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        label="Filing Period"
        name="effDate"
        rules={[{ required: true, message: 'Please select a filing period' }]}
      >
        <Select
          placeholder="Select filing period"
          disabled={!selectedFilingFrequency}
          style={{ width: '100%' }}
        >
          {filingFrequencyOptions?.[selectedFilingFrequency]?.map(
            (period, index) => (
              <Select.Option
                key={index}
                value={period.transactionalPeriodStart}
              >
                {period.description}
              </Select.Option>
            )
          )}
        </Select>
      </Form.Item>
    </>
  );
};

export default FilingFrequency;
