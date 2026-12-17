import { useState } from 'react';
import { Button, Card, Flex, Select, Space, App } from 'antd';
// NOTE: Segmented view toggle temporarily disabled; keep imports commented for easy restore
// import { Segmented } from 'antd';
// import { BarsOutlined, TableOutlined } from '@ant-design/icons';
import { useMutation } from '@apollo/client';

import ReturnsDataView from './ReturnsDataView';
import { getPrettyStatus } from './ReturnsStatus';
import { approveFilings as APPROVE_FILINGS } from '../../graphql/mutations';
import { filingsByPeriod as FILINGS_BY_PERIOD } from '../../graphql/queries';

const TableFilters = ({
  loading,
  // setViewMode, // Temporarily unused while view toggle is hidden
  // filters,
  setFilters,
  availableStates,
  availableStatuses,
  onApproveAll,
  approvingAll,
}) => {
  const [stateSelection, setStateSelection] = useState('All');
  const [statusSelection, setStatusSelection] = useState('All');

  return (
    <Flex align="flex-start" justify="space-between">
      <Space wrap>
        <div>
          State:{' '}
          <Select
            disabled={loading || availableStates?.length === 0}
            defaultValue={'All'}
            styles={{ popup: { root: { width: 200 } } }}
            style={{
              width: 228,
            }}
            value={stateSelection}
            options={[
              { value: 'All', label: <span>All</span> },
              ...availableStates.map((state) => ({
                value: state,
                label: <span>{state}</span>,
              })),
            ]}
            onChange={(value) => {
              setStateSelection(value);
              setFilters((prev) => ({
                ...prev,
                state: value,
              }));
            }}
          />
        </div>
        <div>
          Status:{' '}
          <Select
            disabled={loading || availableStatuses?.length === 0}
            defaultValue={'All'}
            style={{
              width: 228,
            }}
            value={statusSelection}
            options={[
              { value: 'All', label: <span>All</span> },
              ...availableStatuses.map((status) => ({
                value: status,
                label: <span>{getPrettyStatus(status)[0]}</span>,
              })),
            ]}
            onChange={(value) => {
              setStatusSelection(value);
              setFilters((prev) => ({
                ...prev,
                status: value,
              }));
            }}
          />
        </div>

        <Button
          disabled={loading}
          type="default"
          onClick={() => {
            setStatusSelection('All');
            setStateSelection('All');
            setFilters({
              state: 'All',
              status: 'All',
            });
          }}
        >
          Clear filters
        </Button>
      </Space>
      <Space>
        <Button
          disabled={loading}
          type="primary"
          onClick={onApproveAll}
          loading={approvingAll}
        >
          Approve All
        </Button>
        {/**
         * View mode Segmented control hidden for now.
         * To restore, uncomment imports above and this block.
         */}
        {/**
        <Segmented
          options={[
            {
              label: (
                <div>
                  <TableOutlined /> Table
                </div>
              ),
              value: 'table',
            },
            {
              label: (
                <div>
                  <BarsOutlined /> Tile
                </div>
              ),
              value: 'tile',
            },
          ]}
          onChange={(value) => {
            setViewMode(value);
          }}
        />
        */}
      </Space>
    </Flex>
  );
};

const Lower = ({
  companyId,
  country,
  month,
  year,
  setReturnCount,
  setAmountDue,
}) => {
  const { notification } = App.useApp();
  // Default view set to 'tile'; setter not needed while toggle is hidden
  const [viewMode] = useState('tile');
  const [filters, setFilters] = useState({ state: 'All', status: 'All' });
  const [availableStates, setAvailableStates] = useState([]);
  const [availableStatuses, setAvailableStatuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mutateApprove, { loading: approvingAll }] =
    useMutation(APPROVE_FILINGS);

  const handleApproveAll = async () => {
    try {
      await mutateApprove({
        variables: {
          companyId: parseInt(companyId),
          month,
          year,
          country,
          region: null,
          approve: true,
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

      notification.success({
        message: <span>All regions are successfully approved!</span>,
        description: (
          <span>We’re filing all of your returns for you this month</span>
        ),
      });
    } catch {
      notification.error({
        message: <span>Something went wrong</span>,
        description: <span>Try again later</span>,
      });
    }
  };

  return (
    <>
      <Card>
        <TableFilters
          // setViewMode={setViewMode} // Hidden until Segmented is restored
          setFilters={setFilters}
          availableStates={availableStates}
          availableStatuses={availableStatuses}
          loading={loading}
          onApproveAll={handleApproveAll}
          approvingAll={approvingAll}
        />
      </Card>
      <div style={{ marginTop: '20px' }}>
        <ReturnsDataView
          setLoading={setLoading}
          viewMode={viewMode}
          year={year}
          month={month}
          companyId={companyId}
          country={country}
          setAmountDue={setAmountDue}
          setReturnCount={setReturnCount}
          filters={filters}
          setAvailableStates={setAvailableStates}
          setAvailableStatuses={setAvailableStatuses}
        />
      </div>
    </>
  );
};

export default Lower;
