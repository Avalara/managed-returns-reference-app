import { useEffect, useMemo, useRef, useState } from 'react';
import { useLazyQuery, useMutation, useQuery } from '@apollo/client';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Form,
  Layout,
  List,
  Modal,
  notification,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Steps,
  Table,
  Tag,
  Typography,
  Upload,
} from 'antd';
import { InboxOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

import BreadcrumbMenu from '../BreadCrumbMenu';
import { PageHeader } from '../shared';
import { VAT_UPLOAD_SCHEMAS } from '../shared/EUCountries.js';
import {
  vatReturnPeriods as VAT_RETURN_PERIODS,
  vatReturnObligationsWithPeriods as VAT_OBLIGATIONS_WITH_PERIODS,
  vatUploadDataStatus as VAT_UPLOAD_STATUS,
  vatDraftGenerationStatus as VAT_DRAFT_STATUS,
  vatDataPrepResults as VAT_DATA_PREP_RESULTS,
  vatReturnDrafts as VAT_RETURN_DRAFTS,
} from '../../graphql/queries';
import {
  vatUploadData as VAT_UPLOAD_DATA,
  vatStartDraftGeneration as VAT_START_DRAFT_GENERATION,
} from '../../graphql/mutations';

const { Content } = Layout;
const { Title, Paragraph, Text } = Typography;
const { Dragger } = Upload;

const POLL_INTERVAL_MS = 4000;
const MAX_POLL_ATTEMPTS = 75; // ~5 minutes at 4s intervals
// NOT_FOUND right after kickoff is usually eventual-consistency lag on the
// backend's status store, not a real failure — ride it out for a few
// attempts (~20s) before treating it as terminal.
const NOT_FOUND_GRACE_ATTEMPTS = 5;
const TERMINAL_STATUSES = new Set(['COMPLETED', 'FAILED', 'NOT_FOUND']);

const readFileAsBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      const base64 = typeof result === 'string' ? result.split(',')[1] : '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const getExtension = (name) => {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.substring(idx + 1).toLowerCase() : 'xlsx';
};

const formatDate = (d) => (d ? dayjs(d).format('DD MMM YYYY HH:mm') : '—');

const PeriodSelector = ({ value, onChange }) => {
  const { data: regData, loading: regLoading } = useQuery(VAT_RETURN_PERIODS, {
    fetchPolicy: 'cache-and-network',
  });
  const registrations = useMemo(
    () => regData?.vatReturnPeriods?.registrations || [],
    [regData]
  );

  const [registrationId, setRegistrationId] = useState(null);

  useEffect(() => {
    if (!registrationId && registrations.length) {
      setRegistrationId(registrations[0].id);
    }
  }, [registrations, registrationId]);

  const { data: obData, loading: obLoading } = useQuery(
    VAT_OBLIGATIONS_WITH_PERIODS,
    {
      variables: {
        registrationId: registrationId ? parseInt(registrationId, 10) : 0,
      },
      skip: !registrationId,
      fetchPolicy: 'cache-and-network',
    }
  );

  const registration = registrations.find((r) => r.id === registrationId);
  const obligations = useMemo(
    () => obData?.vatReturnObligationsWithPeriods || [],
    [obData]
  );

  const registrationOptions = useMemo(
    () =>
      registrations.map((r) => ({
        value: r.id,
        label: `${r.jurisdiction || 'REG'} · ${r.vatNumber || `#${r.id}`}`,
      })),
    [registrations]
  );

  const periodOptions = useMemo(() => {
    const out = [];
    obligations.forEach((ob) => {
      (ob.returnPeriods || []).forEach((p) => {
        const periodLabel =
          p.startDate && p.endDate
            ? `${dayjs(p.startDate).format('MMM YYYY')}${
                p.startMonth !== p.endMonth
                  ? ` → ${dayjs(p.endDate).format('MMM YYYY')}`
                  : ''
              }`
            : `${p.year}-${String(p.startMonth).padStart(2, '0')}`;
        out.push({
          value: String(p.returnPeriodId),
          label: `${ob.returnType} · ${ob.frequency} · ${periodLabel}`,
          meta: {
            period: p,
            obligation: ob,
            registration,
            jurisdiction: registration?.jurisdiction,
            frequency: ob.frequency,
            returnType: ob.returnType,
          },
        });
      });
    });
    return out;
  }, [obligations, registration]);

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={8}>
      <Select
        loading={regLoading}
        placeholder="Select a VAT registration"
        style={{ width: '100%' }}
        value={registrationId}
        onChange={(val) => {
          setRegistrationId(val);
          onChange?.(null, null);
        }}
        options={registrationOptions}
        notFoundContent={
          regLoading ? (
            <Spin size="small" />
          ) : (
            <Text type="secondary">No registrations found.</Text>
          )
        }
      />
      <Select
        loading={obLoading}
        showSearch
        placeholder="Select a return period"
        style={{ width: '100%' }}
        value={value}
        disabled={!registrationId}
        onChange={(val) => {
          const selected = periodOptions.find((o) => o.value === val);
          onChange?.(val, selected?.meta);
        }}
        options={periodOptions}
        optionFilterProp="label"
        notFoundContent={
          obLoading ? (
            <Spin size="small" />
          ) : (
            <Text type="secondary">No periods found.</Text>
          )
        }
      />
    </Space>
  );
};

const normalizeStepLabel = (s) => (s || '').trim().toLowerCase();

const ProcessingStatus = ({ title, result }) => {
  if (!result) return null;
  const { status, currentStep, steps = [], description } = result;

  // Compare case/whitespace-insensitively so trivial formatting drift
  // between services (casing, trailing spaces) doesn't look like a mismatch.
  const currentIndex = steps.findIndex(
    (s) => normalizeStepLabel(s) === normalizeStepLabel(currentStep)
  );
  const stepMatched = currentIndex !== -1;

  // A genuine mismatch (renamed/reordered step) means we don't actually know
  // the position — don't fabricate "step 1" for it, and log so drift between
  // the backend's step list and its currentStep is visible during testing.
  if (currentStep && steps.length > 0 && !stepMatched) {
    console.warn(
      `ProcessingStatus: currentStep "${currentStep}" does not match any known step`,
      steps
    );
  }

  const percent =
    status === 'COMPLETED'
      ? 100
      : !steps.length
        ? 0
        : stepMatched
          ? Math.round(((currentIndex + 1) / steps.length) * 100)
          : null;

  const stepsCurrent = stepMatched
    ? currentIndex
    : status === 'COMPLETED'
      ? steps.length
      : undefined;

  const tagColor =
    status === 'COMPLETED'
      ? 'success'
      : status === 'FAILED' || status === 'NOT_FOUND'
        ? 'error'
        : 'processing';

  return (
    <Card size="small" title={title} style={{ marginBottom: 12 }}>
      <Space style={{ marginBottom: 12 }}>
        <Tag color={tagColor}>{status}</Tag>
        {currentStep && <Text type="secondary">{currentStep}</Text>}
      </Space>
      {percent !== null && <Progress percent={percent} />}
      {steps?.length > 0 && stepsCurrent !== undefined && (
        <Steps
          size="small"
          current={stepsCurrent}
          style={{ marginTop: 16 }}
          items={steps.map((s) => ({ title: s }))}
        />
      )}
      {description && (
        <Paragraph style={{ marginTop: 12 }} type="secondary">
          {description}
        </Paragraph>
      )}
      {result.vatValidationSummary && (
        <Descriptions size="small" column={3} style={{ marginTop: 12 }}>
          <Descriptions.Item label="Total">
            {result.vatValidationSummary.totalTransactions}
          </Descriptions.Item>
          <Descriptions.Item label="Passed">
            {result.vatValidationSummary.passed}
          </Descriptions.Item>
          <Descriptions.Item label="Failed">
            {result.vatValidationSummary.failed}
          </Descriptions.Item>
        </Descriptions>
      )}
    </Card>
  );
};

const DataPrepResultsPanel = ({ dataTraceId }) => {
  const { data, loading, error, refetch } = useQuery(VAT_DATA_PREP_RESULTS, {
    variables: { dataTraceId },
    skip: !dataTraceId,
    fetchPolicy: 'cache-and-network',
  });

  if (loading && !data) {
    return (
      <div style={{ textAlign: 'center', padding: '24px 0' }}>
        <Spin tip="Loading validation results…">
          <div style={{ minHeight: 32 }} />
        </Spin>
      </div>
    );
  }
  if (error) {
    return <Alert showIcon type="error" message={error.message} />;
  }

  const results = data?.vatDataPrepResults?.dataPrepResults || [];
  if (!results.length) {
    return (
      <Paragraph type="secondary">
        No validation results yet.
        <Button
          size="small"
          style={{ marginLeft: 8 }}
          onClick={() => refetch()}
          loading={loading}
        >
          Refresh
        </Button>
      </Paragraph>
    );
  }

  const rows = results.flatMap((r, rIdx) =>
    (r.results || []).map((rule, idx) => ({
      key: `${rIdx}-${idx}`,
      invoiceNumber: r.properties?.invoiceNumber,
      name: rule.name,
      severity: rule.severity,
      errorMessage: rule.errorMessage,
      scopes: rule.scopes?.join(', '),
    }))
  );

  return (
    <Table
      size="small"
      dataSource={rows}
      pagination={{ pageSize: 10 }}
      columns={[
        { title: 'Invoice #', dataIndex: 'invoiceNumber' },
        { title: 'Rule', dataIndex: 'name' },
        {
          title: 'Severity',
          dataIndex: 'severity',
          render: (v) => (
            <Tag
              color={
                v?.toLowerCase?.() === 'error'
                  ? 'error'
                  : v?.toLowerCase?.() === 'warning'
                    ? 'warning'
                    : 'default'
              }
            >
              {v}
            </Tag>
          ),
        },
        { title: 'Message', dataIndex: 'errorMessage' },
        { title: 'Scopes', dataIndex: 'scopes' },
      ]}
    />
  );
};

const DraftsList = ({ returnPeriodId }) => {
  const { data, loading, error, refetch } = useQuery(VAT_RETURN_DRAFTS, {
    variables: {
      returnPeriodId: returnPeriodId ? parseInt(returnPeriodId, 10) : 0,
    },
    skip: !returnPeriodId,
    fetchPolicy: 'cache-and-network',
  });

  const handleRefresh = async () => {
    try {
      await refetch();
    } catch (err) {
      // The existing drafts list (if any) stays on screen - Apollo keeps
      // prior cache data on a failed refetch - so just let the tester know
      // this attempt didn't go through, since it's often a transient error
      // worth retrying rather than a dead end.
      notification.error({
        message: 'Failed to refresh drafts',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  if (!returnPeriodId) {
    return (
      <Paragraph type="secondary">
        Select a return period to view draft artifacts.
      </Paragraph>
    );
  }
  if (loading && !data) return <Spin />;
  if (error && !data) {
    return (
      <Space direction="vertical">
        <Alert
          showIcon
          type="error"
          message="Failed to load drafts"
          description={error.message}
        />
        <Button onClick={handleRefresh} loading={loading}>
          Retry
        </Button>
      </Space>
    );
  }

  const drafts = data?.vatReturnDrafts || [];

  const downloadDraft = (draft) => {
    try {
      const byteCharacters = atob(draft.contentBase64);
      const byteArray = new Uint8Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteArray[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([byteArray], {
        type: draft.mimeType || 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = draft.fileName || `draft-${draft.id}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      notification.error({
        message: 'Could not download draft',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button onClick={handleRefresh} loading={loading}>
          Refresh
        </Button>
      </Space>
      {!drafts.length ? (
        <Paragraph type="secondary">
          No drafts have been generated for this period yet.
        </Paragraph>
      ) : (
        <List
          itemLayout="horizontal"
          dataSource={drafts}
          renderItem={(draft) => (
            <List.Item
              actions={[
                <Button
                  key="dl"
                  type="primary"
                  icon={<DownloadOutlined />}
                  onClick={() => downloadDraft(draft)}
                >
                  Download
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={draft.fileName}
                description={
                  <Space wrap>
                    <Tag>{draft.mimeType}</Tag>
                    <Text type="secondary">
                      {draft.fileSize
                        ? `${Math.round(draft.fileSize / 1024)} KB`
                        : ''}
                    </Text>
                    <Text type="secondary">
                      Created {formatDate(draft.dateCreated)}
                    </Text>
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      )}
    </>
  );
};

const EuDataDrafts = () => {
  const [form] = Form.useForm();
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [uploadTraceId, setUploadTraceId] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [uploadPolling, setUploadPolling] = useState(false);
  const [uploadPollTimedOut, setUploadPollTimedOut] = useState(false);
  const [draftTraceId, setDraftTraceId] = useState(null);
  const [draftStatus, setDraftStatus] = useState(null);
  const [draftPolling, setDraftPolling] = useState(false);
  const [draftPollTimedOut, setDraftPollTimedOut] = useState(false);

  const [uploadData, { loading: uploading }] = useMutation(VAT_UPLOAD_DATA);
  const [startDraftGeneration, { loading: startingDraft }] = useMutation(
    VAT_START_DRAFT_GENERATION
  );
  const [getUploadStatus, { loading: uploadStatusLoading }] = useLazyQuery(
    VAT_UPLOAD_STATUS,
    { fetchPolicy: 'network-only' }
  );
  const [getDraftStatus] = useLazyQuery(VAT_DRAFT_STATUS, {
    fetchPolicy: 'network-only',
  });

  const selectedReturnPeriodId = selectedPeriod?.period?.returnPeriodId;
  const { data: existingDraftsData } = useQuery(VAT_RETURN_DRAFTS, {
    variables: {
      returnPeriodId: selectedReturnPeriodId
        ? parseInt(selectedReturnPeriodId, 10)
        : 0,
    },
    skip: !selectedReturnPeriodId,
    fetchPolicy: 'cache-and-network',
  });
  const existingDraftsCount = existingDraftsData?.vatReturnDrafts?.length || 0;

  const uploadTimerRef = useRef(null);
  const draftTimerRef = useRef(null);
  const uploadAttemptsRef = useRef(0);
  const draftAttemptsRef = useRef(0);
  const uploadNotFoundStreakRef = useRef(0);
  const draftNotFoundStreakRef = useRef(0);

  useEffect(
    () => () => {
      if (uploadTimerRef.current) clearInterval(uploadTimerRef.current);
      if (draftTimerRef.current) clearInterval(draftTimerRef.current);
    },
    []
  );

  const stopUploadPolling = () => {
    if (uploadTimerRef.current) {
      clearInterval(uploadTimerRef.current);
      uploadTimerRef.current = null;
    }
    setUploadPolling(false);
  };

  const stopDraftPolling = () => {
    if (draftTimerRef.current) {
      clearInterval(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    setDraftPolling(false);
  };

  const beginUploadPolling = (traceId) => {
    stopUploadPolling();
    uploadAttemptsRef.current = 0;
    uploadNotFoundStreakRef.current = 0;
    setUploadPollTimedOut(false);
    setUploadPolling(true);
    uploadTimerRef.current = setInterval(async () => {
      uploadAttemptsRef.current += 1;
      try {
        const { data } = await getUploadStatus({
          variables: { dataTraceId: traceId },
        });
        const status = data?.vatUploadDataStatus;
        if (status?.status === 'NOT_FOUND') {
          uploadNotFoundStreakRef.current += 1;
        } else if (status) {
          uploadNotFoundStreakRef.current = 0;
        }
        const notFoundStillInGrace =
          status?.status === 'NOT_FOUND' &&
          uploadNotFoundStreakRef.current < NOT_FOUND_GRACE_ATTEMPTS;
        if (status && !notFoundStillInGrace) {
          setUploadStatus(status);
          if (TERMINAL_STATUSES.has(status.status)) {
            stopUploadPolling();
            return;
          }
        }
      } catch (err) {
        console.warn('Upload status poll failed:', err);
      }
      if (uploadAttemptsRef.current >= MAX_POLL_ATTEMPTS) {
        stopUploadPolling();
        setUploadPollTimedOut(true);
      }
    }, POLL_INTERVAL_MS);
  };

  const beginDraftPolling = (traceId) => {
    stopDraftPolling();
    draftAttemptsRef.current = 0;
    draftNotFoundStreakRef.current = 0;
    setDraftPollTimedOut(false);
    setDraftPolling(true);
    draftTimerRef.current = setInterval(async () => {
      draftAttemptsRef.current += 1;
      try {
        const { data } = await getDraftStatus({
          variables: { dataTraceId: traceId },
        });
        const status = data?.vatDraftGenerationStatus;
        if (status?.status === 'NOT_FOUND') {
          draftNotFoundStreakRef.current += 1;
        } else if (status) {
          draftNotFoundStreakRef.current = 0;
        }
        const notFoundStillInGrace =
          status?.status === 'NOT_FOUND' &&
          draftNotFoundStreakRef.current < NOT_FOUND_GRACE_ATTEMPTS;
        if (status && !notFoundStillInGrace) {
          setDraftStatus(status);
          if (TERMINAL_STATUSES.has(status.status)) {
            stopDraftPolling();
            return;
          }
        }
      } catch (err) {
        console.warn('Draft status poll failed:', err);
      }
      if (draftAttemptsRef.current >= MAX_POLL_ATTEMPTS) {
        stopDraftPolling();
        setDraftPollTimedOut(true);
      }
    }, POLL_INTERVAL_MS);
  };

  const handleFileUpload = async (file) => {
    try {
      const base64 = await readFileAsBase64(file);
      const schema = form.getFieldValue('schema');
      if (!schema) {
        notification.error({
          message: 'Select a schema',
          description: 'Choose a data schema before uploading.',
          placement: 'topRight',
        });
        return false;
      }
      const result = await uploadData({
        variables: {
          input: {
            base64Contents: base64,
            extension: getExtension(file.name),
            schema,
          },
        },
      });
      const payload = result?.data?.vatUploadData;
      if (payload?.id) {
        setUploadTraceId(payload.id);
        setUploadStatus(null);
        beginUploadPolling(payload.id);
        notification.success({
          message: 'File uploaded',
          description: `Trace ID: ${payload.id}`,
          placement: 'topRight',
        });
      }
    } catch (err) {
      notification.error({
        message: 'Upload failed',
        description: err.message,
        placement: 'topRight',
      });
    }
    return false;
  };

  const handleRefreshUploadStatus = async () => {
    if (!uploadTraceId) return;
    try {
      const { data } = await getUploadStatus({
        variables: { dataTraceId: uploadTraceId },
      });
      const status = data?.vatUploadDataStatus;
      // Share the same grace counter as the background poller so a manual
      // click during the lag window doesn't flash a false NOT_FOUND error.
      if (status?.status === 'NOT_FOUND') {
        uploadNotFoundStreakRef.current += 1;
      } else if (status) {
        uploadNotFoundStreakRef.current = 0;
      }
      const notFoundStillInGrace =
        status?.status === 'NOT_FOUND' &&
        uploadNotFoundStreakRef.current < NOT_FOUND_GRACE_ATTEMPTS;
      if (status && !notFoundStillInGrace) setUploadStatus(status);
    } catch (err) {
      notification.error({
        message: 'Could not refresh upload status',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  const runDraftGeneration = async () => {
    try {
      const returnPeriodId = parseInt(selectedPeriod.period.returnPeriodId, 10);
      const result = await startDraftGeneration({
        variables: {
          input: { returnPeriodId },
        },
      });
      const id = result?.data?.vatStartDraftGeneration?.id;
      if (id) {
        setDraftTraceId(id);
        setDraftStatus(null);
        beginDraftPolling(id);
        notification.success({
          message: 'Draft generation started',
          description: `Trace ID: ${id}`,
          placement: 'topRight',
        });
      }
    } catch (err) {
      notification.error({
        message: 'Could not start draft generation',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  const handleStartDraftGeneration = () => {
    if (!selectedPeriod?.period?.returnPeriodId) {
      notification.error({
        message: 'No return period selected',
        placement: 'topRight',
      });
      return;
    }

    if (existingDraftsCount > 0) {
      Modal.confirm({
        title: 'Drafts already exist for this period',
        content: `${existingDraftsCount} draft${
          existingDraftsCount === 1 ? '' : 's'
        } already exist${
          existingDraftsCount === 1 ? 's' : ''
        } for this return period. Generating again will create additional draft artifacts alongside them.`,
        okText: 'Generate again',
        cancelText: 'Cancel',
        onOk: runDraftGeneration,
      });
      return;
    }

    runDraftGeneration();
  };

  const returnPeriodId = selectedPeriod?.period?.returnPeriodId;

  return (
    <>
      <PageHeader>
        <BreadcrumbMenu />
        <Content>
          <Title level={1}>EU VAT Data & Drafts</Title>
          <Paragraph>
            Upload VAT transaction data, review validation results, generate
            drafts, and download draft artifacts for a return period.
          </Paragraph>
        </Content>
      </PageHeader>

      <Content>
        <Layout>
          <Card title="1. Upload transaction data" style={{ marginBottom: 16 }}>
            <Form
              form={form}
              layout="vertical"
              initialValues={{ schema: 'AvaTemplate' }}
            >
              <Row gutter={16}>
                <Col span={10}>
                  <Form.Item name="schema" label="Data schema">
                    <Select options={VAT_UPLOAD_SCHEMAS} />
                  </Form.Item>
                </Col>
                <Col span={14}>
                  <Form.Item label="File (.xlsx / .xls / .csv)">
                    <Dragger
                      name="file"
                      multiple={false}
                      accept=".xlsx,.xls,.csv"
                      showUploadList={false}
                      beforeUpload={(file) => {
                        handleFileUpload(file);
                        return false;
                      }}
                    >
                      <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                      </p>
                      <p className="ant-upload-text">
                        Click or drag file to this area to upload
                      </p>
                      <p className="ant-upload-hint">
                        The file will be sent base64-encoded via{' '}
                        <Text code>vatUploadData</Text>.
                      </p>
                    </Dragger>
                  </Form.Item>
                </Col>
              </Row>
            </Form>

            {(uploading || uploadTraceId) && (
              <>
                <Divider orientation="left" orientationMargin={0} plain>
                  Upload status
                </Divider>
                {uploadTraceId && (
                  <Space style={{ marginBottom: 12 }}>
                    <Button
                      size="small"
                      onClick={handleRefreshUploadStatus}
                      loading={uploadStatusLoading}
                    >
                      Refresh
                    </Button>
                    {uploadPolling && (
                      <Button size="small" onClick={stopUploadPolling}>
                        Stop checking
                      </Button>
                    )}
                    {uploadPollTimedOut && (
                      <Button
                        size="small"
                        onClick={() => beginUploadPolling(uploadTraceId)}
                      >
                        Resume auto-check
                      </Button>
                    )}
                  </Space>
                )}
                {uploadPollTimedOut && (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginBottom: 12 }}
                    message="Still processing — this is taking longer than expected"
                    description='Automatic status checks stopped after 5 minutes. Click "Refresh" for a one-off check, or "Resume auto-check" to keep polling.'
                  />
                )}
                {uploadStatus ? (
                  <ProcessingStatus title="Upload" result={uploadStatus} />
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '16px 0',
                    }}
                  >
                    <Spin size="small" />
                    <Text type="secondary">
                      {uploading
                        ? 'Uploading file…'
                        : 'Waiting for processing status…'}
                    </Text>
                  </div>
                )}
                {uploadTraceId && (
                  <Text type="secondary">
                    Trace ID: <Text code>{uploadTraceId}</Text>
                  </Text>
                )}
              </>
            )}
          </Card>

          <Card title="2. Review data validation" style={{ marginBottom: 16 }}>
            {!uploadTraceId ? (
              <Paragraph type="secondary">
                Upload a file first to view invoice-level validation results.
              </Paragraph>
            ) : (
              <DataPrepResultsPanel dataTraceId={uploadTraceId} />
            )}
          </Card>

          <Card title="3. Generate drafts" style={{ marginBottom: 16 }}>
            <Form layout="vertical">
              <Row gutter={16}>
                <Col span={14}>
                  <Form.Item label="Return period">
                    <PeriodSelector
                      value={selectedPeriod?.value}
                      onChange={(value, meta) => {
                        setSelectedPeriod(meta ? { value, ...meta } : null);
                        setDraftTraceId(null);
                        setDraftStatus(null);
                      }}
                    />
                  </Form.Item>
                </Col>
                <Col span={10}>
                  {selectedPeriod && (
                    <Descriptions size="small" column={1}>
                      <Descriptions.Item label="Jurisdiction">
                        {selectedPeriod.jurisdiction || '—'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Frequency">
                        {selectedPeriod.frequency || '—'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Deadline">
                        {formatDate(selectedPeriod.period?.deadline)}
                      </Descriptions.Item>
                    </Descriptions>
                  )}
                </Col>
              </Row>
            </Form>
            <Space style={{ marginBottom: 12 }}>
              <Button
                type="primary"
                disabled={
                  !selectedPeriod ||
                  !uploadStatus ||
                  uploadStatus.status !== 'COMPLETED' ||
                  draftPolling
                }
                loading={startingDraft}
                onClick={handleStartDraftGeneration}
              >
                Start draft generation
              </Button>
              {draftPolling ? (
                <Text type="secondary">
                  Draft generation is already in progress for this period.
                </Text>
              ) : !uploadStatus || uploadStatus.status !== 'COMPLETED' ? (
                <Text type="secondary">
                  Upload must complete successfully before generating drafts.
                </Text>
              ) : !selectedPeriod ? (
                <Text type="secondary">
                  Select a return period to generate drafts.
                </Text>
              ) : null}
            </Space>
            {draftTraceId && (
              <>
                {(draftPolling || draftPollTimedOut) && (
                  <Space style={{ marginBottom: 12 }}>
                    {draftPolling && (
                      <Button size="small" onClick={stopDraftPolling}>
                        Stop checking
                      </Button>
                    )}
                    {draftPollTimedOut && (
                      <Button
                        size="small"
                        onClick={() => beginDraftPolling(draftTraceId)}
                      >
                        Resume auto-check
                      </Button>
                    )}
                  </Space>
                )}
                {draftPollTimedOut && (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginBottom: 12 }}
                    message="Still processing — this is taking longer than expected"
                    description='Automatic status checks stopped after 5 minutes. Click "Resume auto-check" to keep polling.'
                  />
                )}
                <ProcessingStatus
                  title="Draft generation"
                  result={draftStatus}
                />
              </>
            )}
          </Card>

          <Card title="4. Download draft artifacts">
            <DraftsList returnPeriodId={returnPeriodId} />
          </Card>
        </Layout>
      </Content>
    </>
  );
};

export default EuDataDrafts;
