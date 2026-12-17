import { useState } from 'react';
import { useQuery } from '@apollo/client';
import { useOutletContext } from 'react-router-dom';
import {
  Alert,
  Col,
  Empty,
  Layout,
  Row,
  Select,
  Space,
  Spin,
  Typography,
} from 'antd';

import BreadcrumbMenu from '../BreadCrumbMenu';
import { PageHeader } from '../shared';
import { getRegionCodes, getRegionName } from '../shared/USRegions';
import { dorAuthorities as DOR_AUTHORITIES } from '../../graphql/queries';
import AuthorityCard from './AuthorityCard';
import TwoFactorAlias from './TwoFactorAlias';

const { Content } = Layout;
const { Title } = Typography;

const regionOptions = getRegionCodes()
  .map((code) => ({ value: code, label: getRegionName(code) }))
  .sort((a, b) => a.label.localeCompare(b.label));

const SetUpDor = () => {
  const { companyId } = useOutletContext();
  const [region, setRegion] = useState(null);

  const { loading, error, data, refetch } = useQuery(DOR_AUTHORITIES, {
    variables: {
      companyId: String(companyId),
      country: 'US',
      region,
      includeDetails: true,
    },
    skip: !companyId || !region,
    fetchPolicy: 'network-only',
    // Keep the data when the API returns it alongside errors.
    errorPolicy: 'all',
  });

  const authorities = data?.authorities || [];
  const errorMessages = [
    ...new Set(
      [
        ...(error?.graphQLErrors || []).map((e) => e.message),
        ...(error && !error.graphQLErrors?.length ? [error.message] : []),
      ].filter(Boolean)
    ),
  ];

  return (
    <>
      <PageHeader>
        <BreadcrumbMenu />
        <Content>
          <Row align="bottom">
            <Col lg={16}>
              <Title level={1}>
                Set up returns with your tax authority login
              </Title>
              <p>
                Connect the login you use on a state&#39;s tax website and we
                will find the returns you already file there. Review them, then
                approve to start filing.
              </p>
            </Col>
          </Row>
        </Content>
      </PageHeader>
      <Content>
        <Layout>
          <Space direction="vertical" size="middle" style={{ display: 'flex' }}>
            <Select
              showSearch
              placeholder="Select a state"
              options={regionOptions}
              optionFilterProp="label"
              value={region}
              onChange={setRegion}
              style={{ width: 280 }}
            />
            {errorMessages.map((message) => (
              <Alert key={message} type="error" showIcon message={message} />
            ))}
            {loading && <Spin />}
            {region && !loading && !error && !authorities.length && (
              <Empty description="No tax authorities are available for this state." />
            )}
            {authorities.map((authority) => (
              <AuthorityCard
                key={authority.id}
                authority={authority}
                companyId={companyId}
                onChanged={() => refetch()}
              />
            ))}
            {/* Stable key: Space keys unkeyed children by position, so the
                cards above would otherwise remount this and refetch. */}
            <TwoFactorAlias key="two-factor-alias" companyId={companyId} />
          </Space>
        </Layout>
      </Content>
    </>
  );
};

export default SetUpDor;
