import {
  Button,
  Card,
  Descriptions,
  Space,
  Table,
  Typography,
  Layout,
  Row,
  Col,
  Skeleton,
  Result,
  App,
} from 'antd';
import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { useOutletContext, useParams } from 'react-router-dom';
import _ from 'lodash';
import CreditTansactionDetails from './CreditTansactionDetails';
import BreadcrumbMenu from '../BreadCrumbMenu';
import PageHeader from '../shared/PageHeader';
import AdjustmentModal from './AdjustmentModal';
import {
  filingCalendarMetadataForFilingsPage as FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE,
  filingsByReturnId as FILINGS_BY_RETURN_ID,
} from '../../graphql/queries/index.js';
import { adjustFilings as ADJUST_FILINGS } from '../../graphql/mutations/index.js';

const { Title } = Typography;
const { Content } = Layout;

const FILING_RETURN_STATUSES_THAT_ALLOW_ADJUSTMENTS = ['READYFORREVIEW'];
const FILING_RETURN_ACCRUAL_TYPES_THAT_ALLOW_ADJUSTMENTS = ['FILING'];

const doesFilingAllowAdjustments = (filing) =>
  filing &&
  FILING_RETURN_STATUSES_THAT_ALLOW_ADJUSTMENTS.includes(filing.status) &&
  FILING_RETURN_ACCRUAL_TYPES_THAT_ALLOW_ADJUSTMENTS.includes(
    filing.accrualType
  );

// Derive GraphQL AccountType enum from payable/receivable flags
function buildAdjustmentAccountType(adjustment) {
  const isAP =
    adjustment?.IsAccountsPayable ?? adjustment?.isAccountsPayable ?? false;
  const isAR =
    adjustment?.IsAccountsReceivable ??
    adjustment?.isAccountsReceivable ??
    false;

  if (isAP && isAR) return 'ACCOUNTSRECEIVABLEACCOUNTSPAYABLE';
  if (isAP) return 'ACCOUNTSPAYABLE';
  if (isAR) return 'ACCOUNTSRECEIVABLE';
  return 'NONE';
}

const ReturnSummary = ({ taxReturn, taxTypeLabel }) => {
  const items = [
    {
      key: '1',
      label: 'Form number',
      children: taxReturn?.formName || null,
    },
    {
      key: '2',
      label: 'Form name',
      children: taxReturn?.description || null,
    },
    {
      key: '3',
      label: 'Frequency',
      children:
        _.capitalize(taxReturn?.filingFrequency) ||
        _.capitalize(taxReturn?.frequency) ||
        null,
    },
    {
      key: '4',
      label: 'Period',
      children: taxReturn?.startPeriod || null,
    },
    {
      key: '5',
      label: 'Registration ID',
      children: taxReturn?.registrationId || null,
    },
    {
      key: '6',
      label: 'Tax type',
      children: taxTypeLabel ? (
        <Typography.Paragraph
          ellipsis={{
            rows: 1,
            expandable: true,
            symbol: 'more',
          }}
          style={{ marginBottom: 0 }}
        >
          {taxTypeLabel}
        </Typography.Paragraph>
      ) : null,
    },
    {
      key: '7',
      label: 'Tax authority',
      children: taxReturn?.taxAuthorityId || null,
    },
  ];

  return (
    <Descriptions
      title=""
      items={items}
      colon={false}
      column={1}
      layout={'horizontal'}
      styles={{
        label: {
          color: 'black',
          fontWeight: 'bold',
        },
      }}
    />
  );
};

const ReturnDetails = () => {
  const { companyId } = useOutletContext();
  const { filingReturnId } = useParams();

  const { notification } = App.useApp();

  // fetch filing return data by return id
  const {
    loading: filingByReturnIdLoading,
    data: filingByReturnIdData,
    error: filingByReturnIdError,
  } = useQuery(FILINGS_BY_RETURN_ID, {
    variables: {
      companyId: parseInt(companyId),
      filingReturnId: parseInt(filingReturnId),
    },
  });

  const currentFilingReturn = useMemo(
    () =>
      filingByReturnIdData?.filings?.value?.[0]?.filingRegions?.[0]
        ?.returns?.[0] || {},
    [filingByReturnIdData]
  );

  const taxFormCode = currentFilingReturn?.taxFormCode;

  // Memoized roots derived from GraphQL response for use in callbacks
  const filingsRoot = useMemo(
    () => filingByReturnIdData?.filings?.value?.[0] || null,
    [filingByReturnIdData]
  );
  const regionRoot = useMemo(
    () => filingsRoot?.filingRegions?.[0] || null,
    [filingsRoot]
  );

  // fetch filing calendar metadata (allowable adjustments + tax types)
  const {
    loading: loadingFilingCalendarMetadata,
    data: filingCalendarMetadataData,
    error: filingCalendarMetadataError,
  } = useQuery(FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE, {
    variables: { taxFormCode },
    skip: !taxFormCode,
  });

  const taxTypeLabel = useMemo(() => {
    const formTaxTypes = _.get(
      filingCalendarMetadataData,
      'definitions.value.filingCalendarMetaData.filingCalendarMetadata.formTaxTypes',
      []
    );
    const values = (formTaxTypes || []).map((t) => t?.taxType);
    return values.length > 0 ? values.join(', ') : null;
  }, [filingCalendarMetadataData]);

  // add adjustment
  const [mutateAdjustFilings] = useMutation(ADJUST_FILINGS);

  // Adjustment modal state
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [adjustmentModalMode, setAdjustmentModalMode] = useState('add'); // 'add' | 'edit'
  const [isSavingAdjustment, setIsSavingAdjustment] = useState(false);

  const allowableAdjustments = useMemo(
    () =>
      _.get(
        filingCalendarMetadataData,
        'definitions.value.filingCalendarMetaData.filingCalendarMetadata.allowableAdjustments',
        []
      ),
    [filingCalendarMetadataData]
  );

  const editableAdjustmentTypeKeys = useMemo(() => {
    const set = new Set();
    (allowableAdjustments || [])
      .filter((a) => a?.customerEditable === true)
      .forEach((a) => {
        if (a?.adjustmentCode) set.add(String(a.adjustmentCode).toLowerCase());
      });
    return set;
  }, [allowableAdjustments]);

  const handleAddAdjustment = useCallback(() => {
    // if the filing does not allow adjustments, return
    if (!doesFilingAllowAdjustments(currentFilingReturn)) return;
    setAdjustmentModalMode('add');
    setIsAdjustmentModalOpen(true);
  }, [currentFilingReturn]);

  const handleEditAdjustment = useCallback(
    (record) => {
      // if the record is not an adjustment or the filing does not allow adjustments, return
      if (
        record?.rowType !== 'adjustment' ||
        record?.rowType !== 'augmentation' ||
        record?.rowType !== 'payment' ||
        !doesFilingAllowAdjustments(currentFilingReturn)
      ) {
        return;
      }
      setAdjustmentModalMode('edit');
      setIsAdjustmentModalOpen(true);
    },
    [currentFilingReturn]
  );

  const handleCloseAdjustmentModal = useCallback(() => {
    setIsAdjustmentModalOpen(false);
  }, []);

  const handleSaveAdjustment = useCallback(
    async (values) => {
      setIsSavingAdjustment(true);
      try {
        // Derive context fields required by the mutation from memoized roots
        const selectedAdjustment = (allowableAdjustments || []).find(
          (a) => String(a?.adjustmentCode) === String(values?.adjustmentInfo)
        );

        await mutateAdjustFilings({
          variables: {
            companyId: parseInt(companyId),
            month: parseInt(filingsRoot?.month),
            year: parseInt(filingsRoot?.year),
            country: regionRoot?.country,
            region: regionRoot?.region,
            formCode: currentFilingReturn?.taxFormCode,
            filingId: parseInt(filingReturnId),
            accountType: buildAdjustmentAccountType(selectedAdjustment),
            type: values?.adjustmentInfo,
            amount: parseFloat(values?.amount),
          },
          refetchQueries: [
            {
              query: FILINGS_BY_RETURN_ID,
              variables: {
                companyId: parseInt(companyId),
                filingReturnId: parseInt(filingReturnId),
              },
            },
          ],
          awaitRefetchQueries: true,
        });
        notification.success({ message: 'Adjustment saved successfully' });
        setIsAdjustmentModalOpen(false);
      } catch {
        notification.error({ message: 'Failed to save adjustment' });
      } finally {
        setIsSavingAdjustment(false);
      }
    },
    [
      mutateAdjustFilings,
      companyId,
      currentFilingReturn,
      filingReturnId,
      filingsRoot,
      regionRoot,
      allowableAdjustments,
      notification,
    ]
  );

  const handleDeleteAdjustment = useCallback(() => {
    // TODO: Wire to delete adjustment mutation
  }, []);

  const canAdjust = useMemo(() => {
    if (!currentFilingReturn) return false;
    return doesFilingAllowAdjustments(currentFilingReturn);
  }, [currentFilingReturn]);

  const tableRows = useMemo(() => {
    if (!currentFilingReturn) return [];

    const returnTaxDetailsRows = (
      currentFilingReturn.returnTaxDetails || []
    ).map((taxDetail) => ({
      key: taxDetail.taxType,
      rowLabel: taxDetail.taxType,
      grossSales: taxDetail.salesAmount || 0,
      netSales: taxDetail.salesAmount - taxDetail.nonTaxableAmount || 0,
      paymentToJurisdiction: taxDetail.taxAmount || 0,
      paymentToAvalara: taxDetail.taxAmount || 0,
      rowType: 'taxDetail',
    }));

    const adjustmentRows = (currentFilingReturn.adjustments || []).map(
      (adj) => ({
        key: adj.id,
        rowLabel: _.capitalize(adj.type),
        grossSales: 0,
        netSales: 0,
        paymentToJurisdiction: adj.amount || 0,
        paymentToAvalara: adj.amount || 0,
        rowType: 'adjustment',
        amount: adj.amount || 0,
        type: adj.type,
      })
    );

    const augmentationRows = (currentFilingReturn.augmentations || []).map(
      (aug) => ({
        key: aug.id,
        rowLabel: _.capitalize(aug.fieldName),
        grossSales: 0,
        netSales: 0,
        paymentToJurisdiction: aug.fieldAmount || 0,
        paymentToAvalara: aug.fieldAmount || 0,
        rowType: 'augmentation',
        amount: aug.fieldAmount || 0,
        type: aug.fieldName,
      })
    );

    const paymentRows = (currentFilingReturn.payments || []).map((pay) => ({
      key: pay.id,
      rowLabel: _.capitalize(pay.type),
      grossSales: 0,
      netSales: 0,
      paymentToJurisdiction: pay.paymentAmount || 0,
      paymentToAvalara: pay.paymentAmount || 0,
      rowType: 'payment',
      amount: pay.paymentAmount || 0,
      type: pay.type,
    }));

    const appliedCreditRows = {
      key: 'appliedCredits',
      rowLabel: 'Credits applied to this filing',
      grossSales: currentFilingReturn?.appliedCarryOverCredits?.totalSales || 0,
      netSales: currentFilingReturn?.appliedCarryOverCredits?.totalTaxable || 0,
      paymentToJurisdiction:
        currentFilingReturn?.appliedCarryOverCredits?.totalTax || 0,
      paymentToAvalara:
        currentFilingReturn?.appliedCarryOverCredits?.totalTax || 0,
      expandable: true,
      transactionDetails:
        currentFilingReturn?.appliedCarryOverCredits?.transactionDetails || [],
      rowType: 'appliedCredit',
    };

    const excludedCreditRows = {
      key: 'excludedCredits',
      rowLabel: 'Excluded credits available for future filing',
      grossSales:
        currentFilingReturn?.excludedCarryOverCredits?.totalSales || 0,
      netSales:
        currentFilingReturn?.excludedCarryOverCredits?.totalTaxable || 0,
      paymentToJurisdiction:
        currentFilingReturn?.excludedCarryOverCredits?.totalTax || 0,
      paymentToAvalara:
        currentFilingReturn?.excludedCarryOverCredits?.totalTax || 0,
      expandable: true,
      transactionDetails:
        currentFilingReturn?.excludedCarryOverCredits?.transactionDetails || [],
      rowType: 'excludedCredit',
    };

    const allRows = [
      ...returnTaxDetailsRows,
      ...adjustmentRows,
      ...augmentationRows,
      ...paymentRows,
      appliedCreditRows,
      excludedCreditRows,
    ];

    const summary = currentFilingReturn.returnTaxSummary || {};

    const totalsRow = {
      key: 'totals',
      rowLabel: <b>Totals</b>,
      grossSales: summary.reportableSalesAmount || 0,
      netSales: summary.taxableAmount || 0,
      paymentToJurisdiction: summary.taxAmount || 0,
      paymentToAvalara: summary.taxAmount || 0,
      rowType: 'totals',
    };

    return [...allRows, totalsRow];
  }, [currentFilingReturn]);

  const columnsWithActions = useMemo(() => {
    if (!canAdjust) return columns;
    return [
      ...columns,
      {
        title: '',
        key: 'actions',
        dataIndex: 'actions',
        render: (_, record) => {
          // Only adjustments can be edited/deleted
          if (
            record?.rowType !== 'adjustment' &&
            record?.rowType !== 'augmentation' &&
            record?.rowType !== 'payment'
          ) {
            return null;
          }

          // Hide actions when the adjustment type is not customer editable
          const typeKey = String(record?.type || '').toLowerCase();
          const isCustomerEditable = editableAdjustmentTypeKeys.has(typeKey);
          if (!isCustomerEditable) return null;
          return (
            <Space>
              <Button
                color="primary"
                variant="link"
                onClick={() => handleEditAdjustment(record)}
              >
                Edit
              </Button>
              <Button
                color="primary"
                variant="link"
                onClick={() => handleDeleteAdjustment(record)}
              >
                Delete
              </Button>
            </Space>
          );
        },
      },
    ];
  }, [
    canAdjust,
    handleEditAdjustment,
    handleDeleteAdjustment,
    editableAdjustmentTypeKeys,
  ]);

  if (filingByReturnIdError) {
    return (
      <Result
        status="500"
        title="500"
        subTitle="Sorry, something went wrong."
      />
    );
  }

  return (
    <div id="return-details">
      <PageHeader>
        <BreadcrumbMenu />
        <Content>
          <Row>
            <Col lg={16}>
              <Title level={1}>Return details and adjustments</Title>
            </Col>
          </Row>
        </Content>
      </PageHeader>

      <Space direction="vertical" size="large">
        <Card>
          {filingByReturnIdLoading ? (
            <Skeleton
              active
              data-testid="return-summary-loading"
              paragraph={{ rows: 6 }}
            />
          ) : (
            <ReturnSummary
              taxReturn={currentFilingReturn}
              taxTypeLabel={taxTypeLabel}
            />
          )}{' '}
        </Card>
        <Card>
          {canAdjust && (
            <Button
              color="primary"
              variant="link"
              onClick={handleAddAdjustment}
              style={{ marginBottom: 16 }}
              data-testid="add-adjustment-button"
              disabled={
                loadingFilingCalendarMetadata ||
                Boolean(filingCalendarMetadataError)
              }
            >
              + Add an adjustment
            </Button>
          )}
          <Table
            loading={filingByReturnIdLoading}
            dataSource={tableRows}
            columns={columnsWithActions}
            rowKey="key"
            onRow={(record) => ({
              'data-testid': `return-details-row-${record?.rowType}-${record?.key}`,
              'data-test-id': `return-details-row-${record?.rowType}-${record?.key}`,
            })}
            expandable={{
              expandedRowRender: (record) => (
                <CreditTansactionDetails
                  details={record?.transactionDetails || []}
                />
              ),
              rowExpandable: (record) => record.expandable === true,
            }}
          />
        </Card>
        <AdjustmentModal
          open={isAdjustmentModalOpen}
          mode={adjustmentModalMode}
          allowableAdjustments={allowableAdjustments}
          // initialValues={allowableAdjustments}
          onCancel={handleCloseAdjustmentModal}
          onSave={handleSaveAdjustment}
          confirmLoading={isSavingAdjustment}
        />
      </Space>
    </div>
  );
};

export default ReturnDetails;

const columns = [
  {
    title: '',
    dataIndex: 'rowLabel',
    key: 'rowLabel',
    onCell: (record) => ({
      'data-testid': `return-details-cell-${record?.rowType}-${record?.key}-rowLabel`,
      'data-test-id': `return-details-cell-${record?.rowType}-${record?.key}-rowLabel`,
    }),
  },
  {
    title: 'Gross sales',
    dataIndex: 'grossSales',
    key: 'grossSales',
    render: (v) =>
      (Number(v) || 0).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
      }),
    onCell: (record) => ({
      'data-testid': `return-details-cell-${record?.rowType}-${record?.key}-grossSales`,
      'data-test-id': `return-details-cell-${record?.rowType}-${record?.key}-grossSales`,
    }),
  },
  {
    title: 'Net sales',
    dataIndex: 'netSales',
    key: 'netSales',
    render: (v) =>
      (Number(v) || 0).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
      }),
    onCell: (record) => ({
      'data-testid': `return-details-cell-${record?.rowType}-${record?.key}-netSales`,
      'data-test-id': `return-details-cell-${record?.rowType}-${record?.key}-netSales`,
    }),
  },
  {
    title: 'Payment to jurisdiction',
    dataIndex: 'paymentToJurisdiction',
    key: 'paymentToJurisdiction',
    render: (v) =>
      (Number(v) || 0).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
      }),
    onCell: (record) => ({
      'data-testid': `return-details-cell-${record?.rowType}-${record?.key}-paymentToJurisdiction`,
      'data-test-id': `return-details-cell-${record?.rowType}-${record?.key}-paymentToJurisdiction`,
    }),
  },
  {
    title: 'Payment to Avalara',
    dataIndex: 'paymentToAvalara',
    key: 'paymentToAvalara',
    render: (v) =>
      (Number(v) || 0).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
      }),
    onCell: (record) => ({
      'data-testid': `return-details-cell-${record?.rowType}-${record?.key}-paymentToAvalara`,
      'data-test-id': `return-details-cell-${record?.rowType}-${record?.key}-paymentToAvalara`,
    }),
  },
];
