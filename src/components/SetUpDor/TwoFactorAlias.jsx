import { useEffect } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  notification,
  Typography,
} from 'antd';

import { dorTwoFactorSettings as TWO_FACTOR_SETTINGS } from '../../graphql/queries';
import { dorUpdateTwoFactorAlias as UPDATE_TWO_FACTOR_ALIAS } from '../../graphql/mutations';

const { Title, Paragraph, Text } = Typography;

// One 2FA forwarding alias per company, shared by every authority it onboards.
const TwoFactorAlias = ({ companyId }) => {
  const [form] = Form.useForm();
  const { loading, error, data } = useQuery(TWO_FACTOR_SETTINGS, {
    variables: { id: parseInt(companyId) },
    skip: !companyId,
    // Company-level and independent of the state, so load it once.
    fetchPolicy: 'cache-first',
  });
  const [updateAlias, { loading: saving }] = useMutation(
    UPDATE_TWO_FACTOR_ALIAS,
    { refetchQueries: [TWO_FACTOR_SETTINGS] }
  );

  const alias = data?.companies?.value?.[0]?.twoFactorSettings?.alias;

  useEffect(() => {
    if (alias?.email) form.setFieldsValue({ email: alias.email });
  }, [alias, form]);

  const handleSave = async ({ email }) => {
    try {
      const { data: result } = await updateAlias({
        variables: { input: { companyId: String(companyId), email } },
      });
      const { success, message } = result.updateCompanyTwoFactorAlias;
      if (success) {
        notification.success({
          message: 'Forwarding email updated',
          placement: 'topRight',
        });
      } else {
        notification.error({
          message: 'Could not update forwarding email',
          description: message,
          placement: 'topRight',
        });
      }
    } catch (e) {
      notification.error({
        message: 'Could not update forwarding email',
        description: e.message,
        placement: 'topRight',
      });
    }
  };

  return (
    <Card loading={loading}>
      <Title level={2}>Two-factor authentication codes</Title>
      <Paragraph>
        Some tax authorities send a code by email each time we sign in. They
        send it to your company&#39;s alias address, and we forward it to the
        email below. The alias is shared by every tax authority you connect.
      </Paragraph>
      {error && (
        <Alert
          type="error"
          showIcon
          message="We could not load the two-factor settings."
          style={{ marginBottom: 16 }}
        />
      )}
      {alias && (
        <Paragraph>
          Alias address: <Text copyable>{alias.alias}</Text>
        </Paragraph>
      )}
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSave}
        style={{ maxWidth: 420 }}
      >
        <Form.Item
          name="email"
          label="Forward codes to"
          rules={[
            { required: true, message: 'Enter an email address' },
            { type: 'email', message: 'Enter a valid email address' },
          ]}
        >
          <Input disabled={!alias} />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          loading={saving}
          disabled={!alias}
        >
          Save
        </Button>
      </Form>
    </Card>
  );
};

export default TwoFactorAlias;
