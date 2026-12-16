import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  DatePicker,
  Descriptions,
  Divider,
  Form,
  Layout,
  Modal,
  notification,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';

import BreadcrumbMenu from '../BreadCrumbMenu';
import { PageHeader } from '../shared';
import RegistrationApplicationPanel from './RegistrationApplicationPanel';
import {
  VAT_RETURN_TYPES,
  VAT_FILING_FREQUENCIES,
} from '../shared/EUCountries.js';
import { vatReturnPeriods as VAT_RETURN_PERIODS } from '../../graphql/queries';
import {
  vatCreateReturnObligation as VAT_CREATE_OBLIGATION,
  vatCreateReturnPeriod as VAT_CREATE_PERIOD,
} from '../../graphql/mutations';

const { Content } = Layout;
const { Title, Paragraph, Text } = Typography;

// Obligation/period auto-creation (GB Transfer creates the obligation
// automatically but not the period; DE and GB New create the obligation
// manually but its periods then auto-generate) can lag a little — poll a
// few times before falling back to the manual "create" action.
const POLL_ATTEMPTS = 4;
const POLL_INTERVAL_MS = 15000;

const hasIncompleteState = (regs) =>
  regs.some(
    (reg) =>
      !(reg.obligations || []).length ||
      (reg.obligations || []).some((ob) => !(ob.returnPeriods || []).length)
  );

const CreateObligationModal = ({ open, onClose, registration, onCreated }) => {
  const [form] = Form.useForm();
  const [createObligation, { loading }] = useMutation(VAT_CREATE_OBLIGATION);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const parsedRegistrationId = parseInt(registration?.id, 10);
      if (!parsedRegistrationId || Number.isNaN(parsedRegistrationId)) {
        notification.error({
          message: 'Registration ID required',
          description:
            'Enter a valid numeric registration ID before creating an obligation.',
          placement: 'topRight',
        });
        return;
      }
      const input = {
        registrationId: parsedRegistrationId,
        returnType: values.returnType,
        frequency: values.frequency,
      };
      await createObligation({ variables: { input } });
      notification.success({
        message: 'Return obligation created',
        placement: 'topRight',
      });
      form.resetFields();
      onCreated?.();
      onClose();
    } catch (err) {
      if (err?.errorFields) return;
      notification.error({
        message: 'Failed to create obligation',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  return (
    <Modal
      title={`Create return obligation — Registration ${registration?.id}`}
      open={open}
      onOk={handleSubmit}
      confirmLoading={loading}
      onCancel={onClose}
      okText="Create"
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="returnType"
          label="Return type"
          rules={[{ required: true, message: 'Required' }]}
        >
          <Select options={VAT_RETURN_TYPES} />
        </Form.Item>
        <Form.Item
          name="frequency"
          label="Filing frequency"
          rules={[{ required: true, message: 'Required' }]}
        >
          <Select options={VAT_FILING_FREQUENCIES} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

const CreatePeriodModal = ({ open, onClose, obligation, onCreated }) => {
  const [form] = Form.useForm();
  const [createPeriod, { loading }] = useMutation(VAT_CREATE_PERIOD);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const input = {
        returnObligationId: parseInt(obligation.id, 10),
        startDate: values.startDate.format('YYYY-MM-DD'),
        endDate: values.endDate.format('YYYY-MM-DD'),
        deadline: values.deadline.format('YYYY-MM-DD'),
      };
      await createPeriod({ variables: { input } });
      notification.success({
        message: 'Return period created',
        placement: 'topRight',
      });
      form.resetFields();
      onCreated?.();
      onClose();
    } catch (err) {
      if (err?.errorFields) return;
      notification.error({
        message: 'Failed to create return period',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  return (
    <Modal
      title={`Create return period — Obligation ${obligation?.id}`}
      open={open}
      onOk={handleSubmit}
      confirmLoading={loading}
      onCancel={onClose}
      okText="Create"
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="startDate"
          label="Start date"
          rules={[{ required: true, message: 'Required' }]}
        >
          <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
        </Form.Item>
        <Form.Item
          name="endDate"
          label="End date"
          rules={[{ required: true, message: 'Required' }]}
        >
          <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
        </Form.Item>
        <Form.Item
          name="deadline"
          label="Filing deadline"
          rules={[{ required: true, message: 'Required' }]}
        >
          <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

const RegistrationObligationsPanel = ({
  registration,
  checking,
  onRefetch,
  onChanged,
}) => {
  const [obligationModalOpen, setObligationModalOpen] = useState(false);
  const [periodModalObligation, setPeriodModalObligation] = useState(null);
  const obligations = registration.obligations || [];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button
          type="primary"
          size="small"
          onClick={() => setObligationModalOpen(true)}
        >
          Add obligation
        </Button>
        <Button size="small" onClick={onRefetch}>
          Refresh
        </Button>
      </Space>
      {!obligations.length ? (
        checking ? (
          <Space>
            <Spin size="small" />
            <Text type="secondary">
              Checking for an automatically created obligation…
            </Text>
          </Space>
        ) : (
          <Paragraph type="secondary">
            No return obligations yet. Click “Add obligation” to create one.
          </Paragraph>
        )
      ) : (
        obligations.map((ob) => {
          const periods = ob.returnPeriods || [];
          const returnType = periods[0]?.returnType;
          return (
            <Card
              key={ob.id}
              size="small"
              style={{ marginBottom: 8 }}
              title={
                <Space>
                  {returnType && <Tag color="blue">{returnType}</Tag>}
                  <Tag>{ob.frequency}</Tag>
                  <Text type="secondary">Obligation #{ob.id}</Text>
                </Space>
              }
            >
              {!periods.length ? (
                checking ? (
                  <Space>
                    <Spin size="small" />
                    <Text type="secondary">
                      Checking for automatically created return periods…
                    </Text>
                  </Space>
                ) : (
                  <Space direction="vertical" size={8}>
                    <Paragraph type="secondary" style={{ margin: 0 }}>
                      No return periods yet for this obligation.
                    </Paragraph>
                    <Button
                      size="small"
                      onClick={() => setPeriodModalObligation(ob)}
                    >
                      Create period
                    </Button>
                  </Space>
                )
              ) : (
                <Table
                  size="small"
                  rowKey="id"
                  pagination={false}
                  dataSource={periods}
                  columns={[
                    {
                      title: 'Period',
                      dataIndex: 'startDate',
                      render: (_, row) =>
                        row.startDate && row.endDate
                          ? `${dayjs(row.startDate).format('DD MMM YYYY')} → ${dayjs(
                              row.endDate
                            ).format('DD MMM YYYY')}`
                          : '—',
                    },
                    { title: 'Return type', dataIndex: 'returnType' },
                    {
                      title: 'Deadline',
                      dataIndex: 'deadline',
                      render: (v) => (v ? dayjs(v).format('DD MMM YYYY') : '—'),
                    },
                    {
                      title: 'Nil return',
                      dataIndex: 'isNilReturn',
                      render: (v) => (v ? 'Yes' : 'No'),
                    },
                  ]}
                />
              )}
            </Card>
          );
        })
      )}
      <CreateObligationModal
        open={obligationModalOpen}
        onClose={() => setObligationModalOpen(false)}
        registration={registration}
        onCreated={() => onChanged?.()}
      />
      <CreatePeriodModal
        open={!!periodModalObligation}
        onClose={() => setPeriodModalObligation(null)}
        obligation={periodModalObligation}
        onCreated={() => onChanged?.()}
      />
    </>
  );
};

const EuRegistrations = () => {
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [checking, setChecking] = useState(true);

  const registrationsQuery = useQuery(VAT_RETURN_PERIODS, {
    fetchPolicy: 'cache-and-network',
  });

  const registrations = useMemo(
    () => registrationsQuery.data?.vatReturnPeriods?.registrations || [],
    [registrationsQuery.data]
  );

  // After a manual "create obligation"/"create period" action, give the
  // dependent step (e.g. periods after a manually-created obligation) the
  // same grace window to auto-appear before offering another manual button.
  const restartChecking = () => {
    setCheckAttempt(0);
    setChecking(true);
    registrationsQuery.refetch();
  };

  useEffect(() => {
    if (registrationsQuery.loading) return;
    if (!hasIncompleteState(registrations)) {
      setChecking(false);
      return;
    }
    if (checkAttempt >= POLL_ATTEMPTS) {
      setChecking(false);
      return;
    }
    const timer = setTimeout(() => {
      setCheckAttempt((a) => a + 1);
      registrationsQuery.refetch();
    }, POLL_INTERVAL_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registrationsQuery.loading, registrations, checkAttempt]);

  return (
    <>
      <PageHeader>
        <BreadcrumbMenu />
        <Content>
          <Title level={1}>EU VAT Registrations</Title>
          <Paragraph>
            Create a VAT registration, work through its pending client and agent
            actions, and manage obligations and return periods.
          </Paragraph>
        </Content>
      </PageHeader>

      <Content>
        <Layout>
          <Tabs
            defaultActiveKey="submit"
            items={[
              {
                key: 'submit',
                label: 'Submit registration',
                children: <RegistrationApplicationPanel />,
              },
              {
                key: 'registrations',
                label: 'Registrations & obligations',
                children: (
                  <Card
                    title="VAT registrations"
                    extra={
                      <Button
                        onClick={() => registrationsQuery.refetch()}
                        loading={registrationsQuery.loading}
                      >
                        Refresh
                      </Button>
                    }
                  >
                    {registrationsQuery.error && (
                      <Alert
                        type="error"
                        showIcon
                        message={registrationsQuery.error.message}
                        style={{ marginBottom: 12 }}
                      />
                    )}

                    {!registrations.length && !registrationsQuery.loading ? (
                      <Paragraph type="secondary">
                        No VAT registrations yet. Submit one via the “Submit
                        registration” tab.
                      </Paragraph>
                    ) : (
                      <Collapse
                        items={registrations.map((reg) => ({
                          key: reg.id,
                          label: (
                            <Row gutter={16} style={{ width: '100%' }}>
                              <Col>
                                <Tag color="geekblue">{reg.jurisdiction}</Tag>
                              </Col>
                              <Col>
                                <Text strong>VAT: </Text>
                                <Text code>{reg.vatNumber || '—'}</Text>
                              </Col>
                              <Col>
                                <Text type="secondary">
                                  Registration #{reg.id}
                                </Text>
                              </Col>
                            </Row>
                          ),
                          children: (
                            <>
                              <Descriptions
                                size="small"
                                column={2}
                                style={{ marginBottom: 16 }}
                              >
                                <Descriptions.Item label="Jurisdiction">
                                  {reg.jurisdiction || '—'}
                                </Descriptions.Item>
                                <Descriptions.Item label="VAT number">
                                  {reg.vatNumber || '—'}
                                </Descriptions.Item>
                                <Descriptions.Item label="VAT number type">
                                  {reg.vatNumberType?.name || '—'}
                                </Descriptions.Item>
                                <Descriptions.Item label="Tax office">
                                  {reg.taxOffice?.name || '—'}
                                </Descriptions.Item>
                                <Descriptions.Item label="Currency">
                                  {reg.taxOffice?.currencyCode || '—'}
                                </Descriptions.Item>
                                <Descriptions.Item label="Bank IBAN">
                                  {reg.taxOffice?.bankIban || '—'}
                                </Descriptions.Item>
                              </Descriptions>

                              <Divider orientation="left" plain>
                                Return obligations & periods
                              </Divider>

                              <RegistrationObligationsPanel
                                registration={reg}
                                checking={checking}
                                onRefetch={() => registrationsQuery.refetch()}
                                onChanged={restartChecking}
                              />
                            </>
                          ),
                        }))}
                      />
                    )}
                  </Card>
                ),
              },
            ]}
          />
        </Layout>
      </Content>
    </>
  );
};

export default EuRegistrations;
