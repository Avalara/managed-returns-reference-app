import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@apollo/client';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  notification,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';

import { EU_COUNTRIES } from '../shared/EUCountries.js';
import { vatRegistrationApplications as VAT_REGISTRATION_APPLICATIONS } from '../../graphql/queries';
import RegistrationActionLoop from './RegistrationActionLoop.jsx';

const { Paragraph, Text } = Typography;

const COUNTRY_OPTIONS = EU_COUNTRIES.map((c) => ({
  value: c.code,
  label: `${c.name} (${c.code})`,
}));

const RegistrationApplicationPanel = () => {
  const [jurisdiction, setJurisdiction] = useState('GB');
  const [applicationId, setApplicationId] = useState(null);

  const {
    data: appsData,
    loading: appsLoading,
    error: appsError,
    refetch: refetchApps,
  } = useQuery(VAT_REGISTRATION_APPLICATIONS, {
    variables: { jurisdiction },
    fetchPolicy: 'network-only',
  });

  const applications = useMemo(
    () => appsData?.vatRegistrationApplications || [],
    [appsData]
  );

  useEffect(() => {
    if (!applications.length) return;
    if (applicationId) {
      const stillExists = applications.some((a) => a.id === applicationId);
      if (stillExists) return;
      notification.info({
        message: 'Selected application no longer available',
        description:
          'It may have been finalized or removed from the list. Selecting another application that needs information.',
        placement: 'topRight',
      });
    }
    const match =
      applications.find((a) => a.applicationStatus === 'Information Needed') ||
      applications[0];
    setApplicationId(match?.id || null);
  }, [applications, applicationId]);

  const selectedApplication = applications.find((a) => a.id === applicationId);

  return (
    <>
      <Card
        title="Registration application"
        extra={
          <Button loading={appsLoading} onClick={() => refetchApps()}>
            Refresh applications
          </Button>
        }
        style={{ marginBottom: 16 }}
      >
        <Paragraph type="secondary">
          Every VAT registration — whether it&rsquo;s a brand-new application or
          a transfer of an existing VAT number — is tracked as a{' '}
          <Text code>RegistrationApplication</Text> with a sequence of pending
          steps. A step can belong to either persona: the customer (fill in
          fields or upload a document via{' '}
          <Text code>vatRegistrationApplicationActions</Text> /{' '}
          <Text code>vatSubmitRegistration</Text>) or an agent reviewing and
          approving something (
          <Text code>vatGetOpenRegistrationAgentTasks</Text> /{' '}
          <Text code>vatCompleteRegistrationAgentTask</Text>). Registration
          genuinely alternates between the two — this panel automatically checks
          whichever side currently has pending work and shows it below.
        </Paragraph>
        <Space style={{ marginBottom: 12 }} wrap>
          <Select
            style={{ width: 200 }}
            value={jurisdiction}
            options={COUNTRY_OPTIONS}
            showSearch
            optionFilterProp="label"
            onChange={(v) => {
              setJurisdiction(v);
              setApplicationId(null);
            }}
          />
          <Select
            style={{ width: 420 }}
            placeholder="Select a registration application"
            loading={appsLoading}
            value={applicationId}
            onChange={setApplicationId}
            options={applications.map((a) => ({
              value: a.id,
              label: `${a.applicationName || a.id} — ${
                a.applicationStatus || 'Unknown'
              }`,
            }))}
            notFoundContent={
              appsLoading ? (
                <Spin size="small" />
              ) : (
                <Text type="secondary">
                  No applications found for {jurisdiction}.
                </Text>
              )
            }
          />
        </Space>
        {appsError && (
          <Alert
            type="error"
            showIcon
            message={appsError.message}
            style={{ marginBottom: 12 }}
          />
        )}
        {selectedApplication && (
          <Descriptions size="small" column={2}>
            <Descriptions.Item label="Application ID">
              <Text code>{selectedApplication.id}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag
                color={
                  selectedApplication.applicationStatus === 'Information Needed'
                    ? 'warning'
                    : 'blue'
                }
              >
                {selectedApplication.applicationStatus}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        )}
      </Card>

      <RegistrationActionLoop
        applicationId={applicationId}
        jurisdiction={jurisdiction}
      />
    </>
  );
};

export default RegistrationApplicationPanel;
