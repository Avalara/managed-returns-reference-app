import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes, Outlet } from 'react-router-dom';
import { App as AntdApp } from 'antd';
import ReturnDetails from '../index.jsx';
import {
  filingsByReturnId as FILINGS_BY_RETURN_ID,
  filingCalendarMetadataForFilingsPage as FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE,
} from '../../../graphql/queries';
import { adjustFilings as ADJUST_FILINGS } from '../../../graphql/mutations';

const mockOutletContext = {
  accountId: '123',
  companyId: '123',
};

const filingsMock = {
  request: {
    query: FILINGS_BY_RETURN_ID,
    variables: { companyId: 123, filingReturnId: 456 },
  },
  result: {
    data: {
      filings: {
        value: [
          {
            companyId: 123,
            month: 8,
            year: 2025,
            filingRegions: [
              {
                country: 'US',
                region: 'WA',
                returns: [
                  {
                    id: 456,
                    accrualType: 'FILING',
                    status: 'READYFORREVIEW',
                    taxFormCode: 'USARFIRSTPREPAY',
                    formName: 'WA-123',
                    description: 'Sample Return Description',
                    filingFrequency: 'Monthly',
                    registrationId: 'REG-1',
                    startPeriod: '2025-08-01',
                    endPeriod: '2025-08-31',
                    taxAuthorityId: 'WA-DOR',
                    returnTaxDetails: [],
                    returnTaxSummary: {},
                    adjustments: [],
                    payments: [],
                    augmentations: [],
                    appliedCarryOverCredits: null,
                    excludedCarryOverCredits: null,
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  },
};

const allowableAdjustmentsMock = {
  request: {
    query: FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE,
    variables: { taxFormCode: 'USARFIRSTPREPAY' },
  },
  result: {
    data: {
      definitions: {
        value: {
          filingCalendarMetaData: {
            filingCalendarMetadata: {
              allowableAdjustments: [
                {
                  adjustmentCode: 'ADJ1',
                  adjustmentName: 'Adjustment One',
                  adjustmentTypeId: '1',
                  customerEditable: true,
                  decimalPlaces: 2,
                  effDate: '2025-01-01',
                  endDate: null,
                  formAdjustmentTypeId: '1',
                  IsAccountsPayable: true,
                  IsAccountsReceivable: false,
                  negativeAllowed: true,
                  positiveAllowed: true,
                  prompt: 'Enter amount',
                },
              ],
              formTaxTypes: [{ taxType: 'Sales' }],
            },
          },
        },
      },
    },
  },
};

const renderComponent = (mocks = []) =>
  render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <AntdApp>
        <MemoryRouter initialEntries={[`/returns/details/456`]}>
          <Routes>
            <Route element={<Outlet context={mockOutletContext} />}>
              <Route
                path="/returns/details/:filingReturnId"
                element={<ReturnDetails />}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </AntdApp>
    </MockedProvider>
  );

describe('ReturnDetails page', () => {
  it('should show title and description of page', async () => {
    renderComponent([filingsMock, allowableAdjustmentsMock]);
    // Title (wait for initial render on slower CI)
    expect(
      await screen.findByText('Return details and adjustments', undefined, {
        timeout: 10000,
      })
    ).toBeInTheDocument();

    // Description value from GraphQL should render under "Form name"
    expect(
      await screen.findByText('Sample Return Description', undefined, {
        timeout: 10000,
      })
    ).toBeInTheDocument();
  }, 15000);
  it('should show error page when filingsByReturnId errors', async () => {
    const filingsErrorMock = {
      request: {
        query: FILINGS_BY_RETURN_ID,
        variables: { companyId: 123, filingReturnId: 456 },
      },
      error: new Error('Network error'),
    };

    renderComponent([filingsErrorMock, allowableAdjustmentsMock]);

    expect(
      await screen.findByText('Sorry, something went wrong.')
    ).toBeInTheDocument();
    expect(screen.getByText('500')).toBeInTheDocument();
  });
  describe('returns summary section', () => {
    it('should show loader in returns summary section when FILINGS_BY_RETURN_ID is loading', () => {
      const filingsMockWithDelay = {
        ...filingsMock,
        delay: 1000,
      };

      const { container } = renderComponent([
        filingsMockWithDelay,
        allowableAdjustmentsMock,
      ]);

      // Summary section should render skeleton loader (Ant Design Skeleton)
      const summarySkeleton = container.querySelector('.ant-skeleton');
      expect(summarySkeleton).toBeTruthy();
    });

    it('should show Form number, Form name, Frequency, Period, Registration ID, Tax Type and Tax authority', async () => {
      // Clone filings mock to include a tax type value so we can assert it
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsMockWithTaxType = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [{ ...baseReturn }],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      renderComponent([filingsMockWithTaxType, allowableAdjustmentsMock]);

      // Wait for data to load (description is part of summary)
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Find the Descriptions container to scope queries to summary section
      const descriptions = document.querySelector(
        'div.ant-card .ant-card-body .ant-descriptions'
      );
      const summary = within(descriptions);

      // Labels
      expect(summary.getByText('Form number')).toBeInTheDocument();
      expect(summary.getByText('Form name')).toBeInTheDocument();
      expect(summary.getByText('Frequency')).toBeInTheDocument();
      expect(summary.getByText('Period')).toBeInTheDocument();
      expect(summary.getByText('Registration ID')).toBeInTheDocument();
      expect(summary.getByText('Tax type')).toBeInTheDocument();
      expect(summary.getByText('Tax authority')).toBeInTheDocument();

      // Values (scoped to summary only)
      expect(summary.getByText('WA-123')).toBeInTheDocument();
      expect(summary.getByText('Monthly')).toBeInTheDocument();
      expect(summary.getByText('2025-08-01')).toBeInTheDocument();
      expect(summary.getByText('REG-1')).toBeInTheDocument();
      // Ensure we assert the Tax type value specifically in the summary row
      const taxTypeLabel = summary.getByText('Tax type');
      const taxTypeContainer = taxTypeLabel.closest(
        '.ant-descriptions-item-container'
      );
      const taxTypeValue = taxTypeContainer?.querySelector(
        '.ant-descriptions-item-content'
      );
      expect(taxTypeValue).toHaveTextContent(/^Sales$/);
      expect(summary.getByText('WA-DOR')).toBeInTheDocument();
    });
    // TODO : add test for tax authority check in nexus
  });
  describe('returns adjustments section', () => {
    it('should show loader in table when FILINGS_BY_RETURN_ID is loading', () => {
      const filingsMockWithDelay = {
        ...filingsMock,
        delay: 1000,
      };

      const { container } = renderComponent([
        filingsMockWithDelay,
        allowableAdjustmentsMock,
      ]);

      // Table should render loading spinner (Ant Design Spin)
      const tableSpinner = container.querySelector('.ant-spin-spinning');
      expect(tableSpinner).toBeTruthy();
    });

    it('should show add an adjustment button when return is ready for review and filing type is accrual', async () => {
      renderComponent([filingsMock, allowableAdjustmentsMock]);

      // Wait for data to load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      const addButton = await screen.findByTestId('add-adjustment-button');
      expect(addButton).toBeInTheDocument();

      // Clicking should open the modal since adjustments are allowed
      await userEvent.click(addButton);
      expect(await screen.findByText('Add an adjustment')).toBeInTheDocument();
    });

    it('should disable add an adjustment button when FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE is loading', async () => {
      const allowableAdjustmentsMockWithDelay = {
        ...allowableAdjustmentsMock,
        delay: 1000,
      };
      renderComponent([filingsMock, allowableAdjustmentsMockWithDelay]);

      // wait for filing details so page renders
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      const addButton = await screen.findByTestId('add-adjustment-button');
      expect(addButton).toBeDisabled();
    });

    it('should disable add an adjustment button when FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE errors', async () => {
      const allowableAdjustmentsErrorMock = {
        request: allowableAdjustmentsMock.request,
        error: new Error('Network error'),
      };

      renderComponent([filingsMock, allowableAdjustmentsErrorMock]);

      // wait for filing details so page renders
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      const addButton = await screen.findByTestId('add-adjustment-button');
      expect(addButton).toBeDisabled();
    });

    it('should not show add adjustment button when filing status is FILED', async () => {
      // Build a mock with status FILED (disallowed)
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsMockStatusFiled = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [{ ...baseReturn, status: 'FILED' }],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      renderComponent([filingsMockStatusFiled, allowableAdjustmentsMock]);

      // Wait for data to load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      expect(
        screen.queryByTestId('add-adjustment-button')
      ).not.toBeInTheDocument();
    });

    it('should not show add adjustment button when accrual type is not allowed', async () => {
      // Build a mock with a non-allowed accrual type
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsMockAccrualNotAllowed = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [{ ...baseReturn, accrualType: 'ACCRUAL' }],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      renderComponent([filingsMockAccrualNotAllowed, allowableAdjustmentsMock]);

      // Wait for data to load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      expect(
        screen.queryByTestId('add-adjustment-button')
      ).not.toBeInTheDocument();
    });

    it('should render tax details, adjustments, augmentations, payments, applied/excluded credits and totals summary rows', async () => {
      // Build a mock return with data for all row types
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsMockWithRows = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          returnTaxDetails: [
                            {
                              taxType: 'SalesTax',
                              salesAmount: 10000,
                              nonTaxableAmount: 200,
                              taxAmount: 500,
                            },
                          ],
                          returnTaxSummary: {
                            reportableSalesAmount: 10000,
                            taxableAmount: 5000,
                            taxAmount: 600,
                          },
                          adjustments: [
                            { id: 'adj-1', amount: 100, type: 'penalty' },
                          ],
                          augmentations: [
                            {
                              id: 'aug-1',
                              fieldName: 'interest',
                              fieldAmount: 50,
                            },
                          ],
                          payments: [
                            {
                              id: 'pay-1',
                              type: 'prepayment',
                              paymentAmount: 200,
                            },
                          ],
                          appliedCarryOverCredits: {
                            totalSales: 3000,
                            totalTaxable: 2500,
                            totalTax: 200,
                            transactionDetails: [],
                          },
                          excludedCarryOverCredits: {
                            totalSales: 1000,
                            totalTaxable: 800,
                            totalTax: 60,
                            transactionDetails: [],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsMockWithRows,
        allowableAdjustmentsMock,
      ]);

      // Wait for data to load so table renders
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Scope queries to the adjustments table (second card)
      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');

      // Tax details row - SalesTax
      const taxDetailRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-taxDetail-SalesTax"]'
      );
      // Assert individual cells via data-test-id
      expect(
        within(taxDetailRow).getByTestId(
          'return-details-cell-taxDetail-SalesTax-rowLabel'
        )
      ).toHaveTextContent('SalesTax');
      expect(
        within(taxDetailRow).getByTestId(
          'return-details-cell-taxDetail-SalesTax-grossSales'
        )
      ).toHaveTextContent('$10,000.00');
      expect(
        within(taxDetailRow).getByTestId(
          'return-details-cell-taxDetail-SalesTax-netSales'
        )
      ).toHaveTextContent('$9,800.00');
      expect(
        within(taxDetailRow).getByTestId(
          'return-details-cell-taxDetail-SalesTax-paymentToJurisdiction'
        )
      ).toHaveTextContent('$500.00');
      expect(
        within(taxDetailRow).getByTestId(
          'return-details-cell-taxDetail-SalesTax-paymentToAvalara'
        )
      ).toHaveTextContent('$500.00');

      // Adjustment row - adj-1 (Penalty)
      const adjustmentRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-adjustment-adj-1"]'
      );
      expect(
        within(adjustmentRow).getByTestId(
          'return-details-cell-adjustment-adj-1-rowLabel'
        )
      ).toHaveTextContent('Penalty');
      expect(
        within(adjustmentRow).getByTestId(
          'return-details-cell-adjustment-adj-1-grossSales'
        )
      ).toHaveTextContent('$0.00');
      expect(
        within(adjustmentRow).getByTestId(
          'return-details-cell-adjustment-adj-1-netSales'
        )
      ).toHaveTextContent('$0.00');
      expect(
        within(adjustmentRow).getByTestId(
          'return-details-cell-adjustment-adj-1-paymentToJurisdiction'
        )
      ).toHaveTextContent('$100.00');
      expect(
        within(adjustmentRow).getByTestId(
          'return-details-cell-adjustment-adj-1-paymentToAvalara'
        )
      ).toHaveTextContent('$100.00');

      // Augmentation row - aug-1 (Interest)
      const augmentationRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-augmentation-aug-1"]'
      );
      expect(
        within(augmentationRow).getByTestId(
          'return-details-cell-augmentation-aug-1-rowLabel'
        )
      ).toHaveTextContent('Interest');
      expect(
        within(augmentationRow).getByTestId(
          'return-details-cell-augmentation-aug-1-grossSales'
        )
      ).toHaveTextContent('$0.00');
      expect(
        within(augmentationRow).getByTestId(
          'return-details-cell-augmentation-aug-1-netSales'
        )
      ).toHaveTextContent('$0.00');
      expect(
        within(augmentationRow).getByTestId(
          'return-details-cell-augmentation-aug-1-paymentToJurisdiction'
        )
      ).toHaveTextContent('$50.00');
      expect(
        within(augmentationRow).getByTestId(
          'return-details-cell-augmentation-aug-1-paymentToAvalara'
        )
      ).toHaveTextContent('$50.00');

      // Payment row - pay-1 (Prepayment)
      const paymentRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-payment-pay-1"]'
      );
      expect(
        within(paymentRow).getByTestId(
          'return-details-cell-payment-pay-1-rowLabel'
        )
      ).toHaveTextContent('Prepayment');
      expect(
        within(paymentRow).getByTestId(
          'return-details-cell-payment-pay-1-grossSales'
        )
      ).toHaveTextContent('$0.00');
      expect(
        within(paymentRow).getByTestId(
          'return-details-cell-payment-pay-1-netSales'
        )
      ).toHaveTextContent('$0.00');
      expect(
        within(paymentRow).getByTestId(
          'return-details-cell-payment-pay-1-paymentToJurisdiction'
        )
      ).toHaveTextContent('$200.00');
      expect(
        within(paymentRow).getByTestId(
          'return-details-cell-payment-pay-1-paymentToAvalara'
        )
      ).toHaveTextContent('$200.00');

      // Applied credits row
      const appliedCreditsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-appliedCredit-appliedCredits"]'
      );
      expect(
        within(appliedCreditsRow).getByTestId(
          'return-details-cell-appliedCredit-appliedCredits-rowLabel'
        )
      ).toHaveTextContent('Credits applied to this filing');
      expect(
        within(appliedCreditsRow).getByTestId(
          'return-details-cell-appliedCredit-appliedCredits-grossSales'
        )
      ).toHaveTextContent('$3,000.00');
      expect(
        within(appliedCreditsRow).getByTestId(
          'return-details-cell-appliedCredit-appliedCredits-netSales'
        )
      ).toHaveTextContent('$2,500.00');
      expect(
        within(appliedCreditsRow).getByTestId(
          'return-details-cell-appliedCredit-appliedCredits-paymentToJurisdiction'
        )
      ).toHaveTextContent('$200.00');
      expect(
        within(appliedCreditsRow).getByTestId(
          'return-details-cell-appliedCredit-appliedCredits-paymentToAvalara'
        )
      ).toHaveTextContent('$200.00');

      // Excluded credits row
      const excludedCreditsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-excludedCredit-excludedCredits"]'
      );
      expect(
        within(excludedCreditsRow).getByTestId(
          'return-details-cell-excludedCredit-excludedCredits-rowLabel'
        )
      ).toHaveTextContent('Excluded credits available for future filing');
      expect(
        within(excludedCreditsRow).getByTestId(
          'return-details-cell-excludedCredit-excludedCredits-grossSales'
        )
      ).toHaveTextContent('$1,000.00');
      expect(
        within(excludedCreditsRow).getByTestId(
          'return-details-cell-excludedCredit-excludedCredits-netSales'
        )
      ).toHaveTextContent('$800.00');
      expect(
        within(excludedCreditsRow).getByTestId(
          'return-details-cell-excludedCredit-excludedCredits-paymentToJurisdiction'
        )
      ).toHaveTextContent('$60.00');
      expect(
        within(excludedCreditsRow).getByTestId(
          'return-details-cell-excludedCredit-excludedCredits-paymentToAvalara'
        )
      ).toHaveTextContent('$60.00');

      // Totals summary row
      const totalsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-totals-totals"]'
      );
      expect(
        within(totalsRow).getByTestId(
          'return-details-cell-totals-totals-rowLabel'
        )
      ).toHaveTextContent('Totals');
      expect(
        within(totalsRow).getByTestId(
          'return-details-cell-totals-totals-grossSales'
        )
      ).toHaveTextContent('$10,000.00');
      expect(
        within(totalsRow).getByTestId(
          'return-details-cell-totals-totals-netSales'
        )
      ).toHaveTextContent('$5,000.00');
      expect(
        within(totalsRow).getByTestId(
          'return-details-cell-totals-totals-paymentToJurisdiction'
        )
      ).toHaveTextContent('$600.00');
      expect(
        within(totalsRow).getByTestId(
          'return-details-cell-totals-totals-paymentToAvalara'
        )
      ).toHaveTextContent('$600.00');
    });

    it('should show Edit/Delete for customer-editable adjustment when allowed', async () => {
      // Build a mock return with an adjustment type that is marked customer editable
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsWithEditableAdjustment = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          // Ensure adjustments row exists
                          adjustments: [
                            { id: 'adj-1', amount: 75, type: 'penalty' },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const allowableWithPenaltyEditable = {
        request: allowableAdjustmentsMock.request,
        result: {
          data: {
            definitions: {
              value: {
                filingCalendarMetaData: {
                  filingCalendarMetadata: {
                    allowableAdjustments: [
                      {
                        adjustmentCode: 'penalty',
                        adjustmentName: 'penalty',
                        customerEditable: true,
                        decimalPlaces: 2,
                        negativeAllowed: true,
                        positiveAllowed: true,
                      },
                    ],
                    formTaxTypes: [{ taxType: 'Sales' }],
                  },
                },
              },
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsWithEditableAdjustment,
        allowableWithPenaltyEditable,
      ]);

      // wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Scope to table and adjustment row
      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');
      const adjustmentRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-adjustment-adj-1"]'
      );

      // Assert Edit/Delete controls are present within the row
      expect(within(adjustmentRow).getByText('Edit')).toBeInTheDocument();
      expect(within(adjustmentRow).getByText('Delete')).toBeInTheDocument();
    });

    it('should not show Edit/Delete when filing status is FILED', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsStatusFiled = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          status: 'FILED',
                          adjustments: [
                            { id: 'adj-1', amount: 75, type: 'penalty' },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const allowableWithPenaltyEditable = {
        request: allowableAdjustmentsMock.request,
        result: {
          data: {
            definitions: {
              value: {
                filingCalendarMetaData: {
                  filingCalendarMetadata: {
                    allowableAdjustments: [
                      {
                        adjustmentCode: 'penalty',
                        adjustmentName: 'penalty',
                        customerEditable: true,
                        decimalPlaces: 2,
                        negativeAllowed: true,
                        positiveAllowed: true,
                      },
                    ],
                    formTaxTypes: [{ taxType: 'Sales' }],
                  },
                },
              },
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsStatusFiled,
        allowableWithPenaltyEditable,
      ]);

      // wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');
      const adjustmentRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-adjustment-adj-1"]'
      );

      expect(within(adjustmentRow).queryByText('Edit')).not.toBeInTheDocument();
      expect(
        within(adjustmentRow).queryByText('Delete')
      ).not.toBeInTheDocument();
    });

    it('should not show Edit/Delete when accrual type is not allowed', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsAccrualNotAllowed = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          accrualType: 'ACCRUAL',
                          adjustments: [
                            { id: 'adj-1', amount: 75, type: 'penalty' },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const allowableWithPenaltyEditable = {
        request: allowableAdjustmentsMock.request,
        result: {
          data: {
            definitions: {
              value: {
                filingCalendarMetaData: {
                  filingCalendarMetadata: {
                    allowableAdjustments: [
                      {
                        adjustmentCode: 'penalty',
                        adjustmentName: 'penalty',
                        customerEditable: true,
                        decimalPlaces: 2,
                        negativeAllowed: true,
                        positiveAllowed: true,
                      },
                    ],
                    formTaxTypes: [{ taxType: 'Sales' }],
                  },
                },
              },
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsAccrualNotAllowed,
        allowableWithPenaltyEditable,
      ]);

      // wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');
      const adjustmentRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-adjustment-adj-1"]'
      );

      expect(within(adjustmentRow).queryByText('Edit')).not.toBeInTheDocument();
      expect(
        within(adjustmentRow).queryByText('Delete')
      ).not.toBeInTheDocument();
    });

    it('should not show Edit/Delete when adjustment type is not customer editable', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsWithAdjustment = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          adjustments: [
                            { id: 'adj-1', amount: 75, type: 'penalty' },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      // Same type present but not customer editable
      const allowablePenaltyNotEditable = {
        request: allowableAdjustmentsMock.request,
        result: {
          data: {
            definitions: {
              value: {
                filingCalendarMetaData: {
                  filingCalendarMetadata: {
                    allowableAdjustments: [
                      {
                        adjustmentCode: 'penalty',
                        adjustmentName: 'penalty',
                        customerEditable: false,
                        decimalPlaces: 2,
                        negativeAllowed: true,
                        positiveAllowed: true,
                      },
                    ],
                    formTaxTypes: [{ taxType: 'Sales' }],
                  },
                },
              },
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsWithAdjustment,
        allowablePenaltyNotEditable,
      ]);

      // wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');
      const adjustmentRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-adjustment-adj-1"]'
      );

      expect(within(adjustmentRow).queryByText('Edit')).not.toBeInTheDocument();
      expect(
        within(adjustmentRow).queryByText('Delete')
      ).not.toBeInTheDocument();
    });

    it('should show show transaction details when credits row is expanded', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsWithAppliedCreditsTxns = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          appliedCarryOverCredits: {
                            totalSales: 3000,
                            totalTaxable: 2500,
                            totalTax: 200,
                            transactionDetails: [
                              {
                                transactionId: 't1',
                                docDate: '2025-08-15',
                                docCode: 'TX-1001',
                                totalTaxable: 700,
                                totalExempt: 300,
                                totalTax: 80,
                              },
                              {
                                transactionId: 't2',
                                docDate: '2025-08-20',
                                docCode: 'TX-1002',
                                totalTaxable: 400,
                                totalExempt: 100,
                                totalTax: 50,
                              },
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsWithAppliedCreditsTxns,
        allowableAdjustmentsMock,
      ]);

      // Wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Scope to adjustments table
      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');

      const appliedCreditsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-appliedCredit-appliedCredits"]'
      );

      const expandButton =
        appliedCreditsRow.querySelector('button[aria-label="Expand row"]') ||
        appliedCreditsRow.querySelector('.ant-table-row-expand-icon');

      await userEvent.click(expandButton);

      // Expanded row should render the credit transaction details table
      const expandedRow = tableWrapper.querySelector(
        'tr.ant-table-expanded-row'
      );
      expect(expandedRow).toBeTruthy();

      const expanded = within(expandedRow);
      expect(expanded.getByText('Document Date')).toBeInTheDocument();
      expect(expanded.getByText('Document Code')).toBeInTheDocument();

      // First transaction row assertions using data-test-ids
      const rowT1 = expanded.getByTestId('credit-transaction-row-t1');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-docCode')
      ).toHaveTextContent('TX-1001');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-docDate')
      ).toHaveTextContent('2025-08-15');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-grossSales')
      ).toHaveTextContent('$1,000.00');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-netSales')
      ).toHaveTextContent('$700.00');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-totalTax')
      ).toHaveTextContent('$80.00');

      // Second transaction row assertions using data-test-ids
      const rowT2 = expanded.getByTestId('credit-transaction-row-t2');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-docCode')
      ).toHaveTextContent('TX-1002');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-docDate')
      ).toHaveTextContent('2025-08-20');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-grossSales')
      ).toHaveTextContent('$500.00');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-netSales')
      ).toHaveTextContent('$400.00');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-totalTax')
      ).toHaveTextContent('$50.00');
    });

    it('should show "No credits found" when credits row is expanded with no transactions', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsWithEmptyAppliedCredits = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          appliedCarryOverCredits: {
                            totalSales: 0,
                            totalTaxable: 0,
                            totalTax: 0,
                            transactionDetails: [],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsWithEmptyAppliedCredits,
        allowableAdjustmentsMock,
      ]);

      // Wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Scope to adjustments table
      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');

      const appliedCreditsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-appliedCredit-appliedCredits"]'
      );

      const expandButton =
        appliedCreditsRow.querySelector('button[aria-label="Expand row"]') ||
        appliedCreditsRow.querySelector('.ant-table-row-expand-icon');

      await userEvent.click(expandButton);

      const expandedRow = tableWrapper.querySelector(
        'tr.ant-table-expanded-row'
      );
      expect(expandedRow).toBeTruthy();

      expect(
        within(expandedRow).getByText('No credits found')
      ).toBeInTheDocument();
    });

    it('should show show transaction details when excluded credits row is expanded', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsWithExcludedCreditsTxns = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          excludedCarryOverCredits: {
                            totalSales: 1200,
                            totalTaxable: 1000,
                            totalTax: 90,
                            transactionDetails: [
                              {
                                transactionId: 't1',
                                docDate: '2025-08-10',
                                docCode: 'EX-2001',
                                totalTaxable: 600,
                                totalExempt: 200,
                                totalTax: 70,
                              },
                              {
                                transactionId: 't2',
                                docDate: '2025-08-22',
                                docCode: 'EX-2002',
                                totalTaxable: 400,
                                totalExempt: 0,
                                totalTax: 20,
                              },
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsWithExcludedCreditsTxns,
        allowableAdjustmentsMock,
      ]);

      // Wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Scope to adjustments table
      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');

      const excludedCreditsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-excludedCredit-excludedCredits"]'
      );

      const expandButton =
        excludedCreditsRow.querySelector('button[aria-label="Expand row"]') ||
        excludedCreditsRow.querySelector('.ant-table-row-expand-icon');

      await userEvent.click(expandButton);

      // Expanded row should render the credit transaction details table
      const expandedRow = tableWrapper.querySelector(
        'tr.ant-table-expanded-row'
      );
      expect(expandedRow).toBeTruthy();

      const expanded = within(expandedRow);
      // First transaction row
      const rowT1 = expanded.getByTestId('credit-transaction-row-t1');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-docCode')
      ).toHaveTextContent('EX-2001');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-docDate')
      ).toHaveTextContent('2025-08-10');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-grossSales')
      ).toHaveTextContent('$800.00');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-netSales')
      ).toHaveTextContent('$600.00');
      expect(
        within(rowT1).getByTestId('credit-transaction-cell-t1-totalTax')
      ).toHaveTextContent('$70.00');

      // Second transaction row
      const rowT2 = expanded.getByTestId('credit-transaction-row-t2');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-docCode')
      ).toHaveTextContent('EX-2002');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-docDate')
      ).toHaveTextContent('2025-08-22');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-grossSales')
      ).toHaveTextContent('$400.00');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-netSales')
      ).toHaveTextContent('$400.00');
      expect(
        within(rowT2).getByTestId('credit-transaction-cell-t2-totalTax')
      ).toHaveTextContent('$20.00');
    });

    it('should show "No credits found" when excluded credits row is expanded with no transactions', async () => {
      const base = filingsMock.result.data.filings.value[0];
      const baseRegion = base.filingRegions[0];
      const baseReturn = baseRegion.returns[0];

      const filingsWithEmptyExcludedCredits = {
        request: filingsMock.request,
        result: {
          data: {
            filings: {
              value: [
                {
                  ...base,
                  filingRegions: [
                    {
                      ...baseRegion,
                      returns: [
                        {
                          ...baseReturn,
                          excludedCarryOverCredits: {
                            totalSales: 0,
                            totalTaxable: 0,
                            totalTax: 0,
                            transactionDetails: [],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      };

      const { container } = renderComponent([
        filingsWithEmptyExcludedCredits,
        allowableAdjustmentsMock,
      ]);

      // Wait for data load
      expect(
        await screen.findByText('Sample Return Description')
      ).toBeInTheDocument();

      // Scope to adjustments table
      const cards = container.querySelectorAll('div.ant-card');
      const adjustmentsCard = cards[1];
      const tableWrapper = adjustmentsCard.querySelector('.ant-table-wrapper');

      const excludedCreditsRow = tableWrapper.querySelector(
        '[data-test-id="return-details-row-excludedCredit-excludedCredits"]'
      );

      const expandButton =
        excludedCreditsRow.querySelector('button[aria-label="Expand row"]') ||
        excludedCreditsRow.querySelector('.ant-table-row-expand-icon');

      await userEvent.click(expandButton);

      const expandedRow = tableWrapper.querySelector(
        'tr.ant-table-expanded-row'
      );
      expect(expandedRow).toBeTruthy();

      expect(
        within(expandedRow).getByText('No credits found')
      ).toBeInTheDocument();
    });

    describe('add an adjustment modal', () => {
      const allowableWithVariants = {
        request: {
          query: FILING_CALENDAR_METADATA_FOR_FILINGS_PAGE,
          variables: { taxFormCode: 'USARFIRSTPREPAY' },
        },
        result: {
          data: {
            definitions: {
              value: {
                filingCalendarMetaData: {
                  filingCalendarMetadata: {
                    allowableAdjustments: [
                      {
                        adjustmentCode: 'ADJ1',
                        adjustmentName: 'Adjustment One',
                        customerEditable: true,
                        decimalPlaces: 2,
                        negativeAllowed: true,
                        positiveAllowed: true,
                        IsAccountsPayable: false,
                        IsAccountsReceivable: false,
                      },
                      {
                        adjustmentCode: 'POS_ONLY',
                        adjustmentName: 'Positive Only',
                        customerEditable: true,
                        decimalPlaces: 2,
                        negativeAllowed: false,
                        positiveAllowed: true,
                        IsAccountsPayable: true,
                        IsAccountsReceivable: false,
                      },
                      {
                        adjustmentCode: 'NEG_ONLY',
                        adjustmentName: 'Negative Only',
                        customerEditable: true,
                        decimalPlaces: 2,
                        negativeAllowed: true,
                        positiveAllowed: false,
                        IsAccountsPayable: false,
                        IsAccountsReceivable: true,
                      },
                    ],
                    formTaxTypes: [{ taxType: 'Sales' }],
                  },
                },
              },
            },
          },
        },
      };

      const baseFilings = filingsMock;

      const openModal = async (mocks) => {
        renderComponent(mocks);
        expect(
          await screen.findByText('Sample Return Description')
        ).toBeInTheDocument();
        const addButton = await screen.findByTestId('add-adjustment-button');
        await userEvent.click(addButton);
        expect(
          await screen.findByTestId('adjustment-modal-title')
        ).toHaveTextContent('Add an adjustment');
      };

      const openAdjustmentTypeDropdown = async () => {
        const select = await screen.findByTestId('adjustment-type-select');
        const selector = select.querySelector('.ant-select-selector');
        fireEvent.mouseDown(selector);
      };

      it('should show modal with correct header and values in the adjustment type dropdown', async () => {
        await openModal([baseFilings, allowableWithVariants]);

        // Open the select dropdown
        await openAdjustmentTypeDropdown();

        // Options should be visible with data-testids
        expect(await screen.findByText('Adjustment One')).toBeInTheDocument();
        expect(screen.getByText('Positive Only')).toBeInTheDocument();
        expect(screen.getByText('Negative Only')).toBeInTheDocument();
      });

      it('should validate empty values', async () => {
        await openModal([baseFilings, allowableWithVariants]);

        // Click Save without selecting an adjustment type and entering an amount
        const saveBtn = await screen.findByTestId(
          'adjustment-modal-save-button'
        );
        await userEvent.click(saveBtn);

        expect(
          await screen.findByText('Please select an adjustment type')
        ).toBeInTheDocument();
        expect(
          await screen.findByText('Please enter an amount')
        ).toBeInTheDocument();
      });

      it('should validate decimal places based on selected type', async () => {
        await openModal([baseFilings, allowableWithVariants]);

        // Select ADJ1 which has decimalPlaces: 2
        await openAdjustmentTypeDropdown();
        await userEvent.click(await screen.findByText('Adjustment One'));

        const amountInput = await screen.findByTestId(
          'adjustment-amount-input'
        );

        await userEvent.clear(amountInput);
        await userEvent.type(amountInput, '1.234');

        const saveBtn = await screen.findByTestId(
          'adjustment-modal-save-button'
        );
        await userEvent.click(saveBtn);

        expect(
          await screen.findByText(
            'Amount cannot have more than 2 decimal places'
          )
        ).toBeInTheDocument();
      });

      it('should validate negative values are not allowed for POS_ONLY', async () => {
        await openModal([baseFilings, allowableWithVariants]);

        // Select POS_ONLY
        await openAdjustmentTypeDropdown();
        await userEvent.click(await screen.findByText('Positive Only'));

        const amountInput = await screen.findByTestId(
          'adjustment-amount-input'
        );

        await userEvent.clear(amountInput);
        await userEvent.type(amountInput, '-10');
        const saveBtn = await screen.findByTestId(
          'adjustment-modal-save-button'
        );
        await userEvent.click(saveBtn);

        expect(
          await screen.findByText(
            'Negative amounts are not allowed for this adjustment type'
          )
        ).toBeInTheDocument();
      });

      it('should validate positive values are not allowed for NEG_ONLY', async () => {
        await openModal([baseFilings, allowableWithVariants]);

        // Select NEG_ONLY
        // const typeSelect = await screen.findByTestId('adjustment-type-select');
        // await userEvent.click(typeSelect);
        await openAdjustmentTypeDropdown();
        await userEvent.click(await screen.findByText('Negative Only'));

        const amountInput = await screen.findByTestId(
          'adjustment-amount-input'
        );
        await userEvent.clear(amountInput);
        await userEvent.type(amountInput, '10');
        const saveBtn = await screen.findByTestId(
          'adjustment-modal-save-button'
        );
        await userEvent.click(saveBtn);

        expect(
          await screen.findByText(
            'Positive amounts are not allowed for this adjustment type'
          )
        ).toBeInTheDocument();
      });

      it('should show loader on the save button when submitting', async () => {
        const mutationPending = {
          request: {
            query: ADJUST_FILINGS,
            variables: {
              companyId: 123,
              month: 8,
              year: 2025,
              country: 'US',
              region: 'WA',
              formCode: 'USARFIRSTPREPAY',
              filingId: 456,
              accountType: 'NONE',
              type: 'ADJ1',
              amount: 10,
            },
          },
          result: {
            data: {
              adjustFilings: {
                accountType: 'NONE',
                amount: 10,
                filingId: 456,
                id: 'adj-new',
                isCalculated: false,
                period: 'CURRENTPERIOD',
                __typename: 'FilingAdjustment',
              },
            },
          },
          delay: 1000,
        };

        await openModal([baseFilings, allowableWithVariants, mutationPending]);

        // Select ADJ1 and enter a valid amount
        await openAdjustmentTypeDropdown();
        await userEvent.click(await screen.findByText('Adjustment One'));
        const amountInput = await screen.findByTestId(
          'adjustment-amount-input'
        );

        await userEvent.clear(amountInput);
        await userEvent.type(amountInput, '10');

        const saveBtn = await screen.findByTestId(
          'adjustment-modal-save-button'
        );
        await userEvent.click(saveBtn);

        // Button should show loading state while mutation is in-flight
        expect(saveBtn.className).toMatch(/ant-btn-loading/);
      });

      it('should refresh filing by id on success, close modal and show success toast', async () => {
        const mutationSuccess = {
          request: {
            query: ADJUST_FILINGS,
            variables: {
              companyId: 123,
              month: 8,
              year: 2025,
              country: 'US',
              region: 'WA',
              formCode: 'USARFIRSTPREPAY',
              filingId: 456,
              accountType: 'NONE',
              type: 'ADJ1',
              amount: 10,
            },
          },
          result: {
            data: {
              adjustFilings: {
                accountType: 'NONE',
                amount: 10,
                filingId: 456,
                id: 'adj-new',
                isCalculated: false,
                period: 'CURRENTPERIOD',
                __typename: 'FilingAdjustment',
              },
            },
          },
        };

        // After saving, the page refetches filings; return a response that includes the new adjustment row
        const filingsAfterAdd = {
          request: baseFilings.request,
          result: {
            data: {
              filings: {
                value: [
                  {
                    companyId: 123,
                    month: 8,
                    year: 2025,
                    filingRegions: [
                      {
                        country: 'US',
                        region: 'WA',
                        returns: [
                          {
                            id: 456,
                            accrualType: 'FILING',
                            status: 'READYFORREVIEW',
                            taxFormCode: 'USARFIRSTPREPAY',
                            formName: 'WA-123',
                            description: 'Sample Return Description',
                            filingFrequency: 'Monthly',
                            registrationId: 'REG-1',
                            startPeriod: '2025-08-01',
                            endPeriod: '2025-08-31',
                            taxAuthorityId: 'WA-DOR',
                            returnTaxDetails: [],
                            returnTaxSummary: {},
                            adjustments: [
                              { id: 'adj-new', amount: 10, type: 'ADJ1' },
                            ],
                            payments: [],
                            augmentations: [],
                            appliedCarryOverCredits: null,
                            excludedCarryOverCredits: null,
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          },
        };

        // Provide the refetch response twice in case the query is triggered more than once
        const filingsAfterAddAgain = { ...filingsAfterAdd };
        const filingsAfterAddAgain2 = { ...filingsAfterAdd };

        renderComponent([
          baseFilings,
          allowableWithVariants,
          mutationSuccess,
          filingsAfterAdd,
          filingsAfterAddAgain,
          filingsAfterAddAgain2,
        ]);
        expect(
          await screen.findByText('Sample Return Description')
        ).toBeInTheDocument();
        await userEvent.click(
          await screen.findByTestId('add-adjustment-button')
        );

        await openAdjustmentTypeDropdown();
        await userEvent.click(await screen.findByText('Adjustment One'));

        const amountInput = await screen.findByTestId(
          'adjustment-amount-input'
        );

        await userEvent.clear(amountInput);
        await userEvent.type(amountInput, '10');
        await userEvent.click(
          await screen.findByTestId('adjustment-modal-save-button')
        );

        // Success message
        expect(
          await screen.findByText('Adjustment saved successfully')
        ).toBeInTheDocument();

        // Modal should close
        expect(
          screen.queryByTestId('adjustment-modal-title')
        ).not.toBeInTheDocument();

        // Table should now include the new adjustment row
        const row = await screen.findByTestId(
          'return-details-row-adjustment-adj-new'
        );
        expect(row).toBeInTheDocument();
      });

      it('should show error toast when submit adjustment fails and keep modal open', async () => {
        const mutationError = {
          request: {
            query: ADJUST_FILINGS,
            variables: {
              companyId: 123,
              month: 8,
              year: 2025,
              country: 'US',
              region: 'WA',
              formCode: 'USARFIRSTPREPAY',
              filingId: 456,
              accountType: 'NONE',
              type: 'ADJ1',
              amount: 10,
            },
          },
          error: new Error('Network error'),
        };

        await openModal([baseFilings, allowableWithVariants, mutationError]);

        await userEvent.click(screen.getByTestId('adjustment-type-select'));
        await openAdjustmentTypeDropdown();
        await userEvent.click(await screen.findByText('Adjustment One'));
        const amountInput = await screen.findByTestId(
          'adjustment-amount-input'
        );

        await userEvent.clear(amountInput);
        await userEvent.type(amountInput, '10');
        await userEvent.click(
          await screen.findByTestId('adjustment-modal-save-button')
        );

        // Error message
        const errorToasts = await screen.findAllByText(
          'Failed to save adjustment'
        );
        expect(errorToasts.length).toBeGreaterThanOrEqual(1);

        // Modal should remain open
        expect(
          screen.getByTestId('adjustment-modal-title')
        ).toBeInTheDocument();
      });

      it('cancel should hide the modal', async () => {
        await openModal([baseFilings, allowableWithVariants]);

        await userEvent.click(
          screen.getByTestId('adjustment-modal-cancel-button')
        );
        expect(
          screen.queryByTestId('adjustment-modal-title')
        ).not.toBeInTheDocument();
      });
    });

    describe.skip('edit an adjustment modal', () => {});

    describe.skip('delete an adjustment modal', () => {});
  });
});
