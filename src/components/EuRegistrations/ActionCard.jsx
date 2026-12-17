import { useState } from 'react';
import { useMutation } from '@apollo/client';
import {
  Button,
  Descriptions,
  Form,
  notification,
  Space,
  Typography,
} from 'antd';

import {
  vatSubmitRegistration as VAT_SUBMIT_REGISTRATION,
  vatRegistrationUpload as VAT_REGISTRATION_UPLOAD,
} from '../../graphql/mutations';
import {
  FieldControl,
  displayFieldValue,
  formatElapsedSeconds,
  isFieldConfirmable,
  isFieldPending,
  isFieldVisible,
  readFileAsBase64,
  useElapsedSeconds,
} from './registrationFieldHelpers.jsx';

const { Paragraph, Text } = Typography;

const ActionCard = ({
  action,
  applicationId,
  fieldValuesByKey,
  onSubmitted,
}) => {
  // Pre-fill a rejected field with what was previously submitted so
  // resubmitting means editing a wrong value, not retyping from scratch.
  // File fields are excluded — a document ID can't be "pre-filled" into a
  // Dragger, and showing it as if it were the current upload would look
  // like the rejected file was accepted.
  const [values, setValues] = useState(() => {
    const initial = {};
    (action.fields || []).forEach((f) => {
      if (
        isFieldPending(f) &&
        (f.type || '').toLowerCase() !== 'file' &&
        f.providedValue !== undefined &&
        f.providedValue !== null &&
        f.providedValue !== ''
      ) {
        initial[f.key] = f.providedValue;
      }
    });
    return initial;
  });
  const [missingKeys, setMissingKeys] = useState([]);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [uploadDocument] = useMutation(VAT_REGISTRATION_UPLOAD);
  const [submitRegistration, { loading: submitting }] = useMutation(
    VAT_SUBMIT_REGISTRATION
  );
  const submittingElapsed = useElapsedSeconds(submitting, action.id);

  // Local edits take priority over previously-submitted values so a showIf
  // condition reacts immediately when the field it depends on is in this
  // same action and hasn't been submitted yet.
  const resolvedValues = { ...fieldValuesByKey, ...values };

  const fields = (action.fields || []).filter((f) =>
    isFieldVisible(f, resolvedValues)
  );
  const pendingFields = fields.filter(isFieldPending);
  let confirmableFields = fields.filter(isFieldConfirmable);

  // Some actions (e.g. an agent-driven re-confirmation step) come back with
  // every field already at a terminal-looking status even though the
  // action's own top-level status is still open - the backend still expects
  // a resubmit of the current value(s) to actually close the action. This
  // action only reaches ActionCard at all because the caller already filtered
  // to action.status !== 'COMPLETED', so if per-field classification finds
  // nothing to do, fall back to resubmitting every field's current value
  // as-is rather than presenting a dead-end "all done" state.
  if (!pendingFields.length && !confirmableFields.length) {
    confirmableFields = fields.filter(
      (f) =>
        f.providedValue !== undefined &&
        f.providedValue !== null &&
        f.providedValue !== ''
    );
  }

  const doneFields = fields.filter((f) => !isFieldPending(f));

  const handleChange = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setMissingKeys((prev) => prev.filter((k) => k !== key));
  };

  const handleUpload = async (field, file) => {
    setUploadingKey(field.key);
    try {
      const contentBase64 = await readFileAsBase64(file);
      const result = await uploadDocument({
        variables: {
          input: {
            applicationId,
            propertyKey: field.key,
            fileName: file.name,
            contentBase64,
            contentType: file.type || 'application/octet-stream',
          },
        },
      });
      const documentId = result?.data?.vatRegistrationUpload?.documentId;
      if (documentId) {
        handleChange(field.key, documentId);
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
      setUploadingKey(null);
    }
  };

  const isFieldEmpty = (f) =>
    values[f.key] === undefined ||
    values[f.key] === null ||
    values[f.key] === '';

  const handleSubmit = async () => {
    const requiredMissing = pendingFields.filter(
      (f) => !f.optional && isFieldEmpty(f)
    );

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

    const properties = [
      ...pendingFields.map((f) => ({ property: f.key, value: values[f.key] })),
      ...confirmableFields.map((f) => ({
        property: f.key,
        value: f.providedValue,
      })),
    ].filter(
      (p) => p.value !== undefined && p.value !== null && p.value !== ''
    );

    if (!properties.length) {
      notification.error({
        message: 'Nothing to submit',
        description: 'Provide a value for at least one field.',
        placement: 'topRight',
      });
      return;
    }

    try {
      const result = await submitRegistration({
        variables: { input: { properties } },
      });
      if (!result?.data?.vatSubmitRegistration?.success) {
        notification.error({
          message: 'Submission reported failure',
          placement: 'topRight',
        });
        return;
      }
      notification.success({
        message: 'Fields submitted',
        placement: 'topRight',
      });
      setValues({});
      onSubmitted?.();
    } catch (err) {
      notification.error({
        message: 'Submission failed',
        description: err.message,
        placement: 'topRight',
      });
    }
  };

  return (
    <>
      {!!doneFields.length && (
        <Paragraph type="secondary" style={{ marginBottom: 12 }}>
          ✓ {doneFields.length} of {fields.length} field
          {fields.length === 1 ? '' : 's'} already provided.
        </Paragraph>
      )}

      {!pendingFields.length && !confirmableFields.length ? (
        <Paragraph type="secondary" style={{ margin: 0 }}>
          All fields for this step have been provided.
        </Paragraph>
      ) : (
        <Form layout="vertical">
          {!!confirmableFields.length && (
            <>
              <Paragraph type="secondary" style={{ marginBottom: 12 }}>
                The value{confirmableFields.length === 1 ? '' : 's'} below still
                need{confirmableFields.length === 1 ? 's' : ''} your
                confirmation — submit to continue.
              </Paragraph>
              <Descriptions
                size="small"
                column={1}
                style={{ marginBottom: 16 }}
              >
                {confirmableFields.map((f) => (
                  <Descriptions.Item key={f.key} label={f.text || f.key}>
                    <Text code>{displayFieldValue(f)}</Text>
                  </Descriptions.Item>
                ))}
              </Descriptions>
            </>
          )}
          {pendingFields.map((field) => (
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
              extra={
                field.rejectionReason ? (
                  <Text type="danger">Rejected: {field.rejectionReason}</Text>
                ) : undefined
              }
            >
              <FieldControl
                field={field}
                value={values[field.key]}
                onChange={(v) => handleChange(field.key, v)}
                onUpload={(file) => handleUpload(field, file)}
                uploading={uploadingKey === field.key}
              />
            </Form.Item>
          ))}
          <Space direction="vertical">
            <Button type="primary" loading={submitting} onClick={handleSubmit}>
              Submit
            </Button>
            {submitting && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Submitting… ({formatElapsedSeconds(submittingElapsed)} elapsed
                {submittingElapsed > 15
                  ? ' — this can occasionally take a few minutes'
                  : ''}
                )
              </Text>
            )}
          </Space>
        </Form>
      )}
    </>
  );
};

export default ActionCard;
