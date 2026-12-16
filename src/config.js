// Connector ID required by vatCreateMerchant. Per-environment so it can be
// overridden, but defaults to the QA connector used by the canonical Postman
// flow.
const DEFAULT_VAT_CONNECTOR_ID = 'a0n5a00000rIBH9AAO';

const ENVIRONMENTS = {
  SANDBOX: {
    CRR_URL: 'https://returns-api.sbx.avalara.com/graphql',
    TOKEN_URL: 'https://ai-sbx.avlr.sh/connect/token',
    VAT_CONNECTOR_ID: DEFAULT_VAT_CONNECTOR_ID,
  },
  QA: {
    CRR_URL: 'https://returns-api.gamma.qa.us-west-2.aws.avalara.io/graphql',
    TOKEN_URL: 'https://identity.qa.avalara.io/connect/token',
    VAT_CONNECTOR_ID: DEFAULT_VAT_CONNECTOR_ID,
  },
  LOCAL: {
    CRR_URL: 'https://returns-api.gamma.qa.us-west-2.aws.avalara.io/graphql',
    TOKEN_URL: '/connect/token',
    VAT_CONNECTOR_ID: DEFAULT_VAT_CONNECTOR_ID,
  },
};

const getEnvironmentConfig = () => {
  const origin = window.location.origin;

  if (origin === 'https://returnsreference.sbx.avalara.com') {
    return ENVIRONMENTS.SANDBOX;
  }

  if (origin.includes('localhost')) {
    return ENVIRONMENTS.LOCAL;
  }

  return ENVIRONMENTS.QA;
};

const config = getEnvironmentConfig();

export default config;
