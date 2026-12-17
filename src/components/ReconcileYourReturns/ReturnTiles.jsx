import { Button, Card, Collapse, Skeleton, Statistic, Table, App } from 'antd';
import { useCallback } from 'react';
import { useMutation } from '@apollo/client';

import { columns } from './tableColumns';
import { getRegionName } from '../shared/USRegions';
import { approveFilings as APPROVE_FILINGS } from '../../graphql/mutations';
import { filingsByPeriod as FILINGS_BY_PERIOD } from '../../graphql/queries';

const ReturnTile = ({ regionData, companyId, year, month, country }) => {
  const { notification } = App.useApp();
  const [mutateApprove, { loading: approving }] = useMutation(APPROVE_FILINGS, {
    onCompleted: () => {
      const regionName = getRegionName(regionData.region) || '';
      const returnsCount = regionData?.returns?.length || 0;
      const unit = returnsCount === 1 ? 'return' : 'returns';
      notification.success({
        message: (
          <span>
            <strong>{regionName}</strong> successfully approved!
          </span>
        ),
        description: (
          <span>
            We’re filing {returnsCount} {unit} for you in{' '}
            <strong>{regionName}</strong> this month.
          </span>
        ),
      });
    },
    onError: () => {
      notification.error({
        message: <span>Something went wrong</span>,
        description: <span>Try again later</span>,
      });
    },
    refetchQueries: [
      {
        query: FILINGS_BY_PERIOD,
        variables: {
          companyId: parseInt(companyId),
          year,
          month,
          country,
          region: null,
        },
      },
    ],
    awaitRefetchQueries: true,
  });

  const handleApprove = useCallback(() => {
    mutateApprove({
      variables: {
        companyId: parseInt(companyId),
        month,
        year,
        country,
        region: regionData.region,
        approve: true,
      },
    });
  }, [companyId, country, month, mutateApprove, regionData.region, year]);

  const returnsDataSource = regionData?.returns.map((taxReturn) => ({
    key: taxReturn.id,
    id: taxReturn.id,
    formName: taxReturn.formName,
    state: getRegionName(regionData.region) || '',
    registrationId: taxReturn.registrationId,
    frequency: taxReturn.filingFrequency,
    grossSales: taxReturn.returnTaxSummary.reportableSalesAmount,
    netSales: taxReturn.returnTaxSummary.taxableAmount,
    exemptSales: taxReturn.returnTaxSummary.nonTaxableAmount,
    totalTax: taxReturn.returnTaxSummary.taxAmount,
    adjustments: taxReturn.totalAdjustments,
    amountDue: taxReturn.returnTaxSummary.remittanceAmount,
    status: taxReturn.status,
    link: '',
  }));

  const collapseItems = [
    {
      key: '1',
      label: 'Return details',
      children: (
        <Table
          dataSource={returnsDataSource}
          columns={columns(companyId)}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      ),
    },
  ];
  return (
    <Card
      style={{ marginBottom: 20 }}
      title={<h3>{getRegionName(regionData.region) || ''}</h3>}
      extra={
        <div style={{ margin: '15px', textAlign: 'right' }}>
          <Button
            type="primary"
            onClick={handleApprove}
            loading={approving}
            style={{ marginBottom: 8 }}
          >
            Approve
          </Button>
          <Statistic
            title="Amount due"
            value={regionData?.regionTaxSummary?.remittanceAmount.toLocaleString(
              'en-US',
              {
                style: 'currency',
                currency: 'USD',
              }
            )}
            suffix="USD"
          />
        </div>
      }
    >
      <Collapse items={collapseItems} onChange={() => {}} ghost />
    </Card>
  );
};

const ReturnTiles = ({
  loading,
  dataSource,
  companyId,
  country,
  year,
  month,
}) =>
  loading ? (
    <Card>
      <Skeleton active />
    </Card>
  ) : (
    (dataSource || []).map((region, idx) => (
      <ReturnTile
        key={idx}
        regionData={region}
        companyId={companyId}
        country={country}
        year={year}
        month={month}
      />
    ))
  );

export default ReturnTiles;
