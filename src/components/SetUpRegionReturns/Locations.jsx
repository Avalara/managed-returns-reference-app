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

import { Alert, Divider, Form, Select, Skeleton, Typography } from 'antd';
import React from 'react';

const { Text } = Typography;

const Locations = ({
  outletReportingMethod,
  isLoadingLocations,
  didErrorLocations,
  locationList,
}) => {
  if (!outletReportingMethod) {
    return null;
  }

  const methodUpper = outletReportingMethod?.toUpperCase();
  const isConsolidated = methodUpper === 'CONSOLIDATED';
  const isDuplicate = methodUpper === 'DUPLICATE';

  const renderConsolidatedContent = () => (
    <div style={{ marginTop: '16px' }}>
      <Text strong>
        These are all the locations that you are filing in this return:
      </Text>
      {locationList.length === 0 ? (
        <div style={{ marginTop: '8px' }}>
          <Text type="secondary">No locations found for this company.</Text>
        </div>
      ) : (
        <ul style={{ marginTop: '8px', paddingLeft: '20px' }}>
          {locationList.map((location) => (
            <li key={location.locationCode}>
              <Text>
                {location.label}
                {location.isDefault && <Text type="secondary"> (Default)</Text>}
              </Text>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderDuplicateContent = () => (
    <Form.Item label={'Location'} name="locationCode">
      <Select placeholder="Select location code">
        <Select.Option value={''}>All locations</Select.Option>
        {locationList.map((location) => (
          <Select.Option key={location.value} value={location.value}>
            {location.label}
          </Select.Option>
        ))}
      </Select>
    </Form.Item>
  );

  const renderContent = () => {
    if (isLoadingLocations) {
      return <Skeleton active paragraph={{ rows: 1 }} />;
    }
    if (didErrorLocations) {
      return (
        <Alert
          message="Error loading locations"
          description={didErrorLocations.message}
          type="error"
          showIcon
        />
      );
    }

    if (isConsolidated) {
      return renderConsolidatedContent();
    }
    if (isDuplicate) {
      return renderDuplicateContent();
    }

    return null;
  };

  return (
    <>
      {(isConsolidated || isDuplicate) && (
        <>
          <Divider orientation="left" orientationMargin="0">
            Locations
          </Divider>
          {renderContent()}
        </>
      )}
    </>
  );
};

export default Locations;
