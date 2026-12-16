import React, { useMemo } from 'react';
import { Modal, Form, Select, InputNumber } from 'antd';

/**
 * Modal for creating/updating an adjustment.
 * The parent passes raw `allowableAdjustments`; this component derives select options.
 */
const AdjustmentModal = ({
  open,
  mode = 'add',
  allowableAdjustments = [],
  initialValues,
  onCancel,
  onSave,
  confirmLoading = false,
}) => {
  const [form] = Form.useForm();

  const selectOptions = useMemo(() => {
    const editable = (allowableAdjustments || []).filter(
      (a) => a?.customerEditable === true
    );
    return editable.map((a) => ({
      value: a?.adjustmentCode,
      label: (
        <span data-testid={`adjustment-type-option-${a?.adjustmentCode}`}>
          {a?.adjustmentName || a?.adjustmentCode}
        </span>
      ),
      // metadata for validations
      decimalPlaces: a?.decimalPlaces ?? 2,
      positiveAllowed: a?.positiveAllowed ?? true,
      negativeAllowed: a?.negativeAllowed ?? true,
    }));
  }, [allowableAdjustments]);

  const title = mode === 'edit' ? 'Edit the adjustment' : 'Add an adjustment';

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      await onSave?.(values);
      form.resetFields();
    } catch {
      // validation errors are shown by antd
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel?.();
  };

  return (
    <Modal
      title={<span data-testid="adjustment-modal-title">{title}</span>}
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      okText="Save"
      confirmLoading={confirmLoading}
      okButtonProps={{ 'data-testid': 'adjustment-modal-save-button' }}
      cancelButtonProps={{ 'data-testid': 'adjustment-modal-cancel-button' }}
      rootClassName="adjustment-modal"
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        data-testid="adjustment-modal-form"
      >
        <Form.Item
          label="Adjustment type"
          name="adjustmentInfo"
          rules={[
            { required: true, message: 'Please select an adjustment type' },
          ]}
        >
          <Select
            placeholder="Select an adjustment type"
            options={selectOptions}
            disabled={mode === 'edit'}
            popupMatchSelectWidth={false}
            data-testid="adjustment-type-select"
          />
        </Form.Item>

        <Form.Item
          shouldUpdate={(prev, curr) =>
            prev.adjustmentInfo !== curr.adjustmentInfo
          }
          noStyle
        >
          {({ getFieldValue }) => {
            const selectedTypeValue = getFieldValue('adjustmentInfo');
            const selectedType =
              (selectOptions || []).find(
                (opt) => opt?.value === selectedTypeValue
              ) || {};

            const isDecimalPlacesProvided = Number.isFinite(
              selectedType?.decimalPlaces
            );
            const decimalPlaces = isDecimalPlacesProvided
              ? selectedType.decimalPlaces
              : 2;
            const positiveAllowed = selectedType?.positiveAllowed ?? true;
            const negativeAllowed = selectedType?.negativeAllowed ?? true;

            const step = decimalPlaces === 0 ? 1 : Math.pow(10, -decimalPlaces);

            const numericTransform = (v) =>
              v === undefined || v === null || v === '' ? undefined : Number(v);

            const signRules = [];
            if (!positiveAllowed && !negativeAllowed) {
              signRules.push({
                type: 'number',
                min: 0,
                max: 0,
                transform: numericTransform,
                message: 'Only zero is allowed for this adjustment type',
              });
            } else if (positiveAllowed && !negativeAllowed) {
              signRules.push({
                type: 'number',
                min: 0,
                transform: numericTransform,
                message:
                  'Negative amounts are not allowed for this adjustment type',
              });
            } else if (!positiveAllowed && negativeAllowed) {
              signRules.push({
                type: 'number',
                max: 0,
                transform: numericTransform,
                message:
                  'Positive amounts are not allowed for this adjustment type',
              });
            }

            const amountRules = [
              { required: true, message: 'Please enter an amount' },
              {
                pattern: new RegExp(`^-?\\d+(\\.\\d{0,${decimalPlaces}})?$`),
                message: `Amount cannot have more than ${decimalPlaces} decimal place${
                  decimalPlaces === 1 ? '' : 's'
                }`,
              },
              ...signRules,
            ];

            return (
              <Form.Item label="Amount" name="amount" rules={amountRules}>
                <InputNumber
                  addonBefore="$"
                  style={{ width: '100%' }}
                  step={step}
                  // Use stringMode so validations can enforce precision and sign rules
                  stringMode
                  data-testid="adjustment-amount-input"
                  aria-label="Adjustment amount"
                />
              </Form.Item>
            );
          }}
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AdjustmentModal;
