import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Button, Form, notification, Radio, Space, Typography } from 'antd';

import {
  vatCompleteRegistrationAgentTask as VAT_COMPLETE_AGENT_TASK,
  vatRegistrationUpload as VAT_REGISTRATION_UPLOAD,
} from '../../graphql/mutations';
import {
  FieldControl,
  formatElapsedSeconds,
  isFieldVisible,
  readFileAsBase64,
  useElapsedSeconds,
} from './registrationFieldHelpers.jsx';

const { Paragraph, Text } = Typography;

// A field the agent is originating fresh (no providedValue yet) is filled in
// like any customer field. A field that already carries a providedValue is
// something the customer supplied that the agent is now reviewing - render
// it read-only plus an approve/reject choice, since re-typing an already
// approved value makes no sense.
const isReviewField = (field) =>
  field.providedValue !== undefined &&
  field.providedValue !== null &&
  field.providedValue !== '';

const AgentActionCard = ({ task, fieldValuesByKey, onSubmitted }) => {
  const [values, setValues] = useState({});
  const [decisions, setDecisions] = useState({});
  const [missingKeys, setMissingKeys] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadDocument] = useMutation(VAT_REGISTRATION_UPLOAD);
  const [completeTask, { loading: submitting }] = useMutation(
    VAT_COMPLETE_AGENT_TASK
  );
  const submittingElapsed = useElapsedSeconds(submitting, task.actionId);

  const resolvedValues = { ...fieldValuesByKey, ...values };
  const fields = (task.fields || []).filter((f) =>
    isFieldVisible(f, resolvedValues)
  );

  const document = task.document;
  const needsUpload = document && !document.documentId;

  const handleChange = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setMissingKeys((prev) => prev.filter((k) => k !== key));
  };

  const handleUpload = async (file) => {
    if (!document) return;
    setUploading(true);
    try {
      const contentBase64 = await readFileAsBase64(file);
      const result = await uploadDocument({
        variables: {
          input: {
            propertyKey: document.orlId,
            fileName: file.name,
            contentBase64,
            contentType: file.type || 'application/octet-stream',
          },
        },
      });
      const documentId = result?.data?.vatRegistrationUpload?.documentId;
      if (documentId) {
        handleChange(document.orlId, documentId);
        notification.success({
          message: `Uploaded ${file.name}`,
          placement: 'topRight',
        });
      }
    } catch (err) {
      notification.error({
        message: 'Upload failed',
        description: err.message,
        placement: 'topRight',
      });
    } finally {
      setUploading(false);
    }
  };

  const isFieldEmpty = (f) =>
    values[f.key] === undefined ||
    values[f.key] === null ||
    values[f.key] === '';

  const handleSubmit = async () => {
    const uploadPendingKey = needsUpload ? document.orlId : null;
    const requiredMissing = fields.filter((f) => {
      if (isReviewField(f)) return false; // review fields default to approved, never "missing"
      if (f.key === uploadPendingKey) return isFieldEmpty(f);
      return !f.optional && isFieldEmpty(f);
    });

    if (requiredMissing.length) {
      setMissingKeys(requiredMissing.map((f) => f.key));
      notification.error({
        message: 'Required fields missing',
        description: `Please provide: ${requiredMissing
          .map((f) => f.text || f.key)
          .join(', ')}`,
        placement: 'topRight',
      });
      return;
    }
    setMissingKeys([]);

    const submittedFields = fields
      .map((f) => {
        if (isReviewField(f)) {
          const decision = decisions[f.key] || 'APPROVED';
          return decision === 'REJECTED'
            ? { key: f.key, value: '', status: 'REJECTED' }
            : { key: f.key, value: f.providedValue, status: 'APPROVED' };
        }
        const value = values[f.key];
        if (value === undefined || value === null || value === '') return null;
        return { key: f.key, value, status: 'APPROVED' };
      })
      .filter(Boolean);

    // Some agent tasks (e.g. a pure document-approval step like
    // agentGeneratedFormsReview) genuinely have no fields at all - completing
    // them means submitting an empty fields array, not an error. Only flag
    // "nothing to submit" when there actually were fields to act on but none
    // ended up with a value (the mandatory ones are already caught above).
    if (!submittedFields.length && fields.length > 0) {
      notification.error({
        message: 'Nothing to submit',
        description: 'Provide a value for at least one field.',
        placement: 'topRight',
      });
      return;
    }

    try {
      const result = await completeTask({
        variables: {
          input: {
            jobId: task.jobId,
            actionId: task.actionId,
            fields: submittedFields,
          },
        },
      });
      if (!result?.data?.vatCompleteRegistrationAgentTask?.success) {
        notification.error({
          message: 'Task completion reported failure',
          placement: 'topRight',
        });
        return;
      }
      notification.success({
        message: 'Task completed',
        placement: 'topRight',
      });
      setValues({});
      setDecisions({});
      onSubmitted?.();
    } catch (err) {
      notification.error({
        message: 'Task completion failed',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  return (
    <>
      {task.taskDescription && (
        <Paragraph type="secondary" style={{ marginBottom: 12 }}>
          {task.taskDescription}
        </Paragraph>
      )}
      {document && !needsUpload && (
        <Paragraph type="secondary" style={{ marginBottom: 12 }}>
          Reviewing document:{' '}
          <Text code>{document.documentName || document.documentType}</Text>
        </Paragraph>
      )}
      {!document && !fields.length && (
        <Paragraph type="secondary" style={{ marginBottom: 12 }}>
          No additional information is needed for this step — submit to approve
          it.
        </Paragraph>
      )}
      <Form layout="vertical">
        {needsUpload && (
          <Form.Item
            label={
              <Space size={4}>
                <span>
                  {document.documentName || document.documentType || 'Document'}
                </span>
                <Text type="danger">*</Text>
              </Space>
            }
            validateStatus={
              missingKeys.includes(document.orlId) ? 'error' : undefined
            }
            help={
              missingKeys.includes(document.orlId)
                ? 'A document upload is required'
                : undefined
            }
          >
            <FieldControl
              field={{ key: document.orlId, type: 'file' }}
              value={values[document.orlId]}
              onChange={(v) => handleChange(document.orlId, v)}
              onUpload={handleUpload}
              uploading={uploading}
            />
          </Form.Item>
        )}

        {fields.map((field) => {
          if (isReviewField(field)) {
            return (
              <Form.Item key={field.key} label={field.text || field.key}>
                <Space direction="vertical" style={{ width: '100%' }} size={4}>
                  <Text code>{String(field.providedValue)}</Text>
                  <Radio.Group
                    value={decisions[field.key] || 'APPROVED'}
                    onChange={(e) =>
                      setDecisions((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                  >
                    <Radio.Button value="APPROVED">Approve</Radio.Button>
                    <Radio.Button value="REJECTED">Reject</Radio.Button>
                  </Radio.Group>
                </Space>
              </Form.Item>
            );
          }

          if (field.key === document?.orlId) return null; // rendered above

          return (
            <Form.Item
              key={field.key}
              label={
                <Space size={4}>
                  <span>{field.text || field.key}</span>
                  {!field.optional && <Text type="danger">*</Text>}
                </Space>
              }
              validateStatus={
                missingKeys.includes(field.key) ? 'error' : undefined
              }
              help={
                missingKeys.includes(field.key)
                  ? 'This field is required'
                  : undefined
              }
            >
              <FieldControl
                field={field}
                value={values[field.key]}
                onChange={(v) => handleChange(field.key, v)}
                onUpload={() => {}}
                uploading={false}
              />
            </Form.Item>
          );
        })}

        <Space direction="vertical">
          <Button type="primary" loading={submitting} onClick={handleSubmit}>
            Submit
          </Button>
          {submitting && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              Sending to GRL… ({formatElapsedSeconds(submittingElapsed)} elapsed
              {submittingElapsed > 15
                ? ' — agent-task calls can occasionally take a minute or more'
                : ''}
              )
            </Text>
          )}
        </Space>
      </Form>
    </>
  );
};

export default AgentActionCard;
