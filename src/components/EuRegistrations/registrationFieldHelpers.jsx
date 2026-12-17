import { useEffect, useRef, useState } from 'react';
import { DatePicker, Input, Select, Space, Typography, Upload } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { Text } = Typography;
const { Dragger } = Upload;

export const formatElapsedSeconds = (totalSeconds) =>
  `${Math.floor(totalSeconds / 60)}m ${totalSeconds % 60}s`;

// Ticks up every second while `active` is true, resetting whenever `resetKey`
// changes - used so a "checking..."/"submitting..." message can show a live
// elapsed timer instead of leaving the tester staring at an unexplained
// spinner with no sense of whether it's stuck or just slow.
export const useElapsedSeconds = (active, resetKey) => {
  const [seconds, setSeconds] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    startRef.current = Date.now();
    setSeconds(0);
    if (!active) return undefined;
    const timer = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [active, resetKey]);

  return seconds;
};

export const readFileAsBase64 = (file) =>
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

// A field still needs input unless the backend has recorded it (e.g.
// "Approved"). Rejected fields stay editable so the merchant can resubmit a
// corrected value or document.
export const isFieldPending = (field) =>
  !field.status || field.status.toLowerCase() === 'rejected';

// A field can carry a non-null, non-"Approved" status (e.g. "NeedsReview")
// while already having a backend-provided value that the customer must
// explicitly confirm before the step can proceed (e.g. a pre-filled
// e-signature URL). Such a field is neither "pending" (no input needed) nor
// done — it still has to go out in the next submit call, just with its
// existing value rather than a freshly typed one.
export const isFieldConfirmable = (field) =>
  !isFieldPending(field) && field.status?.toLowerCase() === 'needsreview';

// A field with no showIf conditions is always shown. Unrecognized operators
// fail open (show) so a future operator we don't know about doesn't hide a
// field the backend actually needs.
export const evaluateShowIfCondition = (condition, valuesByKey) => {
  if (condition.operator === 'showIfEquals') {
    return valuesByKey[condition.key] === condition.value;
  }
  return true;
};

export const isFieldVisible = (field, valuesByKey) =>
  (field.showIf || []).every((condition) =>
    evaluateShowIfCondition(condition, valuesByKey)
  );

export const pendingFieldCount = (action, valuesByKey) =>
  (action.fields || []).filter(
    (f) =>
      isFieldVisible(f, valuesByKey) &&
      (isFieldPending(f) || isFieldConfirmable(f))
  ).length;

// Completed customer actions come back from the backend with id: null and
// name: null (only status/taskName/taskType/fields survive) — id alone isn't
// a safe React key once an action is done, so key on taskType+taskName
// instead, which stays populated in both states. Agent tasks use
// jobId+actionId, which are always populated while a task is open.
export const actionKey = (entry, idx) =>
  entry.id ||
  entry.actionId ||
  `${entry.taskType || 'action'}-${entry.taskName || idx}`;

export const displayFieldValue = (field) =>
  field.providedValue !== undefined &&
  field.providedValue !== null &&
  field.providedValue !== ''
    ? String(field.providedValue)
    : '—';

export const FieldControl = ({
  field,
  value,
  onChange,
  onUpload,
  uploading,
}) => {
  const type = (field.type || '').toLowerCase();

  if (type === 'file') {
    return (
      <Space direction="vertical" style={{ width: '100%' }} size={4}>
        <Dragger
          name="file"
          multiple={false}
          showUploadList={false}
          disabled={uploading}
          beforeUpload={(file) => {
            onUpload(file);
            return false;
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">
            {uploading ? 'Uploading…' : 'Click or drag a file to upload'}
          </p>
        </Dragger>
        {value && (
          <Text type="success">
            Uploaded — document ID: <Text code>{value}</Text>
          </Text>
        )}
      </Space>
    );
  }

  if (type === 'date') {
    return (
      <DatePicker
        style={{ width: '100%' }}
        format="DD/MM/YYYY"
        value={value ? dayjs(value, 'DD/MM/YYYY') : null}
        onChange={(d) => onChange(d ? d.format('DD/MM/YYYY') : undefined)}
      />
    );
  }

  if (field.options?.length) {
    return (
      <Select
        style={{ width: '100%' }}
        value={value}
        allowClear
        showSearch
        optionFilterProp="label"
        options={field.options.map((o) => ({ value: o.value, label: o.name }))}
        onChange={onChange}
      />
    );
  }

  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.text || field.key}
    />
  );
};
