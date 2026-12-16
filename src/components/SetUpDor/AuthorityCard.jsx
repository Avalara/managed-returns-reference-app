import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApolloClient, useMutation } from '@apollo/client';
import {
  Alert,
  Badge,
  Button,
  Card,
  Collapse,
  Descriptions,
  Form,
  Input,
  Modal,
  notification,
  Space,
  Spin,
  Steps,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';

import {
  dorAuthorities as DOR_AUTHORITIES,
  dorTaskStatus as TASK_STATUS,
  filingCalendarRequests as FILING_CALENDAR_REQUESTS,
} from '../../graphql/queries';
import {
  dorGrantAuthorityAccess as GRANT_AUTHORITY_ACCESS,
  dorResumeAuthorityAccess as RESUME_AUTHORITY_ACCESS,
  dorApproveFilingRequests as APPROVE_FILING_REQUESTS,
} from '../../graphql/mutations';
import { getRegionName } from '../shared/USRegions';
import EditReturn from '../SetUpRegionReturns/EditReturn';
import {
  ACCESS_STATUS_BADGE,
  FAILURE_MESSAGES,
  RESUMABLE_FAILURES,
  RESUME_OUTCOMES,
  TASK_STATUS_BADGE,
  getFilingRequestIds,
  isTaskDone,
} from './dorHelpers';

const { Title, Paragraph, Text, Link } = Typography;

// Extraction runs for many minutes, so poll gently.
const POLL_INTERVAL_MS = 30000;

const STEP_CONNECT = 0;
const STEP_EXTRACT = 1;
const STEP_REVIEW = 2;
const STEP_APPROVE = 3;

// Requests that were already approved or denied cannot be approved again.
const isDecided = (row) =>
  ['REQUESTAPPROVED', 'REQUESTDENIED'].includes(row.filingRequestStatusId);

const AuthorityCard = ({ authority, companyId, onChanged }) => {
  const client = useApolloClient();
  const [form] = Form.useForm();

  const [tasks, setTasks] = useState(authority.activeTasks || []);
  const [jobId, setJobId] = useState(null);
  const [failureReason, setFailureReason] = useState(null);
  const [notice, setNotice] = useState(null);
  const [filingRequests, setFilingRequests] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewErrors, setReviewErrors] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [approved, setApproved] = useState(null);
  // The filing request being edited, and a counter that reloads the list.
  const [editingRow, setEditingRow] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const pollTimer = useRef(null);

  const [grantAccess, { loading: granting }] = useMutation(
    GRANT_AUTHORITY_ACCESS
  );
  const [resumeAccess, { loading: resuming }] = useMutation(
    RESUME_AUTHORITY_ACCESS
  );
  const [approveRequests, { loading: approving }] = useMutation(
    APPROVE_FILING_REQUESTS
  );

  const extracting = tasks.length > 0 && !tasks.every(isTaskDone);
  const filingRequestIds = useMemo(() => getFilingRequestIds(tasks), [tasks]);
  const hasFinishedTasks = tasks.length > 0 && tasks.every(isTaskDone);

  // An authority that already has access skips the login and opens on
  // Review, even when it reports no tasks.
  const alreadyConnected = authority.accessStatus === 'ACCESS_GRANTED';

  let currentStep = STEP_CONNECT;
  if (approved) currentStep = STEP_APPROVE + 1;
  else if (extracting) currentStep = STEP_EXTRACT;
  else if (hasFinishedTasks || alreadyConnected) currentStep = STEP_REVIEW;

  // The user can click any step; null follows the flow.
  const [viewStep, setViewStep] = useState(null);
  const shownStep = viewStep ?? currentStep;

  // Fetch the extraction tasks. Without known tasks, look them up on the
  // authority, so a returning user sees earlier extractions.
  const refreshTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      if (tasks.length) {
        const { data } = await client.query({
          query: TASK_STATUS,
          variables: {
            companyId: String(companyId),
            taskIds: tasks.map((task) => task.taskId),
          },
          fetchPolicy: 'network-only',
          errorPolicy: 'all',
        });
        if (data?.taskStatus) setTasks(data.taskStatus);
      } else {
        const { data } = await client.query({
          query: DOR_AUTHORITIES,
          variables: {
            companyId: String(companyId),
            country: authority.country,
            region: authority.region,
            includeDetails: true,
          },
          fetchPolicy: 'network-only',
          errorPolicy: 'all',
        });
        const match = (data?.authorities || []).find(
          (item) => item.id === authority.id
        );
        if (match?.activeTasks?.length) setTasks(match.activeTasks);
      }
    } catch (e) {
      notification.error({
        message: 'Could not check the extraction',
        description: e.message,
        placement: 'topRight',
      });
    } finally {
      setTasksLoading(false);
    }
  }, [client, companyId, tasks, authority]);

  // Entering the Find tax forms step fetches the latest task status.
  const extractActive = shownStep === STEP_EXTRACT;
  useEffect(() => {
    if (extractActive) refreshTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extractActive]);

  useEffect(() => {
    if (!extracting) return undefined;
    pollTimer.current = setTimeout(refreshTasks, POLL_INTERVAL_MS);
    return () => clearTimeout(pollTimer.current);
  }, [extracting, refreshTasks]);

  // Entering the Review or Approve step fetches the filing requests. Rows
  // are the ones the extraction created, or this authority's state when the
  // extraction is not known.
  const idsKey = filingRequestIds.join(',');
  const reviewActive = shownStep === STEP_REVIEW || shownStep === STEP_APPROVE;
  useEffect(() => {
    if (!reviewActive) return undefined;
    let cancelled = false;
    setReviewLoading(true);
    client
      .query({
        query: FILING_CALENDAR_REQUESTS,
        variables: { companyId: parseInt(companyId) },
        fetchPolicy: 'network-only',
        // Keep the data when the API returns it alongside errors.
        errorPolicy: 'all',
      })
      .then(({ data, errors }) => {
        if (cancelled) return;
        setReviewErrors([
          ...new Set((errors || []).map((error) => error.message)),
        ]);
        const wanted = new Set(idsKey ? idsKey.split(',') : []);
        const rows = (
          data?.filingCalendarRequests?.value?.filingRequests?.value || []
        ).filter(
          (row) =>
            row &&
            (wanted.size
              ? wanted.has(String(row.id))
              : row.data?.region === authority.region)
        );
        setFilingRequests(rows);
        const openIds = rows
          .filter((row) => !isDecided(row))
          .map((row) => String(row.id));
        // After an edit, keep the user's selection instead of resetting it.
        setSelectedIds((previous) =>
          reloadKey ? previous.filter((id) => openIds.includes(id)) : openIds
        );
      })
      .catch((e) =>
        setReviewErrors([e.message || 'Could not load the filings.'])
      )
      .finally(() => !cancelled && setReviewLoading(false));
    return () => {
      cancelled = true;
    };
  }, [
    client,
    companyId,
    reviewActive,
    idsKey,
    authority.region,
    approved,
    reloadKey,
  ]);

  // Every return found is already approved, so there is nothing left to do.
  const alreadySetUp =
    filingRequests.length > 0 &&
    filingRequests.every(
      (row) => row.filingRequestStatusId === 'REQUESTAPPROVED'
    );

  // Failed tasks and API errors are rows in the table, next to the data.
  const reviewRows = [
    ...filingRequests.map((row) => ({ ...row, key: String(row.id) })),
    ...tasks
      .filter((task) => task.status === 'Failed')
      .map((task) => ({
        key: `task-${task.taskId}`,
        data: { taxFormCode: task.formCode },
        filingRequestStatusId: 'FAILED',
        error: task.message || 'The extraction failed for this tax form.',
      })),
    ...reviewErrors.map((message, index) => ({
      key: `error-${index}`,
      filingRequestStatusId: 'ERROR',
      error: message,
    })),
  ];

  const handleConnect = async ({ username, password }) => {
    setFailureReason(null);
    setNotice(null);
    try {
      const { data } = await grantAccess({
        variables: {
          input: {
            companyId: String(companyId),
            country: authority.country,
            region: authority.region,
            name: authority.name,
            authMechanism: authority.authMechanism || 'CREDENTIAL_SCRAPE',
            credentials: { username, password },
            triggerSync: true,
          },
        },
      });
      const result = data.grantAuthorityAccess;
      setJobId(result.jobId);
      form.resetFields(['password']);
      if (result.validationStatus !== 'SUCCESS' || result.failureReason) {
        setFailureReason(result.failureReason || 'SYSTEM_FAILURE');
        return;
      }
      // No new extraction starts when the authority already has access, so
      // keep the tasks already found.
      if (result.tasks?.length) setTasks(result.tasks);
      setViewStep(null);
      if (!result.syncTriggered) {
        setNotice(
          'Your login was accepted. This tax authority is already connected, so we did not look for your returns again.'
        );
      }
      onChanged();
    } catch (e) {
      notification.error({
        message: 'Could not connect to the tax authority',
        description: e.message,
        placement: 'topRight',
      });
    }
  };

  const handleResume = async () => {
    try {
      const { data } = await resumeAccess({
        variables: {
          input: {
            companyId: String(companyId),
            country: authority.country,
            region: authority.region,
            jobs: [{ name: authority.name, jobId }],
          },
        },
      });
      const result = data.resumeAuthorityAccess.results?.[0];
      if (result?.tasks?.length) {
        setFailureReason(null);
        setTasks(result.tasks);
        setViewStep(null);
        onChanged();
      }
      setNotice(RESUME_OUTCOMES[result?.outcome] || null);
    } catch (e) {
      notification.error({
        message: 'Could not resume',
        description: e.message,
        placement: 'topRight',
      });
    }
  };

  const handleApprove = () => {
    Modal.confirm({
      title: 'Approve these filings?',
      content: `${selectedIds.length} filing request(s) will become active filing calendars. This cannot be undone.`,
      okText: 'Approve',
      onOk: async () => {
        try {
          const { data } = await approveRequests({
            variables: {
              input: {
                companyId: String(companyId),
                filingRequestIds: selectedIds,
              },
            },
          });
          setApproved(data.approveFilingRequests);
          onChanged();
        } catch (e) {
          notification.error({
            message: 'Could not approve the filings',
            description: e.message,
            placement: 'topRight',
          });
        }
      },
    });
  };

  const accessBadge = ACCESS_STATUS_BADGE[authority.accessStatus] || {
    status: 'default',
    text: authority.accessStatus,
  };

  const formatDate = (value) =>
    value ? dayjs(value).format('MMM D, YYYY') : '—';

  // Answers can only be changed while a request is waiting for approval.
  const editColumn = {
    title: 'Actions',
    key: 'actions',
    render: (_, row) =>
      row.id && !isDecided(row) ? (
        <Button
          type="link"
          size="small"
          disabled={approving}
          onClick={() => setEditingRow(row)}
        >
          Edit
        </Button>
      ) : null,
  };

  // Reload only when the request was really changed, not on a plain close.
  const closeEditor = () => setEditingRow(null);
  const reloadRequests = () => setReloadKey((key) => key + 1);

  const filingColumns = [
    { title: 'Tax form', dataIndex: ['data', 'taxFormCode'] },
    { title: 'Tax authority', dataIndex: ['data', 'taxAuthorityName'] },
    { title: 'Frequency', dataIndex: ['data', 'filingFrequencyId'] },
    {
      title: 'Effective date',
      dataIndex: ['data', 'effDate'],
      render: formatDate,
    },
    {
      title: 'Status',
      dataIndex: 'filingRequestStatusId',
      render: (status) => (
        <Tag color={['FAILED', 'ERROR'].includes(status) ? 'error' : undefined}>
          {status}
        </Tag>
      ),
    },
    {
      title: 'Error',
      dataIndex: 'error',
      render: (error) => error && <Text type="danger">{error}</Text>,
    },
    editColumn,
  ];

  // The Approve step lists what will be approved, so no error column.
  const approveColumns = [
    { title: 'Tax form', dataIndex: ['data', 'taxFormCode'] },
    {
      title: 'State',
      dataIndex: ['data', 'region'],
      render: (region) => (region ? getRegionName(region) : '—'),
    },
    { title: 'Tax authority', dataIndex: ['data', 'taxAuthorityName'] },
    { title: 'Frequency', dataIndex: ['data', 'filingFrequencyId'] },
    {
      title: 'Effective date',
      dataIndex: ['data', 'effDate'],
      render: formatDate,
    },
    { title: 'End date', dataIndex: ['data', 'endDate'], render: formatDate },
    {
      title: 'Status',
      dataIndex: 'filingRequestStatusId',
      render: (status) => <Tag>{status}</Tag>,
    },
    editColumn,
  ];
  const selectedRows = filingRequests.filter((row) =>
    selectedIds.includes(String(row.id))
  );

  const taskColumns = [
    { title: 'Tax form', dataIndex: 'formCode' },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status) => {
        const badge = TASK_STATUS_BADGE[status] || {
          status: 'default',
          text: status,
        };
        return <Badge status={badge.status} text={badge.text} />;
      },
    },
    { title: 'Message', dataIndex: 'message' },
  ];

  return (
    <Card>
      <Space direction="vertical" size="middle" style={{ display: 'flex' }}>
        <Title level={2} style={{ margin: 0 }}>
          {authority.name}
        </Title>

        <Collapse
          size="small"
          items={[
            {
              key: 'details',
              label: (
                <Space size="middle" wrap>
                  <Text strong>Authority details</Text>
                  <Badge status={accessBadge.status} text={accessBadge.text} />
                  {authority.isTwoFactorAuthRequired && (
                    <Tag color="geekblue">2FA required</Tag>
                  )}
                  <Text type="secondary">
                    {authority.supportedFormCodes?.length || 0} supported
                    form(s)
                  </Text>
                </Space>
              ),
              children: (
                <Descriptions size="small" bordered column={{ xs: 1, md: 2 }}>
                  <Descriptions.Item label="Portal">
                    {authority.portalUrl ? (
                      <Link href={authority.portalUrl} target="_blank">
                        {authority.portalUrl}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="State">
                    {getRegionName(authority.region)} ({authority.country})
                  </Descriptions.Item>
                  <Descriptions.Item label="Access status">
                    <Badge
                      status={accessBadge.status}
                      text={accessBadge.text}
                    />
                  </Descriptions.Item>
                  <Descriptions.Item label="Two-factor authentication">
                    {authority.isTwoFactorAuthRequired
                      ? 'Required'
                      : 'Not required'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Sign-in method">
                    {authority.authMechanism === 'CREDENTIAL_SCRAPE'
                      ? 'Username and password'
                      : authority.authMechanism || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Extraction tasks">
                    {tasks.length}
                  </Descriptions.Item>
                  <Descriptions.Item label="Supported forms" span={2}>
                    {authority.supportedFormCodes?.length ? (
                      <Space size={[4, 4]} wrap>
                        {authority.supportedFormCodes.map((code) => (
                          <Tag key={code}>{code}</Tag>
                        ))}
                      </Space>
                    ) : (
                      '—'
                    )}
                  </Descriptions.Item>
                </Descriptions>
              ),
            },
          ]}
        />

        <Steps
          size="small"
          current={shownStep}
          onChange={setViewStep}
          items={['Connect', 'Find tax forms', 'Review', 'Approve'].map(
            (title) => ({ title })
          )}
        />

        {failureReason && (
          <Alert
            type="error"
            showIcon
            message={FAILURE_MESSAGES[failureReason]}
            action={
              RESUMABLE_FAILURES.has(failureReason) && jobId ? (
                <Button size="small" loading={resuming} onClick={handleResume}>
                  Retry
                </Button>
              ) : null
            }
          />
        )}
        {notice && <Alert type="info" showIcon message={notice} />}

        {shownStep === STEP_CONNECT && (
          <Spin
            spinning={granting}
            tip="Signing in to the tax authority. This will take a few minutes."
          >
            <Paragraph>
              Enter the login you use on this tax authority&#39;s website. We
              use it to find the returns you already file here.
            </Paragraph>
            {alreadyConnected && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
                message="This tax authority is already connected. Signing in again only checks your login; see Review for the returns already found."
              />
            )}
            {authority.accessStatus === 'ACTION_REQUIRED' && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message="Every earlier attempt to find your tax forms failed. Enter your login again to retry."
              />
            )}
            <Form
              form={form}
              layout="vertical"
              onFinish={handleConnect}
              style={{ maxWidth: 420 }}
              autoComplete="off"
            >
              <Form.Item
                name="username"
                label="Username"
                rules={[{ required: true, message: 'Enter your username' }]}
              >
                <Input autoComplete="off" />
              </Form.Item>
              <Form.Item
                name="password"
                label="Password"
                rules={[{ required: true, message: 'Enter your password' }]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={granting}>
                {alreadyConnected ? 'Sign in again' : 'Connect'}
              </Button>
            </Form>
          </Spin>
        )}

        {shownStep === STEP_EXTRACT && (
          <>
            <Paragraph>
              We are finding your tax forms. This can take several minutes, and
              you can leave this page and come back.
            </Paragraph>
            <Table
              size="small"
              loading={tasksLoading}
              dataSource={tasks}
              columns={taskColumns}
              rowKey="taskId"
              pagination={false}
              locale={{
                emptyText: alreadyConnected
                  ? 'No extraction is running. Your returns were already found; see Review.'
                  : 'Connect to the tax authority to find your tax forms.',
              }}
            />
            <Button onClick={refreshTasks}>Check now</Button>
          </>
        )}

        {shownStep === STEP_REVIEW && (
          <>
            {alreadySetUp && (
              <Alert
                type="success"
                showIcon
                message="Your returns for this tax authority are already set up."
              />
            )}
            <Table
              size="small"
              loading={reviewLoading}
              dataSource={reviewRows}
              columns={filingColumns}
              rowKey="key"
              pagination={false}
              rowSelection={{
                selectedRowKeys: selectedIds,
                getCheckboxProps: (row) => ({
                  disabled: Boolean(row.error) || isDecided(row),
                }),
                onChange: (keys) => setSelectedIds(keys.map(String)),
              }}
              locale={{
                emptyText: alreadyConnected
                  ? 'No returns were found for this tax authority.'
                  : 'No returns found yet.',
              }}
            />
            <Button type="primary" onClick={() => setViewStep(STEP_APPROVE)}>
              Continue to approve
            </Button>
          </>
        )}

        {shownStep === STEP_APPROVE && (
          <>
            <Paragraph>
              {selectedIds.length
                ? `${selectedIds.length} return(s) selected for approval. Approved returns become active filing calendars.`
                : alreadySetUp
                  ? 'Your returns for this tax authority are already set up. Nothing to approve.'
                  : 'No returns are selected. Select returns in the Review step first.'}
            </Paragraph>
            {selectedRows.length > 0 && (
              <Table
                size="small"
                loading={reviewLoading}
                dataSource={selectedRows}
                columns={approveColumns}
                rowKey={(row) => String(row.id)}
                pagination={false}
                scroll={{ x: 'max-content' }}
              />
            )}
            <Button
              type="primary"
              disabled={!selectedIds.length}
              loading={approving}
              onClick={handleApprove}
            >
              Approve selected returns
            </Button>
          </>
        )}

        {approved && (
          <Alert
            type={approved.errorCount ? 'warning' : 'success'}
            showIcon
            message={[
              `${approved.approvedCount} return(s) approved and now active.`,
              ...(approved.errorCount ? approved.errorMessages || [] : []),
            ].join(' ')}
          />
        )}
      </Space>
      {editingRow && (
        <EditReturn
          onClose={closeEditor}
          onUpdated={reloadRequests}
          returnData={{
            id: editingRow.id,
            status: 'Pending',
            region: editingRow.data?.region,
            taxFormCode: editingRow.data?.taxFormCode,
            taxFormName: editingRow.data?.taxFormCode,
            description: editingRow.data?.taxAuthorityName,
          }}
        />
      )}
    </Card>
  );
};

export default AuthorityCard;
