import { useMemo, useState } from 'react';
import { useMutation, useLazyQuery, useQuery } from '@apollo/client';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  Layout,
  notification,
  Row,
  Select,
  Tag,
  Typography,
} from 'antd';
import { useOutletContext } from 'react-router-dom';

import BreadcrumbMenu from '../BreadCrumbMenu';
import { PageHeader } from '../shared';
import {
  MERCHANT_ADDRESS_COUNTRIES,
  EU_DEFAULT_COUNTRY,
} from '../shared/EUCountries.js';
import { vatCreateMerchant as VAT_CREATE_MERCHANT } from '../../graphql/mutations';
import {
  vatMerchantCredentialsReady as VAT_CREDS_READY,
  vatDiscovery as VAT_DISCOVERY,
} from '../../graphql/queries';
import { authService } from '../../graphql/auth/index.js';
import config from '../../config.js';

const { Content } = Layout;
const { Title, Paragraph, Text } = Typography;

const EuProvisioning = () => {
  const { setAccountId, setCompanyId, setIsLoggedIn } = useOutletContext();
  const [form] = Form.useForm();

  const [merchantResult, setMerchantResult] = useState(null);
  const [credentialsReady, setCredentialsReady] = useState(false);
  const [pollingCreds, setPollingCreds] = useState(false);
  const [applyingCreds, setApplyingCreds] = useState(false);

  const [createMerchant, { loading: createMerchantLoading }] =
    useMutation(VAT_CREATE_MERCHANT);
  const [checkCredsReady] = useLazyQuery(VAT_CREDS_READY, {
    fetchPolicy: 'network-only',
  });
  const { data: discoveryData, loading: discoveryLoading } =
    useQuery(VAT_DISCOVERY);

  const registrationTypeOptions = useMemo(
    () =>
      (discoveryData?.vatDiscovery?.availableRegistrations || []).map((r) => ({
        value: r.key,
        label: r.description ? `${r.description} (${r.key})` : r.key,
      })),
    [discoveryData]
  );

  const pollCredentialsReady = async (clientId, clientSecret) => {
    setPollingCreds(true);
    setCredentialsReady(false);
    const maxAttempts = 20;
    const delayMs = 3000;

    // Exchange the NEW merchant credentials for a merchant bearer token.
    // Do NOT persist it to localStorage — the user is still logged in as
    // the Firm. We pass it explicitly on each polling request so
    // `vatMerchantCredentialsReady` runs under the merchant's context.
    let merchantToken;
    try {
      merchantToken = await authService.generateAuthToken(
        clientId,
        clientSecret
      );
    } catch (err) {
      console.warn('Could not obtain merchant token for polling:', err);
      notification.error({
        message: 'Could not authenticate as the new merchant',
        description:
          'Readiness polling requires a token issued for the new merchant credentials.',
        placement: 'topRight',
      });
      setPollingCreds(false);
      return false;
    }

    if (!merchantToken) {
      setPollingCreds(false);
      return false;
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const { data } = await checkCredsReady({
          context: {
            headers: {
              authorization: `Bearer ${merchantToken}`,
            },
          },
        });
        if (data?.vatMerchantCredentialsReady) {
          setCredentialsReady(true);
          setPollingCreds(false);
          return true;
        }
      } catch (err) {
        console.warn('Credentials readiness poll failed:', err);
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    setPollingCreds(false);
    return false;
  };

  const onFinish = async () => {
    try {
      const values = form.getFieldsValue();

      // The backend requires `String` for optional fields when present; it
      // rejects explicit nulls ("Line2 must be of type string", etc.). Omit
      // the field entirely when the user hasn't provided a value.
      const trimmed = (v) => (typeof v === 'string' ? v.trim() : v);
      const opt = (obj, key, value) => {
        const v = trimmed(value);
        if (v) obj[key] = v;
      };

      const legalAddress = {
        line1: values.line1,
        city: values.city,
        country: values.country,
        postalCode: values.postalCode,
      };
      opt(legalAddress, 'line2', values.line2);
      opt(legalAddress, 'region', values.region);

      const contact = {
        name: {
          givenName: values.firstName,
          familyName: values.lastName,
        },
        email: values.email,
        contactTypes: ['Primary'],
      };
      opt(contact, 'jobTitle', values.jobTitle);
      opt(contact, 'telephone', values.telephone);

      const customer = {
        name: values.accountName,
        legalAddress,
        contacts: [contact],
      };
      opt(customer, 'website', values.website);

      const input = {
        connectorId: config.VAT_CONNECTOR_ID,
        customer,
        registrationType: values.registrationType,
        additionalFields: {
          isTestAccount: true,
        },
      };

      const result = await createMerchant({ variables: { input } });
      const payload = result?.data?.vatCreateMerchant;

      if (payload?.errors?.length) {
        notification.error({
          message: 'Failed to provision merchant',
          description: payload.errors.map((e) => e.message).join('; '),
          placement: 'topRight',
          duration: 0,
        });
        return;
      }

      setMerchantResult(payload);

      notification.success({
        message: 'EU merchant provisioned',
        description: `Account linked. Client ID: ${payload.clientId}`,
        placement: 'topRight',
        duration: 5,
      });

      if (payload?.clientId && payload?.clientSecret) {
        pollCredentialsReady(payload.clientId, payload.clientSecret);
      }
    } catch (error) {
      notification.error({
        message: 'Failed to provision merchant',
        description: error.message,
        placement: 'topRight',
        duration: 0,
      });
    }
  };

  const useMerchantCredentials = async () => {
    if (!merchantResult?.clientId || !merchantResult?.clientSecret) return;
    setApplyingCreds(true);
    try {
      // Exchange the new merchant credentials for a token and cache it as the
      // active access_token right away. Just swapping clientId/clientSecret
      // in localStorage isn't enough on its own: the auth link only refreshes
      // the token once the *current* one expires, so without this the app
      // would silently keep using whichever identity was logged in before
      // (e.g. the Firm-level login used to create this merchant) until that
      // token happened to expire on its own, up to an hour later.
      const token = await authService.generateAuthToken(
        merchantResult.clientId,
        merchantResult.clientSecret
      );
      authService.setToken(token);

      localStorage.setItem('clientId', merchantResult.clientId);
      localStorage.setItem('clientSecret', merchantResult.clientSecret);
      localStorage.removeItem('companyId');
      setAccountId(merchantResult.clientId);
      setCompanyId('');
      setIsLoggedIn(true);
      notification.success({
        message: 'Credentials applied',
        description:
          'The new merchant credentials are now active. Proceed to the EU returns flow.',
        placement: 'topRight',
      });
    } catch (err) {
      notification.error({
        message: 'Could not switch to the new merchant credentials',
        description: err.message,
        placement: 'topRight',
      });
    } finally {
      setApplyingCreds(false);
    }
  };

  const countryOptions = MERCHANT_ADDRESS_COUNTRIES.map((c) => ({
    value: c.code,
    label: `${c.name} (${c.code})`,
  }));

  return (
    <>
      <PageHeader>
        <BreadcrumbMenu />
        <Content>
          <Title level={1}>EU Provisioning</Title>
          <Paragraph>
            Create a new EU VAT merchant (Client Account) under your Firm
            account. The new merchant receives Client credentials and is ready
            for VAT registration setup.
          </Paragraph>
        </Content>
      </PageHeader>

      <Content>
        <Layout>
          <Card title="Merchant details">
            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              initialValues={{ country: EU_DEFAULT_COUNTRY }}
              autoComplete="off"
            >
              <Row gutter={24}>
                <Col span={11}>
                  <Form.Item
                    name="accountName"
                    label="Merchant legal name"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="website" label="Website">
                    <Input placeholder="https://example.com" />
                  </Form.Item>
                  <Form.Item
                    name="registrationType"
                    label="Registration type"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Select
                      loading={discoveryLoading}
                      placeholder="Select a registration type"
                      options={registrationTypeOptions}
                      showSearch
                      optionFilterProp="label"
                    />
                  </Form.Item>
                  <Form.Item
                    name="firstName"
                    label="Primary contact first name"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item
                    name="lastName"
                    label="Primary contact last name"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="jobTitle" label="Job title">
                    <Input />
                  </Form.Item>
                  <Form.Item
                    name="email"
                    label="Email"
                    rules={[
                      { required: true, message: 'Required' },
                      { type: 'email', message: 'Enter a valid email' },
                    ]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="telephone" label="Telephone">
                    <Input />
                  </Form.Item>
                </Col>

                <Col
                  span={2}
                  style={{ display: 'flex', justifyContent: 'center' }}
                >
                  <Divider type="vertical" style={{ height: '100%' }} />
                </Col>

                <Col span={11}>
                  <Form.Item
                    name="line1"
                    label="Address line 1"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="line2" label="Address line 2">
                    <Input />
                  </Form.Item>
                  <Form.Item
                    name="city"
                    label="City"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="region" label="Region / County">
                    <Input />
                  </Form.Item>
                  <Form.Item
                    name="postalCode"
                    label="Postal code"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item
                    name="country"
                    label="Country"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <Select
                      options={countryOptions}
                      showSearch
                      filterOption={(input, option) =>
                        option.label.toLowerCase().includes(input.toLowerCase())
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Divider />
              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={createMerchantLoading}
                >
                  Create merchant
                </Button>
              </Form.Item>
            </Form>
          </Card>

          {merchantResult && (
            <Card title="Merchant credentials" style={{ marginTop: 24 }}>
              <Paragraph>
                Store these credentials securely. They are required to call
                merchant-scoped VAT operations.
              </Paragraph>
              <Paragraph>
                <Text strong>Client ID: </Text>
                <Text code>{merchantResult.clientId}</Text>
              </Paragraph>
              <Paragraph>
                <Text strong>Client Secret: </Text>
                <Text code>{merchantResult.clientSecret}</Text>
              </Paragraph>

              <Alert
                style={{ marginBottom: 16 }}
                type={
                  credentialsReady
                    ? 'success'
                    : pollingCreds
                      ? 'info'
                      : 'warning'
                }
                showIcon
                message={
                  credentialsReady
                    ? 'Merchant credentials are ready'
                    : pollingCreds
                      ? 'Polling merchant credential readiness…'
                      : 'Credentials may not be immediately usable. Click "Check readiness".'
                }
              />

              <Button
                type="primary"
                ghost
                onClick={() =>
                  pollCredentialsReady(
                    merchantResult.clientId,
                    merchantResult.clientSecret
                  )
                }
                loading={pollingCreds}
                style={{ marginRight: 12 }}
              >
                Check readiness
              </Button>
              <Button
                type="primary"
                onClick={useMerchantCredentials}
                disabled={!credentialsReady}
                loading={applyingCreds}
              >
                Use these credentials
              </Button>
            </Card>
          )}
        </Layout>
      </Content>
    </>
  );
};

export default EuProvisioning;
