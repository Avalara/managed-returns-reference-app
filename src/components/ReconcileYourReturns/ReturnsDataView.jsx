import { Card, Result, Table } from 'antd';
import { useEffect } from 'react';

import ReturnTiles from './ReturnTiles';
import { columns } from './tableColumns';

import { useFilingsData } from './hooks';

function ReturnsDataView({
  setLoading,
  viewMode,
  companyId,
  year,
  month,
  country,
  setAmountDue,
  setReturnCount,
  filters,
  setAvailableStates,
  setAvailableStatuses,
}) {
  const { loading, error, tableData, tileData } = useFilingsData({
    companyId,
    year,
    month,
    country,
    setAmountDue,
    setReturnCount,
    filters,
    setAvailableStates,
    setAvailableStatuses,
  });

  useEffect(() => {
    setLoading(loading);
  }, [loading, setLoading]);

  if (error)
    return (
      <Result
        status="500"
        subTitle="We are having a momentary issue, please try again in some time."
      />
    );

  return viewMode === 'table' ? (
    <Card>
      <Table
        loading={loading}
        dataSource={tableData}
        columns={columns(companyId)}
        scroll={{ x: 'max-content' }}
        pagination={
          tableData && tableData.length > 50
            ? {
                total: tableData.length,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: () => `Total ${tableData.length} items`,
              }
            : true
        }
      />
    </Card>
  ) : (
    <ReturnTiles
      loading={loading}
      dataSource={tileData}
      companyId={companyId}
      country={country}
      year={year}
      month={month}
    />
  );
}

export default ReturnsDataView;
