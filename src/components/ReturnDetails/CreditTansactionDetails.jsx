import { Table } from 'antd';

function CreditTansactionDetails({ details }) {
  if (!details || details.length === 0) return <span>No credits found</span>;

  const toCurrency = (value) =>
    (Number(value) || 0).toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
    });

  const columns = [
    {
      title: 'Document Date',
      dataIndex: 'docDate',
      key: 'docDate',
      onCell: (record) => ({
        'data-testid': `credit-transaction-cell-${record?.key}-docDate`,
        'data-test-id': `credit-transaction-cell-${record?.key}-docDate`,
      }),
    },
    {
      title: 'Document Code',
      dataIndex: 'docCode',
      key: 'docCode',
      onCell: (record) => ({
        'data-testid': `credit-transaction-cell-${record?.key}-docCode`,
        'data-test-id': `credit-transaction-cell-${record?.key}-docCode`,
      }),
    },
    {
      title: 'Gross sales',
      dataIndex: 'grossSales',
      key: 'grossSales',
      render: (v) => toCurrency(v),
      onCell: (record) => ({
        'data-testid': `credit-transaction-cell-${record?.key}-grossSales`,
        'data-test-id': `credit-transaction-cell-${record?.key}-grossSales`,
      }),
    },
    {
      title: 'Net sales',
      dataIndex: 'netSales',
      key: 'netSales',
      render: (v) => toCurrency(v),
      onCell: (record) => ({
        'data-testid': `credit-transaction-cell-${record?.key}-netSales`,
        'data-test-id': `credit-transaction-cell-${record?.key}-netSales`,
      }),
    },
    {
      title: 'Tax',
      dataIndex: 'totalTax',
      key: 'totalTax',
      render: (v) => toCurrency(v),
      onCell: (record) => ({
        'data-testid': `credit-transaction-cell-${record?.key}-totalTax`,
        'data-test-id': `credit-transaction-cell-${record?.key}-totalTax`,
      }),
    },
  ];

  const data = details.map((d) => ({
    key: d?.transactionId,
    docDate: d?.docDate,
    docCode: d?.docCode,
    grossSales: d?.totalTaxable + d?.totalExempt,
    netSales: d?.totalTaxable,
    totalTax: d?.totalTax,
  }));

  return (
    <Table
      size="small"
      columns={columns}
      dataSource={data}
      pagination={false}
      onRow={(record) => ({
        'data-testid': `credit-transaction-row-${record?.key}`,
        'data-test-id': `credit-transaction-row-${record?.key}`,
      })}
    />
  );
}

export default CreditTansactionDetails;
