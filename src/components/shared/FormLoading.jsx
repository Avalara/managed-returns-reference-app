/*
 * Contents of this file was produced with a help of a code generation tool and
 * subsequently reviewed and edited by a human.
 *
 * While some of the code was created by an AI assisted service, manual adjustments
 * have been made to ensure correctness, readability, functionality and compliance
 * to Avalara's coding standards and guidelines.
 * Any future modifications should be approached with caution to avoid
 * overwriting the manual changes.
 *
 *
 * This source code is owned by Avalara Inc. Unauthorized copying of this file,
 * via any medium, is strictly prohibited. Proprietary and confidential.
 *
 * For more information, refer to the documentation or contact the development team.
 */

import React from 'react';
import { Skeleton } from 'antd';

/**
 * A loading component that displays skeleton placeholders for forms
 * Used across the application to show loading state with consistent styling
 *
 * @returns {React.ReactElement} The form loading skeleton component
 */
const FormLoading = () => (
  <div style={{ padding: '50px 0' }}>
    <Skeleton
      active
      title={{ width: '50%' }}
      paragraph={{
        rows: 4,
        width: ['90%', '80%', '70%', '60%'],
      }}
    />
    <Skeleton
      active
      title={{ width: '40%' }}
      paragraph={{
        rows: 3,
        width: ['85%', '75%', '65%'],
      }}
      style={{ marginTop: 24 }}
    />
    <Skeleton
      active
      title={{ width: '50%' }}
      paragraph={{
        rows: 4,
        width: ['90%', '80%', '70%', '60%'],
      }}
    />
    <Skeleton
      active
      title={{ width: '40%' }}
      paragraph={{
        rows: 3,
        width: ['85%', '75%', '65%'],
      }}
      style={{ marginTop: 24 }}
    />
  </div>
);

export default FormLoading;
